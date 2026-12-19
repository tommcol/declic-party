import {roundOutcome,responseElapsed,saveGameSnapshot} from '../public/engine.js';
import {existsSync, mkdirSync, chmodSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {deserialize, serialize} from 'node:v8';

export function openStorage(directory, deliverAlarm) {
  mkdirSync(directory,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(directory,'rooms.sqlite'));
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS records (
      actor TEXT, key TEXT, value BLOB NOT NULL, PRIMARY KEY (actor,key)
    );
    CREATE TABLE IF NOT EXISTS alarms (actor TEXT PRIMARY KEY, at INTEGER NOT NULL);
  `);
  const read=db.prepare('SELECT value FROM records WHERE actor=? AND key=?');
  const write=db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?)');
  const remove=db.prepare('DELETE FROM records WHERE actor=? AND key=?');
  const clear=db.prepare('DELETE FROM records WHERE actor=?');
  const alarms=db.prepare('SELECT actor, at FROM alarms');
  const setAlarm=db.prepare('INSERT OR REPLACE INTO alarms VALUES (?,?)');
  const deleteAlarm=db.prepare('DELETE FROM alarms WHERE actor=?');
  const timers=new Map();
  let stopped=false;

  function arm(actor, at, retryDelay=0) {
    clearTimeout(timers.get(actor));
    timers.delete(actor);
    if(stopped||at===null)return;
    const timer=setTimeout(async()=>{
      if(Date.now()<at){
        arm(actor,at);
        return;
      }
      try {
        await deliverAlarm(actor,async run=>{
          if(stopped||timers.get(actor)!==timer)return;
          await run();
          // A rescheduled alarm already has its own timer.
          if(timers.get(actor)===timer){
            deleteAlarm.run(actor);
            timers.delete(actor);
          }
        });
      } catch(error) {
        console.error('Alarme locale Déclic Party :',error.message);
        if(timers.get(actor)===timer)arm(actor,at,1000);
      }
    },Math.min(Math.max(at-Date.now(),retryDelay),2**31-1));
    timer.unref();
    timers.set(actor,timer);
  }

  // One-time migration: archive records are the only historical data removed.
  // VACUUM INTO includes committed WAL data, unlike copying the SQLite file.
  const archiveRows=db.prepare("SELECT actor,key FROM records WHERE actor LIKE 'host:%' AND (key='archive-index' OR key LIKE 'archive:%')").all();
  if(archiveRows.length){
    const backup=join(directory,'rooms-before-history-removal-'+Date.now()+'.sqlite');
    db.prepare('VACUUM INTO ?').run(backup);
    chmodSync(backup,0o600);
    db.exec('BEGIN IMMEDIATE');
    try{
      for(const row of archiveRows)remove.run(row.actor,row.key);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  // Live presence is deliberately NOT restored after a server restart.
  const leases=new Map();
  const activeRows=()=>db.prepare("SELECT actor,value FROM records WHERE actor LIKE 'host:%' AND key='active'").all();
  const activeCodes=()=>new Set(activeRows().map(row=>deserialize(row.value)?.code));
  return {
    checkWritable(){
      // Roll back the probe; never modify a saved evening.
      db.exec('BEGIN IMMEDIATE');
      try{write.run('system:preflight','probe',serialize(Date.now()));}
      finally{db.exec('ROLLBACK');}
    },
    musicHistory(owner){
      // Smart playlists may use this evening's actual answers, never old evenings.
      const selected=this.eveningOwner(owner);
      const active=this.eveningAuthorized(selected,owner)?read.get('host:'+selected,'active'):undefined;
      const current=active&&deserialize(active.value);
      const rows=new Map();
      if(!current)return rows;
      const room=this.room(current.code).get('room');
      const games=[...new Map([...(room?saveGameSnapshot(room):[]),...(current.usbGames||[]),...(current.usb?.state?saveGameSnapshot(current.usb.state):[])].map(game=>[game.id,game])).values()];
      for(const game of games)for(const round of game.rounds||[]){
        const q=round.question||{},id=q.trackId;if(!id)continue;
        const key=String(id),row=rows.get(key)||{total:0,correct:0,rounds:0,elapsed:0,timed:0,lastPlayed:0};
        row.rounds++;row.lastPlayed=Date.now();
        for(const result of round.results||[]){
          if(['title','artist','both'].includes(q.target)){row.total++;if(roundOutcome(q,result.result)==='complete')row.correct++;}
          const time=responseElapsed(result.result||{});if(Number.isFinite(time)&&time>=0){row.elapsed+=time;row.timed++;}
        }
        rows.set(key,row);
      }
      return rows;
    },
    // The local server has one selected evening, independent of the browser.
    // Preserve all legacy recoverable sessions; present the newest first.
    eveningOwner(fallback){
      const candidates=new Map();
      for(const row of db.prepare("SELECT actor,key,value FROM records WHERE actor LIKE 'host:%' AND key IN ('active','pending')").all()){
        const state=deserialize(row.value);
        const item=candidates.get(row.actor)||{owner:row.actor.slice(5),started:0,pending:false};
        item.pending||=row.key==='pending';
        item.started=Math.max(item.started,Number(state?.startedAt||state?.next?.startedAt||state?.old?.startedAt)||0);
        candidates.set(row.actor,item);
      }
      return [...candidates.values()].sort((a,b)=>Number(b.pending)-Number(a.pending)||b.started-a.started||a.owner.localeCompare(b.owner))[0]?.owner||fallback;
    },
    eveningAuthorized(owner,caller){
      return owner===caller||Boolean(read.get('host:'+owner,'regie-access:'+caller));
    },
    authorizeEvening(owner,caller){
      write.run('host:'+owner,'regie-access:'+caller,serialize(true));
    },
    activity(code,client,live){
      if(!activeCodes().has(code))return false;
      const key=code+':'+client;
      if(live)leases.set(key,{code,until:Date.now()+30000});
      else leases.delete(key);
      return true;
    },
    // A LAN screen can follow the one managed evening without a host token.
    // If more than one exists, never guess: a TV opened with a code follows it.
    tvSession(preferred){
      const rows=db.prepare("SELECT value FROM records WHERE actor LIKE 'host:%' AND key='active'").all();
      const active=rows.map(row=>deserialize(row.value)).filter(item=>/^[A-Z2-9]{8}$/.test(item?.code||''));
      const match=active.find(item=>item.code===preferred);
      if(!match&&active.length>1)return {status:'ambiguous'};
      const item=match||active[0];
      if(!item){
        return {status:db.prepare("SELECT 1 FROM records WHERE actor LIKE 'host:%' AND key='pending' LIMIT 1").get()?'pending':'none'};
      }
      return {status:'active',code:item.code,usb:item.usb};
    },
    hasOpenEvening(){
      return Boolean(db.prepare("SELECT 1 FROM records WHERE actor LIKE 'host:%' AND key IN ('active','pending') LIMIT 1").get());
    },
    eveningActive(){
      const codes=activeCodes(),now=Date.now();
      for(const [key,lease] of leases)if(lease.until<=now||!codes.has(lease.code))leases.delete(key);
      if(leases.size>0)return true;
      // A lost browser lease does not end a running game.
      for(const row of activeRows()){
        const active=deserialize(row.value);
        const checkpoint=active?.usb?.state||this.room(active.code).get('room');
        if(checkpoint&&['ready','playing','paused','buzzed','reveal','listen','answer','vote','result'].includes(checkpoint.tyrolien?.phase||checkpoint.phase))return true;
      }
      return false;
    },
    restoreAlarms(){
      for(const {actor,at} of alarms.iterate())arm(actor,at);
    },
    stopAlarms(){
      stopped=true;
      for(const timer of timers.values())clearTimeout(timer);
      timers.clear();
    },
    close(){db.close();},
    room(actor){
      const liveKey='room-live-answer';
      let answerCheckpoint;
      const load=key=>{
        const record=read.get(actor,key);
        return record?deserialize(record.value):undefined;
      };
      const get=(key,onCheckpoint)=>{
        const checkpoint=load(key);
        if(key!=='room'||!checkpoint)return checkpoint;
        onCheckpoint?.(checkpoint);
        const live=load(liveKey);
        if(live&&live.gameId===checkpoint.gameId&&live.baseRevision===checkpoint.revision){
          return {...checkpoint,...live.room};
        }
        return checkpoint;
      };
      const put=(key,value)=>{
        write.run(actor,key,serialize(value));
        if(key==='room'){
          answerCheckpoint=undefined;
          remove.run(actor,liveKey);
        }
      };
      const del=key=>{
        remove.run(actor,key);
        if(key==='room'){
          answerCheckpoint=undefined;
          remove.run(actor,liveKey);
        }
      };
      const updateAlarm=at=>at===null?deleteAlarm.run(actor):setAlarm.run(actor,at);
      return {
        get,put,delete:del,deleteAll(){
          answerCheckpoint=undefined;
          clear.run(actor);
        },
        setAlarm(at){updateAlarm(at);arm(actor,at);},
        deleteAlarm(){updateAlarm(null);arm(actor,null);},
        async transaction(callback){
          // Stage the asynchronous callback, then commit its changes atomically.
          const changes=new Map();
          let alarm,checkpoint;
          const result=await callback({
            get:key=>changes.has(key)?(changes.get(key)?deserialize(changes.get(key)):undefined):get(key,value=>{checkpoint=value;}),
            getRoomForAnswer(){
              // A live answer changes score inputs only. Reuse the checkpoint's
              // read-only history while continuing to load current answers from disk.
              const live=answerCheckpoint&&load(liveKey);
              if(live&&live.gameId===answerCheckpoint.gameId&&live.baseRevision===answerCheckpoint.revision){
                checkpoint=answerCheckpoint;
                return {...checkpoint,...live.room};
              }
              return get('room',value=>{checkpoint=answerCheckpoint=value;});
            },
            put:(key,value)=>{
              changes.set(key,serialize(value));
              if(key==='room')changes.set(liveKey,null);
            },
            putRoomAnswer(value){
              // Keep the committed checkpoint and persist only the fields changed
              // since then. Older live records contain the full room and still merge.
              const room=Object.fromEntries(Object.entries(value).filter(([key,entry])=>entry!==checkpoint[key]));
              changes.set(liveKey,serialize({gameId:checkpoint.gameId,baseRevision:checkpoint.revision,room}));
            },
            delete:key=>{
              changes.set(key,null);
              if(key==='room')changes.set(liveKey,null);
            },
            setAlarm:at=>{alarm=at;},
            deleteAlarm:()=>{alarm=null;}
          });
          db.exec('BEGIN');
          try {
            for(const [key,change] of changes) {
              if(change)write.run(actor,key,change);
              else del(key);
            }
            if(alarm!==undefined)updateAlarm(alarm);
            db.exec('COMMIT');
          } catch(error) {
            db.exec('ROLLBACK');
            throw error;
          }
          if(changes.has('room'))answerCheckpoint=undefined;
          if(alarm!==undefined)arm(actor,alarm);
          return result;
        }
      };
    },
    library(actor, mutating, callback){
      const file=join(directory,'library-'+actor+'.sqlite');
      const library=new DatabaseSync(mutating||existsSync(file)?file:':memory:');
      try {
        const sql={exec(query,...params){
          if(!/^\s*SELECT\b/i.test(query)){
            library.prepare(query).run(...params);
            return;
          }
          return {toArray:()=>library.prepare(query).all(...params)};
        }};
        return callback({sql});
      } finally {
        library.close();
      }
    }
  };
}



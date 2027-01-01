import {resolveTyrolienRound,resolveTyrolienAttack} from './alpine-rules.js';
import {alpineFoley} from './show-sound.js';

export function simulation(count=6){
 if(!Number.isInteger(count)||count<2||count>6)throw RangeError('Nombre d’équipes');
 let teams=[4,3,4,5,1,0].slice(0,count).map((position,i)=>({id:String(i),position,streak:i===1?3:0}));
 const roster=teams.flatMap(({id})=>[0,1,2].map(n=>({id:id+'-'+n,team:id,n})));
 const scenes=[];
 function round(start,correct){
  const answers=Object.fromEntries(roster.map(p=>[p.id,{correct:p.n<correct[p.team],elapsed:900+p.n*200+(3-correct[p.team])*300}]));
  const result=resolveTyrolienRound(teams,roster,answers,{levels:6,bonuses:true});
  if(start)scenes.push({start,teams,target:Number(result.losers[0]),correct});
  teams=result.teams;
  return result;
 }
 const {bonus}=round(8,[0,3,2,1,2,1]);
 const rival=count===2?'0':'2';
 const vote=resolveTyrolienAttack(teams,bonus,roster,{'1-0':rival,'1-1':rival,'1-2':'0'},6);
 scenes.push({start:15,teams,target:Number(vote.target)});
 teams=vote.teams;
 round(22,teams.map((_,i)=>i===Math.min(count-1,3)?0:3));
 // Condense the intervening rounds but compute every move with the live rules.
 const finalist=count>=4?2:0;
 for(let i=0;i<count;i++){
  if(i===1||teams[i].eliminated)continue;
  const moves=6-teams[i].position+Number(i!==finalist);
  for(let n=0;n<moves;n++)round(0,teams.map((_,j)=>j===i?0:3));
 }
 const final=round(29,teams.map((_,i)=>i===1?3:0));
 const cues=[[.05,'vent',.5],[.45,'cloche',.44],[5,'roulement',.44],[6.5,'impactSoft_medium_003',.45],
  [13,'eclat',.44],[20,'roulement',.43],[27,'roulement',.5],[34,'final',.66],[34.28,'grand-soir-public',.55]];
 for(const {start,teams,target} of scenes)cues.push(...alpineFoley(teams[target].position===6,start));
 const chapters=[[0,'Ouverture'],[5,'Verdict'],[8,'Ascension'],[13,'Attaque'],[20,count===2?'Riposte':'Chute'],[27,'Duel final'],[34,'Victoire']];
 return {scenes,champion:Number(final.winner),count,cues,chapters,end:39};
}

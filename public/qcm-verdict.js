// One final, server-registered choice per participant in the round.
export function qcmVerdict(question,round){
 const options=question?.options;
 if(!Array.isArray(options)||options.length<2||new Set(options).size!==options.length||!options.includes(question.answer)||round?.question?.id!==question.id||!Array.isArray(round.results))return null;
 const counts=new Map(options.map(option=>[option,0]));
 let absent=0,unknown=0;
 const seen=new Set();
 for(const row of round.results){
  if(seen.has(row.id))continue;
  seen.add(row.id);
  const result=row.result||{};
  const choice=result.selectedCover??result.selectedArtist??result.selectedChoice;
  if(counts.has(choice)){counts.set(choice,counts.get(choice)+1);}
  else if(result.attempts>0||result.responded||result.correct||result.parts?.length)unknown++;
  else absent++;
 }
 const votes=[...counts.values()].reduce((a,b)=>a+b,0);
 return {total:seen.size,votes,absent,unknown,choices:options.map((option,i)=>({option,letter:String.fromCharCode(65+i),correct:option===question.answer,count:counts.get(option),percent:votes?Math.round(counts.get(option)*100/votes):0}))};
}
export function qcmVerdictForGame(game,question){
 if(game?.phase!=='reveal'||game.mode!=='phone'||game.input!=='qcm'||game.settings?.bingo&&!game.settings?.bingoQcm||game.timelineMode||game.settings?.timelineMode)return null;
 return qcmVerdict(question,game.history?.at(-1));
}

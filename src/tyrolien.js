// The room supplies server timestamps and authenticated participant IDs.
export function rankTyrolienTeams(teams, roster, answers) {
  const rows = teams.filter(team => !team.eliminated).map(team => {
    const members = roster.filter(player => player.team === team.id);
    const correct = members.map(player => answers[player.id]).filter(answer => answer?.correct);
    return {
      id: team.id,
      players: members.length,
      correct: correct.length,
      totalTime: correct.reduce((total, answer) => total + answer.elapsed, 0)
    };
  });
  return rows.sort(compareTeams);
}

function compareTeams(a, b) {
  return b.correct * Math.max(1, a.players) - a.correct * Math.max(1, b.players);
}

// After twenty rounds only the altitude matters. A tie continues on the next song.
export function resolveTyrolienTiebreak(teams){
 const active=teams.filter(t=>!t.eliminated);
 const low=Math.min(...active.map(t=>t.position));
 const contenders=active.filter(t=>t.position===low);
 return contenders.length===1?contenders[0].id:null;
}
export function moveTyrolien(team, levels) {
  if (team.eliminated) return team;
  const position = team.position + 1;
  return { ...team, position, eliminated: position > levels };
}

export function resolveTyrolienRound(teams, roster, answers, { levels, bonuses }) {
  const ranking = rankTyrolienTeams(teams, roster, answers);
  const first = ranking[0];
  const winner = ranking.length > 1 && first.correct===first.players && compareTeams(first, ranking[1]) !== 0 ? first.id : null;
  const answered = roster.some(p=>answers[p.id] && ranking.some(row=>row.id===p.team));
  const losers = answered && ranking.length>1 ? ranking.filter(row=>row.correct<row.players).map(row=>row.id) : [];
  const loser = losers.length===1 ? losers[0] : null;
  const moved = teams.map(team => losers.includes(team.id) ? moveTyrolien(team, levels) : team);
  const active = moved.filter(team => !team.eliminated);
  const fallen=moved.filter(team=>team.eliminated&&losers.includes(team.id));
  if(fallen.length>1)for(const team of fallen)team.sharedRank=active.length+1;
  if (active.length <= 1) {
    return { teams: moved, ranking, loser, losers, draw: active.length===0, winner: active[0]?.id ?? null, bonus: null };
  }
  const updated = moved.map(team => ({
    ...team,
    streak: bonuses && !team.eliminated && team.id === winner ? (team.streak || 0) + 1 : 0
  }));
  return { teams: updated, ranking, loser, losers, winner: null, bonus: updated.find(team => team.streak === 4)?.id ?? null };
}

export function resolveTyrolienAttack(teams, beneficiary, roster, votes, levels, random = Math.random) {
  const owner = teams.find(team => team.id === beneficiary && !team.eliminated && team.streak === 4);
  const targets = teams.filter(team => !team.eliminated && team.id !== beneficiary);
  if (!owner || !targets.length) return { teams, target: null, winner: null };
  const eligible = roster.filter(player => player.team === beneficiary);
  const counts = targets.map(team => ({
    id: team.id,
    votes: eligible.filter(player => votes[player.id] === team.id).length
  }));
  const best = Math.max(...counts.map(target => target.votes));
  const tied = counts.filter(target => target.votes === best);
  const target = tied.length === 1 ? tied[0].id : tied[Math.floor(random() * tied.length)].id;
  const updated = teams.map(team => {
    if (team.id === target) return moveTyrolien(team, levels);
    return team.id === beneficiary ? { ...team, streak: 0 } : team;
  });
  const active = updated.filter(team => !team.eliminated);
  return { teams: updated, target, winner: active.length === 1 ? active[0].id : null };
}

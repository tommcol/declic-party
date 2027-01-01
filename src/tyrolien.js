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
  const percentage = b.correct * Math.max(1, a.players) - a.correct * Math.max(1, b.players);
  if (percentage || !a.correct || !b.correct) return percentage;
  return a.totalTime * b.correct - b.totalTime * a.correct;
}

// The position is decisive; only tied lowest teams enter a speed tiebreak.
export function resolveTyrolienTiebreak(teams,roster,answers,decisive=false){
 const active=teams.filter(t=>!t.eliminated);
 if(!active.length)return null;
 const low=Math.min(...active.map(t=>t.position));
 const contenders=active.filter(t=>t.position===low);
 if(contenders.length===1)return contenders[0].id;
 if(!decisive)return null;
 const [first,second]=rankTyrolienTeams(contenders,roster,answers);
 return first?.correct>0&&compareTeams(first,second)!==0?first.id:null;
}
export function moveTyrolien(team, levels) {
  if (team.eliminated) return team;
  const position = team.position + 1;
  return { ...team, position, eliminated: position > levels };
}

// Attack streaks keep their own ranking. A climb uses every member's time.
function climbTarget(ranking, roster, answers, deadline, random) {
  if (ranking.length < 2) return null;
  let answered = false;
  const candidates = ranking.filter(row => row.correct < row.players);
  for (const row of candidates) {
    row.responseTime = 0;
    for (const player of roster) {
      if (player.team !== row.id) continue;
      const elapsed = answers[player.id]?.elapsed;
      if (Number.isFinite(elapsed)) answered = true;
      row.responseTime += elapsed ?? deadline;
    }
  }
  if (!answered && !ranking.some(row => row.correct)) return null;
  const compare = (a, b) => b.responseTime * a.players - a.responseTime * b.players;
  candidates.sort(compare);
  const tied = candidates.filter(row => compare(row, candidates[0]) === 0);
  if (tied.length < 2) return tied[0]?.id ?? null;
  return tied[Math.floor(random() * tied.length)].id;
}

export function resolveTyrolienRound(teams, roster, answers, { levels, bonuses, seconds = 15 }, random = Math.random) {
  const ranking = rankTyrolienTeams(teams, roster, answers);
  const first = ranking[0];
  const winner = ranking.length > 1 && compareTeams(first, ranking[1]) !== 0 ? first.id : null;
  const loser = climbTarget(ranking, roster, answers, seconds * 1000, random);
  const moved = teams.map(team => team.id === loser ? moveTyrolien(team, levels) : team);
  const active = moved.filter(team => !team.eliminated);
  if (active.length <= 1) {
    return { teams: moved, ranking, loser, winner: active[0]?.id ?? null, bonus: null };
  }
  const updated = moved.map(team => ({
    ...team,
    streak: bonuses && !team.eliminated && team.id === winner ? (team.streak || 0) + 1 : 0
  }));
  return { teams: updated, ranking, loser, winner: null, bonus: updated.find(team => team.streak === 4)?.id ?? null };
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

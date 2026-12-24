const HANDLE_TO_MANAGER = {
  doub: 'Doub',
  losequis: 'Carlos',
  tfleur: 'Fluery',
  menglish44: 'English',
  alexhoward: 'Alex',
  owenjames5: 'Owen',
  nicomamone: 'Nico',
  gordoss: 'Miles',
  ehsonamini: 'Ehson',
  brandosanders: 'Ders',
};

async function fetchJson(url, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function syncSleeper2026(leagueId) {
  const base = `https://api.sleeper.app/v1/league/${leagueId}`;
  const [state, rosters, users, bracket, m16] = await Promise.all([
    fetchJson('https://api.sleeper.app/v1/state/nfl'),
    fetchJson(`${base}/rosters`),
    fetchJson(`${base}/users`),
    fetchJson(`${base}/winners_bracket`),
    fetchJson(`${base}/matchups/16`),
  ]);

  const userById = new Map(users.map((u) => [u.user_id, u]));
  const managerByRoster = new Map();
  rosters.forEach((r) => {
    const u = userById.get(r.owner_id);
    const handle = (u?.display_name || '').toLowerCase();
    const name = HANDLE_TO_MANAGER[handle] || u?.display_name || `Roster ${r.roster_id}`;
    managerByRoster.set(r.roster_id, {
      name,
      teamName: u?.metadata?.team_name || name,
      avatar: u?.avatar ? `https://sleepercdn.com/avatars/thumbs/${u.avatar}` : null,
      wins: r.settings?.wins ?? 0,
      losses: r.settings?.losses ?? 0,
    });
  });

  const ptsByRoster = new Map(m16.map((m) => [m.roster_id, Number(m.points || 0)]));

  const champMatch = bracket.find((b) => b.p === 1) || bracket.find((b) => b.r === 2 && b.m === 3);
  const thirdMatch = bracket.find((b) => b.p === 3) || bracket.find((b) => b.r === 2 && b.m === 4);

  const buildMatchup = (b, title) => {
    if (!b) return null;
    const t1 = managerByRoster.get(b.t1);
    const t2 = managerByRoster.get(b.t2);
    const p1 = ptsByRoster.get(b.t1) ?? 0;
    const p2 = ptsByRoster.get(b.t2) ?? 0;
    const winner = b.w ? managerByRoster.get(b.w)?.name : null;
    const loser = b.l ? managerByRoster.get(b.l)?.name : null;
    const status = winner ? 'final' : p1 > 0 || p2 > 0 ? 'live' : 'upcoming';
    return {
      title,
      teamA: t1?.name || 'TBD',
      teamB: t2?.name || 'TBD',
      scoreA: p1,
      scoreB: p2,
      winner,
      loser,
      status,
    };
  };

  const championship = buildMatchup(champMatch, '2026 Championship');
  const thirdPlace = buildMatchup(thirdMatch, '2026 3rd Place');

  const overallStatus =
    championship?.status === 'final' && thirdPlace?.status === 'final'
      ? 'final'
      : championship?.status === 'live' || thirdPlace?.status === 'live'
      ? 'live'
      : 'upcoming';

  return {
    syncedAt: new Date(),
    nflWeek: state?.display_week || state?.week || 16,
    nflSeason: state?.season || '2026',
    overallStatus,
    championship,
    thirdPlace,
  };
}

/**
 * If Week 16 Championship & 3rd Place are finalized on Sleeper,
 * enrich our in-memory dataset automatically so Trophy Room,
 * Avg Finish, Z-Scores, Titles, H2H, and Game Archive stay live!
 */
export function applyFinal2026ToData(data, live) {
  if (!live || live.overallStatus !== 'final') return false;
  const champ = live.championship;
  const third = live.thirdPlace;
  if (!champ?.winner || !champ?.loser || !third?.winner || !third?.loser) return false;

  const s2026 = data.seasons.find((s) => s.year === 2026);
  if (!s2026 || s2026.complete) return false;

  const placements2026 = {
    [champ.winner]: 1,
    [champ.loser]: 2,
    [third.winner]: 3,
    [third.loser]: 4,
  };

  s2026.complete = true;
  s2026.teams.forEach((t) => {
    if (placements2026[t.manager]) {
      t.finish = placements2026[t.manager];
      t.finishLabel = String(t.finish);
    }
  });

  // Update Trophy Room row for 2026
  const tr = data.trophyRoom.find((r) => r.year === 2026);
  if (tr) {
    tr.champ = champ.winner;
    tr.runnerUp = champ.loser;
    tr.third = third.winner;
    const hi = Math.max(champ.scoreA, champ.scoreB).toFixed(2);
    const lo = Math.min(champ.scoreA, champ.scoreB).toFixed(2);
    tr.finalScore = `${hi} – ${lo}`;
    tr.pending = false;
  }

  // Append Week 16 games if not already present
  const hasW16 = data.games.some((g) => g.year === 2026 && g.week === 16);
  const newGames = [];
  if (!hasW16) {
    const pushGame = (m, stage) => {
      const margin = Math.abs(m.scoreA - m.scoreB);
      const g = {
        year: 2026,
        platform: 'Sleeper',
        week: 16,
        stage,
        team_a: m.teamA,
        score_a: Number(m.scoreA.toFixed(2)),
        team_b: m.teamB,
        score_b: Number(m.scoreB.toFixed(2)),
        winner: m.winner,
        loser: m.loser,
        margin: Number(margin.toFixed(2)),
        combined: Number((m.scoreA + m.scoreB).toFixed(2)),
        notes: 'Live synced from Sleeper API',
        ap_a: null,
        ap_b: null,
      };
      data.games.push(g);
      newGames.push(g);
    };
    pushGame(champ, 'Championship');
    pushGame(third, '3rd Place');
    data.meta.totalGames = data.games.length;
  }

  // Update H2H All & Postseason maps for the 2 new games
  newGames.forEach((g) => {
    const applyPair = (map, a, b, sA, sB, won) => {
      if (!map[a]?.[b]) return;
      if (won) map[a][b].w += 1;
      else map[a][b].l += 1;
      map[a][b].pf = Number((map[a][b].pf + sA).toFixed(2));
      map[a][b].pa = Number((map[a][b].pa + sB).toFixed(2));
    };
    const aWon = g.winner === g.team_a;
    [data.h2hAll, data.h2hPost].forEach((m) => {
      applyPair(m, g.team_a, g.team_b, g.score_a, g.score_b, aWon);
      applyPair(m, g.team_b, g.team_a, g.score_b, g.score_a, !aWon);
    });
  });

  // Update manager finishes, placements, titles, postW/L, overallH2H, avgFinish & zScore
  data.managers.forEach((m) => {
    const p = placements2026[m.name];
    if (p) {
      m.finishesByYear['2026'] = p;
      m.placements[p - 1] += 1;
      m.seasonsFinished += 1;
      if (p === 1) m.titles += 1;
      if (p === 2) m.second += 1;
      if (p === 3) m.third += 1;
      const finVals = Object.values(m.finishesByYear).filter((v) => v !== null);
      m.avgFinish = Number((finVals.reduce((s, v) => s + v, 0) / finVals.length).toFixed(4));
      if (m.name === champ.winner || m.name === third.winner) {
        m.postW += 1;
        m.overallH2HW += 1;
      } else {
        m.postL += 1;
        m.overallH2HL += 1;
      }
    }
  });

  // Recompute league avgFinish & stdev + manager zScores
  const avgs = data.managers.map((m) => m.avgFinish);
  const mean = avgs.reduce((s, v) => s + v, 0) / avgs.length;
  const variance = avgs.reduce((s, v) => s + (v - mean) ** 2, 0) / (avgs.length - 1);
  const sd = Math.sqrt(variance);
  data.meta.leagueAvgFinish = Number(mean.toFixed(4));
  data.meta.leagueSdFinish = Number(sd.toFixed(4));
  data.managers.forEach((m) => {
    m.zScore = Number(((mean - m.avgFinish) / sd).toFixed(4));
  });
  data.managers.sort((a, b) => a.avgFinish - b.avgFinish);
  return true;
}

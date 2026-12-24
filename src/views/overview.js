import {
  esc,
  fmtDec,
  fmtPct,
  fmtSigned,
  luckClass,
  managerChip,
  zScoreClass,
} from '../utils/format.js';

function renderLive2026Banner(data, live, mgrMap) {
  const champ = live?.championship || {
    title: '2026 Championship',
    teamA: 'English',
    teamB: 'Ders',
    scoreA: 0,
    scoreB: 0,
    status: 'upcoming',
  };
  const third = live?.thirdPlace || {
    title: '2026 3rd Place',
    teamA: 'Doub',
    teamB: 'Alex',
    scoreA: 0,
    scoreB: 0,
    status: 'upcoming',
  };

  const statusTag =
    live?.overallStatus === 'final'
      ? '<span class="live-badge is-final">FINAL · AUTO-SYNCED FROM SLEEPER</span>'
      : live?.overallStatus === 'live'
      ? '<span class="live-badge is-live"><span class="pulse-dot"></span>LIVE WEEK 16 SCOREBOARD</span>'
      : '<span class="live-badge is-upcoming">2026 FINALS WEEK · SLEEPER SYNCED</span>';

  const renderMatchCard = (m, accent) => {
    const aObj = mgrMap.get(m.teamA);
    const bObj = mgrMap.get(m.teamB);
    const showScore = m.status === 'live' || m.status === 'final';
    const aWin = m.winner === m.teamA || (m.status === 'live' && m.scoreA > m.scoreB);
    const bWin = m.winner === m.teamB || (m.status === 'live' && m.scoreB > m.scoreA);

    return `
      <div class="finals-match ${accent}">
        <div class="finals-match-top">
          <span class="finals-match-label">${esc(m.title)}</span>
          <span class="finals-match-state mono">${
            m.status === 'final' ? 'FINAL' : m.status === 'live' ? 'LIVE' : 'WK 16 · DEC 24–28'
          }</span>
        </div>
        <div class="finals-teams">
          <div class="finals-team ${aWin ? 'is-leading' : ''}">
            ${managerChip(aObj, { compact: true })}
            <span class="finals-score mono">${showScore ? fmtDec(m.scoreA) : '—'}</span>
          </div>
          <div class="finals-team ${bWin ? 'is-leading' : ''}">
            ${managerChip(bObj, { compact: true })}
            <span class="finals-score mono">${showScore ? fmtDec(m.scoreB) : '—'}</span>
          </div>
        </div>
      </div>
    `;
  };

  return `
    <section class="broadcast-banner" aria-label="2026 Tahoe Season Finals">
      <div class="broadcast-head">
        <div>
          <div class="broadcast-kicker">${statusTag}</div>
          <h1 class="hero-title">Puzzles &amp; Sluts <span class="accent-text">League HQ</span></h1>
          <p class="hero-sub">
            Nine seasons, <strong>${data.meta.totalGames}</strong> verified games (2018&ndash;2026), unified across Yahoo &amp; Sleeper under official Toilet Bowl rules.
          </p>
        </div>
        <div class="broadcast-quick-actions">
          <a href="#analytics" class="btn btn-primary">Explore 6 Interactive Charts &rarr;</a>
          <a href="#rivals" class="btn btn-secondary">10&times;10 Rivals Matrix</a>
        </div>
      </div>

      <div class="finals-grid">
        ${renderMatchCard(champ, 'is-gold')}
        ${renderMatchCard(third, 'is-emerald')}
        <div class="finals-match is-crimson">
          <div class="finals-match-top">
            <span class="finals-match-label">2026 Toilet Bowl (#9 vs #10)</span>
            <span class="finals-match-state mono">FINAL · WK 15</span>
          </div>
          <div class="finals-teams">
            <div class="finals-team is-leading">
              ${managerChip(mgrMap.get('Fluery'), { compact: true })}
              <span class="finals-score mono">80.00</span>
            </div>
            <div class="finals-team is-loser">
              ${managerChip(mgrMap.get('Ehson'), { compact: true })}
              <span class="finals-score mono">60.86</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderOverview(data, live) {
  const mgrMap = new Map(data.managers.map((m) => [m.name, m]));
  const topMgr = data.managers[0];
  const topWin = [...data.managers].sort((a, b) => b.regWinPct - a.regWinPct)[0];
  const topPpg = [...data.managers].sort((a, b) => b.ppg - a.ppg)[0];
  const luckiest = [...data.managers].sort((a, b) => b.luck - a.luck)[0];
  const cursed = [...data.managers].sort((a, b) => a.luck - b.luck)[0];
  const hiWk = data.records.top10_highs[0];

  const powerRows = data.managers
    .map((m, idx) => {
      const medals =
        m.titles > 0
          ? `<span class="trophy-count" title="${m.titles} Championship${m.titles > 1 ? 's' : ''}">🏆 ${m.titles}</span>`
          : '<span class="muted">0</span>';
      const lastTag =
        m.lastPlaces > 0
          ? `<span class="shame-count" title="${m.lastPlaces} Last Place finish${m.lastPlaces > 1 ? 'es' : ''}">🚽 ${m.lastPlaces}</span>`
          : '<span class="muted">0</span>';

      return `
        <tr>
          <td data-dynamic-rank data-value="${idx + 1}" class="num mono muted">${idx + 1}</td>
          <th scope="row" class="sticky-col" data-value="${esc(m.name)}">
            ${managerChip(m)}
          </th>
          <td data-value="${m.avgFinish}" class="num mono strong">${fmtDec(m.avgFinish)}</td>
          <td data-value="${m.zScore}" class="num mono ${zScoreClass(m.zScore)}">${fmtSigned(m.zScore, 2, 'σ')}</td>
          <td data-value="${m.titles}" class="num">${medals}</td>
          <td data-value="${m.playoffs}" class="num mono">${m.playoffs}/9</td>
          <td data-value="${m.regWinPct}" class="num mono">${m.regW}&ndash;${m.regL} <span class="sub-val">(${fmtPct(m.regWinPct)})</span></td>
          <td data-value="${m.allPlayPct}" class="num mono">${fmtPct(m.allPlayPct)}</td>
          <td data-value="${m.luck}" class="num mono ${luckClass(m.luck)}">${fmtSigned(m.luck, 2)}</td>
          <td data-value="${m.ppg}" class="num mono">${fmtDec(m.ppg)}</td>
          <td data-value="${m.postW - m.postL * 0.01}" class="num mono">${m.postW}&ndash;${m.postL}</td>
          <td data-value="${m.lastPlaces}" class="num">${lastTag}</td>
        </tr>
      `;
    })
    .join('');

  const trophyRows = data.trophyRoom
    .map((t) => {
      const champCell = t.pending
        ? `<span class="pending-pill">TBD (Wk 16)</span>`
        : managerChip(mgrMap.get(t.champ), { compact: true });
      const ruCell = t.pending
        ? `<span class="muted">${esc(t.runnerUp)}</span>`
        : managerChip(mgrMap.get(t.runnerUp), { compact: true });
      const thirdCell = t.pending
        ? `<span class="muted">${esc(t.third)}</span>`
        : managerChip(mgrMap.get(t.third), { compact: true });
      const loserCell = managerChip(mgrMap.get(t.loser), { compact: true });

      return `
        <tr class="${t.pending ? 'row-pending' : ''}">
          <th scope="row" class="sticky-col mono strong">${t.year}</th>
          <td><span class="city-tag">${esc(t.city)}</span></td>
          <td>${champCell}</td>
          <td>${ruCell}</td>
          <td>${thirdCell}</td>
          <td class="mono num">${esc(t.finalScore)}</td>
          <td>${loserCell}</td>
          <td class="mono muted">${esc(t.tbScore)}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="view-stack">
      ${renderLive2026Banner(data, live, mgrMap)}

      <section class="kpi-grid" aria-label="League Headline Stats">
        <article class="kpi-card">
          <span class="kpi-label">#1 All-Time Avg Finish</span>
          <div class="kpi-value">${esc(topMgr.name)} <span class="mono accent-text">${fmtDec(topMgr.avgFinish)}</span></div>
          <span class="kpi-meta">${fmtSigned(topMgr.zScore, 2, 'σ')} above league mean (${fmtDec(data.meta.leagueAvgFinish)})</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Highest Reg Win %</span>
          <div class="kpi-value">${esc(topWin.name)} <span class="mono accent-text">${fmtPct(topWin.regWinPct)}</span></div>
          <span class="kpi-meta">${topWin.regW}&ndash;${topWin.regL} across 130 regular-season games</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Career Scoring King</span>
          <div class="kpi-value">${esc(topPpg.name)} <span class="mono">${fmtDec(topPpg.ppg)}</span></div>
          <span class="kpi-meta">${fmtDec(topPpg.totalPF, 1)} total regular-season pts</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">All-Time Single-Week High</span>
          <div class="kpi-value">${esc(hiWk.manager)} <span class="mono gold-text">${fmtDec(hiWk.score)}</span></div>
          <span class="kpi-meta">${hiWk.year} Wk ${hiWk.week} vs ${esc(hiWk.opp)} (${fmtDec(hiWk.opp_score)})</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Luckiest Schedule</span>
          <div class="kpi-value">${esc(luckiest.name)} <span class="mono val-pos">${fmtSigned(luckiest.luck, 2, ' W')}</span></div>
          <span class="kpi-meta">${luckiest.regW} actual W vs ${fmtDec(luckiest.expW)} All-Play exp</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Most Cursed Schedule</span>
          <div class="kpi-value">${esc(cursed.name)} <span class="mono val-neg">${fmtSigned(cursed.luck, 2, ' W')}</span></div>
          <span class="kpi-meta">#3 career PPG (${fmtDec(cursed.ppg)}), only ${cursed.regW} reg W</span>
        </article>
      </section>

      <section class="panel" aria-labelledby="power-rankings-heading">
        <div class="panel-header">
          <div>
            <h2 id="power-rankings-heading" class="panel-title">All-Time Power Rankings</h2>
            <p class="panel-sub">Click any column header to sort &middot; Click any manager to open their Franchise Dossier.</p>
          </div>
          <a href="#managers/${encodeURIComponent(topMgr.name)}" class="panel-link">Manager Profiles &rarr;</a>
        </div>

        <div class="table-wrap" role="region" aria-labelledby="power-rankings-heading" tabindex="0">
          <table class="data-table" data-sortable>
            <caption class="sr-only">All-time manager power rankings sorted by average finish</caption>
            <thead>
              <tr>
                <th scope="col" class="num">#</th>
                <th scope="col" class="sticky-col" data-sort-type="text" data-default-dir="asc">
                  <button type="button" class="sort-btn" data-label="Manager" aria-description="Sortable">Manager<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" aria-sort="ascending" data-sort-type="number" data-default-dir="asc">
                  <button type="button" class="sort-btn" data-label="Avg Finish" aria-description="Sortable">Avg Fin<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Std Dev Z-Score" aria-description="Sortable">Std Dev<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Titles" aria-description="Sortable">Titles<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Playoffs" aria-description="Sortable">Playoffs<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Regular Season Win %" aria-description="Sortable">Reg W&ndash;L (%)<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="All-Play Win %" aria-description="Sortable">All-Play %<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Schedule Luck" aria-description="Sortable">Luck (W)<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Avg PPG" aria-description="Sortable">Avg PPG<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Postseason Record" aria-description="Sortable">Post/TB<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Last Places" aria-description="Sortable">Lasts<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
              </tr>
            </thead>
            <tbody>${powerRows}</tbody>
          </table>
        </div>
      </section>

      <section class="panel" aria-labelledby="trophy-room-heading">
        <div class="panel-header">
          <div>
            <h2 id="trophy-room-heading" class="panel-title">Trophy Room &amp; Toilet Bowl Wall of Shame</h2>
            <p class="panel-sub">Every championship banner, draft city, and Toilet Bowl casualty from Newport (2018) to Tahoe (2026).</p>
          </div>
          <a href="#keepers" class="panel-link">Draft Boards &amp; Keepers &rarr;</a>
        </div>

        <div class="table-wrap" role="region" aria-labelledby="trophy-room-heading" tabindex="0">
          <table class="data-table">
            <caption class="sr-only">Annual championship winners, draft locations, and Toilet Bowl losers from 2018 to 2026</caption>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Year</th>
                <th scope="col">Draft City</th>
                <th scope="col">🏆 Champion</th>
                <th scope="col">2nd Place</th>
                <th scope="col">3rd Place</th>
                <th scope="col" class="num">Final Score</th>
                <th scope="col">🚽 Last Place</th>
                <th scope="col">Toilet Bowl Result</th>
              </tr>
            </thead>
            <tbody>${trophyRows}</tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

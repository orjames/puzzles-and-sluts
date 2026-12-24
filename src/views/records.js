import {
  esc,
  fmtDec,
  fmtPct,
  fmtSigned,
  luckClass,
  managerChip,
  stageBadge,
} from '../utils/format.js';

function renderScoreList(items, mode) {
  return items
    .map((r, idx) => {
      const scoreCls = mode === 'high' ? 'val-pos' : mode === 'low' ? 'val-neg' : mode === 'unlucky' ? 'gold-text' : 'accent-text';
      return `
        <li class="record-item">
          <span class="rec-rank mono">${idx + 1}</span>
          <div class="rec-main">
            <div class="rec-top">
              <strong class="rec-mgr">${esc(r.manager)}</strong>
              <span class="rec-meta mono">${r.year} Wk ${r.week} &middot; ${esc(r.stage)}</span>
            </div>
            <div class="rec-sub">vs ${esc(r.opp)} (${fmtDec(r.opp_score)}) &middot; <span class="${r.result === 'W' ? 'val-pos' : 'val-neg'}">${esc(r.result)}</span></div>
          </div>
          <span class="rec-score mono ${scoreCls}">${fmtDec(r.score)}</span>
        </li>
      `;
    })
    .join('');
}

function renderMarginList(items, mode) {
  return items
    .map((g, idx) => {
      const winScore = g.winner === g.team_a ? g.score_a : g.score_b;
      const loseScore = g.winner === g.team_a ? g.score_b : g.score_a;
      return `
        <li class="record-item">
          <span class="rec-rank mono">${idx + 1}</span>
          <div class="rec-main">
            <div class="rec-top">
              <strong class="rec-mgr">${esc(g.winner)} def. ${esc(g.loser)}</strong>
              <span class="rec-meta mono">${g.year} Wk ${g.week} &middot; ${esc(g.stage)}</span>
            </div>
            <div class="rec-sub mono">${fmtDec(winScore)} &ndash; ${fmtDec(loseScore)}</div>
          </div>
          <span class="rec-score mono ${mode === 'close' ? 'gold-text' : 'val-neg'}">${mode === 'close' ? '' : '+'}${fmtDec(g.margin)}</span>
        </li>
      `;
    })
    .join('');
}

function renderStreaks(items, isWin) {
  return items
    .slice(0, 6)
    .map(
      (s, idx) => `
      <li class="record-item">
        <span class="rec-rank mono">${idx + 1}</span>
        <div class="rec-main">
          <div class="rec-top"><strong class="rec-mgr">${esc(s.manager)}</strong></div>
          <div class="rec-sub mono">${esc(s.start)} &rarr; ${esc(s.end)}</div>
        </div>
        <span class="rec-score mono ${isWin ? 'val-pos' : 'val-neg'}">${s.length}${isWin ? 'W' : 'L'}</span>
      </li>
    `
    )
    .join('');
}

export function renderRecords(data) {
  const rec = data.records;
  const luckSorted = [...data.managers].sort((a, b) => b.luck - a.luck);
  const years = [...data.seasons].map((s) => s.year).sort((a, b) => b - a);
  const managers = data.managers.map((m) => m.name);
  const stages = ['Regular', 'Semifinal', 'Championship', '3rd Place', 'Toilet Bowl'];

  const luckRows = luckSorted
    .map(
      (m, idx) => `
      <tr>
        <td data-dynamic-rank data-value="${idx + 1}" class="num mono muted">${idx + 1}</td>
        <th scope="row" class="sticky-col" data-value="${esc(m.name)}">${managerChip(m, { compact: true })}</th>
        <td data-value="${m.regW}" class="num mono">${m.regW}&ndash;${m.regL}</td>
        <td data-value="${m.allPlayPct}" class="num mono">${Math.round(m.allPlayW)}&ndash;${Math.round(m.allPlayL)} <span class="sub-val">(${fmtPct(m.allPlayPct)})</span></td>
        <td data-value="${m.expW}" class="num mono">${fmtDec(m.expW)}</td>
        <td data-value="${m.luck}" class="num mono strong ${luckClass(m.luck)}">${fmtSigned(m.luck, 2)}</td>
        <td data-value="${m.ppg}" class="num mono">${fmtDec(m.ppg)}</td>
        <td data-value="${m.wkStdev}" class="num mono">${fmtDec(m.wkStdev)}</td>
      </tr>
    `
    )
    .join('');

  return `
    <div class="view-stack">
      <div class="page-intro">
        <div>
          <h1 class="page-title">Hall of Fame, Hall of Shame &amp; Full Archive</h1>
          <p class="page-sub">Every historic boom, bust, 0.02-point heartbreaker, streak, and all <strong>${data.games.length}</strong> official games searchable below.</p>
        </div>
      </div>

      <div class="two-col-grid">
        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">🔥 Top 10 Single-Week Highs</h2></div>
          <ol class="record-list">${renderScoreList(rec.top10_highs, 'high')}</ol>
        </section>

        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">💀 Top 10 Single-Week Duds</h2></div>
          <ol class="record-list">${renderScoreList(rec.top10_lows, 'low')}</ol>
        </section>

        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">💔 Top 10 Closest Heartbreakers</h2></div>
          <ol class="record-list">${renderMarginList(rec.top10_closest, 'close')}</ol>
        </section>

        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">💥 Top 10 Biggest Blowouts</h2></div>
          <ol class="record-list">${renderMarginList(rec.top10_blowouts, 'blowout')}</ol>
        </section>

        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">😩 Top 5 Unluckiest Losses</h2><p class="panel-sub">Highest losing scores in league history.</p></div>
          <ol class="record-list">${renderScoreList(rec.top5_unlucky_losses, 'unlucky')}</ol>
        </section>

        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">🍀 Top 5 Luckiest Wins</h2><p class="panel-sub">Lowest scores that still escaped with a W.</p></div>
          <ol class="record-list">${renderScoreList(rec.top5_lucky_wins, 'lucky')}</ol>
        </section>

        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">🚀 Longest Winning Streaks</h2><p class="panel-sub">Regular season streaks (carrying across seasons).</p></div>
          <ol class="record-list">${renderStreaks(rec.top_win_streaks, true)}</ol>
        </section>

        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">🧊 Longest Losing Streaks</h2><p class="panel-sub">Coldest regular-season skids on record.</p></div>
          <ol class="record-list">${renderStreaks(rec.top_loss_streaks, false)}</ol>
        </section>
      </div>

      <section class="panel" aria-labelledby="allplay-table-title">
        <div class="panel-header">
          <div>
            <h2 id="allplay-table-title" class="panel-title">All-Play Schedule Luck Leaderboard</h2>
            <p class="panel-sub">Every manager compared against all 9 other teams every regular-season week (2018&ndash;2026).</p>
          </div>
        </div>
        <div class="table-wrap" role="region" aria-labelledby="allplay-table-title" tabindex="0">
          <table class="data-table" data-sortable>
            <thead>
              <tr>
                <th scope="col" class="num">#</th>
                <th scope="col" class="sticky-col" data-sort-type="text" data-default-dir="asc">
                  <button type="button" class="sort-btn" data-label="Manager" aria-description="Sortable">Manager<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Actual Wins" aria-description="Sortable">Actual W&ndash;L<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="All-Play Record" aria-description="Sortable">All-Play W&ndash;L (%)<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Expected Wins" aria-description="Sortable">Expected W<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" aria-sort="descending" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Schedule Luck" aria-description="Sortable">Luck (+/- W)<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Avg PPG" aria-description="Sortable">Avg PPG<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
                <th scope="col" class="num" data-sort-type="number" data-default-dir="desc">
                  <button type="button" class="sort-btn" data-label="Weekly Volatility" aria-description="Sortable">Wk Std Dev<span class="sort-ind" aria-hidden="true"></span></button>
                </th>
              </tr>
            </thead>
            <tbody>${luckRows}</tbody>
          </table>
        </div>
      </section>

      <section class="panel" aria-labelledby="archive-title">
        <div class="panel-header">
          <div>
            <h2 id="archive-title" class="panel-title">Complete Matchup Archive (${data.games.length} Games)</h2>
            <p class="panel-sub" id="archive-count">Showing latest matchups. Filter by year, manager, stage, or search keyword.</p>
          </div>
        </div>

        <div class="filter-bar">
          <select id="arch-year" class="select-input" aria-label="Filter by season year">
            <option value="">All Years (2018–2026)</option>
            ${years.map((y) => `<option value="${y}">${y}</option>`).join('')}
          </select>
          <select id="arch-mgr" class="select-input" aria-label="Filter by manager">
            <option value="">All Managers</option>
            ${managers.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}
          </select>
          <select id="arch-stage" class="select-input" aria-label="Filter by game stage">
            <option value="">All Stages</option>
            ${stages.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
          </select>
          <input id="arch-search" type="search" class="text-input" placeholder="Search notes, manager, platform…" aria-label="Search matchups" />
          <button type="button" id="arch-reset" class="btn btn-ghost btn-sm">Reset</button>
        </div>

        <div class="table-wrap" role="region" aria-labelledby="archive-title" tabindex="0">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Wk</th>
                <th scope="col">Stage</th>
                <th scope="col">Matchup</th>
                <th scope="col" class="num">Score</th>
                <th scope="col">Winner</th>
                <th scope="col" class="num">Margin</th>
                <th scope="col">Platform</th>
              </tr>
            </thead>
            <tbody id="arch-tbody"></tbody>
          </table>
        </div>
        <div class="archive-footer">
          <button type="button" id="arch-more" class="btn btn-secondary btn-sm" hidden>Load More Games</button>
        </div>
      </section>
    </div>
  `;
}

export function mountRecords(root, data) {
  const yearSel = root.querySelector('#arch-year');
  const mgrSel = root.querySelector('#arch-mgr');
  const stageSel = root.querySelector('#arch-stage');
  const searchInp = root.querySelector('#arch-search');
  const resetBtn = root.querySelector('#arch-reset');
  const tbody = root.querySelector('#arch-tbody');
  const countEl = root.querySelector('#archive-count');
  const moreBtn = root.querySelector('#arch-more');

  const sortedAll = [...data.games].sort((a, b) => b.year - a.year || b.week - a.week);
  let limit = 40;

  const renderRows = () => {
    const y = yearSel.value;
    const m = mgrSel.value;
    const st = stageSel.value;
    const q = searchInp.value.trim().toLowerCase();

    const filtered = sortedAll.filter((g) => {
      if (y && String(g.year) !== y) return false;
      if (m && g.team_a !== m && g.team_b !== m) return false;
      if (st && g.stage !== st) return false;
      if (q) {
        const hay = `${g.year} wk ${g.week} ${g.stage} ${g.team_a} ${g.team_b} ${g.winner} ${g.platform} ${g.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const slice = filtered.slice(0, limit);
    countEl.textContent = `Showing ${slice.length} of ${filtered.length} matching games.`;

    tbody.innerHTML = slice.length
      ? slice
          .map((g) => {
            const aWin = g.winner === g.team_a;
            return `
              <tr>
                <td class="mono strong">${g.year}</td>
                <td class="mono">${g.week}</td>
                <td>${stageBadge(g.stage)}</td>
                <td>
                  <span class="${aWin ? 'strong' : 'muted'}">${esc(g.team_a)}</span>
                  <span class="muted"> vs </span>
                  <span class="${!aWin ? 'strong' : 'muted'}">${esc(g.team_b)}</span>
                </td>
                <td class="num mono">${fmtDec(g.score_a)} &ndash; ${fmtDec(g.score_b)}</td>
                <td class="strong">${esc(g.winner)}</td>
                <td class="num mono">${fmtDec(g.margin)}</td>
                <td class="muted">${esc(g.platform)}</td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="8" class="empty-cell">No games match your filters.</td></tr>`;

    if (filtered.length > limit) {
      moreBtn.hidden = false;
      moreBtn.textContent = `Show More (${filtered.length - limit} remaining)`;
    } else {
      moreBtn.hidden = true;
    }
  };

  [yearSel, mgrSel, stageSel].forEach((el) =>
    el.addEventListener('change', () => {
      limit = 40;
      renderRows();
    })
  );
  searchInp.addEventListener('input', () => {
    limit = 40;
    renderRows();
  });
  resetBtn.addEventListener('click', () => {
    yearSel.value = '';
    mgrSel.value = '';
    stageSel.value = '';
    searchInp.value = '';
    limit = 40;
    renderRows();
  });
  moreBtn.addEventListener('click', () => {
    limit += 80;
    renderRows();
  });

  renderRows();
}

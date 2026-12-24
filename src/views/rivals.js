import { esc, fmtDec, fmtPct, managerChip, stageBadge } from '../utils/format.js';

function buildRegularH2H(data) {
  const map = {};
  data.managers.forEach((m) => {
    map[m.name] = {};
    data.managers.forEach((o) => {
      map[m.name][o.name] = { w: 0, l: 0, pf: 0, pa: 0 };
    });
  });
  data.games.forEach((g) => {
    if (g.stage !== 'Regular') return;
    const aWon = g.winner === g.team_a;
    map[g.team_a][g.team_b].w += aWon ? 1 : 0;
    map[g.team_a][g.team_b].l += aWon ? 0 : 1;
    map[g.team_a][g.team_b].pf += g.score_a;
    map[g.team_a][g.team_b].pa += g.score_b;

    map[g.team_b][g.team_a].w += aWon ? 0 : 1;
    map[g.team_b][g.team_a].l += aWon ? 1 : 0;
    map[g.team_b][g.team_a].pf += g.score_b;
    map[g.team_b][g.team_a].pa += g.score_a;
  });
  return map;
}

function heatClass(w, l) {
  const total = w + l;
  if (total === 0) return 'heat-empty';
  const pct = w / total;
  if (pct >= 0.68) return 'heat-dom';
  if (pct >= 0.56) return 'heat-win';
  if (pct <= 0.32) return 'heat-crushed';
  if (pct <= 0.44) return 'heat-loss';
  return 'heat-even';
}

export function renderRivals(data, initialPair = null) {
  const names = data.managers.map((m) => m.name);
  const pairA = initialPair?.[0] && names.includes(initialPair[0]) ? initialPair[0] : 'Doub';
  const pairB =
    initialPair?.[1] && names.includes(initialPair[1]) && initialPair[1] !== pairA
      ? initialPair[1]
      : pairA === 'Owen'
      ? 'Doub'
      : 'Owen';

  const options = (sel) =>
    names
      .map((n) => `<option value="${esc(n)}" ${n === sel ? 'selected' : ''}>${esc(n)}</option>`)
      .join('');

  return `
    <div class="view-stack">
      <div class="page-intro">
        <div>
          <h1 class="page-title">Rivals Heatmap &amp; Head-to-Head Explorer</h1>
          <p class="page-sub">Read Row vs. Column. Click <strong>any cell</strong> in the 10&times;10 matrix to inspect every single game between those two managers.</p>
        </div>
      </div>

      <section class="panel" aria-labelledby="matrix-title">
        <div class="panel-header">
          <div>
            <h2 id="matrix-title" class="panel-title">10&times;10 All-Time Head-to-Head Matrix</h2>
            <p class="panel-sub" id="matrix-caption-sub">Showing All Official Games (693 matchups: Regular + Playoffs + Toilet Bowls).</p>
          </div>
          <div class="segmented-controls">
            <div class="seg-group" role="group" aria-label="Game stage filter">
              <button type="button" class="seg-btn is-active" data-h2h-scope="all">All Games</button>
              <button type="button" class="seg-btn" data-h2h-scope="regular">Regular Only</button>
              <button type="button" class="seg-btn" data-h2h-scope="post">Playoffs &amp; TB</button>
            </div>
            <div class="seg-group" role="group" aria-label="Cell metric format">
              <button type="button" class="seg-btn is-active" data-h2h-fmt="wl">W&ndash;L</button>
              <button type="button" class="seg-btn" data-h2h-fmt="pct">Win %</button>
            </div>
          </div>
        </div>

        <div class="table-wrap" role="region" aria-labelledby="matrix-title" tabindex="0">
          <table class="matrix-table" id="h2h-matrix-table"></table>
        </div>

        <div class="heat-legend" aria-hidden="true">
          <span>Dominated (&le;32%)</span>
          <span class="leg-swatch heat-crushed"></span>
          <span class="leg-swatch heat-loss"></span>
          <span class="leg-swatch heat-even"></span>
          <span class="leg-swatch heat-win"></span>
          <span class="leg-swatch heat-dom"></span>
          <span>Owns Matchup (&ge;68%)</span>
        </div>
      </section>

      <section class="panel" id="h2h-explorer-panel" aria-labelledby="explorer-title">
        <div class="panel-header">
          <div>
            <h2 id="explorer-title" class="panel-title">Head-to-Head Matchup Explorer</h2>
            <p class="panel-sub">Compare any two managers game-by-game across all 9 seasons.</p>
          </div>
          <div class="h2h-picker">
            <label class="sr-only" for="h2h-select-a">Manager A</label>
            <select id="h2h-select-a" class="select-input">${options(pairA)}</select>
            <span class="vs-pill">VS</span>
            <label class="sr-only" for="h2h-select-b">Manager B</label>
            <select id="h2h-select-b" class="select-input">${options(pairB)}</select>
            <button type="button" id="h2h-swap" class="btn btn-ghost btn-sm" title="Swap managers">&harr;</button>
          </div>
        </div>

        <div id="h2h-summary"></div>
        <div id="h2h-games-list"></div>
      </section>
    </div>
  `;
}

export function mountRivals(root, data, initialPair = null) {
  const mgrMap = new Map(data.managers.map((m) => [m.name, m]));
  const names = data.managers.map((m) => m.name);
  const h2hRegular = buildRegularH2H(data);

  let scope = 'all';
  let fmt = 'wl';
  const selA = root.querySelector('#h2h-select-a');
  const selB = root.querySelector('#h2h-select-b');
  let pairA = selA.value;
  let pairB = selB.value;

  const matrixTable = root.querySelector('#h2h-matrix-table');
  const captionSub = root.querySelector('#matrix-caption-sub');
  const summaryEl = root.querySelector('#h2h-summary');
  const gamesEl = root.querySelector('#h2h-games-list');

  const getMap = () => {
    if (scope === 'regular') return h2hRegular;
    if (scope === 'post') return data.h2hPost;
    return data.h2hAll;
  };

  const renderMatrix = () => {
    const map = getMap();
    const regCount = data.games.filter((g) => g.stage === 'Regular').length;
    const postCount = data.games.length - regCount;
    captionSub.textContent =
      scope === 'all'
        ? `Showing All Official Games (${data.games.length} matchups: Regular + Playoffs + Toilet Bowls).`
        : scope === 'regular'
        ? `Showing Regular Season Only (${regCount} matchups).`
        : `Showing Playoffs & Toilet Bowls Only (${postCount} high-stakes matchups).`;

    const thead = `
      <thead>
        <tr>
          <th scope="col" class="sticky-col corner-cell">Row vs Col</th>
          ${names.map((n) => `<th scope="col" class="col-hdr">${esc(n)}</th>`).join('')}
        </tr>
      </thead>
    `;
    const tbody = names
      .map((rowName) => {
        const cells = names
          .map((colName) => {
            if (rowName === colName) {
              return `<td class="matrix-diag">&mdash;</td>`;
            }
            const rec = map[rowName]?.[colName] || { w: 0, l: 0, pf: 0, pa: 0 };
            const total = rec.w + rec.l;
            const cls = heatClass(rec.w, rec.l);
            const isSelected =
              (rowName === pairA && colName === pairB) || (rowName === pairB && colName === pairA);
            const display =
              total === 0
                ? '—'
                : fmt === 'pct'
                ? `${Math.round((rec.w / total) * 100)}%`
                : `${rec.w}–${rec.l}`;

            return `
              <td class="matrix-cell ${cls} ${isSelected ? 'is-selected' : ''}">
                <button
                  type="button"
                  class="matrix-btn mono"
                  data-pair-a="${esc(rowName)}"
                  data-pair-b="${esc(colName)}"
                  aria-label="${esc(rowName)} vs ${esc(colName)}: ${rec.w} wins, ${rec.l} losses"
                >${display}</button>
              </td>
            `;
          })
          .join('');
        return `
          <tr>
            <th scope="row" class="sticky-col row-hdr">${esc(rowName)}</th>
            ${cells}
          </tr>
        `;
      })
      .join('');

    matrixTable.innerHTML = `<caption class="sr-only">10 by 10 head-to-head matrix</caption>${thead}<tbody>${tbody}</tbody>`;
  };

  const renderExplorer = () => {
    if (pairA === pairB) {
      summaryEl.innerHTML = `<p class="empty-note">Pick two different managers above to view their head-to-head history.</p>`;
      gamesEl.innerHTML = '';
      return;
    }

    const matchups = data.games
      .filter(
        (g) =>
          (g.team_a === pairA && g.team_b === pairB) ||
          (g.team_a === pairB && g.team_b === pairA)
      )
      .sort((a, b) => b.year - a.year || b.week - a.week);

    let aW = 0;
    let bW = 0;
    let aPF = 0;
    let bPF = 0;
    let postAW = 0;
    let postBW = 0;

    matchups.forEach((g) => {
      const aScore = g.team_a === pairA ? g.score_a : g.score_b;
      const bScore = g.team_a === pairA ? g.score_b : g.score_a;
      aPF += aScore;
      bPF += bScore;
      const aWon = g.winner === pairA;
      if (aWon) aW++;
      else bW++;
      if (g.stage !== 'Regular') {
        if (aWon) postAW++;
        else postBW++;
      }
    });

    const total = matchups.length;
    const pctA = total ? (aW / total) * 100 : 50;
    const mgrA = mgrMap.get(pairA);
    const mgrB = mgrMap.get(pairB);

    summaryEl.innerHTML = `
      <div class="h2h-banner">
        <div class="h2h-side">
          ${managerChip(mgrA)}
          <div class="h2h-big mono">${aW}</div>
          <div class="h2h-sub mono">${total ? fmtDec(aPF / total) : '—'} PPG &middot; ${fmtDec(aPF, 1)} total</div>
        </div>
        <div class="h2h-center">
          <div class="h2h-series-label">${total} Official Meetings</div>
          <div class="h2h-bar" role="presentation">
            <div class="h2h-bar-a" style="width:${pctA}%;background:${esc(mgrA.color)}"></div>
            <div class="h2h-bar-b" style="width:${100 - pctA}%;background:${esc(mgrB.color)}"></div>
          </div>
          <div class="h2h-meta-row mono">
            <span>${fmtPct(total ? aW / total : 0, 0)} vs ${fmtPct(total ? bW / total : 0, 0)}</span>
            <span>&middot;</span>
            <span>Postseason/TB: ${postAW}&ndash;${postBW}</span>
          </div>
        </div>
        <div class="h2h-side is-right">
          ${managerChip(mgrB)}
          <div class="h2h-big mono">${bW}</div>
          <div class="h2h-sub mono">${total ? fmtDec(bPF / total) : '—'} PPG &middot; ${fmtDec(bPF, 1)} total</div>
        </div>
      </div>
    `;

    const rows = matchups
      .map((g) => {
        const aScore = g.team_a === pairA ? g.score_a : g.score_b;
        const bScore = g.team_a === pairA ? g.score_b : g.score_a;
        const aWon = g.winner === pairA;
        return `
          <tr>
            <td class="mono strong">${g.year}</td>
            <td class="mono">Wk ${g.week}</td>
            <td>${stageBadge(g.stage)}</td>
            <td class="num mono ${aWon ? 'val-pos strong' : 'muted'}">${fmtDec(aScore)}</td>
            <td class="num mono ${!aWon ? 'val-pos strong' : 'muted'}">${fmtDec(bScore)}</td>
            <td class="strong">${esc(g.winner)}</td>
            <td class="num mono">${fmtDec(g.margin)}</td>
            <td class="muted small-cell">${esc(g.notes || g.platform)}</td>
          </tr>
        `;
      })
      .join('');

    gamesEl.innerHTML = `
      <div class="table-wrap" role="region" aria-label="Head-to-head game log between ${esc(pairA)} and ${esc(pairB)}" tabindex="0">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Week</th>
              <th scope="col">Stage</th>
              <th scope="col" class="num">${esc(pairA)}</th>
              <th scope="col" class="num">${esc(pairB)}</th>
              <th scope="col">Winner</th>
              <th scope="col" class="num">Margin</th>
              <th scope="col">Notes / Platform</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  };

  matrixTable.addEventListener('click', (e) => {
    const btn = e.target.closest('button.matrix-btn');
    if (!btn) return;
    pairA = btn.dataset.pairA;
    pairB = btn.dataset.pairB;
    selA.value = pairA;
    selB.value = pairB;
    renderMatrix();
    renderExplorer();
    root.querySelector('#h2h-explorer-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  root.querySelectorAll('[data-h2h-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      scope = btn.dataset.h2hScope;
      root.querySelectorAll('[data-h2h-scope]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderMatrix();
    });
  });

  root.querySelectorAll('[data-h2h-fmt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fmt = btn.dataset.h2hFmt;
      root.querySelectorAll('[data-h2h-fmt]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderMatrix();
    });
  });

  selA.addEventListener('change', () => {
    pairA = selA.value;
    renderMatrix();
    renderExplorer();
  });
  selB.addEventListener('change', () => {
    pairB = selB.value;
    renderMatrix();
    renderExplorer();
  });
  root.querySelector('#h2h-swap')?.addEventListener('click', () => {
    const tmp = pairA;
    pairA = pairB;
    pairB = tmp;
    selA.value = pairA;
    selB.value = pairB;
    renderMatrix();
    renderExplorer();
  });

  renderMatrix();
  renderExplorer();
  if (initialPair?.[0] && initialPair?.[1]) {
    setTimeout(() => {
      root.querySelector('#h2h-explorer-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }
}

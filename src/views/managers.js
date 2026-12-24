import { renderManagerPlacements } from '../charts/charts.js';
import {
  esc,
  finishPill,
  fmtDec,
  fmtPct,
  fmtSigned,
  initials,
  luckClass,
  zScoreClass,
} from '../utils/format.js';

export function renderManagers(data, selectedName = null) {
  const mgr =
    data.managers.find((m) => m.name.toLowerCase() === String(selectedName || '').toLowerCase()) ||
    data.managers[0];

  const selectorPills = data.managers
    .map((m) => {
      const active = m.name === mgr.name;
      const img = m.avatar
        ? `<img class="avatar-img" src="${esc(m.avatar)}" alt="" width="24" height="24" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'" /><span class="avatar-fallback" style="display:none;background:${esc(m.color)}">${esc(initials(m.name))}</span>`
        : `<span class="avatar-fallback" style="background:${esc(m.color)}">${esc(initials(m.name))}</span>`;
      return `
        <a
          href="#managers/${encodeURIComponent(m.name)}"
          class="mgr-tab-pill ${active ? 'is-active' : ''}"
          ${active ? 'aria-current="true"' : ''}
          style="--mgr-color:${esc(m.color)}"
        >
          <span class="avatar-wrap is-compact">${img}</span>
          <span>${esc(m.name)}</span>
        </a>
      `;
    })
    .join('');

  const seasonRows = [...data.seasons]
    .sort((a, b) => b.year - a.year)
    .map((s) => {
      const t = s.teams.find((x) => x.manager === mgr.name);
      if (!t) return '';
      return `
        <tr>
          <th scope="row" class="sticky-col mono strong">${s.year}</th>
          <td><span class="city-tag">${esc(s.location)}</span></td>
          <td class="strong">${esc(t.teamName)}</td>
          <td class="num mono">${t.w}&ndash;${t.l}</td>
          <td class="num mono">${fmtDec(t.pf)}</td>
          <td class="num mono">${fmtDec(t.ppg)}</td>
          <td class="num mono">${fmtPct(t.apPct)}</td>
          <td class="num mono ${luckClass(t.luck)}">${fmtSigned(t.luck, 2)}</td>
          <td class="num">${finishPill(t.finish)}</td>
          <td class="muted small-cell">${esc(t.notes || s.platform)}</td>
        </tr>
      `;
    })
    .join('');

  const keeperCards = [...data.keepers]
    .sort((a, b) => b.year - a.year)
    .map((k) => {
      const pick = k.picks?.[mgr.name] || '—';
      const isRepeat = pick.includes('[XX]');
      return `
        <div class="keeper-mini-card">
          <span class="mono keeper-yr">${k.year}</span>
          <span class="keeper-player">${esc(pick.replace('[XX]', '').trim())}</span>
          ${isRepeat ? '<span class="repeat-tag" title="Multi-year repeat keeper">2nd Yr</span>' : ''}
        </div>
      `;
    })
    .join('');

  const heroAvatar = mgr.avatar
    ? `<img class="hero-avatar-img" src="${esc(mgr.avatar)}" alt="${esc(mgr.name)} avatar" width="68" height="68" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'" /><span class="hero-avatar-fallback" style="display:none;background:${esc(mgr.color)}">${esc(initials(mgr.name))}</span>`
    : `<span class="hero-avatar-fallback" style="background:${esc(mgr.color)}">${esc(initials(mgr.name))}</span>`;

  return `
    <div class="view-stack">
      <div class="page-intro">
        <div>
          <h1 class="page-title">Franchise Dossiers</h1>
          <p class="page-sub">Select any manager to inspect their full 9-year résumé, finish distribution, rivalries, and keeper lineage.</p>
        </div>
      </div>

      <nav class="mgr-selector-bar" aria-label="Select manager">${selectorPills}</nav>

      <section class="dossier-hero" style="--mgr-color:${esc(mgr.color)}">
        <div class="dossier-identity">
          <div class="hero-avatar-wrap">${heroAvatar}</div>
          <div>
            <div class="dossier-name-row">
              <h2 class="dossier-name">${esc(mgr.name)}</h2>
              <span class="handle-pill mono">${esc(mgr.handle)}</span>
            </div>
            <div class="dossier-team">2026 Squad: <strong>${esc(mgr.team2026)}</strong> &middot; ${mgr.distFromSac} mi from Sacramento</div>
            <div class="dossier-badges">
              <span class="d-badge is-gold">🏆 ${mgr.titles} Title${mgr.titles === 1 ? '' : 's'}</span>
              <span class="d-badge is-emerald">Playoffs: ${mgr.playoffs}/9</span>
              <span class="d-badge">Podiums: ${mgr.titles + mgr.second + mgr.third}</span>
              <span class="d-badge ${mgr.lastPlaces > 0 ? 'is-crimson' : ''}">🚽 Last Places: ${mgr.lastPlaces}</span>
            </div>
          </div>
        </div>

        <div class="dossier-rivals">
          ${
            mgr.victim
              ? `<a href="#rivals/${encodeURIComponent(mgr.name)}/${encodeURIComponent(mgr.victim.name)}" class="rival-callout is-victim">
                  <span class="rc-label">Favorite Victim</span>
                  <span class="rc-name">${esc(mgr.victim.name)}</span>
                  <span class="rc-rec mono val-pos">${mgr.victim.w}&ndash;${mgr.victim.l} &rarr;</span>
                </a>`
              : ''
          }
          ${
            mgr.nemesis
              ? `<a href="#rivals/${encodeURIComponent(mgr.name)}/${encodeURIComponent(mgr.nemesis.name)}" class="rival-callout is-nemesis">
                  <span class="rc-label">Biggest Nemesis</span>
                  <span class="rc-name">${esc(mgr.nemesis.name)}</span>
                  <span class="rc-rec mono val-neg">${mgr.nemesis.w}&ndash;${mgr.nemesis.l} &rarr;</span>
                </a>`
              : ''
          }
        </div>
      </section>

      <section class="kpi-grid" aria-label="${esc(mgr.name)} Career Metrics">
        <article class="kpi-card">
          <span class="kpi-label">Avg Finish &amp; Std Dev</span>
          <div class="kpi-value mono">${fmtDec(mgr.avgFinish)} <span class="${zScoreClass(mgr.zScore)}">${fmtSigned(mgr.zScore, 2, 'σ')}</span></div>
          <span class="kpi-meta">${mgr.seasonsFinished} completed seasons tracked</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Regular Season</span>
          <div class="kpi-value mono">${mgr.regW}&ndash;${mgr.regL} <span class="accent-text">${fmtPct(mgr.regWinPct)}</span></div>
          <span class="kpi-meta">Overall H2H: ${mgr.overallH2HW}&ndash;${mgr.overallH2HL} (Post/TB: ${mgr.postW}&ndash;${mgr.postL})</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">All-Play &amp; Luck</span>
          <div class="kpi-value mono">${fmtPct(mgr.allPlayPct)} <span class="${luckClass(mgr.luck)}">${fmtSigned(mgr.luck, 2, ' W')}</span></div>
          <span class="kpi-meta">${Math.round(mgr.allPlayW)}&ndash;${Math.round(mgr.allPlayL)} All-Play (Exp ${fmtDec(mgr.expW)} W)</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Scoring Profile</span>
          <div class="kpi-value mono">${fmtDec(mgr.ppg)} <span class="sub-val">PPG</span></div>
          <span class="kpi-meta">High ${fmtDec(mgr.highWk)} &middot; Low ${fmtDec(mgr.lowWk)} &middot; &sigma; ${fmtDec(mgr.wkStdev)}</span>
        </article>
      </section>

      <div class="two-col-grid">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Placement Distribution (1st&ndash;10th)</h3>
              <p class="panel-sub">Gold = Champ &middot; Green = Playoffs &middot; Red = Toilet Bowl (#9/#10).</p>
            </div>
          </div>
          <div class="chart-box chart-short">
            <canvas id="chart-mgr-placements" role="img" aria-label="Bar chart of ${esc(mgr.name)} season finishes from 1st to 10th"></canvas>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Keeper Lineage (2019&ndash;2026)</h3>
              <p class="panel-sub">Every franchise keeper selection by ${esc(mgr.name)}.</p>
            </div>
          </div>
          <div class="keeper-mini-grid">${keeperCards}</div>
        </section>
      </div>

      <section class="panel" aria-labelledby="mgr-seasons-title">
        <div class="panel-header">
          <div>
            <h3 id="mgr-seasons-title" class="panel-title">Season-by-Season Log (2018&ndash;2026)</h3>
          </div>
        </div>
        <div class="table-wrap" role="region" aria-labelledby="mgr-seasons-title" tabindex="0">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Year</th>
                <th scope="col">Draft City</th>
                <th scope="col">Team Name</th>
                <th scope="col" class="num">W&ndash;L</th>
                <th scope="col" class="num">PF</th>
                <th scope="col" class="num">PPG</th>
                <th scope="col" class="num">All-Play</th>
                <th scope="col" class="num">Luck</th>
                <th scope="col" class="num">Finish</th>
                <th scope="col">Postseason / Notes</th>
              </tr>
            </thead>
            <tbody>${seasonRows}</tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

export function mountManagers(root, data, selectedName = null) {
  const mgr =
    data.managers.find((m) => m.name.toLowerCase() === String(selectedName || '').toLowerCase()) ||
    data.managers[0];
  const canvas = root.querySelector('#chart-mgr-placements');
  if (canvas) renderManagerPlacements(canvas, mgr);
}

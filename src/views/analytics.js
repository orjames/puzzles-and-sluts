import {
  computeDistanceRegression,
  renderBellCurve,
  renderBumpChart,
  renderDistanceChart,
  renderLuckChart,
  renderScoringEras,
  renderSkillQuadrant,
} from '../charts/charts.js';
import { esc } from '../utils/format.js';

export function renderAnalytics(data) {
  const reg = computeDistanceRegression(data.managers);
  const bumpPills = data.managers
    .map(
      (m) => `
      <button type="button" class="filter-pill" data-bump-mgr="${esc(m.name)}" aria-pressed="false" style="--pill-dot:${esc(m.color)}">
        <span class="pill-dot" aria-hidden="true"></span>${esc(m.name)}
      </button>
    `
    )
    .join('');

  return `
    <div class="view-stack">
      <div class="page-intro">
        <div>
          <h1 class="page-title">Analytics &amp; Interactive Charts</h1>
          <p class="page-sub">Hover any point or bar for full breakdowns. All six visualizations adapt live to Dark &amp; Light themes.</p>
        </div>
      </div>

      <section class="panel" aria-labelledby="chart-bell-title">
        <div class="panel-header">
          <div>
            <h2 id="chart-bell-title" class="panel-title">Normal Distribution of All-Time Average Finish (&sigma;)</h2>
            <p class="panel-sub">League Mean: <strong class="mono">${data.meta.leagueAvgFinish.toFixed(2)}</strong> &middot; Std Dev (&sigma;): <strong class="mono">${data.meta.leagueSdFinish.toFixed(2)}</strong> &middot; Positive &sigma; = consistently better than league average.</p>
          </div>
          <span class="stat-pill">Shaded Band = &plusmn;1&sigma; Core</span>
        </div>
        <div class="chart-box chart-tall">
          <canvas id="chart-bell" role="img" aria-label="Normal distribution bell curve plotting all 10 managers by standard deviation of average finish"></canvas>
        </div>
      </section>

      <div class="two-col-grid">
        <section class="panel" aria-labelledby="chart-skill-title">
          <div class="panel-header">
            <div>
              <h2 id="chart-skill-title" class="panel-title">Skill vs. Results Quadrant</h2>
              <p class="panel-sub">Career Avg PPG vs. Avg Finish (best finishes at top-right).</p>
            </div>
          </div>
          <div class="chart-box chart-med">
            <canvas id="chart-skill" role="img" aria-label="Scatter chart comparing career average points per game to average finish"></canvas>
          </div>
        </section>

        <section class="panel" aria-labelledby="chart-luck-title">
          <div class="panel-header">
            <div>
              <h2 id="chart-luck-title" class="panel-title">All-Play Schedule Luck (2018&ndash;2026)</h2>
              <p class="panel-sub">Actual Regular-Season Wins minus All-Play Expected Wins.</p>
            </div>
          </div>
          <div class="chart-box chart-med">
            <canvas id="chart-luck" role="img" aria-label="Horizontal diverging bar chart showing schedule luck in wins above or below expectation"></canvas>
          </div>
        </section>
      </div>

      <section class="panel" aria-labelledby="chart-bump-title">
        <div class="panel-header">
          <div>
            <h2 id="chart-bump-title" class="panel-title">Season-by-Season Finish Trajectory (Bump Chart)</h2>
            <p class="panel-sub">Click one or more manager pills below to spotlight their 9-year career path from 1st down to 10th.</p>
          </div>
          <button type="button" id="bump-reset" class="btn btn-ghost btn-sm" hidden>Show All 10</button>
        </div>
        <div class="pill-bar" role="group" aria-label="Filter managers on bump chart">
          ${bumpPills}
        </div>
        <div class="chart-box chart-tall">
          <canvas id="chart-bump" role="img" aria-label="Line bump chart tracking every manager finish from 2018 through 2026"></canvas>
        </div>
      </section>

      <div class="two-col-grid">
        <section class="panel" aria-labelledby="chart-eras-title">
          <div class="panel-header">
            <div>
              <h2 id="chart-eras-title" class="panel-title">League Scoring Eras (2018&ndash;2026)</h2>
              <p class="panel-sub">Annual Season High Week, League Average PPG, and Season Low Week.</p>
            </div>
          </div>
          <div class="chart-box chart-med">
            <canvas id="chart-eras" role="img" aria-label="Multi-line chart showing league scoring high, average, and low points per week by season"></canvas>
          </div>
        </section>

        <section class="panel" aria-labelledby="chart-dist-title">
          <div class="panel-header">
            <div>
              <h2 id="chart-dist-title" class="panel-title">Avg Finish vs. Distance from Sacramento</h2>
              <p class="panel-sub">The official Sacramento Proximity Theory &mdash; does leaving Sac boost fantasy luck?</p>
            </div>
            <span class="stat-pill mono">r = ${reg.r.toFixed(2)} &middot; R&sup2; = ${(reg.r2 * 100).toFixed(1)}%</span>
          </div>
          <div class="chart-box chart-med">
            <canvas id="chart-dist" role="img" aria-label="Scatter chart with trendline comparing distance from Sacramento to average finish"></canvas>
          </div>
        </section>
      </div>
    </div>
  `;
}

export function mountAnalytics(root, data) {
  const bell = root.querySelector('#chart-bell');
  const skill = root.querySelector('#chart-skill');
  const luck = root.querySelector('#chart-luck');
  const bump = root.querySelector('#chart-bump');
  const eras = root.querySelector('#chart-eras');
  const dist = root.querySelector('#chart-dist');

  if (bell) renderBellCurve(bell, data);
  if (skill) renderSkillQuadrant(skill, data);
  if (luck) renderLuckChart(luck, data);
  if (eras) renderScoringEras(eras, data);
  if (dist) renderDistanceChart(dist, data);

  const selected = new Set();
  let bumpChart = bump ? renderBumpChart(bump, data, selected) : null;
  const resetBtn = root.querySelector('#bump-reset');
  const pills = root.querySelectorAll('[data-bump-mgr]');

  const redrawBump = () => {
    if (bumpChart) bumpChart.destroy();
    if (bump) bumpChart = renderBumpChart(bump, data, selected);
    if (resetBtn) resetBtn.hidden = selected.size === 0;
  };

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const name = pill.dataset.bumpMgr;
      if (selected.has(name)) {
        selected.delete(name);
        pill.setAttribute('aria-pressed', 'false');
        pill.classList.remove('is-active');
      } else {
        selected.add(name);
        pill.setAttribute('aria-pressed', 'true');
        pill.classList.add('is-active');
      }
      redrawBump();
    });
  });

  resetBtn?.addEventListener('click', () => {
    selected.clear();
    pills.forEach((p) => {
      p.setAttribute('aria-pressed', 'false');
      p.classList.remove('is-active');
    });
    redrawBump();
  });
}

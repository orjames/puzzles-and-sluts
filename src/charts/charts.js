import Chart from 'chart.js/auto';
import { fmtOrd } from '../utils/format.js';

let activeCharts = [];

export function destroyCharts() {
  activeCharts.forEach((c) => {
    try {
      c.destroy();
    } catch {
      // ignore
    }
  });
  activeCharts = [];
}

function register(chart) {
  activeCharts.push(chart);
  return chart;
}

export function isLightTheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  return meta?.getAttribute('content') === 'light';
}

function getPalette() {
  const light = isLightTheme();
  return {
    light,
    text: light ? '#0f172a' : '#f1f5f9',
    muted: light ? '#475569' : '#94a3b8',
    grid: light ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)',
    gridStrong: light ? 'rgba(15, 23, 42, 0.22)' : 'rgba(148, 163, 184, 0.30)',
    tooltipBg: light ? 'rgba(15, 23, 42, 0.95)' : 'rgba(9, 13, 20, 0.96)',
    tooltipBorder: light ? 'rgba(15, 23, 42, 0.15)' : 'rgba(148, 163, 184, 0.24)',
    emerald: light ? '#15803d' : '#10b981',
    emeraldFill: light ? 'rgba(21, 128, 61, 0.14)' : 'rgba(16, 185, 129, 0.16)',
    gold: light ? '#b45309' : '#f59e0b',
    crimson: light ? '#dc2626' : '#ef4444',
    bandFill: light ? 'rgba(21, 128, 61, 0.07)' : 'rgba(16, 185, 129, 0.08)',
    labelBg: light ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.88)',
    halo: light ? '#ffffff' : '#0b0f17',
  };
}

function normalPdf(z) {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

function commonTooltip(pal) {
  return {
    backgroundColor: pal.tooltipBg,
    titleColor: '#f8fafc',
    bodyColor: '#e2e8f0',
    borderColor: pal.tooltipBorder,
    borderWidth: 1,
    padding: 11,
    cornerRadius: 10,
    titleFont: { family: "'Space Grotesk', sans-serif", size: 13, weight: '700' },
    bodyFont: { family: "'JetBrains Mono', monospace", size: 11.5 },
    displayColors: true,
    boxPadding: 5,
  };
}

function drawPillLabel(ctx, text, x, y, color, pal, align = 'center') {
  ctx.save();
  ctx.font = "600 10.5px 'Inter', sans-serif";
  const w = ctx.measureText(text).width + 10;
  const h = 18;
  let rx = x - w / 2;
  if (align === 'left') rx = x;
  else if (align === 'right') rx = x - w;
  const ry = y - h / 2;

  ctx.fillStyle = pal.labelBg;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(rx, ry, w, h, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rx + w / 2, y + 0.5);
  ctx.restore();
}

/**
 * 1. Normal Distribution Bell Curve (Std Dev σ)
 */
export function renderBellCurve(canvas, data) {
  const pal = getPalette();
  const curvePts = [];
  for (let i = 0; i <= 140; i++) {
    const z = -2.6 + (5.2 * i) / 140;
    curvePts.push({ x: Number(z.toFixed(3)), y: normalPdf(z) });
  }

  const mgrPts = data.managers.map((m) => ({
    x: m.zScore,
    y: normalPdf(m.zScore),
    manager: m,
  }));

  const bellOverlay = {
    id: 'bellOverlay',
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      if (!chartArea) return;
      const x1 = scales.x.getPixelForValue(-1);
      const x2 = scales.x.getPixelForValue(1);
      ctx.save();
      ctx.fillStyle = pal.bandFill;
      ctx.fillRect(x1, chartArea.top, x2 - x1, chartArea.bottom - chartArea.top);

      [-2, -1, 0, 1, 2].forEach((z) => {
        const px = scales.x.getPixelForValue(z);
        ctx.beginPath();
        ctx.setLineDash(z === 0 ? [5, 4] : [2, 4]);
        ctx.strokeStyle = z === 0 ? pal.gridStrong : pal.grid;
        ctx.lineWidth = z === 0 ? 1.5 : 1;
        ctx.moveTo(px, chartArea.top);
        ctx.lineTo(px, chartArea.bottom);
        ctx.stroke();
      });
      ctx.restore();
    },
    afterDatasetsDraw(chart) {
      const { ctx, chartArea } = chart;
      const meta = chart.getDatasetMeta(1);
      if (!meta?.data?.length) return;

      // Sort by x pixel so we can stagger labels cleanly with zero collisions
      const items = meta.data
        .map((el, idx) => ({
          el,
          m: mgrPts[idx].manager,
          px: el.x,
          py: el.y,
        }))
        .sort((a, b) => a.px - b.px);

      const placed = [];
      items.forEach((item) => {
        let ly = item.py - 22;
        const estW = item.m.name.length * 6.5 + 14;
        // Try shifting up/down until clear of already placed pills
        let attempts = 0;
        while (attempts < 8) {
          const hit = placed.some(
            (p) => Math.abs(p.x - item.px) < (p.w + estW) / 2 + 3 && Math.abs(p.y - ly) < 21
          );
          if (!hit && ly > chartArea.top + 11) break;
          ly -= 21;
          if (ly < chartArea.top + 11) {
            // Try below point if top is crowded
            ly = item.py + 22 + (attempts % 3) * 21;
          }
          attempts++;
        }
        ly = Math.max(chartArea.top + 11, Math.min(chartArea.bottom - 11, ly));
        const clampedX = Math.max(
          chartArea.left + estW / 2 + 2,
          Math.min(chartArea.right - estW / 2 - 2, item.px)
        );

        // Connector tick
        ctx.save();
        ctx.strokeStyle = item.m.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(item.px, item.py);
        ctx.lineTo(clampedX, ly > item.py ? ly - 9 : ly + 9);
        ctx.stroke();
        ctx.restore();

        drawPillLabel(ctx, item.m.name, clampedX, ly, item.m.color, pal);
        placed.push({ x: clampedX, y: ly, w: estW });
      });
    },
  };

  return register(
    new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Normal Curve',
            data: curvePts,
            showLine: true,
            pointRadius: 0,
            pointHitRadius: 0,
            borderColor: pal.emerald,
            borderWidth: 2.2,
            backgroundColor: pal.emeraldFill,
            fill: 'origin',
            tension: 0.35,
            order: 2,
          },
          {
            label: 'Managers',
            data: mgrPts,
            showLine: false,
            pointRadius: 7,
            pointHoverRadius: 9.5,
            pointBackgroundColor: mgrPts.map((p) => p.manager.color),
            pointBorderColor: pal.halo,
            pointBorderWidth: 2.2,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 26, right: 16, left: 8, bottom: 4 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltip(pal),
            filter: (item) => item.datasetIndex === 1,
            callbacks: {
              title: (items) => {
                const m = items[0]?.raw?.manager;
                return m ? `${m.name} (${m.handle})` : '';
              },
              label: (ctx) => {
                const m = ctx.raw.manager;
                const sign = m.zScore >= 0 ? '+' : '';
                return [
                  `Avg Finish: ${m.avgFinish.toFixed(2)} (${sign}${m.zScore.toFixed(2)}σ)`,
                  `Reg Record: ${m.regW}-${m.regL} (${(m.regWinPct * 100).toFixed(1)}%)`,
                  `Titles: ${m.titles} · Playoffs: ${m.playoffs}/9 · PPG: ${m.ppg.toFixed(2)}`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            min: -2.4,
            max: 2.4,
            grid: { display: false },
            border: { color: pal.gridStrong },
            ticks: {
              stepSize: 1,
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => (v === 0 ? '0σ (Avg)' : `${v > 0 ? '+' : ''}${v}σ`),
            },
            title: {
              display: true,
              text: '← Below League Avg · Standard Deviations (Higher = Better Finish) · Above League Avg →',
              color: pal.muted,
              font: { family: "'Inter', sans-serif", size: 11, weight: '500' },
            },
          },
          y: {
            min: 0,
            max: 0.5,
            display: false,
          },
        },
      },
      plugins: [bellOverlay],
    })
  );
}

/**
 * 2. Skill vs Results Quadrant (Avg PPG vs Inverted Avg Finish)
 */
export function renderSkillQuadrant(canvas, data) {
  const pal = getPalette();
  const avgPpg =
    data.managers.reduce((s, m) => s + m.ppg, 0) / data.managers.length;
  const avgFin = data.meta.leagueAvgFinish;

  const pts = data.managers.map((m) => ({
    x: m.ppg,
    y: m.avgFinish,
    manager: m,
  }));

  const quadrantPlugin = {
    id: 'quadrantPlugin',
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      if (!chartArea) return;
      const cx = scales.x.getPixelForValue(avgPpg);
      const cy = scales.y.getPixelForValue(avgFin);

      ctx.save();
      // Subtle dominant top-right tint
      ctx.fillStyle = pal.bandFill;
      ctx.fillRect(cx, chartArea.top, chartArea.right - cx, cy - chartArea.top);

      // Crosshairs
      ctx.strokeStyle = pal.gridStrong;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, chartArea.top);
      ctx.lineTo(cx, chartArea.bottom);
      ctx.moveTo(chartArea.left, cy);
      ctx.lineTo(chartArea.right, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Corner labels
      ctx.font = "700 9.5px 'Space Grotesk', sans-serif";
      ctx.fillStyle = pal.muted;
      ctx.globalAlpha = 0.72;
      ctx.textAlign = 'right';
      ctx.fillText('DOMINANT', chartArea.right - 8, chartArea.top + 14);
      ctx.fillText('CURSED SCORER', chartArea.right - 8, chartArea.bottom - 8);
      ctx.textAlign = 'left';
      ctx.fillText('CLUTCH / LUCKY', chartArea.left + 8, chartArea.top + 14);
      ctx.fillText('REBUILD ZONE', chartArea.left + 8, chartArea.bottom - 8);
      ctx.restore();
    },
    afterDatasetsDraw(chart) {
      const { ctx, chartArea } = chart;
      const meta = chart.getDatasetMeta(0);
      if (!meta?.data?.length) return;
      const placed = [];
      meta.data.forEach((el, idx) => {
        const m = pts[idx].manager;
        const estW = m.name.length * 6.5 + 14;
        let lx = el.x;
        let ly = el.y - 18;
        if (ly < chartArea.top + 28) ly = el.y + 18;
        // Avoid overlap with already placed labels
        for (let i = 0; i < 4; i++) {
          const hit = placed.some(
            (p) => Math.abs(p.x - lx) < (p.w + estW) / 2 + 2 && Math.abs(p.y - ly) < 19
          );
          if (!hit) break;
          ly = i % 2 === 0 ? el.y + 18 : el.y - 34;
        }
        lx = Math.max(chartArea.left + estW / 2 + 2, Math.min(chartArea.right - estW / 2 - 2, lx));
        drawPillLabel(ctx, m.name, lx, ly, m.color, pal);
        placed.push({ x: lx, y: ly, w: estW });
      });
    },
  };

  return register(
    new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Managers',
            data: pts,
            pointRadius: 7.5,
            pointHoverRadius: 10,
            pointBackgroundColor: pts.map((p) => p.manager.color),
            pointBorderColor: pal.halo,
            pointBorderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 12, right: 16, left: 6, bottom: 4 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltip(pal),
            callbacks: {
              title: (items) => items[0]?.raw?.manager?.name || '',
              label: (ctx) => {
                const m = ctx.raw.manager;
                return [
                  `Avg PPG: ${m.ppg.toFixed(2)}`,
                  `Avg Finish: ${m.avgFinish.toFixed(2)}`,
                  `All-Play Win %: ${(m.allPlayPct * 100).toFixed(1)}%`,
                  `Schedule Luck: ${m.luck >= 0 ? '+' : ''}${m.luck.toFixed(2)} W`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            min: 106,
            max: 118.5,
            grid: { color: pal.grid },
            ticks: {
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
            },
            title: {
              display: true,
              text: 'Career Average Points Per Game (PPG) →',
              color: pal.muted,
              font: { family: "'Inter', sans-serif", size: 11, weight: '500' },
            },
          },
          y: {
            reverse: true,
            min: 3.9,
            max: 6.9,
            grid: { color: pal.grid },
            ticks: {
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => Number(v).toFixed(1),
            },
            title: {
              display: true,
              text: 'Average Finish (Lower = Better ↑)',
              color: pal.muted,
              font: { family: "'Inter', sans-serif", size: 11, weight: '500' },
            },
          },
        },
      },
      plugins: [quadrantPlugin],
    })
  );
}

/**
 * 3. Schedule Luck Diverging Bar (Actual Wins - All-Play Expected Wins)
 */
export function renderLuckChart(canvas, data) {
  const pal = getPalette();
  const sorted = [...data.managers].sort((a, b) => b.luck - a.luck);

  return register(
    new Chart(canvas, {
      type: 'bar',
      data: {
        labels: sorted.map((m) => m.name),
        datasets: [
          {
            label: 'Schedule Luck (Wins)',
            data: sorted.map((m) => m.luck),
            backgroundColor: sorted.map((m) =>
              m.luck >= 0
                ? pal.light
                  ? 'rgba(21, 128, 61, 0.85)'
                  : 'rgba(16, 185, 129, 0.85)'
                : pal.light
                ? 'rgba(220, 38, 38, 0.82)'
                : 'rgba(239, 68, 68, 0.85)'
            ),
            borderRadius: 6,
            barThickness: 20,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltip(pal),
            callbacks: {
              label: (ctx) => {
                const m = sorted[ctx.dataIndex];
                const sign = m.luck >= 0 ? '+' : '';
                return [
                  `Schedule Luck: ${sign}${m.luck.toFixed(2)} Wins`,
                  `Actual Reg Wins: ${m.regW} · Expected: ${m.expW.toFixed(2)}`,
                  `All-Play Record: ${Math.round(m.allPlayW)}-${Math.round(m.allPlayL)} (${(m.allPlayPct * 100).toFixed(1)}%)`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            min: -6.5,
            max: 6.5,
            grid: {
              color: (ctx) => (ctx.tick?.value === 0 ? pal.gridStrong : pal.grid),
              lineWidth: (ctx) => (ctx.tick?.value === 0 ? 1.8 : 1),
            },
            ticks: {
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => `${v > 0 ? '+' : ''}${v} W`,
            },
            title: {
              display: true,
              text: '← Unlucky / Cursed Schedule · Wins Above All-Play Expected · Lucky Schedule →',
              color: pal.muted,
              font: { family: "'Inter', sans-serif", size: 11 },
            },
          },
          y: {
            grid: { display: false },
            ticks: {
              color: pal.text,
              font: { family: "'Inter', sans-serif", size: 12, weight: '600' },
            },
          },
        },
      },
    })
  );
}

/**
 * 4. Season-by-Season Finish Trajectory Bump Chart (2018 -> 2026)
 */
export function renderBumpChart(canvas, data, highlighted = new Set()) {
  const pal = getPalette();
  const years = data.seasons.map((s) => String(s.year));
  const hasFilter = highlighted.size > 0;

  const datasets = data.managers.map((m) => {
    const active = !hasFilter || highlighted.has(m.name);
    return {
      label: m.name,
      data: years.map((y) => m.finishesByYear[y] ?? null),
      borderColor: active ? m.color : pal.light ? 'rgba(100,116,139,0.2)' : 'rgba(148,163,184,0.16)',
      backgroundColor: active ? m.color : 'transparent',
      borderWidth: active ? (hasFilter ? 3.8 : 2.4) : 1.3,
      pointRadius: active ? (hasFilter ? 6 : 4.2) : 2,
      pointHoverRadius: active ? 8 : 4,
      pointBorderColor: pal.halo,
      pointBorderWidth: active ? 1.8 : 0,
      tension: 0.25,
      spanGaps: false,
      order: active ? 1 : 5,
    };
  });

  return register(
    new Chart(canvas, {
      type: 'line',
      data: { labels: years, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltip(pal),
            callbacks: {
              title: (items) => `${items[0]?.label} Season`,
              label: (ctx) =>
                ctx.raw === null ? `${ctx.dataset.label}: Pending (Wk 16)` : `${ctx.dataset.label}: ${fmtOrd(ctx.raw)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { color: pal.grid },
            ticks: {
              color: pal.text,
              font: { family: "'JetBrains Mono', monospace", size: 11.5, weight: '600' },
            },
          },
          y: {
            reverse: true,
            min: 0.6,
            max: 10.4,
            grid: { color: pal.grid },
            ticks: {
              stepSize: 1,
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => (Number.isInteger(v) && v >= 1 && v <= 10 ? fmtOrd(v) : ''),
            },
          },
        },
      },
    })
  );
}

/**
 * 5. League Scoring Eras (2018-2026 High, Avg PPG, Low)
 */
export function renderScoringEras(canvas, data) {
  const pal = getPalette();
  const years = data.seasons.map((s) => String(s.year));
  const highs = data.seasons.map((s) => Math.max(...s.teams.map((t) => t.highWk)));
  const avgs = data.seasons.map((s) =>
    Number((s.teams.reduce((acc, t) => acc + t.ppg, 0) / s.teams.length).toFixed(2))
  );
  const lows = data.seasons.map((s) => Math.min(...s.teams.map((t) => t.lowWk)));

  return register(
    new Chart(canvas, {
      type: 'line',
      data: {
        labels: years,
        datasets: [
          {
            label: 'Season High Week',
            data: highs,
            borderColor: pal.gold,
            backgroundColor: pal.gold,
            borderWidth: 2.4,
            borderDash: [6, 4],
            pointRadius: 4.5,
            pointHoverRadius: 7,
            tension: 0.25,
          },
          {
            label: 'League Avg PPG',
            data: avgs,
            borderColor: pal.emerald,
            backgroundColor: pal.emeraldFill,
            fill: true,
            borderWidth: 3,
            pointRadius: 5,
            pointHoverRadius: 7.5,
            tension: 0.3,
          },
          {
            label: 'Season Low Week',
            data: lows,
            borderColor: pal.crimson,
            backgroundColor: pal.crimson,
            borderWidth: 2.2,
            borderDash: [4, 4],
            pointRadius: 4,
            pointHoverRadius: 7,
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: {
              color: pal.text,
              usePointStyle: true,
              boxWidth: 8,
              font: { family: "'Inter', sans-serif", size: 11.5, weight: '600' },
            },
          },
          tooltip: {
            ...commonTooltip(pal),
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.raw).toFixed(2)} pts`,
            },
          },
        },
        scales: {
          x: {
            grid: { color: pal.grid },
            ticks: {
              color: pal.text,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
            },
          },
          y: {
            min: 40,
            max: 195,
            grid: { color: pal.grid },
            ticks: {
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
            },
            title: {
              display: true,
              text: 'Weekly Points',
              color: pal.muted,
              font: { family: "'Inter', sans-serif", size: 11 },
            },
          },
        },
      },
    })
  );
}

/**
 * Compute OLS linear regression stats for Distance from Sac vs Avg Finish
 */
export function computeDistanceRegression(managers) {
  const valid = managers.filter((m) => typeof m.distFromSac === 'number');
  const n = valid.length;
  const meanX = valid.reduce((s, m) => s + m.distFromSac, 0) / n;
  const meanY = valid.reduce((s, m) => s + m.avgFinish, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  valid.forEach((m) => {
    const dx = m.distFromSac - meanX;
    const dy = m.avgFinish - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  });
  const slope = denX ? num / denX : 0;
  const intercept = meanY - slope * meanX;
  const r = denX && denY ? num / Math.sqrt(denX * denY) : 0;
  return { slope, intercept, r, r2: r * r };
}

/**
 * 6. Avg Finish vs Distance from Sacramento (with Regression Line + R²)
 */
export function renderDistanceChart(canvas, data) {
  const pal = getPalette();
  const { slope, intercept } = computeDistanceRegression(data.managers);

  const pts = data.managers.map((m) => ({
    x: m.distFromSac,
    y: m.avgFinish,
    manager: m,
  }));
  const trendPts = [
    { x: 0, y: intercept },
    { x: 720, y: slope * 720 + intercept },
  ];

  const distLabels = {
    id: 'distLabels',
    afterDatasetsDraw(chart) {
      const { ctx, chartArea } = chart;
      const meta = chart.getDatasetMeta(1);
      if (!meta?.data?.length) return;
      const placed = [];
      meta.data.forEach((el, idx) => {
        const m = pts[idx].manager;
        const estW = m.name.length * 6.5 + 14;
        const align = m.distFromSac < 50 ? 'left' : m.distFromSac > 620 ? 'right' : 'center';
        let lx = align === 'left' ? el.x + 10 : align === 'right' ? el.x - 10 : el.x;
        let ly = el.y;
        if (align === 'center') ly = el.y - 18;

        for (let i = 0; i < 4; i++) {
          const cx = align === 'left' ? lx + estW / 2 : align === 'right' ? lx - estW / 2 : lx;
          const hit = placed.some(
            (p) => Math.abs(p.x - cx) < (p.w + estW) / 2 + 2 && Math.abs(p.y - ly) < 19
          );
          if (!hit) break;
          ly += i % 2 === 0 ? 19 : -34;
        }
        ly = Math.max(chartArea.top + 11, Math.min(chartArea.bottom - 11, ly));
        drawPillLabel(ctx, m.name, lx, ly, m.color, pal, align);
        const cx = align === 'left' ? lx + estW / 2 : align === 'right' ? lx - estW / 2 : lx;
        placed.push({ x: cx, y: ly, w: estW });
      });
    },
  };

  return register(
    new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Trendline',
            data: trendPts,
            showLine: true,
            pointRadius: 0,
            borderColor: pal.gold,
            borderWidth: 2,
            borderDash: [6, 4],
            order: 2,
          },
          {
            label: 'Managers',
            data: pts,
            pointRadius: 7.5,
            pointHoverRadius: 10,
            pointBackgroundColor: pts.map((p) => p.manager.color),
            pointBorderColor: pal.halo,
            pointBorderWidth: 2,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 12, right: 18, left: 6, bottom: 4 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltip(pal),
            filter: (item) => item.datasetIndex === 1,
            callbacks: {
              title: (items) => items[0]?.raw?.manager?.name || '',
              label: (ctx) => {
                const m = ctx.raw.manager;
                return [
                  `Distance from Sac: ${m.distFromSac} mi`,
                  `Avg Finish: ${m.avgFinish.toFixed(2)}`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            min: -20,
            max: 740,
            grid: { color: pal.grid },
            ticks: {
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => (v < 0 ? '' : `${v} mi`),
            },
            title: {
              display: true,
              text: 'Distance from Sacramento (miles)',
              color: pal.muted,
              font: { family: "'Inter', sans-serif", size: 11 },
            },
          },
          y: {
            reverse: true,
            min: 3.9,
            max: 6.9,
            grid: { color: pal.grid },
            ticks: {
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => Number(v).toFixed(1),
            },
            title: {
              display: true,
              text: 'Average Finish (Lower = Better ↑)',
              color: pal.muted,
              font: { family: "'Inter', sans-serif", size: 11 },
            },
          },
        },
      },
      plugins: [distLabels],
    })
  );
}

/**
 * 7. Manager Placement Frequency Histogram (1st -> 10th)
 */
export function renderManagerPlacements(canvas, manager) {
  const pal = getPalette();
  const labels = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
  const colors = labels.map((_, idx) => {
    if (idx === 0) return pal.gold;
    if (idx <= 3) return pal.emerald;
    if (idx <= 7) return pal.light ? '#64748b' : '#475569';
    return pal.crimson;
  });

  return register(
    new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Finishes',
            data: manager.placements,
            backgroundColor: colors,
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltip(pal),
            callbacks: {
              label: (ctx) => `${ctx.raw} season${ctx.raw === 1 ? '' : 's'} finished ${ctx.label}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: pal.text,
              font: { family: "'JetBrains Mono', monospace", size: 11, weight: '600' },
            },
          },
          y: {
            beginAtZero: true,
            suggestedMax: 4,
            grid: { color: pal.grid },
            ticks: {
              stepSize: 1,
              color: pal.muted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
            },
          },
        },
      },
    })
  );
}

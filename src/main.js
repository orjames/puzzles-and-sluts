import './styles.css';
import rawLeagueData from './data/leagueData.json';
import { destroyCharts } from './charts/charts.js';
import { applyFinal2026ToData, syncSleeper2026 } from './sleeperLive.js';
import { attachSortableTables } from './utils/tableSort.js';
import { renderOverview } from './views/overview.js';
import { mountAnalytics, renderAnalytics } from './views/analytics.js';
import { mountRivals, renderRivals } from './views/rivals.js';
import { mountRecords, renderRecords } from './views/records.js';
import { mountManagers, renderManagers } from './views/managers.js';
import { mountKeepers, renderKeepers } from './views/keepers.js';

const leagueData = structuredClone(rawLeagueData);
let liveSleeperState = null;

const appEl = document.getElementById('app');
const liveStatusEl = document.getElementById('live-status');
const navLinks = Array.from(document.querySelectorAll('.primary-nav a[data-route]'));
const sleeperPill = document.getElementById('sleeper-pill');
const footerStats = document.getElementById('footer-stats');

function announce(msg) {
  if (!liveStatusEl) return;
  liveStatusEl.textContent = '';
  requestAnimationFrame(() => {
    liveStatusEl.textContent = msg;
  });
}

/* ===========================
   Theme Toggle (modern-web-guidance)
   =========================== */
const COLOR_KEY = 'ps-color-scheme';
const schemeMeta = document.querySelector('meta[name="color-scheme"]');
const themeBtn = document.getElementById('theme-toggle');

function getScheme() {
  return schemeMeta?.getAttribute('content') === 'light' ? 'light' : 'dark';
}

function updateThemeButton() {
  if (!themeBtn) return;
  const current = getScheme();
  const next = current === 'dark' ? 'light' : 'dark';
  themeBtn.setAttribute('aria-label', `Switch to ${next} mode`);
  themeBtn.setAttribute('aria-pressed', String(current === 'light'));
  const lbl = themeBtn.querySelector('.theme-label');
  if (lbl) lbl.textContent = current === 'dark' ? 'Light' : 'Dark';
}

function applyScheme(scheme, persist = true) {
  const valid = scheme === 'light' ? 'light' : 'dark';
  schemeMeta?.setAttribute('content', valid);
  if (persist) {
    try {
      localStorage.setItem(COLOR_KEY, valid);
    } catch {
      // ignore storage failure
    }
  }
  updateThemeButton();
  // Re-render current view so Chart.js canvases pick up crisp dark/light grid & label colors
  renderCurrentRoute({ preserveScroll: true });
}

themeBtn?.addEventListener('click', () => {
  applyScheme(getScheme() === 'dark' ? 'light' : 'dark', true);
});

window.addEventListener('storage', (e) => {
  if (e.key === COLOR_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
    applyScheme(e.newValue, false);
  }
});
updateThemeButton();

/* ===========================
   Accessible Lightbox <dialog closedby="any">
   =========================== */
const lightbox = document.getElementById('lightbox');
const lbImg = document.getElementById('lightbox-img');
const lbTitle = document.getElementById('lightbox-title');
const lbCaption = document.getElementById('lightbox-caption');
const lbPrev = document.getElementById('lightbox-prev');
const lbNext = document.getElementById('lightbox-next');
const lbClose = document.getElementById('lightbox-close');
let lbIndex = 0;

function showLightboxPhoto(idx) {
  const photos = leagueData.draftPhotos;
  if (!photos?.length) return;
  lbIndex = (idx + photos.length) % photos.length;
  const p = photos[lbIndex];
  const baseUrl = import.meta.env.BASE_URL || './';
  lbImg.src = baseUrl + p.src;
  lbImg.alt = p.caption;
  lbTitle.textContent = p.caption;
  lbCaption.textContent = `${lbIndex + 1} of ${photos.length} · ${p.width} × ${p.height} px`;
}

function openLightbox(idx) {
  showLightboxPhoto(idx);
  if (lightbox && !lightbox.open) {
    lightbox.showModal();
  }
}

lbPrev?.addEventListener('click', () => showLightboxPhoto(lbIndex - 1));
lbNext?.addEventListener('click', () => showLightboxPhoto(lbIndex + 1));
lbClose?.addEventListener('click', () => lightbox?.close());

// Safari fallback when native closedby="any" isn't supported yet
if (lightbox && !('closedBy' in HTMLDialogElement.prototype)) {
  lightbox.addEventListener('click', (e) => {
    const rect = lightbox.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) lightbox.close();
  });
}

lightbox?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') showLightboxPhoto(lbIndex - 1);
  else if (e.key === 'ArrowRight') showLightboxPhoto(lbIndex + 1);
});

/* ===========================
   Hash Router
   =========================== */
function parseRoute() {
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (!raw) return { view: 'overview', params: [] };
  const parts = raw.split('/').map((s) => decodeURIComponent(s));
  const valid = new Set(['overview', 'analytics', 'rivals', 'records', 'managers', 'keepers']);
  const view = valid.has(parts[0]) ? parts[0] : 'overview';
  return { view, params: parts.slice(1) };
}

function renderCurrentRoute({ preserveScroll = false } = {}) {
  const prevScrollY = window.scrollY;
  const { view, params } = parseRoute();

  destroyCharts();

  navLinks.forEach((a) => {
    const active = a.dataset.route === view;
    if (active) {
      a.setAttribute('aria-current', 'page');
      a.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    } else {
      a.removeAttribute('aria-current');
    }
  });

  if (view === 'overview') {
    appEl.innerHTML = renderOverview(leagueData, liveSleeperState);
  } else if (view === 'analytics') {
    appEl.innerHTML = renderAnalytics(leagueData);
    mountAnalytics(appEl, leagueData);
  } else if (view === 'rivals') {
    const initialPair = params.length >= 2 ? [params[0], params[1]] : null;
    appEl.innerHTML = renderRivals(leagueData, initialPair);
    mountRivals(appEl, leagueData, initialPair);
  } else if (view === 'records') {
    appEl.innerHTML = renderRecords(leagueData);
    mountRecords(appEl, leagueData);
  } else if (view === 'managers') {
    const mgr = params[0] || null;
    appEl.innerHTML = renderManagers(leagueData, mgr);
    mountManagers(appEl, leagueData, mgr);
  } else if (view === 'keepers') {
    appEl.innerHTML = renderKeepers(leagueData);
    mountKeepers(appEl, leagueData, openLightbox);
  }

  attachSortableTables(appEl, announce);

  if (footerStats) {
    footerStats.textContent = `${leagueData.meta.totalSeasons} Seasons · ${leagueData.meta.totalGames} Games (2018–2026)`;
  }

  if (preserveScroll) {
    window.scrollTo(0, prevScrollY);
  } else {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

window.addEventListener('hashchange', () => renderCurrentRoute());

/* ===========================
   Live Sleeper 2026 Sync
   =========================== */
async function initSleeperSync() {
  const pillText = sleeperPill?.querySelector('.sleeper-pill-text');
  try {
    const live = await syncSleeper2026(leagueData.meta.sleeperLeagueId2026);
    liveSleeperState = live;
    const patched = applyFinal2026ToData(leagueData, live);

    if (sleeperPill && pillText) {
      sleeperPill.classList.remove('is-error');
      if (live.overallStatus === 'live') {
        sleeperPill.classList.add('is-live');
        pillText.textContent = `Sleeper Wk ${live.nflWeek} Live`;
      } else if (live.overallStatus === 'final') {
        sleeperPill.classList.add('is-synced');
        pillText.textContent = '2026 Final Synced';
      } else {
        sleeperPill.classList.add('is-synced');
        pillText.textContent = `Sleeper Wk ${live.nflWeek} Ready`;
      }
    }

    const { view } = parseRoute();
    if (view === 'overview' || patched) {
      renderCurrentRoute({ preserveScroll: true });
    }
  } catch {
    if (sleeperPill && pillText) {
      sleeperPill.classList.add('is-error');
      pillText.textContent = 'Offline Snapshot';
    }
  }
}

renderCurrentRoute();
initSleeperSync();

export function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function fmtDec(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtSigned(n, digits = 2, suffix = '') {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const val = Number(n);
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(digits)}${suffix}`;
}

export function fmtPct(ratio, digits = 1) {
  if (ratio === null || ratio === undefined || Number.isNaN(Number(ratio))) return '—';
  return `${(Number(ratio) * 100).toFixed(digits)}%`;
}

export function fmtOrd(n) {
  if (n === null || n === undefined) return 'TBD';
  const v = Number(n);
  if (Number.isNaN(v)) return String(n);
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${v}th`;
  switch (v % 10) {
    case 1: return `${v}st`;
    case 2: return `${v}nd`;
    case 3: return `${v}rd`;
    default: return `${v}th`;
  }
}

export function initials(name) {
  return String(name || '?').slice(0, 2).toUpperCase();
}

export function managerChip(manager, { link = true, compact = false } = {}) {
  const m = manager;
  if (!m) return '';
  const size = compact ? 22 : 28;
  const img = m.avatar
    ? `<img class="avatar-img" src="${esc(m.avatar)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'" /><span class="avatar-fallback" style="display:none;background:${esc(m.color)}">${esc(initials(m.name))}</span>`
    : `<span class="avatar-fallback" style="background:${esc(m.color)}">${esc(initials(m.name))}</span>`;
  const inner = `<span class="avatar-wrap ${compact ? 'is-compact' : ''}">${img}</span><span class="mgr-name">${esc(m.name)}</span>`;
  if (!link) return `<span class="mgr-chip">${inner}</span>`;
  return `<a href="#managers/${encodeURIComponent(m.name)}" class="mgr-chip mgr-link">${inner}</a>`;
}

export function stageBadge(stage) {
  const s = String(stage || 'Regular');
  let cls = 'badge-regular';
  if (s === 'Championship') cls = 'badge-gold';
  else if (s === 'Semifinal' || s === '3rd Place') cls = 'badge-emerald';
  else if (s === 'Toilet Bowl') cls = 'badge-crimson';
  return `<span class="stage-badge ${cls}">${esc(s)}</span>`;
}

export function finishPill(finish) {
  if (finish === null || finish === undefined) {
    return `<span class="finish-pill is-pending">TBD</span>`;
  }
  const n = Number(finish);
  let cls = 'is-mid';
  if (n === 1) cls = 'is-champ';
  else if (n === 2) cls = 'is-second';
  else if (n === 3 || n === 4) cls = 'is-playoff';
  else if (n === 9) cls = 'is-tb';
  else if (n === 10) cls = 'is-last';
  return `<span class="finish-pill ${cls}">${esc(fmtOrd(n))}</span>`;
}

export function zScoreClass(z) {
  if (z >= 0.6) return 'val-pos';
  if (z <= -0.6) return 'val-neg';
  return 'val-mid';
}

export function luckClass(luck) {
  if (luck >= 1.5) return 'val-pos';
  if (luck <= -1.5) return 'val-neg';
  return 'val-mid';
}

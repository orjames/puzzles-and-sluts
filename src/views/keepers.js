import { esc } from '../utils/format.js';

export function renderKeepers(data) {
  const baseUrl = import.meta.env.BASE_URL || './';
  const managers = data.managers.map((m) => m.name);
  const yearsDesc = [...data.keepers].sort((a, b) => b.year - a.year);

  const headCols = yearsDesc.map((k) => `<th scope="col" class="mono">${k.year}</th>`).join('');
  const rows = managers
    .map((name) => {
      const cells = yearsDesc
        .map((k) => {
          const raw = k.picks?.[name] || '—';
          const isRepeat = raw.includes('[XX]');
          const clean = raw.replace('[XX]', '').trim();
          return `
            <td class="keeper-cell ${isRepeat ? 'is-repeat' : ''}" data-keeper-text="${esc(name + ' ' + k.year + ' ' + raw).toLowerCase()}">
              <span>${esc(clean)}</span>
              ${isRepeat ? '<span class="repeat-tag" title="Repeat multi-year keeper">XX</span>' : ''}
            </td>
          `;
        })
        .join('');
      return `
        <tr>
          <th scope="row" class="sticky-col strong">
            <a href="#managers/${encodeURIComponent(name)}" class="plain-link">${esc(name)}</a>
          </th>
          ${cells}
        </tr>
      `;
    })
    .join('');

  const galleryCards = data.draftPhotos
    .map(
      (p, idx) => `
      <figure class="photo-card">
        <button type="button" class="photo-trigger" data-photo-idx="${idx}" aria-label="Enlarge ${esc(p.caption)}">
          <img
            src="${esc(baseUrl + p.src)}"
            alt="${esc(p.caption)}"
            width="${p.width}"
            height="${p.height}"
            loading="lazy"
            decoding="async"
          />
          <span class="photo-zoom-hint">Click to Zoom &nearr;</span>
        </button>
        <figcaption class="photo-caption">
          <strong>${esc(p.caption)}</strong>
          <span class="mono muted">${p.width}&times;${p.height}</span>
        </figcaption>
      </figure>
    `
    )
    .join('');

  return `
    <div class="view-stack">
      <div class="page-intro">
        <div>
          <h1 class="page-title">Keepers History &amp; Original Draft Boards</h1>
          <p class="page-sub">Eight years of keeper steals (2019&ndash;2026) plus the archived original draftboards from Newport, San Diego, and Cabo.</p>
        </div>
      </div>

      <section class="panel" aria-labelledby="keepers-matrix-title">
        <div class="panel-header">
          <div>
            <h2 id="keepers-matrix-title" class="panel-title">Franchise Keepers Board (2019&ndash;2026)</h2>
            <p class="panel-sub"><span class="repeat-tag">XX</span> marks multi-year repeat keepers. Highlight any player below.</p>
          </div>
          <input
            id="keeper-search"
            type="search"
            class="text-input"
            placeholder="Highlight player (e.g. Mahomes, Chubb, CMC)…"
            aria-label="Highlight keeper by player or manager name"
          />
        </div>

        <div class="table-wrap" role="region" aria-labelledby="keepers-matrix-title" tabindex="0">
          <table class="data-table keepers-table">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Manager</th>
                ${headCols}
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>

      <section class="panel" aria-labelledby="gallery-title">
        <div class="panel-header">
          <div>
            <h2 id="gallery-title" class="panel-title">Archived Draft Board Photos (2018&ndash;2021)</h2>
            <p class="panel-sub">Click any draft board to open the full-resolution lightbox viewer (press Escape or click outside to close).</p>
          </div>
        </div>

        <div class="photo-grid">${galleryCards}</div>
      </section>
    </div>
  `;
}

export function mountKeepers(root, data, openLightbox) {
  const input = root.querySelector('#keeper-search');
  const cells = root.querySelectorAll('.keeper-cell');

  input?.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    cells.forEach((cell) => {
      if (!q) {
        cell.classList.remove('is-match', 'is-dimmed');
      } else {
        const hit = cell.dataset.keeperText.includes(q);
        cell.classList.toggle('is-match', hit);
        cell.classList.toggle('is-dimmed', !hit);
      }
    });
  });

  root.querySelectorAll('.photo-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      openLightbox(Number(btn.dataset.photoIdx));
    });
  });
}

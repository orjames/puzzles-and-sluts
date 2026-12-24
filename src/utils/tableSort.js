const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function attachSortableTables(root, announce) {
  const tables = root.querySelectorAll('table[data-sortable]');
  tables.forEach((table) => {
    const thead = table.querySelector('thead');
    const tbody = table.querySelector('tbody');
    if (!thead || !tbody) return;

    const headers = Array.from(thead.querySelectorAll('th'));
    headers.forEach((th, colIndex) => {
      const btn = th.querySelector('button.sort-btn');
      if (!btn) return;

      btn.addEventListener('click', () => {
        const current = th.getAttribute('aria-sort');
        const defaultDir = th.dataset.defaultDir || 'desc';
        let nextDir;
        if (current === 'ascending') nextDir = 'descending';
        else if (current === 'descending') nextDir = 'ascending';
        else nextDir = defaultDir === 'asc' ? 'ascending' : 'descending';

        headers.forEach((h) => h.removeAttribute('aria-sort'));
        th.setAttribute('aria-sort', nextDir);

        const sortType = th.dataset.sortType || 'number';
        const rows = Array.from(tbody.querySelectorAll('tr'));
        const dirMult = nextDir === 'ascending' ? 1 : -1;

        rows.sort((a, b) => {
          const cellA = a.children[colIndex];
          const cellB = b.children[colIndex];
          const rawA = cellA?.dataset.value ?? cellA?.textContent?.trim() ?? '';
          const rawB = cellB?.dataset.value ?? cellB?.textContent?.trim() ?? '';

          if (sortType === 'number') {
            const numA = rawA === '' ? Number.NaN : Number(rawA);
            const numB = rawB === '' ? Number.NaN : Number(rawB);
            const aNaN = Number.isNaN(numA);
            const bNaN = Number.isNaN(numB);
            if (aNaN && bNaN) return 0;
            if (aNaN) return 1;
            if (bNaN) return -1;
            return (numA - numB) * dirMult;
          }
          return collator.compare(rawA, rawB) * dirMult;
        });

        rows.forEach((row, idx) => {
          const rankCell = row.querySelector('td[data-dynamic-rank]');
          if (rankCell) rankCell.textContent = String(idx + 1);
          if (typeof tbody.moveBefore === 'function') {
            tbody.moveBefore(row, null);
          } else {
            tbody.appendChild(row);
          }
        });

        const label = btn.dataset.label || btn.textContent.trim();
        if (typeof announce === 'function') {
          announce(`Sorted by ${label}, ${nextDir}`);
        }
      });
    });
  });
}

(() => {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const mark = (kind, words, hidden) => {
    const span = document.createElement('span');
    span.className = 'cal-mark';
    span.dataset.mark = kind;
    span.textContent = words;
    const more = document.createElement('span');
    more.className = 'visually-hidden';
    more.textContent = hidden;
    span.append(more);
    return span;
  };

  const terms = [...document.querySelectorAll('.cal-term[data-start][data-end]')];
  const current = terms.find((t) => t.dataset.start <= today && today <= t.dataset.end);
  const coming = current ? null : terms.find((t) => t.dataset.start > today);
  current?.querySelector('.cal-term__name')?.append(mark('now', 'Now', ': the term under way'));
  coming?.querySelector('.cal-term__name')?.append(mark('next', 'Next', ': the next term to begin'));

  const rows = [...document.querySelectorAll('.cal-term-section tr[data-start][data-end]')];
  const ahead = rows.map((r) => r.dataset.start).filter((d) => d > today).sort()[0];
  for (const row of rows) {
    if (row.dataset.end < today) {
      row.classList.add('cal-past');
    } else if (row.dataset.start <= today) {
      row.classList.add('cal-now');
      row.querySelector('.cal-event')?.append(mark('now', 'Now', ': under way'));
    } else if (row.dataset.start === ahead) {
      row.classList.add('cal-next');
      row.querySelector('.cal-event')?.append(mark('next', 'Next', ': the next date in the calendar'));
    }
  }
  for (const row of document.querySelectorAll('.cal-prep tr[data-end]')) {
    if (row.dataset.end < today) row.classList.add('cal-past');
  }
})();

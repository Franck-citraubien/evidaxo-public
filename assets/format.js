// Shared formatters and helpers, kept apart from the engine.
export const fmtDate = iso => {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};
export const nf = n => new Intl.NumberFormat('fr-FR').format(n);

// A proxy can answer with an HTML error page: report it as an empty result.
export const readJson = response => response.json().catch(() => ({}));

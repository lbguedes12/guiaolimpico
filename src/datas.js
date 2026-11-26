export function dataISOValida(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function dataISOCompleta(value) {
  const partes = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = partes ? [partes[3], partes[2], partes[1]].join('-') : value;
  return dataISOValida(iso) ? iso : '';
}

export function periodoISOCompleto(value) {
  const [start, end, extra] = value.trim().split(/\s+(?:a|até|[-–—])\s+/i);
  const dataInicio = dataISOCompleta(start);
  if (!dataInicio || extra !== undefined) return {};
  if (end === undefined) return { dataInicio };
  const dataFim = dataISOCompleta(end);
  return dataFim && dataFim >= dataInicio ? { dataInicio, dataFim } : {};
}

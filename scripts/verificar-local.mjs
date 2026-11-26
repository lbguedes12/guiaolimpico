import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const origin = new URL(process.env.MMO_TEST_ORIGIN || 'http://127.0.0.1:8787').origin;
assert.equal(new URL(origin).hostname, '127.0.0.1', 'A suíte de escrita é exclusiva de um Worker local.');
const password = process.env.MMO_TEST_PASSWORD ||
  (await readFile('.dev.vars', 'utf8')).match(/^ADMIN_PASSWORD=(.+)$/m)?.[1].trim();
assert.ok(password, 'Configure ADMIN_PASSWORD em .dev.vars.');

let cookie;
async function request(path, { method = 'GET', body, expected = 200, from = origin, auth = true } = {}) {
  const response = await fetch(origin + '/api/' + path, {
    method,
    headers: {
      Origin: from,
      ...(cookie && auth ? { Cookie: cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  assert.equal(response.status, expected, method + ' ' + path + ' retornou HTTP ' + response.status);
  if (path === 'admin/entrar' && expected === 200) cookie = response.headers.get('set-cookie').split(';')[0];
  return response.json();
}

const marker = 'Verificação local ' + crypto.randomUUID();
const cleanup = [];
async function create(table, body) {
  const { id } = await request('admin/' + table, { method: 'POST', body, expected: 201 });
  cleanup.push('admin/' + table + '/' + id);
  return id;
}
async function remove(path) {
  await request(path, { method: 'DELETE' });
  cleanup.splice(cleanup.indexOf(path), 1);
}
const publicRows = table => request('public/' + table);
const update = (table, id, body) => request('admin/' + table + '/' + id, { method: 'PUT', body });

await request('admin/olimpiadas', { expected: 401 });
await request('admin/entrar', { method: 'POST', expected: 403, from: 'http://localhost:8787', body: { senha: password } });
await request('admin/entrar', { method: 'POST', expected: 401, body: { senha: 'incorreta' } });
await request('admin/entrar', { method: 'POST', body: { senha: password } });
assert.equal((await request('admin/sessao')).autenticado, true);

try {
  const draft = {
    nome: marker, area: 'Matemática', inicio: '2027-03-01', termino: '2027-03-21',
    organizacao: 'Organização de teste', regulamento: 'https://example.org/regulamento', publicado: false
  };
  const olympic = await create('olimpiadas', draft);
  const proof = await create('eventos', { olimpiadaId: olympic, tipo: 'prova', fase: marker, data: '22/03/2027', publicado: true });
  await create('eventos', { olimpiadaId: olympic, tipo: 'resultado', fase: marker, data: '30/03/2027', publicado: true });
  const event = { olimpiadaId: olympic, tipo: 'etapa', fase: marker, dataInicio: '2027-03-23', dataFim: '2027-03-24', publicado: true };
  const stage = await create('eventos', event);
  const other = await create('eventos', { olimpiadaId: olympic, tipo: 'outro', fase: marker, publicado: true });
  await request('admin/eventos/' + stage, { method: 'PUT', body: { ...event, dataFim: '2027-03-22' }, expected: 400 });
  await request('admin/eventos/' + stage, { method: 'PUT', body: { ...event, dataInicio: '' }, expected: 400 });
  await request('admin/eventos/' + stage, { method: 'PUT', body: { ...event, olimpiadaId: Number.MAX_SAFE_INTEGER }, expected: 409 });
  assert.ok(!(await publicRows('olimpiadas')).some(row => row.id === olympic));
  assert.ok(!(await publicRows('provas')).some(row => row.id === proof));
  assert.ok(!(await publicRows('eventos')).some(row => row.id === stage || row.id === other));

  await request('admin/olimpiadas/' + olympic, { method: 'PUT', body: { ...draft, inicio: '2027-02-30' }, expected: 400 });
  await update('olimpiadas', olympic, { ...draft, nome: marker + ' renomeada', publicado: true });
  const publicOlympic = (await publicRows('olimpiadas')).find(row => row.id === olympic);
  assert.equal(publicOlympic.inicio, '01/03/2027');
  assert.equal(publicOlympic.organizacao, draft.organizacao);
  assert.equal(publicOlympic.regulamento, draft.regulamento);
  assert.equal((await publicRows('provas')).find(row => row.id === proof).nome, marker + ' renomeada');
  assert.ok((await publicRows('resultados')).some(row => row.fase === marker && row.nome === marker + ' renomeada'));
  const publishedEvents = await publicRows('eventos');
  assert.equal(publishedEvents.find(row => row.id === stage).olimpiadaId, olympic);
  assert.equal(publishedEvents.find(row => row.id === stage).dataFim, '2027-03-24');
  assert.equal(publishedEvents.find(row => row.id === other).dataInicio, '');
  await update('eventos', stage, { ...event, publicado: false });
  assert.ok(!(await publicRows('eventos')).some(row => row.id === stage));
  await request('admin/olimpiadas/' + olympic, { method: 'DELETE', expected: 409 });
  await update('olimpiadas', olympic, draft);
  assert.ok(!(await publicRows('provas')).some(row => row.id === proof));

  const vacancy = { universidade: marker, sigla: 'QA', edital: 'https://example.org/edital', publicado: true };
  const incomplete = { sigla: 'QAI', publicado: false };
  const incompleteId = await create('vagas', incomplete);
  await request('admin/vagas/' + incompleteId, { method: 'PUT', body: { ...incomplete, publicado: true }, expected: 400 });
  assert.ok(!(await publicRows('vagas')).some(row => row.id === incompleteId));
  const vacancyId = await create('vagas', vacancy);
  assert.ok((await publicRows('vagas')).some(row => row.id === vacancyId));
  await update('vagas', vacancyId, { ...vacancy, publicado: false });
  assert.ok(!(await publicRows('vagas')).some(row => row.id === vacancyId));
  await remove('admin/vagas/' + vacancyId);

  const trail = { codigo: marker, nome: marker, area: 'Matemática', vagasEquipe: 4, publicado: true };
  const trailId = await create('trilhas', trail);
  const step = { trilhaId: trailId, nome: marker, ordem: 1, publicado: true };
  const stepId = await create('etapas', step);
  await request('admin/etapas', { method: 'POST', body: step, expected: 409 });
  await update('etapas', stepId, { ...step, ordem: 2 });
  assert.equal((await publicRows('etapas')).find(row => row.trilhaId === marker).ordem, 2);
  await update('trilhas', trailId, { ...trail, publicado: false });
  assert.ok(!(await publicRows('etapas')).some(row => row.trilhaId === marker));
  await request('admin/trilhas/' + trailId, { method: 'DELETE', expected: 409 });
} finally {
  for (const path of cleanup.reverse()) await request(path, { method: 'DELETE' });
  await request('admin/sair', { method: 'POST' });
}
await request('admin/olimpiadas', { expected: 401 });
console.log('OK: sessão, origem, validação, edição, publicação, despublicação, vínculos, exclusão e sete saídas públicas.');

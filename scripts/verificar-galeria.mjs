import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const origin = new URL(process.env.MMO_TEST_ORIGIN || 'http://127.0.0.1:8787').origin;
assert.equal(new URL(origin).hostname, '127.0.0.1', 'Execute este teste somente no Worker local.');
const senha = process.env.MMO_TEST_PASSWORD || (await readFile('.dev.vars', 'utf8')).match(/^ADMIN_PASSWORD=(.+)$/m)?.[1].trim();
assert.ok(senha, 'Configure ADMIN_PASSWORD no ambiente local.');

let cookie;
const admin = 'admin/galeria/';
const publico = 'public/galeria/';
async function chamar(path, status = 200, method = 'GET', body, from = origin) {
  const resposta = await fetch(origin + '/api/' + path, {
    method, headers: {
      Origin: from, ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const json = await resposta.json();
  assert.equal(resposta.status, status, path + ': ' + JSON.stringify(json));
  if (path === 'admin/entrar') cookie = resposta.headers.get('set-cookie').split(';')[0];
  return json;
}
async function obter(path, relativo) {
  return chamar(admin + path + '?vinculo=' + relativo);
}

await chamar(admin + 'olimpiadas', 401);
await chamar(admin + 'olimpiadas', 401, 'POST', { nome: 'Inacessível' });
await chamar('admin/entrar', 200, 'POST', { senha });
await chamar(admin + 'olimpiadas', 403, 'POST', { nome: 'Origem inválida' }, 'http://localhost:9000');
const existentes = await chamar('public/olimpiadas');
const nomeUnico = 'Verificação Galeria ' + crypto.randomUUID();
const { id: competicao } = await chamar(admin + 'olimpiadas', 201, 'POST', { nome: nomeUnico });
try {
  await chamar(admin + 'olimpiadas', 409, 'POST', { nome: nomeUnico.toUpperCase() });
  await chamar(admin + 'olimpiadas/' + competicao, 200, 'PUT', { nome: nomeUnico + ' edição' });
  await chamar(admin + 'edicoes', 400, 'POST', { olimpiada_id: competicao, ano: 1820 });
  const { id: edicao } = await chamar(admin + 'edicoes', 201, 'POST', { olimpiada_id: competicao, ano: 2025 });
  const { id: vazia } = await chamar(admin + 'edicoes', 201, 'POST', { olimpiada_id: competicao, ano: 2026 });
  await chamar(admin + 'edicoes', 409, 'POST', { olimpiada_id: competicao, ano: 2025 });
  await chamar(admin + 'olimpiadas/' + competicao, 409, 'DELETE');
  const uuid = crypto.randomUUID().slice(0, 8);
  const nome = 'Ágata Fictícia ' + uuid;
  const csv = '\uFEFFnome;premiacao;complemento\r\n' + nome + ';Ouro;"Modalidade; nível ""2"""\r\n' +
    nome.toUpperCase() + ';ouro;"Modalidade; nível ""2"""\r\n' +
    nome + ';Menção honrosa;\r\n;bronze;\r\nOutra Fictícia;inválida;\r\n';
  const dados = { edicao_id: edicao, csv };
  const previa = await chamar(admin + 'previa', 200, 'POST', dados);
  assert.deepEqual([previa.validos, previa.invalidos, previa.duplicados], [2, 2, 1]);
  assert.equal((await obter('premiacoes', edicao)).length, 0);
  await chamar(admin + 'importar', 400, 'POST', dados);
  const feitas = await chamar(admin + 'importar', 200, 'POST', { ...dados, confirmado: true });
  assert.equal(feitas.importados, 2);
  const repetidas = await chamar(admin + 'importar', 200, 'POST', { ...dados, confirmado: true });
  assert.deepEqual([repetidas.importados, repetidas.duplicados], [0, 3]);
  const importarOutraEdicao = () => chamar(admin + 'importar', 200, 'POST', { ...dados, edicao_id: vazia, confirmado: true });
  const simultaneas = await Promise.all([importarOutraEdicao(), importarOutraEdicao()]);
  assert.equal(simultaneas[0].importados + simultaneas[1].importados, 2);
  assert.equal((await obter('premiacoes', vazia)).length, 2);
  assert.ok(!(await chamar(publico + 'catalogo')).some(e => e.id === competicao));
  assert.deepEqual(await chamar(publico + 'edicao?id=' + edicao), []);
  assert.deepEqual((await chamar(publico + 'busca', 200, 'POST', { nome: uuid })).itens, []);

  const rows = await obter('premiacoes', edicao);
  await chamar(admin + 'edicoes/' + edicao, 409, 'DELETE');
  await chamar(admin + 'premiacoes', 409, 'POST', { edicao_id: Number.MAX_SAFE_INTEGER, nome, premiacao: 'ouro', publicado: false });
  await chamar(admin + 'premiacoes', 409, 'POST', {
    edicao_id: edicao, nome: nome.replace('Á', 'A'), premiacao: 'ouro',
    complemento: 'Modalidade; nivel "2"', publicado: false
  });
  const manual = { edicao_id: edicao, nome, premiacao: 'ouro', complemento: 'Nível 3', publicado: false };
  const { id: terceira } = await chamar(admin + 'premiacoes', 201, 'POST', manual);
  await chamar(admin + 'premiacoes/' + terceira, 200, 'PUT', { ...manual, nome: 'Ágata Corrigida ' + uuid });
  await chamar(admin + 'publicar', 400, 'POST', { edicao_id: edicao, ids: rows.map(r => r.id) });
  const publicar = await chamar(admin + 'publicar', 200, 'POST', {
    edicao_id: edicao, ids: [rows[0].id, terceira], confirmado: true
  });
  assert.equal(publicar.publicados, 2);
  const catalogo = (await chamar(publico + 'catalogo')).filter(e => e.id === competicao);
  assert.deepEqual(catalogo.map(e => [e.edicao, e.ano]), [[edicao, 2025]]);
  assert.ok(!(await chamar(publico + 'edicao?id=' + edicao)).some(r => r.premiacao === rows[1].premiacao));
  assert.equal((await chamar(publico + 'busca', 200, 'POST', { nome: 'AGATA CORRIGIDA ' + uuid })).itens[0].ano, 2025);
  await chamar(admin + 'premiacoes/' + terceira, 200, 'PUT', manual);
  assert.equal((await chamar(publico + 'busca', 200, 'POST', { nome: uuid })).itens.length, 1);
  await chamar(admin + 'edicoes/' + vazia, 200, 'PUT', { olimpiada_id: competicao, ano: 2027 });
  assert.deepEqual(await chamar('public/olimpiadas'), existentes);
} finally {
  const edicoes = await obter('edicoes', competicao);
  for (const e of edicoes) {
    for (const p of await obter('premiacoes', e.id)) await chamar(admin + 'premiacoes/' + p.id, 200, 'DELETE');
    await chamar(admin + 'edicoes/' + e.id, 200, 'DELETE');
  }
  await chamar(admin + 'olimpiadas/' + competicao, 200, 'DELETE');
  await chamar('admin/sair', 200, 'POST');
}
console.log('OK: autenticação, vínculos, CRUD, visibilidade, busca sem acentos, CSV e prevenção de duplicatas.');

import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseTabela } from './csv.mjs';

const source = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQbdaiNMn6EAiiKYZ7B9jr7P8PIGYBE_lQlPhP6q7ruKbGMOkARZHie-YqC04d8w4eT6AG9EOHjL5B_/pub';
const tabs = {
  olimpiadas: 295611296, provas: 2098367484, resultados: 1091259728,
  vagas: 398381555, trilhas: 974166309, etapas: 884822489
};

const folder = process.argv[2];
const tables = Object.fromEntries(await Promise.all(Object.entries(tabs).map(async ([name, gid]) => {
  let csv;
  if (folder) {
    csv = await readFile(join(folder, name + '.csv'), 'utf8');
  } else {
    const response = await fetch(source + '?output=csv&gid=' + gid, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(name + ': HTTP ' + response.status);
    csv = await response.text();
  }
  return [name, parseTabela(name, csv)];
})));

function key(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

function literal(value) {
  if (value == null) return 'NULL';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return "'" + String(value).replaceAll("'", "''") + "'";
}

function iso(value) {
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!parts) throw new Error('Confirme a data de inscrição antes de importar: ' + value);
  return parts[3] + '-' + parts[2] + '-' + parts[1];
}

const statements = [
  'INSERT INTO carga_inicial(id) SELECT CASE WHEN ' +
  ['olimpiadas', 'eventos', 'vagas', 'trilhas', 'etapas'].map(table => 'EXISTS(SELECT 1 FROM ' + table + ')').join(' OR ') +
  ' THEN 0 ELSE 1 END;'
];
const counts = {};
function insert(table, row) {
  statements.push('INSERT INTO ' + table + ' (' + Object.keys(row).join(', ') + ') VALUES (' +
    Object.values(row).map(literal).join(', ') + ');');
  counts[table] = (counts[table] || 0) + 1;
}

const olympics = new Map();
for (const [index, item] of tables.olimpiadas.entries()) {
  const { feminina, obs, inicio, termino, ...fields } = item;
  if (olympics.has(key(item.nome))) throw new Error('Nome ambíguo no catálogo: ' + item.nome);
  const id = index + 1;
  olympics.set(key(item.nome), id);
  if (feminina) obs.push('Participação exclusiva para meninas.');
  insert('olimpiadas', { id, ...fields, obs: obs.join('\n'), inicio: iso(inicio), termino: iso(termino), ordem: id, publicado: 1 });
}

for (const [collection, tipo] of [['provas', 'prova'], ['resultados', 'resultado']]) {
  for (const { nome, area, ...fields } of tables[collection]) {
    const id = olympics.get(key(nome));
    if (!id) throw new Error('Evento sem olimpíada correspondente: ' + nome);
    insert('eventos', { ...fields, tipo, olimpiadaId: id, publicado: 1 });
  }
}

let vagasEmRevisao = 0;
for (const { inicio, termino, ...fields } of tables.vagas) {
  const publicado = fields.universidade ? 1 : 0;
  if (!publicado) vagasEmRevisao++;
  insert('vagas', { ...fields, inicio: iso(inicio), termino: iso(termino), publicado });
}

const trails = new Map();
for (const [index, { id: codigo, vagasEquipe, ...fields }] of tables.trilhas.entries()) {
  const id = index + 1;
  if (trails.has(key(codigo))) throw new Error('Código de trilha duplicado: ' + codigo);
  const vagas = vagasEquipe && /^\d+$/.test(vagasEquipe) ? Number(vagasEquipe) : null;
  if (vagasEquipe && vagas === null) throw new Error('Quantidade de vagas inválida na trilha: ' + codigo);
  trails.set(key(codigo), id);
  insert('trilhas', { id, codigo, vagasEquipe: vagas, ...fields, publicado: 1 });
}

for (const { trilhaId, ordem, ...fields } of tables.etapas) {
  const id = trails.get(key(trilhaId));
  if (!id || !ordem) throw new Error('Etapa sem vínculo ou ordem válida: ' + fields.nome);
  insert('etapas', { ...fields, trilhaId: id, ordem, publicado: 1 });
}

const tmp = await mkdtemp(join(tmpdir(), 'mmo-carga-'));
try {
  const sql = join(tmp, 'carga.sql');
  await writeFile(sql, statements.join('\n'), 'utf8');
  const result = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute',
    'mmo-brasilia', '--local', '--file', sql, '--json'], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Carga inicial não concluída.\n' + result.stderr + result.stdout);
  console.log({ ...counts, vagasEmRevisao });
} finally {
  await rm(tmp, { recursive: true, force: true });
}

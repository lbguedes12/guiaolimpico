import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { dataISOCompleta, periodoISOCompleto } from '../src/datas.js';

test('a migração preserva eventos legados e normaliza somente datas válidas', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(readFileSync(new URL('../migrations/0001_inicial.sql', import.meta.url), 'utf8'));
    db.exec(`INSERT INTO olimpiadas (id, nome, area) VALUES (10, 'Competição', 'Matemática');
      INSERT INTO eventos (id, olimpiadaId, tipo, data, publicado) VALUES
        (20, 10, 'prova', '25/11/2026', 1),
        (21, 10, 'resultado', '31/02/2027', 0),
        (22, 10, 'prova', '', 1);`);
    db.exec(readFileSync(new URL('../migrations/0002_conteudo_editorial.sql', import.meta.url), 'utf8'));
    const rows = db.prepare('SELECT id, olimpiadaId, data, dataInicio, publicado FROM eventos ORDER BY id').all();
    assert.deepEqual(rows.map(Object.values), [
      [20, 10, '25/11/2026', '2026-11-25', 1],
      [21, 10, '31/02/2027', '', 0],
      [22, 10, '', '', 1]
    ]);
    assert.throws(() => db.exec('DELETE FROM olimpiadas WHERE id = 10'), /FOREIGN KEY/);
    db.exec("INSERT INTO eventos (olimpiadaId, tipo) VALUES (10, 'etapa'), (10, 'outro')");
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally {
    db.close();
  }
});

test('datas importadas mantêm lacunas e não inferem o ano', () => {
  assert.equal(dataISOCompleta('29/02/2028'), '2028-02-29');
  assert.equal(dataISOCompleta('29/02/2027'), '');
  assert.deepEqual(periodoISOCompleto('30/12/2026 a 02/01/2027'), {
    dataInicio: '2026-12-30', dataFim: '2027-01-02'
  });
  assert.deepEqual(periodoISOCompleto('30/12 a 02/01'), {});
  assert.deepEqual(periodoISOCompleto('04/12/2026 a 01/12/2026'), {});
});

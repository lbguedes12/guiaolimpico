ALTER TABLE olimpiadas ADD COLUMN organizacao TEXT NOT NULL DEFAULT '';
ALTER TABLE olimpiadas ADD COLUMN regulamento TEXT NOT NULL DEFAULT '';

-- Recria somente a tabela de eventos para ampliar o CHECK dos tipos.
-- A migração preserva IDs, vínculos, publicação e o texto de data legado.
CREATE TABLE eventos_novos (
  id INTEGER PRIMARY KEY,
  olimpiadaId INTEGER NOT NULL REFERENCES olimpiadas(id) ON DELETE RESTRICT,
  tipo TEXT NOT NULL CHECK (tipo IN ('prova', 'resultado', 'etapa', 'outro')),
  fase TEXT NOT NULL DEFAULT '', publico TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '', local TEXT NOT NULL DEFAULT '',
  horario TEXT NOT NULL DEFAULT '', site TEXT NOT NULL DEFAULT '', instagram TEXT NOT NULL DEFAULT '',
  publicado INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0, 1)),
  dataInicio TEXT NOT NULL DEFAULT '', dataFim TEXT NOT NULL DEFAULT '',
  CHECK (dataFim = '' OR (dataInicio <> '' AND dataFim >= dataInicio))
);

INSERT INTO eventos_novos (
  id, olimpiadaId, tipo, fase, publico, data, local, horario, site, instagram, publicado
)
SELECT id, olimpiadaId, tipo, fase, publico, data, local, horario, site, instagram, publicado
FROM eventos;

UPDATE eventos_novos
SET dataInicio = CASE
  WHEN data GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9][0-9][0-9]'
    THEN substr(data, 7, 4) || '-' || substr(data, 4, 2) || '-' || substr(data, 1, 2)
  WHEN data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' THEN data
  ELSE ''
END;
UPDATE eventos_novos SET dataInicio = ''
WHERE dataInicio <> '' AND (date(dataInicio, '+0 days') IS NULL OR date(dataInicio, '+0 days') <> dataInicio);

DROP TABLE eventos;
ALTER TABLE eventos_novos RENAME TO eventos;
CREATE INDEX eventos_olimpiada ON eventos(olimpiadaId);

-- A versão nova vincula sessões ao segredo administrativo em uso.
DELETE FROM sessoes;

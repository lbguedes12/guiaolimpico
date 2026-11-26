CREATE TABLE olimpiadas (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, area TEXT NOT NULL,
  publico TEXT NOT NULL DEFAULT '', inscricao TEXT NOT NULL DEFAULT '',
  obs TEXT NOT NULL DEFAULT '', inicio TEXT NOT NULL DEFAULT '', termino TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '', instagram TEXT NOT NULL DEFAULT '', detalhes TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0, publicado INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0, 1))
);

CREATE TABLE eventos (
  id INTEGER PRIMARY KEY, olimpiadaId INTEGER NOT NULL REFERENCES olimpiadas(id) ON DELETE RESTRICT,
  tipo TEXT NOT NULL CHECK (tipo IN ('prova', 'resultado')), fase TEXT NOT NULL DEFAULT '',
  publico TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '', local TEXT NOT NULL DEFAULT '',
  horario TEXT NOT NULL DEFAULT '', site TEXT NOT NULL DEFAULT '', instagram TEXT NOT NULL DEFAULT '',
  publicado INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0, 1))
);
CREATE INDEX eventos_olimpiada ON eventos(olimpiadaId);

CREATE TABLE vagas (
  id INTEGER PRIMARY KEY, universidade TEXT NOT NULL, sigla TEXT NOT NULL, processo TEXT NOT NULL DEFAULT '',
  premiacoes TEXT NOT NULL DEFAULT '', pontuacao TEXT NOT NULL DEFAULT '', desempate TEXT NOT NULL DEFAULT '',
  inicio TEXT NOT NULL DEFAULT '', termino TEXT NOT NULL DEFAULT '', site TEXT NOT NULL DEFAULT '',
  edital TEXT NOT NULL DEFAULT '', publicado INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0, 1))
);

CREATE TABLE trilhas (
  id INTEGER PRIMARY KEY, codigo TEXT NOT NULL COLLATE NOCASE UNIQUE, nome TEXT NOT NULL, area TEXT NOT NULL,
  vagasEquipe INTEGER, descricao TEXT NOT NULL DEFAULT '', oQueE TEXT NOT NULL DEFAULT '',
  comoChegarLa TEXT NOT NULL DEFAULT '', site TEXT NOT NULL DEFAULT '', instagram TEXT NOT NULL DEFAULT '',
  publicado INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0, 1))
);

CREATE TABLE etapas (
  id INTEGER PRIMARY KEY, trilhaId INTEGER NOT NULL REFERENCES trilhas(id) ON DELETE RESTRICT,
  ordem INTEGER NOT NULL CHECK (ordem > 0), tipo TEXT NOT NULL DEFAULT '', nome TEXT NOT NULL,
  observacao TEXT NOT NULL DEFAULT '', publicado INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0, 1)),
  UNIQUE (trilhaId, ordem)
);

CREATE TABLE sessoes (token TEXT PRIMARY KEY, expira INTEGER NOT NULL);
CREATE INDEX sessoes_expira ON sessoes(expira);
CREATE TABLE tentativas (chave TEXT PRIMARY KEY, janela INTEGER NOT NULL, total INTEGER NOT NULL);
CREATE INDEX tentativas_janela ON tentativas(janela);

CREATE TABLE carga_inicial (id INTEGER PRIMARY KEY CHECK (id = 1));

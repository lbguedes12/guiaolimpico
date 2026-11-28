CREATE TABLE galeria_olimpiadas (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  nome_chave TEXT NOT NULL UNIQUE
);

CREATE TABLE galeria_edicoes (
  id INTEGER PRIMARY KEY,
  olimpiada_id INTEGER NOT NULL REFERENCES galeria_olimpiadas(id) ON DELETE RESTRICT,
  ano INTEGER NOT NULL CHECK (ano BETWEEN 1900 AND 9999),
  UNIQUE (olimpiada_id, ano)
);

CREATE TABLE galeria_premiacoes (
  id INTEGER PRIMARY KEY,
  edicao_id INTEGER NOT NULL REFERENCES galeria_edicoes(id) ON DELETE RESTRICT,
  nome TEXT NOT NULL,
  nome_chave TEXT NOT NULL,
  premiacao TEXT NOT NULL CHECK (premiacao IN ('ouro', 'prata', 'bronze', 'mencao')),
  complemento TEXT NOT NULL DEFAULT '',
  complemento_chave TEXT NOT NULL DEFAULT '',
  publicado INTEGER NOT NULL DEFAULT 0 CHECK (publicado IN (0, 1)),
  UNIQUE (edicao_id, nome_chave, premiacao, complemento_chave)
);

CREATE INDEX galeria_premiacoes_edicao_publicada
  ON galeria_premiacoes(edicao_id, publicado, nome_chave);
CREATE INDEX galeria_premiacoes_nome_publicado
  ON galeria_premiacoes(nome_chave, edicao_id) WHERE publicado = 1;

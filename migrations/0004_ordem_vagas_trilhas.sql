ALTER TABLE vagas ADD COLUMN ordem INTEGER CHECK (ordem >= 0);
ALTER TABLE trilhas ADD COLUMN ordem INTEGER CHECK (ordem >= 0);

-- O catálogo anterior usava o ID crescente, inclusive para os rascunhos.
WITH posicoes AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS posicao FROM vagas)
UPDATE vagas SET ordem = (SELECT posicao FROM posicoes WHERE posicoes.id = vagas.id);

WITH posicoes AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS posicao FROM trilhas)
UPDATE trilhas SET ordem = (SELECT posicao FROM posicoes WHERE posicoes.id = trilhas.id);

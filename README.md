# Novo MMO Brasília

Site público do Movimento Meninas Olímpicas Brasília e painel editorial em `/admin/`. O frontend público conserva o HTML, o CSS e os fluxos do MMO. O Worker oferece a API pública e a administração na mesma origem. O D1 guarda olimpíadas, inscrições no próprio cadastro da olimpíada, provas, resultados, vagas, trilhas e etapas.

## Rodar localmente

Use Node.js 22 ou mais recente. Os comandos a seguir operam no banco local.

```powershell
npm.cmd install
npm.cmd run db:local
npm.cmd run seed:local
npm.cmd run dev -- --ip 127.0.0.1 --port 8787
```

A aplicação abre em [127.0.0.1:8787](http://127.0.0.1:8787/). Para entrar em [Administração](http://127.0.0.1:8787/admin/), defina uma senha aleatória de pelo menos 16 caracteres em `.dev.vars`, na variável `ADMIN_PASSWORD`. O arquivo é ignorado pelo Git. A sessão usa cookie HttpOnly, com Secure em HTTPS, e pode ser encerrada pelo painel.

A carga lê as seis exportações públicas uma vez. Também aceita uma pasta com `olimpiadas.csv`, `provas.csv`, `resultados.csv`, `vagas.csv`, `trilhas.csv` e `etapas.csv` via `npm.cmd run seed:local -- caminho-da-pasta`. A carga é destinada a um banco vazio. Ela informa quantidades, linhas puladas, campos sem data canônica, registros duplicados e divergências de área. As vagas sem nome entram como rascunho. Provas e resultados sem data continuam disponíveis como pendências. As linhas das etapas que contêm apenas o código da trilha aparecem no total de linhas puladas, pois não descrevem uma etapa.

## Rotina editorial

Use o painel para cadastrar ou editar registros e marque **Publicado no site** para exibi-los. Despublicar uma olimpíada oculta suas provas e resultados públicos. Despublicar uma trilha oculta suas etapas. Se precisar excluir um registro que tem dependências, mova ou exclua os dependentes primeiro. As etapas são ordenadas pela posição na trilha, que pode ser editada no painel.

As inscrições continuam no cadastro da olimpíada. No calendário, o painel oferece prova, resultado, etapa e outra data vinculados à competição. Use os campos de início e fim para datas e intervalos. O texto legado da data pode ser mantido no campo próprio. Para remover uma data antiga da agenda, limpe tanto os campos estruturados quanto o texto que descreve a data. A ficha pública usa o ID da competição para associar os eventos, inclusive após uma alteração de nome.

## Galeria de Honra

No painel, abra **Galeria de Honra**, cadastre ou selecione uma Olimpíada e selecione ou crie a edição. Use **Cadastrar premiada** para informar o nome e a premiação. O campo de nível, modalidade ou categoria é opcional. Use **Editar** para corrigir, despublicar ou excluir um registro. As exclusões de Olimpíadas e edições com registros vinculados são bloqueadas.

Para importar em lote, selecione a edição, abra **Importar CSV** e baixe o [modelo](public/modelo-galeria.csv). Preencha as colunas `nome`, `premiacao` e `complemento`. A premiação admite ouro, prata, bronze e menção honrosa. Salve em CSV UTF-8 com ponto e vírgula ou vírgula, com até 300 linhas de dados por arquivo.

Em **Gerar prévia**, confira os registros válidos, os duplicados e as linhas a corrigir. **Importar válidos como rascunho** grava somente os válidos. Você pode corrigir o CSV e reenviá-lo. A combinação de edição, nome normalizado, premiação e complemento normalizado impede a repetição do mesmo registro. Os dados importados podem ser editados manualmente. Selecione os rascunhos conferidos e use **Revisar publicação** para publicar em lote, em grupos de até 90 registros.

A migração `0003_galeria_de_honra.sql` cria três tabelas relacionadas no D1 existente. O catálogo histórico é independente do catálogo de competições do calendário, de modo que uma competição pode continuar na Galeria após sair do catálogo corrente. A consulta pública lista somente edições com premiações publicadas. A busca aceita partes do nome sem diferenciação de caixa ou acentos.

## Verificação

```powershell
npm.cmd run check
npm.cmd test
```

A segunda verificação testa primeiro a migração sobre uma base legada em memória e depois usa um Worker local na porta 8787. Ela cria registros descartáveis, verifica os fluxos editoriais e da Galeria e os remove ao final. Use `MMO_TEST_ORIGIN` para outra porta em `127.0.0.1` e `MMO_TEST_PASSWORD` para uma senha de teste diferente do arquivo `.dev.vars`.

## Demonstração independente na Cloudflare

Use uma conta com **Workers Free** e capacidade disponível para um D1 próprio. Confira a conta antes de criar recursos. Os nomes abaixo identificam somente a demonstração do Novo MMO. Os assets publicados vêm de `public/`.

1. Autentique com `npx.cmd wrangler login`, confira a conta com `npx.cmd wrangler whoami` e habilite o subdomínio `workers.dev` na conta caso ainda não exista.
2. Crie o D1 com `npx.cmd wrangler d1 create novo-mmo-brasilia-demo`. Copie `wrangler.demo.example.jsonc` para `wrangler.demo.local.jsonc` na raiz e coloque o UUID retornado no campo `database_id`. O arquivo local é ignorado pelo Git.
3. Aplique as migrações e prepare a carga inicial a partir dos CSVs conferidos.

```powershell
npx.cmd wrangler d1 migrations apply novo-mmo-brasilia-demo --remote --config wrangler.demo.local.jsonc
node scripts/importar.mjs .wrangler/backend-fontes --sql .wrangler/carga-demo.sql
npx.cmd wrangler d1 execute novo-mmo-brasilia-demo --remote --config wrangler.demo.local.jsonc --file .wrangler/carga-demo.sql
```

4. Antes de publicar o Worker, crie um segredo administrativo exclusivo da demonstração, aleatório e com pelo menos 16 caracteres. Cole-o no prompt interativo de `npx.cmd wrangler secret put ADMIN_PASSWORD --config wrangler.demo.local.jsonc`. O Wrangler pode pedir confirmação para criar o Worker se ele ainda não existir. Compartilhe a senha com os administradores por um canal privado. A rotação do segredo invalida as sessões anteriores.
5. Publique com `npx.cmd wrangler deploy --config wrangler.demo.local.jsonc`. Abra o endereço `workers.dev` retornado e use `/admin/` para o painel. Confira a API pública, o bloqueio de acesso sem sessão e a persistência de um registro descartável na demonstração.

O plano gratuito oferece 100 mil requisições diárias ao Worker e 10 ms de CPU por invocação. O D1 Free oferece até 10 bancos, com 500 MB por banco, 5 GB por conta, 5 milhões de linhas lidas e 100 mil escritas por dia. Consulte os limites vigentes antes de repetir o provisionamento. [Limites do Workers](https://developers.cloudflare.com/workers/platform/limits/), [limites do D1](https://developers.cloudflare.com/d1/platform/limits/), [cotas do D1](https://developers.cloudflare.com/d1/platform/pricing/)

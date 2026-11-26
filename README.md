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

A carga lê as seis exportações públicas uma vez. Também aceita uma pasta com `olimpiadas.csv`, `provas.csv`, `resultados.csv`, `vagas.csv`, `trilhas.csv` e `etapas.csv` via `npm.cmd run seed:local -- caminho-da-pasta`. A carga é destinada a um banco vazio. As duas vagas sem nome entram como rascunho. Provas e resultados sem data continuam disponíveis como pendências. As etapas compostas apenas pelo código da trilha são descartadas pelo parser de conteúdo.

## Rotina editorial

Use o painel para cadastrar ou editar registros e marque **Publicado no site** para exibi-los. Despublicar uma olimpíada oculta suas provas e resultados públicos. Despublicar uma trilha oculta suas etapas. Se precisar excluir um registro que tem dependências, mova ou exclua os dependentes primeiro. As etapas são ordenadas pela posição na trilha, que pode ser editada no painel.

## Verificação

```powershell
npm.cmd run check
npm.cmd test
```

A segunda verificação requer a aplicação rodando na porta 8787. Ela cria registros descartáveis, verifica os fluxos e os remove ao final.

## Hospedagem futura

A configuração de Wrangler está pronta para a execução local. Uma publicação autorizada exigirá um D1 próprio, o ID desse banco no Wrangler, a configuração do segredo administrativo e a aplicação das migrações no ambiente aprovado. O projeto usa Workers Static Assets, Workers e D1 e pode ser hospedado no plano gratuito, dentro das cotas da conta.

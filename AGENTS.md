# Guia Olímpico — continuidade do projeto

## Base de trabalho

- Repositório oficial: https://github.com/lbguedes12/guiaolimpico, branch principal `main`.
- Produção: https://guiaolimpico.com.br/. O `www` redireciona ao domínio principal, preservando caminho e parâmetros.
- Cloudflare: Worker `guiaolimpico` e banco D1 `guiaolimpico`, vinculado como `DB` no `wrangler.jsonc`. O Registro.br mantém o registro do domínio e a Cloudflare hospeda o DNS e o site.
- Antes de trabalhar, confira `git status -sb` e a URL de `origin`. Para atualizar uma `main` limpa, use `git pull --ff-only`. Se houver mudanças locais ou divergência, preserve-as e investigue. Quando a tarefa envolver produção, consulte o deploy e o domínio ao vivo. O commit do GitHub e o deploy da Cloudflare podem evoluir em momentos diferentes.
- O antigo `novo-mmo-brasilia`, a demonstração `novo-mmo-brasilia-demo` e os experimentos Caderno e Atlas são referências históricas. A produção atual tem seu próprio repositório e Worker.
- Consulte o `README.md` para executar o projeto e use o banco D1 local nos testes de desenvolvimento. Mantenha os dados de produção fora dessa rotina.
- Na revisão de produção, confira primeiro o site oficial. Para mudanças de interface, siga o fluxo de design, responsividade e acessibilidade e verifique a implementação no navegador.

## Commits e publicação

- Ao concluir uma melhoria, revise o diff, execute as verificações pertinentes e, se passarem, faça o commit e o push para `origin/main` sem pedir nova autorização. Inclua apenas as alterações da tarefa e respeite pedidos explícitos para manter o trabalho local.
- Só atualize a branch `producao` ou faça deploy após autorização explícita do usuário para aquela publicação. Essa autorização vale apenas para a versão aprovada. Use o fluxo pelo GitHub por padrão. O deploy direto pelo Wrangler exige autorização específica para essa via.
- Para publicar pelo GitHub, confira se o conteúdo a enviar corresponde ao que foi aprovado. Se houver outras mudanças pendentes na `main`, isole a versão aprovada antes de avançar `producao`. O push para `origin/producao` aciona o deploy automático da Cloudflare. Acompanhe o resultado e verifique o domínio oficial.

## Uso obrigatório de skills

- Antes de começar cada solicitação, classifique a tarefa e identifique as skills pertinentes pelo catálogo da sessão e pelos arquivos acessíveis. Selecione pela contribuição para o trabalho. Combine especialidades quando forem complementares e use cada skill pertinente mesmo quando houver uma alternativa mais rápida. Em tarefas sem impacto de interface, aplique as skills adequadas à demanda, se houver.
- Para qualquer impacto em aparência, organização visual, navegação, componentes, tipografia, cores, espaçamento, responsividade, acessibilidade ou experiência de uso, leia e aplique a coordenadora [guia-olimpico-design-workflow](.agents/skills/guia-olimpico-design-workflow/SKILL.md) diretamente, inclusive quando ela estiver fora do catálogo da sessão. Use as especialidades indicadas para o escopo e o risco da mudança.
- Antes da implementação ou auditoria, informe brevemente quais skills serão usadas e por quê. Leia integralmente os `SKILL.md` selecionados e as referências exigidas para o fluxo escolhido. Confirme acesso às ferramentas necessárias e registre qualquer alternativa empregada.
- Durante a execução, aplique as orientações relevantes e considere os efeitos sobre o restante do Guia. Para interfaces, use o [DESIGN.md](DESIGN.md), os padrões implementados e as referências aprovadas como base.
- Antes de concluir, revise o resultado e as regressões proporcionais à mudança. Informe quais skills foram aplicadas e em que decisões ou checagens, quais verificações foram executadas, a evidência disponível e as limitações. Use a designação “consultada” para a leitura sem aplicação.

## Engenharia enxuta com Ponytail

- Na seleção de skills de cada tarefa, avalie se a Ponytail contribui para o planejamento, a implementação ou a revisão. Quando pertinente, use `$ponytail:ponytail` pelo catálogo da sessão e mantenha a intervenção proporcional à necessidade. Em mudanças relevantes, considere `$ponytail:ponytail-review` para revisar o diff e os fluxos que ele afeta. Use `$ponytail:ponytail-audit` quando o escopo justificar uma auditoria mais ampla.
- Procure primeiro componentes, utilitários e padrões já adotados no Guia. Considere recursos nativos e dependências já instaladas. Justifique novas dependências, abstrações e estruturas pelo que a tarefa exige. Preserve legibilidade, validação, tratamento de erros, segurança, acessibilidade, integridade dos dados e funcionalidades existentes.
- Em tarefas de interface, mantenha a coordenadora e as skills de design, UX/UI, frontend e revisão visual como base para as decisões de experiência e para a verificação no navegador. Aplique a simplicidade à engenharia e entregue a qualidade visual, a responsividade e os estados de interação que o projeto exige.
- No relato final de uma tarefa de desenvolvimento, informe quais skills foram efetivamente aplicadas, a modalidade da Ponytail quando identificável, as revisões feitas, o reaproveitamento ou a simplificação de código e as limitações pendentes. Declare a execução de um hook somente com evidência.

---
name: guia-olimpico-design-workflow
description: Coordena a seleção de skills, a intervenção e a verificação nas tarefas do Guia Olímpico que afetam a interface ou a experiência de uso. Use em novas telas, manutenção visual, acessibilidade, responsividade, revisão de UX e regressões de frontend.
---

# Fluxo de design do Guia Olímpico

## Antes da intervenção

1. Identifique a intenção, as superfícies e os estados afetados, incluindo o portal público e o painel editorial quando compartilharem código. Classifique a tarefa como criação ou redesign, ajuste pontual, auditoria visual, aceitação ou QA de release. Uma tarefa pode combinar etapas. Uma auditoria sem pedido de correções é somente leitura.
2. Leia o [DESIGN.md](../../../DESIGN.md) e as partes pertinentes do [README.md](../../../README.md). Compare com a revisão alvo e com as referências aprovadas. Entenda o público e os fluxos antes de propor mudanças estruturais. Apresente alternativas ou referências quando houver uma decisão estética importante.
3. Selecione pelo papel abaixo. Confira primeiro o catálogo da sessão e as skills locais do projeto. Na máquina com o clone histórico acessível, use também `../Novo MMOBSB/.agents/skills/<nome>/SKILL.md`, relativo à raiz do Guia. Trate arquivos legíveis desse clone como instruções consultadas explicitamente. Confirme referências, ferramentas e condições de execução no ambiente da tarefa.
4. Informe as escolhas e o motivo. Leia integralmente cada `SKILL.md` selecionado, depois os playbooks e referências aplicáveis. Se alguma etapa depender de uma ferramenta indisponível, registre a limitação e faça as verificações possíveis com as ferramentas autorizadas.

| Tarefa | Skill e contribuição |
| --- | --- |
| Interface nova ou reformulação visual substancial | `frontend-app-builder` para direção de arte, conceito, implementação e fidelidade à referência aprovada. |
| Ajuste, refinamento ou crítica de UX e UI | `impeccable` para hierarquia, tipografia, composição, interação, acessibilidade, responsividade ou casos-limite, usando o playbook pertinente. |
| Inspeção de interface renderizada | `web-design-review` para layout, consistência, foco, contraste e responsividade, com capturas e nova inspeção das correções autorizadas. |
| Aceitação de entrega com critérios ou referência | `frontend-acceptance-review` para vincular requisitos à evidência e registrar o resultado por critério. |
| QA de release ou mudança com várias áreas de risco | `frontend-qa-orchestrator` para selecionar verificações, reaproveitar evidência válida e coordenar aceitação, acessibilidade, desempenho e regressão conforme o risco. |
| Checagem de prontidão para lançamento | `frontend-quality-auditor` quando for necessária uma avaliação de prontidão. Aproveite as mesmas evidências se também houver coordenação de QA. |
| Arte raster ou operação de navegador | `imagegen` quando a entrega precisar de arte raster criada ou editada. `computer-use:computer-use` quando for pertinente operar um aplicativo Windows ou navegador pelos recursos da skill. |

Combine especialidades com contribuições distintas. Uma correção de layout pode exigir refinamento e revisão renderizada. Uma entrega de alto impacto pode exigir aceitação e coordenação de QA. Evite repetir inspeções que já cobrem a mesma versão, rota, estado e condição.

## Implementação e revisão

- Parta do HTML, CSS e JavaScript existentes e dos padrões aprovados. Reaproveite tokens, componentes, semântica e estados. Preserve navegação, contratos da API e comportamento editorial fora do escopo. Considere superfícies que compartilham estilos ou lógica. Use D1 local para testes de desenvolvimento.
- Abra o resultado no navegador integrado quando disponível, com Playwright como alternativa ou para testes reproduzíveis. Capture e examine os estados relevantes em desktop, notebook, tablet e celular para alterações de interface. Use as dimensões de referência do DESIGN.md quando pertinentes e acrescente larguras perto de pontos de quebra afetados.
- Confira textos longos, sobreposição, hierarquia, contraste, teclado, foco, toque, nomes acessíveis e estados de conteúdo e interação conforme o risco. Exercite o fluxo alterado e as superfícies vizinhas quando compartilharem comportamento. Rode as verificações técnicas pertinentes do README e reavalie as áreas corrigidas.
- Na entrega, associe cada skill aplicada a uma decisão concreta ou verificação. Registre ambiente, páginas, estados, dimensões, resultados e evidências disponíveis, incluindo limitações e checagens pendentes. A leitura do arquivo por si só conta como consulta. Declare a cobertura visual somente para o que foi aberto e examinado.

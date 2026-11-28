# Identidade visual do MMO Brasília

Referência para alterações futuras no site público do Movimento Meninas Olímpicas Brasília. A interface deve facilitar a descoberta de competições, a leitura de prazos e a consulta de fichas em computador e celular.

## Origem da referência

- A primeira implementação partiu da [main original, commit 99c30bc](https://github.com/lbguedes12/mmo-bsb/commit/99c30bcd503281e919ebd5c1a4aecfb6dec46e22). Essa revisão explica o modelo antigo de cards densos e modal centralizado.
- A [branch melhorias/calendario-oficial](https://github.com/lbguedes12/mmo-bsb/compare/main...melhorias/calendario-oficial), no [commit 798d9d6](https://github.com/lbguedes12/mmo-bsb/commit/798d9d679b1d39356f97b4b902982515bfeddf4e), registra os cards compactos, a paleta por área e as fichas laterais. A evolução relatada para 24 e 25 de novembro foi conferida no [catálogo publicado](https://mmobsb.netlify.app/#olimpiadas). O conteúdo servido pelo Netlify difere dos arquivos do commit e a publicação consultada não informa o SHA.
- A referência para manutenção é a composição documentada aqui, com exemplos executáveis em [public/index.html](public/index.html), [public/styles.css](public/styles.css) e [public/script.js](public/script.js). Em caso de divergência com um exemplo externo, confira primeiro a revisão aprovada no projeto.

## Marca, tipos e superfícies

- Fraunces em títulos e Inter em texto, navegação e controles. As alternativas são Georgia e fontes de sistema, respectivamente.
- Verde-floresta (`--verde-escuro` `#103626`) no cabeçalho e na hierarquia principal. Verde institucional (`--verde` `#21583e`) nos controles e referências editoriais, e dourado (`--dourado` `#a67829`) como acento. Preservar a marca institucional do movimento.
- Fundo marfim (`--bg` `#f5f4ee`), superfícies brancas (`--surface` `#ffffff`) e borda suave (`--border` `#d9ded4`). Reutilizar os raios, espaçamentos e sombras do CSS público.
- Preservar Início, as cinco seções públicas, a sequência das abas e as rotas com fragmentos. As cores distinguem áreas, acompanhadas de rótulos textuais.

| Área | Cor do catálogo |
| --- | --- |
| Matemática | `#6940b4` |
| Física | `#285bb1` |
| Química | `#087b6e` |
| Biologia | `#287348` |
| Astronomia | `#9a4c17` |
| Tecnologia, Informática e Robótica | `#116d9d` |
| Economia e Finanças | `#9a3654` |
| História, Geografia e Humanas | `#8b572e` |
| Linguística, Português e Linguagens | `#8d397d` |
| Ciências e área sem cor própria | `#08796b` |

## Galeria de Honra

- Rosa queimado (`#883c57`) para a aba e os acentos editoriais, rosa claro (`#f5e8ed`) para a abertura e verde institucional para a tipografia principal. A medalha em traço fino e os arcos complementam a abertura sem competir com a leitura.
- A consulta por edição usa a faixa de seletores do portal. **Buscar por nome** tem seu próprio modo, acessível pelo mesmo conjunto de controles.
- As premiações formam grupos de peso visual igual. Os nomes são o elemento principal de cada linha, seguidos da modalidade ou do nível quando houver. A consulta usa duas colunas de grupos no desktop e uma no celular. Uma categoria única com muitos nomes pode usar duas colunas de nomes no desktop. A busca nominal mantém a competição, o ano e a premiação junto ao nome.

## Cards do catálogo

- Cada card é branco, com borda discreta e uma faixa permanente de 4 px na **borda superior**, como no catálogo publicado e na implementação atual. A área também aparece na etiqueta e no símbolo geométrico. A **ficha** é o elemento que fica na lateral direita.
- Ordem de leitura do card: área, nome cadastrado, público-alvo, bloco de participação ou datas, chamada **Ver ficha completa**. Usar o nome fornecido pelo cadastro, preservando siglas oficiais já presentes nele.
- O bloco de datas diferencia abertura, encerramento e datas ainda não divulgadas. A condição de convite tem apresentação própria. Observações, listas de critérios e links ficam na ficha. A chamada de abertura permanece no rodapé do card.
- Em dispositivos com ponteiro, o rollover colore o contorno e eleva o card em 2 px. A faixa da área é visível também em toque e repouso. O card pode ser acionado por clique, toque, Enter ou Espaço, com foco visível e respeito à preferência de movimento reduzido.
- Usar o catálogo carregado para checar nomes longos, áreas com cores diferentes e os estados com período, sem data e por convite. O catálogo continua dinâmico.

## Fichas laterais

- A ficha abre pela direita, sobre o catálogo escurecido, com largura de até 480 px. Em telas estreitas, ocupa a largura útil disponível. O cabeçalho fixo na rolagem usa a cor da área, mostra etiqueta e título, e mantém o botão Fechar acessível.
- Organizar o corpo em dados de público e participação, datas oficiais agrupadas em inscrições, provas e resultados, observações, links e acesso aos detalhes. O cronograma vem dos dados que já alimentam o calendário.
- Usar títulos de seção, rótulos e links legíveis. Mostrar estados de carregamento e ausência de data sem presumir datas. Informações relevantes de elegibilidade permanecem como conteúdo editorial.
- Ao abrir, o foco entra na ficha. Escape, o botão Fechar e o clique no fundo fecham a ficha. Ao fechar, devolver o foco ao card. Ao voltar dos detalhes, restaurar a ficha no mesmo painel.

## Alterações e verificação

- Trabalhar com o HTML, CSS e JavaScript existentes. Preservar a API, o D1 e a separação entre site público e painel editorial quando a solicitação for visual.
- O escopo atual mantém as competições femininas no catálogo como as demais, com elegibilidade em texto. Filtros e categorias exclusivos, imagens das competições e funcionalidades escolares estão fora do escopo.
- Usar referências de terceiros para explorar um comportamento ou padrão pontual. A composição aprovada do MMO, seus tokens e seus componentes orientam o resultado. Antes de incorporar código externo, verificar licença, procedência e compatibilidade com a implementação atual.
- Conferir no navegador catálogo e ficha em desktop, notebook, tablet e celular. Usar como referência 1280 × 720, 1024 × 768, 768 × 900 e 390 × 844. Checar faixa em repouso, rollover, foco, contraste, nomes longos, toque, teclado, cronograma e abertura e fechamento da ficha. Registrar as dimensões e estados efetivamente examinados.

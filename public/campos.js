export const secoes = {
  olimpiadas: {
    titulo: 'Olimpíadas', singular: 'Olimpíada', nome: 'nome',
    campos: [
      ['nome', 'Nome', 'text', true], ['area', 'Área do conhecimento', 'text', true],
      ['publico', 'Público-alvo'], ['inscricao', 'Forma de inscrição'],
      ['inicio', 'Abertura das inscrições', 'date'], ['termino', 'Encerramento das inscrições', 'date'],
      ['site', 'Site oficial', 'url'], ['instagram', 'Instagram', 'url'],
      ['obs', 'Observações (uma por linha)', 'textarea'], ['detalhes', 'Detalhes', 'textarea'],
      ['ordem', 'Ordem no catálogo', 'number']
    ]
  },
  eventos: {
    titulo: 'Calendário Olímpico', singular: 'Evento', nome: 'fase',
    campos: [
      ['olimpiadaId', 'Olimpíada', 'olimpiadas', true], ['tipo', 'Tipo', 'tipoEvento', true],
      ['fase', 'Fase ou título'], ['data', 'Data ou período'],
      ['publico', 'Público-alvo'], ['local', 'Local'], ['horario', 'Horário'],
      ['site', 'Link oficial', 'url'], ['instagram', 'Instagram', 'url']
    ]
  },
  vagas: {
    titulo: 'Vagas Olímpicas', singular: 'Vaga', nome: 'universidade',
    campos: [
      ['universidade', 'Instituição', 'text', true], ['sigla', 'Sigla', 'text', true],
      ['processo', 'Processo de seleção'], ['premiacoes', 'Premiações válidas', 'textarea'],
      ['pontuacao', 'Sistema de pontuação', 'textarea'], ['desempate', 'Critérios de desempate', 'textarea'],
      ['inicio', 'Abertura das inscrições', 'date'], ['termino', 'Encerramento das inscrições', 'date'],
      ['site', 'Site da instituição', 'url'], ['edital', 'Edital oficial', 'url']
    ]
  },
  trilhas: {
    titulo: 'Trilhas Internacionais', singular: 'Trilha', nome: 'nome',
    campos: [
      ['codigo', 'Código da trilha', 'text', true], ['nome', 'Nome', 'text', true],
      ['area', 'Área do conhecimento', 'text', true], ['vagasEquipe', 'Vagas na equipe', 'number'],
      ['descricao', 'Descrição', 'textarea'], ['oQueE', 'O que é', 'textarea'],
      ['comoChegarLa', 'Como chegar lá', 'textarea'],
      ['site', 'Site oficial', 'url'], ['instagram', 'Instagram', 'url']
    ]
  },
  etapas: {
    titulo: 'Etapas das trilhas', singular: 'Etapa', nome: 'nome',
    campos: [
      ['trilhaId', 'Trilha', 'trilhas', true], ['ordem', 'Ordem na trilha', 'number', true],
      ['nome', 'Nome', 'text', true], ['tipo', 'Tipo'], ['observacao', 'Observação', 'textarea']
    ]
  }
};

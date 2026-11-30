export const secoes = {
  olimpiadas: {
    titulo: 'Olimpíadas', singular: 'Olimpíada', nome: 'nome',
    campos: [
      ['nome', 'Nome', 'text', true], ['area', 'Área do conhecimento', 'text', true],
      ['publico', 'Público-alvo'], ['inscricao', 'Forma de inscrição'],
      ['inicio', 'Abertura das inscrições', 'date'], ['termino', 'Encerramento das inscrições', 'date'],
      ['organizacao', 'Organização responsável'],
      ['site', 'Site oficial', 'url'], ['instagram', 'Instagram', 'url'],
      ['regulamento', 'Regulamento ou material de referência', 'url'],
      ['obs', 'Observações (uma por linha)', 'textarea'], ['detalhes', 'Descrição ou detalhes', 'textarea'],
      ['ordem', 'Ordem no catálogo', 'number']
    ]
  },
  eventos: {
    titulo: 'Calendário Olímpico', singular: 'Evento', nome: 'fase',
    campos: [
      ['olimpiadaId', 'Olimpíada', 'olimpiadas', true], ['tipo', 'Tipo', 'tipoEvento', true],
      ['fase', 'Fase ou título'], ['dataInicio', 'Data inicial', 'date'], ['dataFim', 'Data final', 'date'],
      ['data', 'Texto da data de origem (opcional)'],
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
      ['site', 'Site da instituição', 'url'], ['edital', 'Edital oficial', 'url'],
      ['ordem', 'Ordem no catálogo', 'number']
    ]
  },
  trilhas: {
    titulo: 'Trilhas Internacionais', singular: 'Trilha', nome: 'nome',
    campos: [
      ['codigo', 'Código da trilha (sigla oficial)', 'text', true], ['nome', 'Nome', 'text', true],
      ['area', 'Área do conhecimento', 'text', true], ['vagasEquipe', 'Vagas na equipe', 'number'],
      ['descricao', 'Descrição', 'textarea'], ['oQueE', 'O que é', 'textarea'],
      ['comoChegarLa', 'Como chegar lá', 'textarea'],
      ['site', 'Site oficial', 'url'], ['instagram', 'Instagram', 'url'],
      ['ordem', 'Ordem no catálogo', 'number']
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

export const tiposEvento = {
  prova: 'Prova', resultado: 'Resultado', etapa: 'Etapa', outro: 'Outra data'
};

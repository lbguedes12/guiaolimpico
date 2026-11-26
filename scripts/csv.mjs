const norm = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

function parseCSVRows(text) {
  const rows = [];
  let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQ && text[i + 1] === '"') { cur += '"'; i++; }
      else { inQ = !inQ; }
    } else if (ch === ',' && !inQ) {
      row.push(cur.trim()); cur = '';
    } else if (!inQ && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && text[i + 1] === '\n') continue; // \r\n conta como 1 quebra
      row.push(cur.trim()); cur = '';
      if (row.some(f => f !== '')) rows.push(row);
      row = [];
    } else {
      cur += ch;
    }
  }
  if (inQ) throw new Error('CSV com aspas incompletas');
  if (cur !== '' || row.length) {
    row.push(cur.trim());
    if (row.some(f => f !== '')) rows.push(row);
  }
  return rows;
}

const COLUNAS = {
  nome: ['olimpiada', 'olimpiadas', 'nome da olimpiada', 'competicao', 'nome', 'olimpiada do conhecimento'],
  area: ['area', 'area do conhecimento', 'materia', 'disciplina'],
  publico: ['publico', 'publico alvo', 'serie', 'series', 'nivel', 'elegibilidade'],
  inscricao: ['inscricao', 'inscricoes', 'tipo de inscricao', 'modalidade de inscricao', 'como se inscrever'],
  obs: ['obs', 'observacoes', 'observacao', 'beneficios'],
  feminina: ['feminina', 'olimpiada feminina', 'olimpiadas femininas', 'competicao feminina', 'exclusiva para meninas'],
  inicio: ['inicio', 'inicio das inscricoes', 'inicio da inscricao', 'data de inicio', 'data inicial', 'abertura', 'abertura das inscricoes'],
  termino: ['termino', 'fim', 'fim das inscricoes', 'fim da inscricao', 'termino das inscricoes', 'data final', 'data de termino', 'encerramento', 'prazo final', 'encerramento das inscricoes'],
  site: ['site', 'site oficial', 'link do site', 'site da olimpiada', 'link'],
  instagram: ['instagram', 'instagram oficial', 'link do instagram'],
  detalhes: ['detalhes', 'mais informacoes', 'descricao', 'detalhamento', 'informacoes', 'info'],
  fase: ['fase', 'etapa', 'fase da prova', 'fase do resultado'],
  data: ['data', 'datas', 'data da prova', 'data de divulgacao', 'data do resultado', 'data de divulgacao de resultados', 'periodo', 'data prevista'],
  local: ['local', 'local da prova', 'modalidade'],
  horario: ['horario', 'hora', 'horario da prova'],
  universidade: ['universidade', 'instituicao', 'nome da universidade'],
  sigla: ['sigla', 'abreviacao'],
  processo: ['processo', 'processo de selecao', 'processo seletivo', 'nome do processo', 'programa'],
  premiacoes: ['premiacoes', 'premiacoes validas', 'premiacoes aceitas', 'medalhas', 'olimpiadas aceitas'],
  pontuacao: ['pontuacao', 'sistema de pontuacao', 'criterios de pontuacao'],
  desempate: ['desempate', 'criterios de desempate'],
  edital: ['edital', 'edital oficial', 'link do edital'],
  id: ['id', 'trilha id', 'sigla'],
  vagasEquipe: ['vagas equipe', 'vagas na equipe', 'vagas', 'numero de vagas'],
  descricao: ['descricao', 'descricao curta', 'resumo'],
  oQueE: ['o que e', 'sobre'],
  comoChegarLa: ['como chegar la', 'como chegar', 'caminho'],
  trilhaId: ['trilha id', 'id da trilha', 'trilha', 'id'],
  ordem: ['ordem', 'numero da etapa'],
  tipo: ['tipo', 'tipo da etapa'],
  etapaNome: ['nome da etapa', 'nome', 'etapa'],
  observacao: ['observacao', 'observacoes', 'obs'],
};

const TABELAS = {
  olimpiadas: {
    campos: ['nome', 'area', 'publico', 'inscricao', 'obs', 'feminina', 'inicio', 'termino', 'site', 'instagram', 'detalhes'],
    obrigatorios: ['nome', 'area'],
    fim: linha => norm(linha.area) === 'periodo' || (!linha.nome && norm(linha.area).includes('periodo')),
    transformar: linha => ({
      ...linha,
      obs: linha.obs.split(';').map(s => s.trim()).filter(Boolean),
      feminina: marcadorFeminino(linha.feminina)
    }),
  },
  provas: {
    campos: ['nome', 'area', 'fase', 'publico', 'data', 'local', 'horario'],
    obrigatorios: ['nome', 'data'],
    linhas: ['nome'],
  },
  resultados: {
    campos: ['nome', 'area', 'fase', 'data', 'site', 'instagram'],
    obrigatorios: ['nome', 'data'],
    linhas: ['nome'],
  },
  vagas: {
    campos: ['universidade', 'sigla', 'processo', 'premiacoes', 'pontuacao', 'desempate', 'inicio', 'termino', 'site', 'edital'],
    obrigatorios: ['universidade', 'sigla'],
    linhas: ['sigla'],
    transformar: linha => ({
      ...linha,
      pontuacao: linha.pontuacao.split(';').map(s => s.trim()).filter(Boolean).join('\n'),
      desempate: linha.desempate.split(';').map(s => s.trim()).filter(Boolean).join('\n')
    }),
  },
  trilhas: {
    campos: ['id', 'nome', 'area', 'vagasEquipe', 'descricao', 'oQueE', 'comoChegarLa', 'site', 'instagram'],
    obrigatorios: ['id', 'nome', 'area'],
    linhas: ['id', 'nome'],
  },
  etapas: {
    campos: ['trilhaId', 'ordem', 'tipo', 'etapaNome', 'observacao'],
    obrigatorios: ['trilhaId', 'ordem', 'etapaNome'],
    linhas: ['trilhaId', 'etapaNome'],
    transformar: ({ etapaNome, ordem, ...linha }) => {
      const n = /^\d+$/.test(ordem) ? Number(ordem) : null;
      return { ...linha, nome: etapaNome, ordem: Number.isSafeInteger(n) ? n : null };
    }
  },
};

function chaveCabecalho(valor) {
  return norm(valor).replace(/[^a-z0-9]+/g, ' ').trim();
}

function marcadorFeminino(valor) {
  const chave = chaveCabecalho(valor);
  return ['sim', 's', 'x', '1', 'ok', 'true', 'verdadeiro', 'feminina', 'olimpiada feminina', 'competicao feminina', 'exclusiva para meninas'].includes(chave);
}

export function parseTabela(tipo, text, aoIgnorar = () => {}) {
  const { campos, obrigatorios, linhas = obrigatorios, fim, transformar } = TABELAS[tipo];
  const rows = parseCSVRows(text);
  let indices;
  const cabecalho = rows.findIndex(row => {
    const chaves = row.map(chaveCabecalho);
    const colunas = Object.fromEntries(campos.map(campo => [
      campo, COLUNAS[campo].map(alias => chaves.indexOf(alias)).find(index => index >= 0) ?? -1
    ]));
    if (!obrigatorios.every(campo => colunas[campo] >= 0)) return false;
    if (new Set(Object.values(colunas).filter(index => index >= 0)).size < 2) return false;
    indices = colunas;
    return true;
  });
  if (cabecalho < 0) throw new Error('Cabeçalho CSV incompatível: ' + tipo);
  const itens = [];
  for (const row of rows.slice(cabecalho + 1)) {
    const linha = Object.fromEntries(campos.map(campo => [campo, (row[indices[campo]] || '').trim()]));
    if (fim?.(linha)) break;
    if (linhas.every(campo => linha[campo])) itens.push(transformar ? transformar(linha) : linha);
    else aoIgnorar(linha);
  }
  return itens;
}

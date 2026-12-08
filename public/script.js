// Guia Olímpico do Movimento Meninas Olímpicas Brasília.

const AREA_CONFIG = {
  'matemática':  { cor: '#7c3aed', emoji: '📐' },
  'física':      { cor: '#1d6fa4', emoji: '⚛️' },
  'química':     { cor: '#0f766e', emoji: '🧪' },
  'biologia':    { cor: '#16a34a', emoji: '🧬' },
  'astronomia':  { cor: '#b45309', emoji: '🔭' },
  'tecnologia':  { cor: '#0369a1', emoji: '💻' },
  'informática': { cor: '#0369a1', emoji: '💻' },
  'robótica':    { cor: '#0369a1', emoji: '🤖' },
  'economia':    { cor: '#b91c1c', emoji: '📈' },
  'finanças':    { cor: '#b91c1c', emoji: '💰' },
  'história':    { cor: '#92400e', emoji: '📜' },
  'geografia':   { cor: '#4d7c0f', emoji: '🌎' },
  'linguística': { cor: '#6d28d9', emoji: '🗣️' },
  'português':   { cor: '#be185d', emoji: '📝' },
  'ciências':    { cor: '#0891b2', emoji: '🔬' },
};
function areaInfo(area) {
  const key = (area || '').toLowerCase().trim();
  for (const [k, v] of Object.entries(AREA_CONFIG)) {
    if (key.includes(k)) return { ...v, label: area };
  }
  return { cor: '#145c30', emoji: '🏆', label: area };
}

/* Sanitização: todo texto vindo da planilha (fonte externa e editável por
   terceiros) precisa ser escapado antes de entrar em innerHTML, prevenindo
   injeção de HTML/script via conteúdo da planilha (XSS). */
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, ch => ESC_MAP[ch]);
}

// Como esc(), mas preserva quebras de linha (útil para campos onde múltiplos
// itens da planilha, separados por ";", viram linhas dentro do mesmo bloco
// de texto — ex.: Sistema de Pontuação e Critérios de Desempate).
function escNL(str) {
  return esc(str).replace(/\n/g, '<br>');
}

/* Parser de texto formatado para campos de texto longo digitados diretamente
   na planilha (ex.: coluna "detalhes" da aba Olimpíadas) — dá parágrafos,
   listas e subtítulos simples sem precisar de HTML na célula (arriscado, já
   que o texto vem de uma fonte externa/editável por terceiros) nem de editor
   rico. Convenção, pensada para ser natural de digitar no Google Sheets:
     - Cada quebra de linha (Alt+Enter na célula) inicia um parágrafo novo.
     - Uma linha começando com "- " vira item de lista; linhas de lista
       consecutivas são agrupadas num único <ul>.
     - Uma linha inteira envolta em "**" (ex.: "**Etapas**") vira um
       subtítulo em vez de parágrafo/item.
   Todo texto passa por esc() antes de virar HTML — a formatação é aplicada
   estruturalmente (por linha), nunca interpretando marcação dentro do texto
   já escapado, então não há caminho de injeção via conteúdo da planilha. */
function parseTextoDetalhe(texto, nivelSubtitulo = 4) {
  const linhas = String(texto ?? '').split('\n').map(l => l.trim()).filter(Boolean);
  let html = '';
  let listaAberta = false;
  const fecharLista = () => { if (listaAberta) { html += '</ul>'; listaAberta = false; } };

  for (const linha of linhas) {
    const matchSubtitulo = linha.match(/^\*\*(.+)\*\*$/);
    if (matchSubtitulo) {
      fecharLista();
      html += `<h${nivelSubtitulo}>${esc(matchSubtitulo[1].trim())}</h${nivelSubtitulo}>`;
    } else if (linha.startsWith('- ')) {
      if (!listaAberta) { html += '<ul>'; listaAberta = true; }
      html += `<li>${esc(linha.slice(2).trim())}</li>`;
    } else {
      fecharLista();
      html += `<p>${esc(linha)}</p>`;
    }
  }
  fecharLista();
  return html;
}

/* Debounce: evita re-renderizar a grade inteira a cada tecla digitada nos
   campos de busca; aguarda uma pequena pausa de digitação antes de filtrar. */
function debounce(fn, delay = 200) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* OTIMIZAÇÃO (auditoria 2026-07): "hoje, zerado na hora" era recalculado com
   `new Date(); .setHours(0,0,0,0)` em 11 pontos espalhados pelo arquivo —
   extraído aqui para um único ponto de manutenção. Comportamento idêntico. */
const calendarioBrasilia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: 'numeric', day: 'numeric'
});

function hojeSemHora() {
  const partes = Object.fromEntries(calendarioBrasilia.formatToParts(new Date()).map(p => [p.type, Number(p.value)]));
  // Datas civis locais são usadas como representação para a grade existente.
  return new Date(partes.year, partes.month - 1, partes.day);
}

/* Trava de foco: impede que a navegação por Tab escape do modal aberto. */
function criarFocusTrap(containerEl) {
  containerEl.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const focaveis = containerEl.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!focaveis.length) return;
    const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && (document.activeElement === primeiro || document.activeElement.id === 'modalTitulo')) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  });
}

/* Respeita a preferência de "reduzir movimento" do sistema operacional também
   nos scrolls disparados via JS — a media query CSS cuida de animações e
   transições, mas scrollTo/scrollIntoView com behavior:'smooth' são
   controlados por esta opção passada em JS, então precisam desse checque à parte. */
const prefereReduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function scrollSuave(opcoes) {
  window.scrollTo({ ...opcoes, behavior: prefereReduzirMovimento ? 'auto' : 'smooth' });
}

/* Parser de linha CSV com suporte a aspas escapadas (""  dentro de campo
   entre aspas), conforme RFC 4180. A versão anterior não tratava "" e
   quebrava campos que continham aspas internas (ex.: nomes com apelidos). */
/* Tokenizador de CSV de passada única, conforme RFC 4180: percorre o texto
   inteiro caractere a caractere (não linha a linha), tratando vírgulas e
   aspas escapadas ("" dentro de campo entre aspas), e quebras de linha
   DENTRO de um campo entre aspas — ex.: uma célula do Google Sheets editada
   com Alt+Enter, inserindo uma quebra de linha real no meio do texto de uma
   coluna como "Observação".
   Substitui a dupla splitCSVLine()+juntarLinhasLogicasCSV(): aquela
   abordagem reagrupava linhas físicas em linhas lógicas contando aspas
   acumuladas (um passe extra, reescaneando a string acumulada a cada linha
   física) e só então tokenizava cada linha já completa. Aqui o estado de
   "dentro de aspas" é mantido ao longo do texto inteiro num único passe, e
   um '\n' (ou '\r') só fecha uma linha quando ocorre FORA de aspas.
   Retorna um array de linhas já divididas em colunas (array de arrays),
   descartando linhas totalmente vazias — mas preservando linhas como
   ["", "Período", ...], em que só a 1ª coluna está vazia (usadas como
   marcador de fim de tabela em parseCSV()). */
// Normaliza string para comparação: minúsculas, sem acentos, sem espaços extras
function norm(s) {
  return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
}

/* Busca com timeout e uma nova tentativa automática em caso de falha de
   rede momentânea (comum em conexões móveis), evitando que uma instabilidade
   passageira derrube a página inteira sem necessidade. */
async function fetchComRetry(url, { tentativas = 2, timeoutMs = 10000 } = {}) {
  let ultimoErro;
  for (let i = 0; i < tentativas; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const r = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      ultimoErro = e.name === 'AbortError' ? new Error('Tempo de conexão esgotado') : e;
      if (i < tentativas - 1) await new Promise(res => setTimeout(res, 600));
    } finally {
      clearTimeout(timer);
    }
  }
  throw ultimoErro;
}

const CACHE_TTL_MS = 30 * 1000;
const consultas = new Map();

function lerCache(chave) {
  try {
    const { ts, dados } = JSON.parse(sessionStorage.getItem(chave));
    if (Date.now() - ts <= CACHE_TTL_MS && Array.isArray(dados)) return dados;
  } catch { /* A consulta segue sem armazenamento de sessão. */ }
  return null;
}

function gravarCache(chave, dados) {
  try { sessionStorage.setItem(chave, JSON.stringify({ ts: Date.now(), dados })); }
  catch { /* A consulta segue sem armazenamento de sessão. */ }
}

function buscarTabela(tipo, forcar = false) {
  if (consultas.has(tipo)) return consultas.get(tipo);
  const chave = 'mmo_cache_' + tipo + '_d1_v2';
  const emCache = forcar ? null : lerCache(chave);
  if (emCache) return Promise.resolve(emCache);
  const consulta = fetchComRetry('/api/public/' + tipo)
    .then(dados => {
      if (!Array.isArray(dados)) throw new Error('Resposta de dados inválida');
      gravarCache(chave, dados);
      return dados;
    })
    .finally(() => consultas.delete(tipo));
  consultas.set(tipo, consulta);
  return consulta;
}

const fetchDados = forcar => buscarTabela('olimpiadas', forcar);
const fetchEventos = forcar => buscarTabela('eventos', forcar);
const fetchVagas = forcar => buscarTabela('vagas', forcar);
const fetchTrilhas = forcar => buscarTabela('trilhas', forcar);
const fetchEtapas = forcar => buscarTabela('etapas', forcar);


function normalizarURL(s) {
  if (!s || !s.trim()) return '';
  s = s.trim();
  if (!/^https?:\/\//i.test(s)) return 'https://' + s;
  return s;
}
function isValidURL(s) {
  if (!s || !s.trim()) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch { return false; }
}

function parseDateBR(str) {
  if (!str) return null;
  const m1 = str.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (m1) {
    const dia = parseInt(m1[1], 10), mes = parseInt(m1[2], 10);
    const y = m1[3] ? parseInt(m1[3].length===2 ? '20'+m1[3] : m1[3], 10) : hojeSemHora().getFullYear();
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
    const d = new Date(y, mes-1, dia);
    // Confere se a data não "rolou" (ex.: 31/04 viraria 01/05 silenciosamente)
    if (d.getMonth() !== mes-1) return null;
    return d;
  }
  const m2 = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m2) {
    const d = new Date(parseInt(m2[1], 10), parseInt(m2[2], 10)-1, parseInt(m2[3], 10));
    if (d.getMonth() !== parseInt(m2[2], 10)-1) return null;
    return d;
  }
  return null;
}

function anoOmitido(str) { return /^\d{1,2}\/\d{1,2}$/.test((str || '').trim()); }

function parseDatasPeriodo(inicioStr, terminoStr, hoje = hojeSemHora()) {
  let dIni = parseDateBR(inicioStr);
  let dFim = parseDateBR(terminoStr);
  const inicioSemAno = anoOmitido(inicioStr), fimSemAno = anoOmitido(terminoStr);
  if (inicioSemAno && !fimSemAno && dFim) {
    dIni = parseDateBR(inicioStr + '/' + dFim.getFullYear());
  }
  if (fimSemAno && !inicioSemAno && dIni) {
    dFim = parseDateBR(terminoStr + '/' + dIni.getFullYear());
  }
  if (dIni && dFim && dFim < dIni && dFim.getMonth() < dIni.getMonth()) {
    if (inicioSemAno && fimSemAno && hoje <= dFim) {
      dIni = parseDateBR(inicioStr + '/' + (dFim.getFullYear() - 1));
    } else if (inicioSemAno && !fimSemAno) {
      dIni = parseDateBR(inicioStr + '/' + (dFim.getFullYear() - 1));
    } else if (fimSemAno) {
      dFim = parseDateBR(terminoStr + '/' + (dIni.getFullYear() + 1));
    }
  }
  const invertido = dIni && dFim && dFim < dIni;
  return {
    dIni: invertido ? null : dIni,
    dFim: invertido ? null : dFim,
    incerta: Boolean(invertido || (inicioStr && !dIni) || (terminoStr && !dFim))
  };
}

function calcularStatusInscricao(dIni, dFim, incerta, hoje, dias) {
  if (incerta) return 'incerta';
  if (dFim && hoje > dFim) return 'encerrada';
  if (dIni && hoje < dIni) return 'aguardando';
  if (!dIni || !dFim) return 'incerta';
  return dias <= 14 ? 'urgente' : 'aberta';
}
function statusLabel(s) {
  return { urgente: '⚡ Encerra em breve', aberta: '✅ Inscrições abertas', aguardando: '🕐 Abre em breve', incerta: '🕐 Data a confirmar', encerrada: '🔒 Encerrada' }[s] || '';
}
/* Variante usada apenas nos cards da aba Vagas Olímpicas: troca o rótulo de
   "encerrada" por um texto mais claro sobre aguardar nova abertura. */
/* ORDENAÇÃO */
let sortAtual = 'padrao';
// Guardam quem estava focado antes de cada modal abrir, para devolver o
// foco ao elemento de origem (em vez de deixá-lo perdido no body) quando
// o modal for fechado.
let ultimoFocoModal = null;
function setSortOpcao(s) {
  sortAtual = s;
  marcarOpcao(document.getElementById('sortDropdown'), 'sort', s);
  const labels = { padrao: 'Ordenar', asc: 'Nome A→Z', desc: 'Nome Z→A', termino_asc: 'Encerramento', area: 'Por área' };
  document.getElementById('sortLabel').textContent = labels[s] || 'Ordenar';
  document.getElementById('sortBtn').classList.toggle('ativo', s !== 'padrao');
}

function aplicarOrdenacao(lista) {
  const copy = [...lista];
  if (sortAtual === 'asc') return copy.sort((a,b) => a.nome.localeCompare(b.nome, 'pt'));
  if (sortAtual === 'desc') return copy.sort((a,b) => b.nome.localeCompare(a.nome, 'pt'));
  if (sortAtual === 'area') return copy.sort((a,b) => a.area.localeCompare(b.area, 'pt') || a.nome.localeCompare(b.nome, 'pt'));
  if (sortAtual === 'termino_asc') {
    return copy.sort((a,b) => {
      const dA = a._inscricao.dFim, dB = b._inscricao.dFim;
      if (!dA && !dB) return 0; if (!dA) return 1; if (!dB) return -1;
      return dA - dB;
    });
  }
  return copy;
}

/* FILTROS */
let TODOS = [], areaAtiva = 'Todas', publicoAtivo = '', soAbertas = false;

function filtrar() {
  const busca = norm(document.getElementById('busca').value);
  const lista = TODOS.filter(o =>
    (!soAbertas || ['aberta', 'urgente'].includes(o._status)) &&
    (areaAtiva === 'Todas' || o.area === areaAtiva) &&
    atendeFiltroPublico(o.publico, publicoAtivo) &&
    (!busca || o._busca.includes(busca))
  );
  renderCards(aplicarOrdenacao(lista));
}

function renderFiltros(olimpiadas) {
  const qtdAbertas = olimpiadas.filter(o => ['aberta', 'urgente'].includes(o._status)).length;
  const btn = document.getElementById('chipAbertas');
  btn.classList.toggle('ativo', soAbertas);
  btn.setAttribute('aria-pressed', String(soAbertas));
  btn.querySelector('.chip-label').textContent = 'Abertas agora (' + qtdAbertas + ')';
}
document.getElementById('chipAbertas').addEventListener('click', () => {
  soAbertas = !soAbertas;
  renderFiltros(TODOS);
  filtrar();
});
document.getElementById('busca').addEventListener('input', debounce(filtrar, 180));
document.getElementById('limparFiltros').addEventListener('click', () => {
  document.getElementById('busca').value = '';
  soAbertas = false;
  areaAtiva = 'Todas';
  atualizarArea();
  setSortOpcao('padrao');
  definirPublico('');
  renderFiltros(TODOS);
});

function prepararSeletor(btn, menu, escolher) {
  const abrir = estado => {
    btn.setAttribute('aria-expanded', String(estado));
    btn.classList.toggle('aberto', estado);
    menu.classList.toggle('aberto', estado);
  };
  btn.addEventListener('click', () => {
    const estado = !menu.classList.contains('aberto');
    seletores.forEach(seletor => seletor.abrir(false));
    abrir(estado);
  });
  btn.addEventListener('keydown', e => {
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    seletores.forEach(seletor => seletor.abrir(false));
    abrir(true);
    (menu.querySelector('.ativo') || menu.querySelector('button'))?.focus();
  });
  menu.addEventListener('click', e => {
    const opcao = e.target.closest('button');
    if (!opcao) return;
    escolher(opcao);
    abrir(false);
    btn.focus();
  });
  menu.addEventListener('keydown', e => {
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    const opcoes = [...menu.querySelectorAll('button')];
    const atual = opcoes.indexOf(document.activeElement);
    const indice = { Home: 0, End: opcoes.length - 1, ArrowUp: (atual - 1 + opcoes.length) % opcoes.length,
      ArrowDown: (atual + 1) % opcoes.length }[e.key];
    e.preventDefault();
    opcoes[indice]?.focus();
  });
  return { btn, menu, abrir };
}

function marcarOpcao(menu, atributo, valor) {
  for (const opcao of menu.querySelectorAll('button')) {
    const ativo = opcao.dataset[atributo] === valor;
    opcao.classList.toggle('ativo', ativo);
    opcao.setAttribute('aria-pressed', String(ativo));
  }
}

const opcoesPublico = new Map([['', 'Todos os públicos'],
  ...Array.from({ length: 12 }, (_, i) => [String(i + 1),
    i < 9 ? (i + 1) + 'º ano do fundamental' : (i - 8) + 'ª série do médio']), ['idade', 'Por idade']]);

const seletoresPublico = ['catalogo', 'cal'].map(prefixo => {
  const btn = document.getElementById(prefixo + 'PublicoBtn');
  const menu = document.getElementById(prefixo + 'PublicoMenu');
  for (const [valor, label] of opcoesPublico) {
    const opcao = document.createElement('button');
    opcao.type = 'button';
    opcao.className = 'area-dropdown-option';
    opcao.dataset.publico = valor;
    opcao.textContent = label;
    menu.append(opcao);
  }
  marcarOpcao(menu, 'publico', '');
  return prepararSeletor(btn, menu, opcao => {
    if (prefixo === 'cal') definirPublicoCalendario(opcao.dataset.publico);
    else definirPublico(opcao.dataset.publico);
  });
});
const seletores = [
  prepararSeletor(document.getElementById('sortBtn'), document.getElementById('sortDropdown'),
    opcao => {
      setSortOpcao(opcao.dataset.sort);
      if (catalogoDisponivel) filtrar();
    }),
  prepararSeletor(document.getElementById('areaDropdownBtn'), document.getElementById('areaDropdownMenu'), opcao => {
    areaAtiva = opcao.dataset.area;
    atualizarArea();
    filtrar();
  }),
  prepararSeletor(document.getElementById('calTipoBtn'), document.getElementById('calTipoMenu'), opcao => {
    definirTipoCalendario(opcao.dataset.tipo);
    if (calendarioCarregado) renderCalendario();
  }),
  prepararSeletor(document.getElementById('calAreaBtn'), document.getElementById('calAreaMenu'), opcao => {
    calAreaAtiva = opcao.dataset.area;
    atualizarArea('calArea', calAreaAtiva);
    if (calendarioCarregado) renderCalendario();
  }),
  ...seletoresPublico
];
marcarOpcao(document.getElementById('sortDropdown'), 'sort', 'padrao');

document.addEventListener('click', e => {
  for (const s of seletores) if (!s.btn.contains(e.target) && !s.menu.contains(e.target)) s.abrir(false);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  for (const s of seletores) {
    if (!s.menu.classList.contains('aberto')) continue;
    if (s.menu.contains(document.activeElement)) s.btn.focus();
    s.abrir(false);
  }
});

function atualizarArea(prefixo = 'areaDropdown', area = areaAtiva) {
  const btn = document.getElementById(prefixo + 'Btn');
  const nome = area === 'Todas' ? 'Todas as áreas' : area;
  btn.querySelector('.btn-label').textContent = nome;
  btn.classList.toggle('ativo', area !== 'Todas');
  btn.setAttribute('aria-label', 'Área: ' + nome);
  marcarOpcao(document.getElementById(prefixo + 'Menu'), 'area', area);
}
function renderAreaDropdown(registros, prefixo = 'areaDropdown', area = areaAtiva) {
  const menu = document.getElementById(prefixo + 'Menu');
  const areas = ['Todas', ...new Set(registros.map(o => o.area).filter(Boolean))];
  menu.replaceChildren(...areas.map(area => {
    const opcao = document.createElement('button');
    opcao.type = 'button';
    opcao.className = 'area-dropdown-option';
    opcao.dataset.area = area;
    if (area !== 'Todas') {
      const ponto = document.createElement('span');
      ponto.className = 'area-cor-dot';
      ponto.style.backgroundColor = fichaArea(area).cor;
      ponto.setAttribute('aria-hidden', 'true');
      opcao.append(ponto);
    }
    opcao.append(area === 'Todas' ? 'Todas as áreas' : area);
    return opcao;
  }));
  const selecionada = areas.includes(area) ? area : 'Todas';
  atualizarArea(prefixo, selecionada);
  return selecionada;
}
function atualizarSeletorPublico(prefixo, valor) {
  const btn = document.getElementById(prefixo + 'PublicoBtn');
  const menu = document.getElementById(prefixo + 'PublicoMenu');
  const label = opcoesPublico.get(valor);
  btn.querySelector('.btn-label').textContent = label;
  btn.setAttribute('aria-label', 'Público-alvo: ' + label);
  btn.classList.toggle('ativo', Boolean(valor));
  marcarOpcao(menu, 'publico', valor);
}

function definirPublico(valor) {
  publicoAtivo = valor;
  atualizarSeletorPublico('catalogo', valor);
  if (catalogoDisponivel) filtrar();
}

function definirPublicoCalendario(valor) {
  calPublicoAtivo = valor;
  atualizarSeletorPublico('cal', valor);
  if (calendarioCarregado) renderCalendario();
}

function faixaAnoEscolar(publico) {
  const segmento = norm(publico).match(/^(?:ensino )?fundamental (i{1,2}|[12])$/);
  if (segmento) return /^[i1]$/.test(segmento[1]) ? [1, 5] : [6, 9];
  const texto = norm(publico)
    .replace(/(?:ensino )?fundamental(?:\s+(?:ii|i|[12])\b)?|\bfund\s*\.?\s*[12]?\b/g, ' ef ')
    .replace(/(?:ensino )?medio\b/g, ' em ')
    .replace(/\b(?:ano|serie|do|da)\b|[ºª°]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const segmentos = { ef: [1, 9], em: [10, 12], 'anos iniciais': [1, 5], 'anos finais': [6, 9] };
  if (Object.hasOwn(segmentos, texto)) return segmentos[texto];
  const intervalo = texto.match(/^([1-9])(?: (ef|em))? (?:ao?|ate|[-–]) ([1-9])(?: (ef|em))?$/);
  const unico = texto.match(/^([1-9]) (ef|em)$/);
  const numero = (n, nivel) => nivel === 'em' ? (+n <= 3 ? +n + 9 : NaN) : +n;
  if (unico) {
    const ano = numero(unico[1], unico[2]);
    return Number.isFinite(ano) ? [ano, ano] : null;
  }
  if (!intervalo) return null;
  const [, a, nivelA, b, nivelB] = intervalo;
  if (!nivelA && !nivelB) return null;
  const inicio = numero(a, nivelA || nivelB), fim = numero(b, nivelB || nivelA);
  return inicio <= fim ? [inicio, fim] : null;
}

function faixaEtaria(publico) {
  const texto = norm(publico).replace(/[–—]/g, '-').replace(/\s+/g, ' ')
    .replace(/^(?:faixa etaria|idade)\s*:\s*/, '')
    .replace(/^(idade minima|idade maxima)\s*:\s*/, (_, rotulo) => rotulo === 'idade minima' ? 'a partir de ' : 'ate ')
    .replace(/^idade (?=(?:de|ate) )/, '')
    .replace(/ anos? de idade$/, ' anos');
  const faixa = texto.match(/^(?:de |(?:idade )?entre )?(\d{1,3})\s*(?:a|ate|e|-)\s*(\d{1,3}) anos?$/);
  if (faixa) return +faixa[1] <= +faixa[2] && +faixa[2] <= 120 ? [+faixa[1], +faixa[2]] : null;
  const extremidade = texto.match(/^(?:(ate|a partir de|minimo de) )?(\d{1,3}) anos?$/);
  if (!extremidade || +extremidade[2] > 120) return null;
  const [, modo, idade] = extremidade;
  return [modo === 'ate' ? 0 : +idade, modo && modo !== 'ate' ? 120 : +idade];
}

function atendeFiltroPublico(publico, filtro) {
  if (!filtro) return true;
  const partes = (publico || '').split(/\s*[;|]\s*/);
  if (filtro === 'idade') return partes.some(parte => faixaEtaria(parte));
  return partes.some(parte => {
    const faixa = faixaAnoEscolar(parte);
    return faixa && Number(filtro) >= faixa[0] && Number(filtro) <= faixa[1];
  });
}
const ICONES_AREA = {
  matematica: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
  fisica: '<circle cx="12" cy="12" r="1"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
  quimica: '<path d="M8 3h8m-6 0v6l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M7 14h10"/>',
  biologia: '<path d="M20 4c-9 0-14 4-14 10a4 4 0 0 0 4 4c6 0 10-5 10-14ZM4 20l9-9"/>',
  astronomia: '<path d="m3 11 14-7 3 6-14 7zm8 4-3 6m4-6 4 6m2-15 3-1m-1 4 2-1"/>',
  tecnologia: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5m-3-13-4 16"/>',
  economia: '<path d="M4 20V4m0 16h16M8 16l4-5 3 2 5-7m-4 0h4v4"/>',
  humanas: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/>',
  linguagens: '<path d="M3 5h7a2 2 0 0 1 2 2v13a3 3 0 0 0-3-3H3zm18 0h-7a2 2 0 0 0-2 2v13a3 3 0 0 1 3-3h6z"/>',
  ciencias: '<path d="M4 20h16M8 20v-3m8 3v-3M9 4h4v8H9zM11 4V2m2 8a5 5 0 0 1 0 10M6 15h8"/>'
};
const AREAS = {
  matematica: 'matematica', fisica: 'fisica', quimica: 'quimica', biologia: 'biologia', astronomia: 'astronomia',
  tecnologia: 'tecnologia', informatica: 'tecnologia', robotica: 'tecnologia',
  economia: 'economia', financas: 'economia', historia: 'humanas', geografia: 'humanas', humanas: 'humanas',
  linguistica: 'linguagens', portugues: 'linguagens', linguagens: 'linguagens', ciencias: 'ciencias'
};
function fichaArea(area) {
  const chave = norm(area);
  const tom = Object.entries(AREAS).find(([nome]) => chave.includes(nome))?.[1] || 'ciencias';
  return { cor: 'var(--tom-' + tom + ')', icone: ICONES_AREA[tom] };
}

function classificarParticipacao(valor) {
  const texto = norm(valor).replace(/\s+/g, ' ').replace(/[.!]$/, '');
  if (/^(?:(?:participacao|inscricao)\s+)?(?:(?:apenas|so|somente|exclusivamente) )?(?:por|mediante) convite(?: do organizador)?$/.test(texto)) return 'convite';
  if (/\b(?:a confirmar|nao (?:informad[ao]|definid[ao])|sem inscricao|desconhecid[ao])\b/.test(texto)) return 'indefinida';
  if (/\b(?:escola|individual|direta|estudante|publica)\b/.test(texto)) return 'inscricao';
  return 'indefinida';
}

const formatoDataAgenda = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric'
});

function formatarPeriodoAgenda(periodo) {
  if (!periodo) return 'Data a confirmar';
  const { inicio, fim } = periodo;
  const data = formatoDataAgenda.format(inicio);
  return fim && +fim !== +inicio ? `${data} a ${formatoDataAgenda.format(fim)}` : data;
}

function htmlCamposFicha(campos) {
  const linhas = campos.filter(([, valor]) => valor).map(([rotulo, valor, classe]) =>
    `<div><dt>${rotulo}</dt><dd${classe ? ` class="${classe}"` : ''}>${esc(valor)}</dd></div>`
  ).join('');
  return linhas ? `<dl class="ficha-campos">${linhas}</dl>` : '';
}

function urlFicha(valor) {
  const texto = valor?.trim();
  if (!texto || /[\s\\]/.test(texto)) return '';
  if (/^[a-z][\w+.-]*:/i.test(texto) && !/^https?:\/\//i.test(texto)) return '';
  const url = normalizarURL(texto);
  if (!isValidURL(url)) return '';
  const { hostname, username, password } = new URL(url);
  const temDominio = /^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z](?:[a-z\d-]*[a-z\d])?\.?$/i.test(hostname);
  return !username && !password && temDominio ? url : '';
}

const LINKS_FICHA = [
  ['site', 'Site oficial', '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>'],
  ['instagram', 'Instagram', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>'],
  ['informacoesUrl', 'Mais informações', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>'],
  ['edital', 'Edital oficial', '<path d="M6 3h9l3 3v15H6zM9 10h6M9 14h6"/>'],
  ['regulamento', 'Regulamento', '<path d="M6 3h9l3 3v15H6zM9 10h6M9 14h6"/>']
];

function iconeLinkFicha(conteudo) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${conteudo}</svg>`;
}

function htmlLinksFicha(item, tematico = false) {
  const links = LINKS_FICHA.map(([campo, rotulo, icone]) => {
    const url = urlFicha(item[campo]) ||
      (campo === 'informacoesUrl' && urlFicha(item.detalhes));
    return url ? `<a class="ficha-acao" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${rotulo} (abre em nova aba)">${iconeLinkFicha(icone)}${rotulo}</a>` : '';
  });
  if (item.detalhes && !urlFicha(item.detalhes)) {
    links.push(`<button type="button" class="ficha-acao ficha-acao-principal modal-detalhes-btn" onclick="mostrarDetalheOlimpiada()">${iconeLinkFicha(LINKS_FICHA.find(([campo]) => campo === 'informacoesUrl')[2])}Ver detalhes</button>`);
  }
  const acoes = links.join('');
  const classe = tematico ? 'ficha-acoes ficha-acoes-tematicas' : 'ficha-acoes';
  return acoes ? `<div class="${classe}">${acoes}</div>` : '';
}

function abrirModal(o, origem) {
  const overlay = document.getElementById('modalOverlay');
  const modal = document.getElementById('modal');
  overlay.style.setProperty('--modal-color', fichaArea(o.area).cor);
  modal.style.setProperty('--modal-color', fichaArea(o.area).cor);
  modal.scrollTop = 0;
  document.getElementById('modalBadge').className = 'modal-badge ficha-area';
  document.getElementById('modalBadge').textContent = o.area;
  document.getElementById('modalTitulo').textContent = o.nome;

  const participacao = classificarParticipacao(o.inscricao);
  const comoParticipar = o.inscricao?.trim() ? o.inscricao : '';
  let body = htmlCamposFicha([
    ['Público-alvo', o.publico], ['Organização', o.organizacao],
    ['Como participar', comoParticipar, 'ficha-forma-inscricao']
  ]);
  if (!comoParticipar) {
    body += '<p class="ficha-participacao">Forma de participação a verificar</p>';
  } else if (participacao === 'convite') {
    body += '<p class="ficha-participacao portal-convite">Participação por convite</p>';
  } else if (participacao === 'inscricao' && !o._inscricao.dIni && !o._inscricao.dFim) {
    body += '<p class="ficha-participacao">Datas de inscrição ainda não divulgadas</p>';
  }
  body += '<section class="modal-section" id="fichaCronograma" aria-label="Datas oficiais"></section>';
  if (o.obs.length) {
    body += '<section class="modal-section"><h3 class="modal-section-title">Observações</h3>' +
      o.obs.map(item => '<p class="ficha-observacao">' + esc(item) + '</p>').join('') + '</section>';
  }
  body += htmlLinksFicha(o, true);
  modalBodyOriginal = body;
  modalOlimpiadaAtual = o;
  document.getElementById('modalBody').innerHTML = body;
  abrirPainelLateral(origem);
  atualizarCronogramaFicha();
  if (!calendarioCarregado) carregarCalendario().then(atualizarCronogramaFicha);
}

function atualizarCronogramaFicha() {
  const secao = document.getElementById('fichaCronograma');
  const o = modalOlimpiadaAtual;
  if (!secao || !o || !document.getElementById('modalOverlay').classList.contains('aberto')) return;

  const eventos = eventosCalendario.filter(item => item._periodo &&
    (item._tipo === 'inscricao' ? item.id : item.olimpiadaId) === o.id
  ).sort((a, b) => a._periodo.inicio - b._periodo.inicio);

  const aviso = !calendarioCarregado ? 'Carregando datas…'
    : Object.values(fontesCalendario).some(ok => !ok) ? 'Algumas datas não puderam ser carregadas.'
    : eventos.length ? '' : 'Sem eventos oficiais no calendário.';
  secao.innerHTML = '<h3 class="modal-section-title">Datas oficiais</h3>' +
    (aviso ? '<p class="ficha-aviso">' + aviso + '</p>' : '') +
    Object.entries(TIPOS_CALENDARIO).map(([tipo, dados]) => {
      const linhas = eventos.filter(item => item._tipo === tipo).map(item =>
        '<li><b>' + formatarPeriodoAgenda(item._periodo) + '</b><span>' + esc(item.fase || dados.singular) + '</span></li>'
      ).join('');
      return linhas ? '<div class="ficha-grupo" style="--tipo-cor:' + dados.cor + '"><h4>' + dados.plural +
        '</h4><ul class="ficha-cronograma">' + linhas + '</ul></div>' : '';
    }).join('');
}

/* Troca o conteúdo do modal de Olimpíadas para o box de detalhamento
   (logomarca + texto formatado da coluna "detalhes"), sem abrir um segundo
   overlay — reaproveita o mesmo foco/inert/focus-trap já ativos. */
let modalBodyOriginal = '';
let modalOlimpiadaAtual = null;

function mostrarDetalheOlimpiada() {
  const o = modalOlimpiadaAtual;
  if (!o) return;
  let html = `<div class="modal-detalhe-texto">${parseTextoDetalhe(o.detalhes, 3)}</div>`;
  html += `<button type="button" class="modal-voltar-btn" onclick="voltarDoDetalhe()"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>Voltar</button>`;

  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modal').scrollTop = 0;
  const detalhes = document.querySelector('.modal-detalhe-texto');
  const inicio = detalhes.querySelector('h3, p, li') || detalhes;
  inicio.tabIndex = -1;
  inicio.focus({ preventScroll: true });
}

/* Restaura o conteúdo original do modal (informações gerais da olimpíada),
   sem fechar/reabrir o modal — inverso de mostrarDetalheOlimpiada(). */
function voltarDoDetalhe() {
  document.getElementById('modalBody').innerHTML = modalBodyOriginal;
  atualizarCronogramaFicha();
  document.querySelector('.modal-detalhes-btn')?.focus();
}

const fundoPainel = document.querySelectorAll('body > :is(header, .page-nav, main, footer, .atalho-conteudo, .back-top, .toast)');

function podeReceberFoco(elemento) {
  return elemento?.isConnected && elemento.getClientRects().length > 0 &&
    !elemento.closest('[inert]') && !elemento.matches(':disabled') &&
    getComputedStyle(elemento).visibility === 'visible';
}

function abrirPainelLateral(origem = document.activeElement) {
  const overlay = document.getElementById('modalOverlay');
  if (!overlay.classList.contains('aberto')) ultimoFocoModal = origem;
  overlay.inert = false;
  overlay.classList.add('aberto');
  document.body.style.overflow = 'hidden';
  document.getElementById('modalTitulo').focus({ preventScroll: true });
  fundoPainel.forEach(elemento => { elemento.inert = true; });
}

function fecharModal() {
  const overlay = document.getElementById('modalOverlay');
  if (!overlay.classList.contains('aberto')) return;
  overlay.classList.remove('aberto');
  overlay.inert = true;
  document.body.style.overflow = '';
  fundoPainel.forEach(elemento => { elemento.inert = false; });
  const destino = podeReceberFoco(ultimoFocoModal) ? ultimoFocoModal : document.querySelector('.page-section.ativa');
  destino?.focus();
  ultimoFocoModal = null;
}
document.getElementById('modalFechar').addEventListener('click', fecharModal);
document.getElementById('modalOverlay').addEventListener('click', e => { if(e.target===document.getElementById('modalOverlay')) fecharModal(); });
document.addEventListener('keydown', e => { if(e.key==='Escape') fecharModal(); });
criarFocusTrap(document.getElementById('modal'));

/* RENDER CARDS */
function statusCartao(status) {
  return statusLabel(status).replace(/^[^A-Za-z]+/, '');
}

function datasCartao(inicio, fim) {
  return [
    inicio && '<span>Abertura <b>' + formatoDataAgenda.format(inicio) + '</b></span>',
    fim && '<span>Encerramento <b>' + formatoDataAgenda.format(fim) + '</b></span>'
  ].filter(Boolean).join('');
}

function cartaoPortal({ item, titulo, etiqueta, cor, marca, descricao, rotulo, informacao, status, convite, acao = 'Ver ficha completa', acessivel = acao + ': ' + titulo }) {
  return `<article class="card portal-card" style="--tom:${cor}" data-idx="${item._idx}" role="button" tabindex="0"
    aria-haspopup="dialog" aria-label="${esc(acessivel)}">
    <div class="portal-card-corpo">
      <div class="portal-card-topo"><span class="portal-etiqueta">${esc(etiqueta || 'Olimpíada')}</span><span class="portal-marca" aria-hidden="true">${marca}</span></div>
      <h2>${esc(titulo)}</h2>
      ${descricao ? '<p>' + esc(descricao) + '</p>' : ''}
    </div>
    <div class="portal-card-info${convite ? ' portal-convite' : ''}">
      <strong>${esc(rotulo)}</strong>${informacao ? '<div>' + informacao + '</div>' : ''}
    </div>
    <div class="portal-card-rodape"><span>${esc(status)}</span><span class="portal-acao">${esc(acao)} <span aria-hidden="true">↗</span></span></div>
  </article>`;
}

function renderCards(lista) {
  const grid = document.getElementById('grid');
  if (!lista.length) {
    grid.innerHTML = `<div class="estado"><span class="icon">🔍</span><h2>Nenhuma olimpíada encontrada</h2><p>Tente outro filtro ou termo de busca.</p></div>`;
    document.getElementById('statsTexto').innerHTML = ''; return;
  }
  const abertas = lista.filter(o => ['aberta','urgente'].includes(o._status)).length;
  document.getElementById('statsTexto').innerHTML =
    `<strong>${lista.length}</strong> olimpíada${lista.length!==1?'s':''}${areaAtiva!=='Todas'?` em <em>${esc(areaAtiva)}</em>`:''}` +
    (abertas>0 && !soAbertas ? ` &nbsp;·&nbsp; <span style="color:var(--aberta);font-weight:600">${abertas} com inscrições abertas</span>` : '');

  grid.innerHTML = lista.map(o => {
    const participacao = classificarParticipacao(o.inscricao);
    const { dIni, dFim } = o._inscricao;
    const datas = participacao !== 'convite' ? datasCartao(dIni, dFim) : '';
    const rotulo = participacao === 'convite' ? 'Participação por convite'
      : participacao === 'indefinida' ? 'Forma de participação a verificar' : 'Inscrições';
    const aviso = participacao === 'inscricao' && !datas ? 'Datas ainda não divulgadas' : '';
    const status = participacao === 'inscricao' && datas ? statusCartao(o._status) : '';
    const info = fichaArea(o.area);
    return cartaoPortal({
      item: o, titulo: o.nome, etiqueta: o.area, cor: info.cor, marca: iconeLinkFicha(info.icone),
      descricao: o.publico,
      rotulo, informacao: datas || esc(aviso), status, convite: participacao === 'convite'
    });
  }).join('');
}

/* Delegação de eventos: um único par de listeners fixo em #grid, em vez de
   religar N listeners a cada re-render (a cada busca/filtro/ordenação). Além
   de mais eficiente, garante que Enter/Espaço sempre chamem preventDefault(),
   evitando que a barra de espaço tente rolar a página ao ativar um card
   focado — mesmo comportamento que os cards de prova já tinham, agora
   consistente nos dois lugares. */
document.getElementById('grid').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) abrirModal(TODOS[+card.dataset.idx], card);
});
document.getElementById('grid').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.card');
  if (!card) return;
  e.preventDefault();
  abrirModal(TODOS[+card.dataset.idx], card);
});

/* BACK TO TOP */
const backTop = document.getElementById('backTop');
window.addEventListener('scroll', () => {
  backTop.classList.toggle('visivel', window.scrollY > 400);
}, { passive: true });
backTop.addEventListener('click', () => scrollSuave({ top: 0 }));

/* TOAST */
function mostrarToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('visivel');
  setTimeout(() => t.classList.remove('visivel'), 2500);
}

/* LOGO DO CABEÇALHO (voltar à tela inicial) — é role="button" custom
   (não <button> nativo, ver comentário no CSS), então precisa do mesmo
   tratamento manual de ativação por teclado usado pelos demais elementos
   role="button" do app (Enter/Espaço acionam o clique). */
document.querySelector('.header-voltar-inicio').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  trocarAba('inicio');
});

/* ===== TROCA DE ABAS ===== */
const ABAS_ORDEM = ['olimpiadas', 'calendario', 'vagas', 'trilhas', 'galeria'];
const ABA_TAB_ID = { olimpiadas: 'tabOlimpiadas', calendario: 'tabCalendario', vagas: 'tabVagas', trilhas: 'tabTrilhas', galeria: 'tabGaleria' };
const tituloInicio = document.title;
const metaDescricao = document.querySelector('meta[name="description"]');
const descricaoInicio = metaDescricao.content;

const atalhoConteudo = document.querySelector('.atalho-conteudo');
atalhoConteudo.addEventListener('click', evento => {
  evento.preventDefault();
  const secao = document.querySelector('.page-section.ativa');
  secao.focus({ preventScroll: true });
  secao.scrollIntoView({ block: 'start' });
});

function trocarAba(aba, registrar = true, restaurarFoco = false) {
  seletores.forEach(seletor => seletor.abrir(false));
  if (aba !== 'olimpiadas') document.getElementById('toast').classList.remove('visivel');
  if (aba === 'resultados') aba = 'calendario';
  if (aba !== 'inicio' && !ABAS_ORDEM.includes(aba)) aba = 'inicio';
  const selecionada = ABA_TAB_ID[aba] ? document.getElementById(ABA_TAB_ID[aba]) : null;
  const idSecao = selecionada?.getAttribute('aria-controls') || 'secaoInicio';
  const secaoAtual = document.getElementById(idSecao);
  const mudouSecao = !secaoAtual.classList.contains('ativa');
  if (mudouSecao) fecharModal();
  const focoAnterior = document.activeElement;
  document.title = selecionada
    ? secaoAtual.querySelector('h1').textContent.trim() + ' | Guia Olímpico'
    : tituloInicio;
  metaDescricao.content = secaoAtual.dataset.descricao || descricaoInicio;
  document.querySelectorAll('.page-section').forEach(secao => secao.classList.toggle('ativa', secao.id === idSecao));
  document.querySelectorAll('.page-tab').forEach(tab => {
    const ativo = tab === selecionada;
    tab.classList.toggle('ativo', ativo);
    tab.setAttribute('aria-selected', String(ativo));
    tab.tabIndex = ativo ? 0 : -1;
  });
  document.body.classList.toggle('modo-entrada', aba === 'inicio');
  atalhoConteudo.setAttribute('href', '#' + idSecao);
  if (registrar && location.hash !== '#' + aba) history.pushState(null, '', '#' + aba);
  const foco = selecionada || document.querySelector('.inicio-card');
  if (registrar) foco?.focus({ preventScroll: true });
  else if (restaurarFoco && mudouSecao && (focoAnterior === document.body || !podeReceberFoco(focoAnterior))) {
    (selecionada || secaoAtual).focus({ preventScroll: true });
  }
  scrollSuave({ top: 0 });
  atualizarDataDoPainel();
  if (aba === 'olimpiadas') carregarOlimpiadas();
  if (aba === 'calendario') carregarCalendario();
  if (aba === 'vagas') carregarVagas();
  if (aba === 'trilhas') carregarTrilhas();
  if (aba === 'galeria') document.dispatchEvent(new Event('guia:galeria'));
}

function abrirAbaDaURL(restaurarFoco = false) {
  trocarAba(location.hash.slice(1) || 'inicio', false, restaurarFoco);
}
window.addEventListener('popstate', () => abrirAbaDaURL(true));
document.querySelector('.rodape-guia').addEventListener('click', evento => {
  const link = evento.target.closest('a[href^="#"]');
  if (!link || evento.button || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
  evento.preventDefault();
  trocarAba(link.hash.slice(1));
});

document.querySelector('.page-nav')?.addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const atual = e.target.closest('.page-tab');
  if (!atual) return;
  const abaAtual = ABAS_ORDEM.find(a => ABA_TAB_ID[a] === atual.id);
  if (!abaAtual) return;
  e.preventDefault();
  const i = ABAS_ORDEM.indexOf(abaAtual);
  let prox;
  if (e.key === 'ArrowLeft')       prox = ABAS_ORDEM[(i - 1 + ABAS_ORDEM.length) % ABAS_ORDEM.length];
  else if (e.key === 'ArrowRight') prox = ABAS_ORDEM[(i + 1) % ABAS_ORDEM.length];
  else if (e.key === 'Home')       prox = ABAS_ORDEM[0];
  else                             prox = ABAS_ORDEM[ABAS_ORDEM.length - 1];
  trocarAba(prox);
  document.getElementById(ABA_TAB_ID[prox]).focus();
});

/* ---------- Helpers compartilhados: calendário em grade (provas e resultados) ----------
   Descobrem se um _periodo (já parseado por parsePeriodoProva) cai num dia
   específico do mês exibido, e filtram uma lista de provas/resultados para
   os que caem naquele dia. Períodos com intervalo (eRange) marcam TODOS os
   dias entre início e fim — não só o dia de início — para não passar a
   falsa impressão de que a prova dura um dia só. */
function rolarERealcarLista(bodyEl) {
  if (!bodyEl) return;
  bodyEl.scrollIntoView({ behavior: prefereReduzirMovimento ? 'auto' : 'smooth', block: 'start' });
}

/* Um período "toca" um mês quando pelo menos um dia dele cai naquele mês —
   não só quando o período COMEÇA naquele mês. Sem essa distinção, uma prova
   que começa em julho e vai até agosto (ex.: 30/07 a 02/08) acendia a
   bolinha certa nos dias 1 e 2 de agosto na grade (que olha o período
   inteiro), mas o card correspondente sumia da lista de agosto — porque a
   lista só olhava o mês do INÍCIO do período. A bolinha estava certa; a
   lista de baixo é que ficava incompleta. */
function periodoTocaMes(per, ano, mes) {
  if (!per) return false;
  const fimPer    = per.fim || per.inicio;
  const inicioMes = new Date(ano, mes, 1);
  const fimMes    = new Date(ano, mes + 1, 0);
  return fimPer >= inicioMes && per.inicio <= fimMes;
}

/* Todos os meses (ano+mês) tocados por um período — usado para montar a
   navegação por mês. Sem isso, um período que vaza para o mês seguinte só
   ganhava chip/navegação no mês do início; se nenhuma outra prova começasse
   no mês seguinte, ficava impossível nem navegar até lá para ver o card. */
function mesesTocadosPeloPeriodo(per) {
  const meses = [];
  if (!per) return meses;
  const fimPer = per.fim || per.inicio;
  let ano = per.inicio.getFullYear(), mes = per.inicio.getMonth();
  const anoFim = fimPer.getFullYear(), mesFim = fimPer.getMonth();
  let protecao = 0; // evita loop grande demais se algum período mal-formado escapar das validações do parser
  while ((ano < anoFim || (ano === anoFim && mes <= mesFim)) && protecao < 36) {
    meses.push({ ano, mes });
    mes++;
    if (mes > 11) { mes = 0; ano++; }
    protecao++;
  }
  return meses;
}
/* Limite de bolinhas desenhadas por célula — acima disso, mostra "+N" em vez
   de continuar empilhando bolinhas, que ficariam ilegíveis em meses cheios
   (ex.: setembro/outubro, quando várias 2ªs fases coincidem). */

/* ===== CALENDÁRIO DE PROVAS ===== */
// Mesma planilha publicada, aba "Datas" (gid identificado na URL de edição)

const MESES_PT       = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const MESES_PT_LONGO = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

let eventosPublicos = [];
let calMesAtual   = null;
let calDiaSelecionado = null; // dia (1-31) escolhido na grade do mês, ou null = mês inteiro
/* Mesmo raciocínio do "primeiraRender" da aba Olimpíadas (evitar repetir a
   animação de entrada escalonada a cada re-render), adaptado ao calendário:
   a animação toca ao ENTRAR num mês (troca de mês ou carregamento inicial —
   conteúdo genuinamente novo na tela) mas não a cada busca dentro do mesmo
   mês (calFiltrar), evitando o "flicker" de reanimação a cada pausa de
   digitação. */

/* ---------- Parser de data/período ----------
   Suporta: "22/07/2025", "22/07", "22 a 25/07/2025", "22 a 25/07",
            "22-25/07/2025", "22/07 a 25/07/2025", "22/07 a 25/07" etc. */
/* Valida se um dia/mês, como digitados na planilha (mês 1-12, não o índice
   0-11 do JS Date), formam uma data de calendário real. new Date(ano, mes,
   dia) NUNCA lança erro para valores fora da faixa — ela "rola" o excesso
   silenciosamente para o mês/ano seguinte (ex.: new Date(2026, 7, 32) vira
   1º de setembro sem avisar nada). Essa checagem evita construir uma Date a
   partir de dia/mês inválidos (typo de digitação na planilha), tratando como
   "o padrão não bateu" em vez de aceitar o valor rolado e acender uma
   bolinha fantasma num dia sem nenhuma relação com o evento real. */
function diaMesValido(dia, mes1a12) {
  if (mes1a12 < 1 || mes1a12 > 12 || dia < 1) return false;
  const diasNoMes = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes1a12 - 1]; // fevereiro liberal (29) só para não recusar 29/02 de ano bissexto — dataBate(), abaixo, fecha a lacuna que isso abre (29/02 fora de ano bissexto) depois que o ano real já foi resolvido
  return dia <= diasNoMes;
}

/* BUGFIX: diaMesValido() sozinha não pega 29/02 num ano NÃO-bissexto — ela
   valida dia/mês antes de o ano do período ser conhecido, e por isso trata
   fevereiro como tendo sempre 29 dias (liberal o bastante pra não recusar um
   29/02 legítimo de ano bissexto). O mesmo problema que o comentário de
   diaMesValido() descreve (new Date() rola silenciosamente um dia/mês
   inválido pro seguinte, sem avisar nada) reaparece aqui especificamente
   para 29/02 em ano comum: new Date(2027, 1, 29) vira 1º de março de 2027
   sem erro nenhum. dataBate() faz a mesma checagem que parseDateBR() já
   fazia (mais abaixo, para as datas de inscrição da aba Olimpíadas) — mas
   só pode rodar DEPOIS que o ano de cada lado do período já foi resolvido
   (incluindo a herança de ano entre início/fim), por isso vive separada de
   diaMesValido() em vez de dentro dela. */
function dataBate(d, mes1a12, dia) {
  return d.getMonth() === mes1a12 - 1 && d.getDate() === dia;
}

function parsePeriodoProva(str) {
  if (!str) return null;
  str = str.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const inicio = parseDateBR(str);
    return inicio ? { inicio, fim: null, eRange: false, textoOriginal: str } : null;
  }

  // Padrão 1: DD/MM[/AAAA] a|até|- DD/MM[/AAAA]  (data completa nos dois lados)
  // BUGFIX (auditoria 2026-07): âncora "^" adicionada às 3 regexes desta
  // função (Padrões 1, 2 e 3) — antes, sem âncora, o padrão casava com a
  // PRIMEIRA ocorrência em qualquer ponto da célula, então uma anotação
  // manual como "Prova 2 - 25/07" podia ser lida como um intervalo "2 a
  // 25/07" fantasma. A coluna "Data" só deveria conter a data/período em
  // si (ver comentário no topo do parser), então exigir que o padrão comece
  // no início do texto (já trimado) elimina esse falso-positivo sem afetar
  // nenhum dos formatos suportados (nenhum deles tem texto antes da data).
  const reFull = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(?:ao?|até|-)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i;
  const mFull  = str.match(reFull);
  if (mFull) {
    const d1 = parseInt(mFull[1], 10), m1 = parseInt(mFull[2], 10);
    const d2 = parseInt(mFull[4], 10), m2 = parseInt(mFull[5], 10);
    if (!diaMesValido(d1, m1) || !diaMesValido(d2, m2)) {
      // BUGFIX: retorna null aqui em vez de deixar a execução cair para os
      // padrões 2 e 3 mais abaixo sobre a MESMA string — eles não são
      // ancorados, então um trecho como "32/13 a 25/07" (mês 13 inválido)
      // ainda contém a substring "13 a 25/07", que bateria por acidente com
      // o padrão 2 (DD a DD/MM) e geraria um período fantasma sem nenhuma
      // relação com o dado real da planilha. Uma vez que o padrão MAIS
      // específico já reconheceu a forma "DD/MM a DD/MM" e os valores não
      // fazem sentido, tratamos como erro de digitação e paramos por aqui —
      // não tentamos "salvar" um fragmento com um padrão mais fraco.
      console.warn(`parsePeriodoProva: dia/mês inválido ignorado em "${str}".`);
      return null;
    }
    // BUGFIX: quando só UM dos lados do período traz o ano explícito (ex.:
    // "31/07 a 02/08/2027"), o lado sem ano precisa herdar o ano do OUTRO
    // lado — usar "hojeSemHora().getFullYear()" aqui (o ano real de hoje, não
    // o ano do evento) fazia esse lado cair no ano em que a página é
    // carregada, abrindo sem querer um período gigantesco entre "hoje" e a
    // data real do outro lado, que acendia bolinhas em dias completamente
    // sem relação com o evento (ex.: início de agosto). Só recorremos ao
    // ano real de hoje quando NENHUM dos dois lados informa ano.
    let y1 = mFull[3] ? parseInt(mFull[3].length===2?'20'+mFull[3]:mFull[3], 10) : null;
    let y2 = mFull[6] ? parseInt(mFull[6].length===2?'20'+mFull[6]:mFull[6], 10) : null;
    const y1Explicito = y1 !== null;
    const y2Explicito = y2 !== null;
    if (y1 === null && y2 === null) { y1 = y2 = hojeSemHora().getFullYear(); }
    else if (y1 === null) { y1 = y2; }
    else if (y2 === null) { y2 = y1; }

    let ini = new Date(y1, m1 - 1, d1);
    let fim = new Date(y2, m2 - 1, d2);
    // BUGFIX: período cruzando a virada do ano (ex.: "20/12 a 15/01") pode
    // ficar com o fim antes do início depois da herança de ano acima —
    // uma prova não pode terminar antes de começar. Três situações:
    // 1) Nenhum lado tinha ano explícito: os dois caem no ano corrente:
    //    assumimos que o fim é no ano seguinte (comportamento já existia).
    // 2) Só o INÍCIO não tinha ano (ex.: "28/12 a 05/01/2027"): ele herdou
    //    o ano do fim (2027), mas 28/12/2027 é DEPOIS de 05/01/2027 — o
    //    início pertence ao ano ANTERIOR ao do fim, não ao mesmo ano.
    // 3) Só o FIM não tinha ano (ex.: "28/12/2026 a 05/01"): ele herdou o
    //    ano do início (2026), mas 05/01/2026 é ANTES de 28/12/2026 — o
    //    fim pertence ao ano SEGUINTE ao do início, não ao mesmo ano.
    // Se os dois lados tinham ano explícito e mesmo assim fim < ini,
    // presumimos erro de digitação — não ambiguidade — e não tentamos
    // adivinhar a intenção (mesmo critério usado em parseDatasPeriodo(),
    // acima, para o par início/término da aba de olimpíadas).
    //
    // BUGFIX (auditoria 2026-07): as três correções acima só valem quando o
    // MÊS do fim vem antes do mês do início (m2 < m1) — só isso indica uma
    // virada de ano de verdade (ex.: dez -> jan). "fim < ini" sozinho não
    // basta: um dia trocado dentro do MESMO mês (ex.: "25/07 a 22/07", sem
    // ano) também cai em fim < ini com m2 === m1 — não é virada de ano, é
    // erro de digitação. Aplicar a mesma correção nesse caso somava 1 ano
    // inteiro ao fim e gerava um período fantasma de ~360 dias em vez de
    // rejeitar a entrada. Por isso a correção de ano agora só roda quando
    // m2 < m1; qualquer outro fim < ini (mesmo mês com dias trocados, ou os
    // dois lados com ano explícito e invertidos mesmo assim) é tratado como
    // erro de digitação, igual aos demais casos inválidos desta função.
    if (fim < ini) {
      if (m2 < m1 && !y1Explicito && !y2Explicito) {
        fim = new Date(y2 + 1, m2 - 1, d2);
      } else if (m2 < m1 && !y1Explicito) {
        ini = new Date(y1 - 1, m1 - 1, d1);
      } else if (m2 < m1 && !y2Explicito) {
        fim = new Date(y2 + 1, m2 - 1, d2);
      } else {
        console.warn(`parsePeriodoProva: período com fim anterior ao início ignorado em "${str}".`);
        return null;
      }
    }
    // BUGFIX: só agora, com o ano de cada lado já resolvido (incluindo a
    // herança de virada de ano acima), dá pra confirmar que a Date
    // construída bate exatamente com o dia/mês pretendidos — fecha a
    // lacuna do 29/02 em ano não-bissexto que diaMesValido() sozinha não
    // cobre (ver comentário dela e de dataBate() acima).
    if (!dataBate(ini, m1, d1) || !dataBate(fim, m2, d2)) {
      console.warn(`parsePeriodoProva: data inexistente (ex.: 29/02 fora de ano bissexto) ignorada em "${str}".`);
      return null;
    }
    return { inicio: ini, fim, eRange: true, textoOriginal: str };
  }

  // Padrão 2: DD a DD/MM[/AAAA]  (só o dia inicial, mês compartilhado)
  // BUGFIX (auditoria 2026-07): âncora "^" — mesmo raciocínio do Padrão 1 acima.
  const reRange = /^(\d{1,2})\s*(?:ao?|até|-)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i;
  const mRange  = str.match(reRange);
  if (mRange) {
    const d1 = parseInt(mRange[1], 10), d2 = parseInt(mRange[2], 10), mesR = parseInt(mRange[3], 10);
    if (!diaMesValido(d1, mesR) || !diaMesValido(d2, mesR)) {
      // BUGFIX: mesmo raciocínio do padrão 1 acima — não cai para o padrão 3
      // (data simples) sobre a mesma string, que poderia casar por acidente
      // com um fragmento dela.
      console.warn(`parsePeriodoProva: dia/mês inválido ignorado em "${str}".`);
      return null;
    }
    const y   = mRange[4] ? parseInt(mRange[4].length===2?'20'+mRange[4]:mRange[4], 10) : hojeSemHora().getFullYear();
    const ini = new Date(y, mesR - 1, d1);
    const fim = new Date(y, mesR - 1, d2);
    if (!dataBate(ini, mesR, d1) || !dataBate(fim, mesR, d2)) {
      console.warn(`parsePeriodoProva: data inexistente (ex.: 29/02 fora de ano bissexto) ignorada em "${str}".`);
      return null;
    }
    // BUGFIX (auditoria 2026-07): aqui os dois lados compartilham o mesmo
    // mês/ano — não existe cenário de virada de ano neste padrão. Se ainda
    // assim fim < ini, só pode ser dia inicial/final trocados na planilha
    // (ex.: "25 a 22/07"). Rejeitamos em vez de devolver um período às
    // avessas (que não acende nenhum dia na grade do calendário).
    if (fim < ini) {
      console.warn(`parsePeriodoProva: período com fim anterior ao início ignorado em "${str}".`);
      return null;
    }
    return { inicio: ini, fim, eRange: true, textoOriginal: str };
  }

  // Padrão 3: data simples DD/MM[/AAAA]
  // BUGFIX (auditoria 2026-07): âncora "^" — mesmo raciocínio do Padrão 1 acima.
  const reSingle = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/;
  const mSingle  = str.match(reSingle);
  if (mSingle) {
    const dS = parseInt(mSingle[1], 10), mS = parseInt(mSingle[2], 10);
    if (!diaMesValido(dS, mS)) {
      console.warn(`parsePeriodoProva: dia/mês inválido ignorado em "${str}".`);
      return null;
    }
    const y = mSingle[3] ? parseInt(mSingle[3].length===2?'20'+mSingle[3]:mSingle[3], 10) : hojeSemHora().getFullYear();
    const d = new Date(y, mS - 1, dS);
    if (!dataBate(d, mS, dS)) {
      console.warn(`parsePeriodoProva: data inexistente (ex.: 29/02 fora de ano bissexto) ignorada em "${str}".`);
      return null;
    }
    return { inicio: d, fim: null, eRange: false, textoOriginal: str };
  }

  // Nenhum padrão reconhecido: não caímos para o parser genérico do JS
  // (new Date(str) trata "AAAA-MM-DD" como meia-noite UTC, o que pode
  // exibir o dia anterior em fusos atrás de UTC, e não passa por
  // diaMesValido()/dataBate()). Preferimos reportar como não reconhecida.
  return null;
}

function mesesDisponiveis(itens) {
  const map = new Map();
  itens.forEach(item => {
    mesesTocadosPeloPeriodo(item._periodo).forEach(({ ano, mes }) => {
      const key = `${ano}-${mes}`;
      if (!map.has(key)) map.set(key, { ano, mes });
    });
  });
  return [...map.values()].sort((a, b) => a.ano !== b.ano ? a.ano - b.ano : a.mes - b.mes);
}

function itensNoMes(itens, ano, mes) {
  return itens.filter(item => periodoTocaMes(item._periodo, ano, mes)).sort((a, b) => {
    const pa = a._periodo, pb = b._periodo;
    if (!pa && !pb) return 0; if (!pa) return 1; if (!pb) return -1;
    return pa.inicio - pb.inicio;
  });
}

/* ===== VAGAS OLÍMPICAS ===== */

let VAGAS_TODAS = [];

/* Parser CSV da aba "Vagas Olímpicas":
   A=Universidade B=Sigla C=Processo de Seleção D=Premiações Válidas
   E=Sistema de Pontuação F=Critérios de Desempate G=Início das inscrições
   H=Término das Inscrições I=Site Oficial J=Edital Oficial
   (coluna K "Calendário Oficial" foi removida da planilha por ser
   redundante com as informações já constantes do edital) */
/* RENDER CARDS — reaproveita 100% das classes .card/.area-badge/.card-footer
   já usadas na aba Olimpíadas, apenas fixando --area-color em um dourado
   mais forte e saturado (--dourado-vagas, dedicado a esta aba) em vez de
   uma cor por área do conhecimento, já que aqui a variação não é por
   área e sim por universidade. Como são poucas universidades, sem filtro
   nem busca, o card só carrega nome + sigla + período — o resto vive no modal. */
function renderVagas(lista) {
  const grid = document.getElementById('gridVagas');
  if (!lista.length) {
    grid.innerHTML = `<div class="estado"><span class="icon">🎓</span><h2>Nenhuma vaga olímpica cadastrada</h2><p>Em breve traremos as primeiras universidades parceiras.</p></div>`;
    document.getElementById('statsVagasTexto').innerHTML = ''; return;
  }
  document.getElementById('statsVagasTexto').innerHTML =
    `<strong>${lista.length}</strong> universidade${lista.length!==1?'s':''} com vagas olímpicas`;

  grid.innerHTML = lista.map(v => cartaoPortal({
    item: v, titulo: v.universidade, etiqueta: v.sigla || 'Vagas olímpicas', cor: 'var(--cor-secao)', marca: '◇',
    rotulo: 'Período de inscrição',
    informacao: datasCartao(v._inscricao.dIni, v._inscricao.dFim) || 'Datas ainda não divulgadas',
    status: statusCartao(v._status), acao: 'Saiba mais'
  })).join('');


}

/* MODAL — reaproveita o MESMO overlay/modal genérico já usado por
   abrirModal() (aba Olimpíadas): é um único diálogo compartilhado, populado
   com um conteúdo diferente dependendo de quem o abriu. fecharModal(),
   o focus trap e os listeners de Escape/clique-fora já existentes cobrem
   este modal também, sem precisar de nenhuma duplicação de DOM. */
function abrirModalVaga(v, origem) {
  const overlay = document.getElementById('modalOverlay');
  const modal   = document.getElementById('modal');
  const status  = v._status;
  const corDourada = 'var(--dourado-vagas)';

  modalOlimpiadaAtual = null;

  overlay.style.setProperty('--modal-color', corDourada);
  modal.scrollTop = 0;
  modal.style.setProperty('--modal-color', corDourada);
  document.getElementById('modalBadge').className = 'modal-badge sigla-vaga';
  document.getElementById('modalBadge').textContent  = v.sigla || 'Vaga Olímpica';
  document.getElementById('modalTitulo').textContent = v.universidade;

  const { dIni, dFim } = v._inscricao;
  const dias = v._diasRestantes;
  const diasAteAbertura = dIni && status === 'aguardando' ? Math.round((dIni - hojeSemHora()) / 86400000) : null;
  const aviso = status === 'incerta' ? 'Confira os prazos no edital oficial'
    : diasAteAbertura > 0 ? 'Abre em ' + diasAteAbertura + (diasAteAbertura === 1 ? ' dia' : ' dias')
    : (status === 'aberta' || status === 'urgente') && dias !== null && dias >= 0
      ? (dias === 0 ? 'Último dia de inscrição' : dias + (dias === 1 ? ' dia restante' : ' dias restantes') + ' para o encerramento')
      : statusCartao(status);
  let body = aviso ? '<p class="ficha-participacao">' + esc(aviso) + '</p>' : '';

  // Colunas C-F: textos mais longos, cada um em seu próprio bloco legível
  // (em vez do .modal-row compacto, pensado para valores curtos).
  const blocos = [
    { label: 'Processo de Seleção',    valor: v.processo,   multi: true },
    { label: 'Premiações Válidas',      valor: v.premiacoes, multi: true },
    { label: 'Sistema de Pontuação',    valor: v.pontuacao,  multi: true },
    { label: 'Critérios de Desempate',  valor: v.desempate,  multi: true },
  ].filter(b => b.valor);
  if (blocos.length) {
    body += `<div class="modal-section"><div class="modal-section-title">Critérios do Processo Seletivo</div>`;
    blocos.forEach(b => {
      body += `<div class="vaga-info-block"><span class="vaga-info-label">${b.label}</span><span class="vaga-info-text">${b.multi ? escNL(b.valor) : esc(b.valor)}</span></div>`;
    });
    body += `</div>`;
  }

  body += '<section class="modal-section"><h3 class="modal-section-title">Período de inscrição</h3>' +
    (htmlCamposFicha([
      ['Abertura', dIni ? formatoDataAgenda.format(dIni) : v.inicio],
      ['Encerramento', dFim ? formatoDataAgenda.format(dFim) : v.termino]
    ]) ||
      '<p class="publico-ajuda">Consulte o cronograma do edital para as datas de inscrição.</p>') + '</section>';


  const edital = urlFicha(v.edital);
  const site = urlFicha(v.site);
  const mesmoLink = edital && site && new URL(edital).href === new URL(site).href;
  body += htmlLinksFicha(mesmoLink ? { ...v, site: '' } : v);

  document.getElementById('modalBody').innerHTML = body;
  abrirPainelLateral(origem);
}

document.getElementById('gridVagas').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) abrirModalVaga(VAGAS_TODAS[+card.dataset.idx], card);
});
document.getElementById('gridVagas').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.card');
  if (!card) return;
  e.preventDefault();
  abrirModalVaga(VAGAS_TODAS[+card.dataset.idx], card);
});

/* ===== TRILHAS INTERNACIONAIS (Projeto 1) =====
   Duas abas relacionadas na mesma planilha:
   - "🌎 Internacionais": uma linha por olimpíada internacional.
   - "✈️ Trilhas Internacionais": uma linha por etapa de uma trilha, ligada
     à primeira via trilha_id. É a primeira vez neste app que duas abas CSV
     precisam ser cruzadas por chave — as outras 4 abas são independentes.
   Nomes de variável/URL usam "TRILHAS" para a primeira aba (a entidade
   principal, olimpíada internacional) e "ETAPAS" para a segunda, para não
   colidir com o nome de exibição "Trilhas Internacionais" que é, na
   verdade, a aba de etapas — mesma armadilha de nomenclatura que já existe
   entre a aba da planilha e a variável interna nas outras abas do app. */

/* Agrupa a lista de etapas por trilhaId num Map, cada grupo já ordenado por
   "ordem" — chamado uma única vez em carregarTrilhas(), não a cada render.
   Chave normalizada com norm() (minúsculas, sem acento, sem espaço extra):
   como o id é digitado à mão em DUAS abas separadas da planilha, comparar
   por igualdade exata de string faria uma etapa "sumir" silenciosamente
   por causa de uma diferença de maiúscula/acento/espaço entre as duas
   abas — normalizar a chave absorve essas variações. */
function agruparEtapasPorTrilha(etapas) {
  const mapa = new Map();
  etapas.forEach(e => {
    const chave = norm(e.trilhaId);
    if (!mapa.has(chave)) mapa.set(chave, []);
    mapa.get(chave).push(e);
  });
  mapa.forEach(lista => lista.sort((a, b) => (a.ordem ?? Number.MAX_SAFE_INTEGER) - (b.ordem ?? Number.MAX_SAFE_INTEGER)));
  return mapa;
}

/* Confere se alguma etapa referencia um trilha_id que não bate com nenhuma
   trilha carregada — sinal de erro de digitação entre as duas abas da
   planilha (a diferença pode ter sobrado mesmo com norm(), ex.: id errado
   de fato, não só formatado diferente). Não muda o que é exibido — a
   trilha em questão já cai no estado "etapas ainda não cadastradas" de
   qualquer forma — só transforma um silêncio confuso num aviso no console
   na hora de popular a planilha. */
function avisarEtapasOrfas(trilhas, mapaEtapas) {
  const idsValidos = new Set(trilhas.map(t => norm(t.id)));
  mapaEtapas.forEach((etapasDoGrupo, chave) => {
    if (!idsValidos.has(chave)) {
      const nomes = etapasDoGrupo.map(e => e.nome).join(', ');
      console.warn(`Trilhas Internacionais: etapa(s) "${nomes}" referenciam trilha_id "${chave}", que não bate com nenhuma trilha da aba "Internacionais". Confira se o ID foi digitado igual nas duas abas da planilha.`);
    }
  });
}

let TRILHAS_TODAS = [];
let TRILHAS_ETAPAS_MAP = new Map();

/* RENDER CARDS — mesmo componente .card/.card-body/.card-footer das outras
   abas, --area-color fixo em --verde-trilhas (decisão do usuário: inicialmente
   reaproveitou-se o dourado de Vagas Olímpicas, mas trocado para um verde
   sóbrio dedicado à aba para dar contraste e evitar repetir a cor de Vagas). */
function renderTrilhas(lista) {
  const grid = document.getElementById('gridTrilhas');
  if (!lista.length) {
    grid.innerHTML = `<div class="estado"><span class="icon">🌎</span><h2>Nenhuma trilha internacional cadastrada</h2><p>Em breve traremos as principais olimpíadas internacionais e seus caminhos.</p></div>`;
    document.getElementById('statsTrilhasTexto').innerHTML = ''; return;
  }
  document.getElementById('statsTrilhasTexto').innerHTML =
    `<strong>${lista.length}</strong> olimpíada${lista.length!==1?'s':''} internacion${lista.length!==1?'ais':'al'}`;

  grid.innerHTML = lista.map(t => cartaoPortal({
    item: t, titulo: t.nome, etiqueta: t.id || 'Trilha internacional',
    cor: 'var(--cor-secao)', marca: '↗', descricao: t.descricao,
    rotulo: t.vagasEquipe ? 'Equipe Brasil' : 'Percurso internacional',
    informacao: t.vagasEquipe ? esc(t.vagasEquipe) + (t.vagasEquipe === '1' ? ' vaga na equipe' : ' vagas na equipe') : '',
    acao: 'Ver trilha', acessivel: 'Ver trilha: ' + t.nome
  })).join('');


}

/* MODAL — mesmo overlay/modal compartilhado de sempre. Logo + fallback
   seguem exatamente o padrão de mostrarDetalheOlimpiada()/logoFallbackHTML()
   do Projeto 2, mas exibidos direto (sem um botão "Mais informações" na
   frente) porque aqui a olimpíada internacional já É o assunto principal
   do card — não existe uma "visão resumida" separada para esconder atrás. */
function abrirModalTrilha(t, origem) {
  const overlay = document.getElementById('modalOverlay');
  const modal   = document.getElementById('modal');
  const corTrilha = 'var(--roxo-trilhas)';
  modalOlimpiadaAtual = null;


  overlay.style.setProperty('--modal-color', corTrilha);
  modal.scrollTop = 0;
  modal.style.setProperty('--modal-color', corTrilha);
  document.getElementById('modalBadge').className = 'modal-badge sigla-vaga';
  document.getElementById('modalBadge').textContent = t.id || 'Trilha internacional';
  document.getElementById('modalTitulo').textContent = t.nome;

  let body = '';

  // Timeline de etapas — agrupadas e ordenadas em carregarTrilhas(), aqui só
  // lidas do Map. Sem etapas cadastradas: aviso amigável, sem quebrar o modal.
  const etapas = TRILHAS_ETAPAS_MAP.get(norm(t.id)) || [];
  body += `<div class="modal-section"><div class="modal-section-title">Caminho até a Equipe Brasil</div>`;
  if (!etapas.length) {
    body += `<div class="trilha-sem-etapas">${etapasDisponiveis ? 'As etapas dessa trilha ainda não foram cadastradas.' : 'As etapas estão indisponíveis no momento.'}</div>`;
  } else {
    body += `<div class="trilha-timeline">`;
    etapas.forEach((e, i) => {
      const tipoNorm = norm(e.tipo);
      const seletiva = tipoNorm.includes('seletiva');
      body += `<div class="trilha-etapa${seletiva ? ' seletiva' : ''}">
        <div class="trilha-etapa-dot-wrap"><div class="trilha-etapa-dot">${i + 1}</div></div>
        <div class="trilha-etapa-texto">
          ${e.tipo ? `<span class="trilha-etapa-tipo">${esc(e.tipo)}</span>` : ''}
          <span class="trilha-etapa-nome">${esc(e.nome)}</span>
          ${e.observacao ? `<span class="trilha-etapa-obs">${esc(e.observacao)}</span>` : ''}
        </div>
      </div>`;
    });
    body += `<div class="trilha-etapa final">
      <div class="trilha-etapa-dot-wrap"><div class="trilha-etapa-dot">🇧🇷</div></div>
      <div class="trilha-etapa-texto">
        <span class="trilha-etapa-tipo">Resultado</span>
        <span class="trilha-etapa-nome">Equipe Brasil</span>
        ${t.vagasEquipe ? `<span class="trilha-etapa-obs">${esc(t.vagasEquipe)} vaga${t.vagasEquipe==='1'?'':'s'}</span>` : ''}
      </div>
    </div>`;
    body += `</div>`;
  }
  body += `</div>`;

  if (t.oQueE) body += `<div class="modal-section"><h3 class="modal-section-title">O que é?</h3><div class="modal-detalhe-texto">${parseTextoDetalhe(t.oQueE)}</div></div>`;
  if (t.comoChegarLa) body += `<div class="modal-section"><h3 class="modal-section-title">Como chegar lá?</h3><div class="modal-detalhe-texto">${parseTextoDetalhe(t.comoChegarLa)}</div></div>`;

  body += htmlLinksFicha(t);

  document.getElementById('modalBody').innerHTML = body;
  abrirPainelLateral(origem);
}

document.getElementById('gridTrilhas').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) abrirModalTrilha(TRILHAS_TODAS[+card.dataset.idx], card);
});
document.getElementById('gridTrilhas').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.card');
  if (!card) return;
  e.preventDefault();
  abrirModalTrilha(TRILHAS_TODAS[+card.dataset.idx], card);
});

const secoesEmCarga = new Set();
const secoesProntas = new Set();
let catalogoEmCarga;
let etapasDisponiveis = false;
let ultimaDataCalculo;

function atualizarStatusInscricao(item, hoje) {
  item._inscricao = parseDatasPeriodo(item.inicio, item.termino, hoje);
  const { dIni, dFim, incerta } = item._inscricao;
  item._diasRestantes = dFim && !incerta ? Math.round((dFim - hoje) / 86400000) : null;
  item._status = calcularStatusInscricao(dIni, dFim, incerta, hoje, item._diasRestantes);
}

function atualizarDataDoPainel() {
  const hoje = hojeSemHora();
  if (+hoje === ultimaDataCalculo) return;
  const primeiraVez = ultimaDataCalculo === undefined;
  ultimaDataCalculo = +hoje;
  TODOS.forEach(item => atualizarStatusInscricao(item, hoje));
  VAGAS_TODAS.forEach(item => atualizarStatusInscricao(item, hoje));
  if (primeiraVez) return;
  if (secoesProntas.has('olimpiadas')) { renderFiltros(TODOS); filtrar(); }
  if (secoesProntas.has('vagas')) renderVagas(VAGAS_TODAS);
  if (calendarioCarregado) montarAgenda();
}

function obterCatalogo(forcar = false) {
  if (catalogoEmCarga) return catalogoEmCarga;
  if (catalogoDisponivel && !forcar) return Promise.resolve(TODOS);
  catalogoEmCarga = fetchDados(forcar).then(dados => {
    const hoje = hojeSemHora();
    TODOS = dados.map((o, i) => {
      const item = { ...o, _idx: i, _busca: norm([o.nome, o.area, o.publico, ...o.obs].join(' ')) };
      atualizarStatusInscricao(item, hoje);
      return item;
    });
    catalogoDisponivel = true;
    if (calendarioCarregado) {
      fontesCalendario.inscricao = true;
      montarAgenda();
    }
    return TODOS;
  }).finally(() => { catalogoEmCarga = null; });
  return catalogoEmCarga;
}

async function carregarSecao(tipo, gridId, statsId, forcar, carregar, tentar) {
  if (secoesEmCarga.has(tipo) || (secoesProntas.has(tipo) && !forcar)) return;
  secoesEmCarga.add(tipo);
  const grid = document.getElementById(gridId);
  grid.innerHTML = '<div class="estado"><div class="spinner"></div><p>Carregando dados…</p></div>';
  try {
    await carregar();
    secoesProntas.add(tipo);
  } catch (err) {
    console.error('Falha nos dados de ' + tipo, err);
    grid.innerHTML = '<div class="estado"><h2>Não foi possível carregar os dados</h2><p>Tente novamente em instantes.</p><button type="button" class="chip">Tentar novamente</button></div>';
    grid.querySelector('button').addEventListener('click', tentar);
    document.getElementById(statsId).textContent = '';
  } finally {
    secoesEmCarga.delete(tipo);
  }
}

function carregarOlimpiadas(forcar = false) {
  return carregarSecao('olimpiadas', 'grid', 'statsTexto', forcar, async () => {
    await obterCatalogo(forcar);
    renderFiltros(TODOS);
    areaAtiva = renderAreaDropdown(TODOS);
    filtrar();
    const urgentes = TODOS.filter(o => o._status === 'urgente').length;
    if (urgentes && document.getElementById('secaoOlimpiadas').classList.contains('ativa')) {
      mostrarToast(urgentes === 1 ? '⚡ 1 inscrição encerra em breve!' : `⚡ ${urgentes} inscrições encerram em breve!`);
    }
  }, () => carregarOlimpiadas(true));
}

function carregarVagas(forcar = false) {
  return carregarSecao('vagas', 'gridVagas', 'statsVagasTexto', forcar, async () => {
    const dados = await fetchVagas(forcar);
    const hoje = hojeSemHora();
    VAGAS_TODAS = dados.map((vaga, _idx) => {
      const item = { ...vaga, _idx };
      atualizarStatusInscricao(item, hoje);
      return item;
    });
    renderVagas(VAGAS_TODAS);
  }, () => carregarVagas(true));
}

async function carregarEtapasTrilhas(forcar) {
  try {
    TRILHAS_ETAPAS_MAP = agruparEtapasPorTrilha(await fetchEtapas(forcar));
    etapasDisponiveis = true;
    avisarEtapasOrfas(TRILHAS_TODAS, TRILHAS_ETAPAS_MAP);
  } catch (err) {
    etapasDisponiveis = false;
    console.error('Falha nos dados de etapas', err);
  }
  const aviso = document.getElementById('avisoEtapas');
  aviso.replaceChildren();
  if (!etapasDisponiveis) {
    aviso.innerHTML = '<p>As etapas não puderam ser atualizadas.</p><button type="button" class="chip">Tentar carregar etapas</button>';
    aviso.querySelector('button').addEventListener('click', e => {
      e.currentTarget.disabled = true;
      carregarEtapasTrilhas(true);
    });
  }
}

function carregarTrilhas(forcar = false) {
  return carregarSecao('trilhas', 'gridTrilhas', 'statsTrilhasTexto', forcar, async () => {
    const trilhas = await fetchTrilhas(forcar);
    TRILHAS_TODAS = trilhas.map((trilha, _idx) => ({ ...trilha, _idx }));
    renderTrilhas(TRILHAS_TODAS);
    const aviso = document.getElementById('avisoEtapas');
    aviso.textContent = TRILHAS_TODAS.length ? 'Carregando etapas…' : '';
    if (TRILHAS_TODAS.length) await carregarEtapasTrilhas(forcar);
  }, () => carregarTrilhas(true));
}

const TIPOS_CALENDARIO = {
  inscricao: { singular: 'Inscrição', plural: 'Inscrições', cor: 'var(--cal-inscricao)' },
  prova: { singular: 'Prova', plural: 'Provas', cor: 'var(--cal-prova)' },
  resultado: { singular: 'Resultado', plural: 'Resultados', cor: 'var(--cal-resultado)' },
  etapa: { singular: 'Etapa', plural: 'Etapas', cor: 'var(--tom-tecnologia)' },
  outro: { singular: 'Outra data', plural: 'Outras datas', cor: 'var(--dourado-rico)' },
};
const CAL_EL = Object.fromEntries(
  ['Busca', 'Grade', 'GradeWrap', 'MesTitulo', 'MesSalto', 'Hoje', 'Body', 'Stats', 'Prev', 'Next', 'Fontes', 'IrLista', 'Pdf', 'Limpar', 'AgendaTitulo', 'PdfEscopo'].map(id => [id, document.getElementById('cal' + id)])
);
let calTipo = 'todos';
let calAreaAtiva = 'Todas';
let calPublicoAtivo = '';
let fontesCalendario = {};
let eventosCalendario = [];
let agendaNaTela = [];
let catalogoDisponivel = false;
let calendarioCarregado = false;
let cargaCalendario;

function definirTipoCalendario(valor) {
  calTipo = valor;
  const btn = document.getElementById('calTipoBtn');
  const label = TIPOS_CALENDARIO[valor]?.plural || 'Todos';
  btn.querySelector('.btn-label').textContent = label;
  btn.setAttribute('aria-label', 'Tipo de evento: ' + label);
  btn.classList.toggle('ativo', valor !== 'todos');
  marcarOpcao(document.getElementById('calTipoMenu'), 'tipo', valor);
}
definirTipoCalendario('todos');

function dataConfirmadaCalendario(valor) {
  return /^(?:\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})$/.test(valor || '') ? parseDateBR(valor) : null;
}

function dataProvisoriaCalendario(...textos) {
  return /\b(?:a (?:confirmar|definir)|(?:nao|sem) confirmad[ao]s?|previs(?:ao|t[ao]s?)|estimad[ao]s?|estimativa|provisori[ao]s?|provave(?:l|is)|pendente[s]?|sujeit[ao]s? a alterac(?:ao|oes))\b/
    .test(norm(textos.filter(Boolean).join(' ')));
}

function periodoDeMarco(data) {
  return { inicio: data, fim: null, eRange: false };
}

function montarAgenda() {
  const inscricoes = TODOS.flatMap(o => {
    if (dataProvisoriaCalendario(o.inscricao)) return [];
    const dIni = dataConfirmadaCalendario(o.inicio);
    const dFim = dataConfirmadaCalendario(o.termino);
    if ((!dIni && !dFim) || (dIni && dFim && dFim < dIni)) return [];
    const base = { ...o, _tipo: 'inscricao', _busca: norm(o.nome) };
    if (dIni && dFim && +dIni === +dFim) {
      return [{ ...base, fase: 'Abertura e encerramento das inscrições', _periodo: periodoDeMarco(dIni) }];
    }
    const marcos = [];
    if (dIni) marcos.push({ ...base, fase: 'Abertura das inscrições', _periodo: periodoDeMarco(dIni) });
    if (dFim) marcos.push({ ...base, fase: 'Encerramento das inscrições', _periodo: periodoDeMarco(dFim) });
    return marcos;
  });
  eventosCalendario = [...inscricoes, ...eventosPublicos];
  calAreaAtiva = renderAreaDropdown(eventosCalendario, 'calArea', calAreaAtiva);
  if (calendarioCarregado) renderCalendario();
}

function atualizarBotaoPdf() {
  const { ano, mes } = calMesAtual;
  const fontesCompletas = Object.values(fontesCalendario).every(Boolean);
  const temEventos = eventosCalendario.some(item => periodoTocaMes(item._periodo, ano, mes));
  CAL_EL.Pdf.disabled = !fontesCompletas || !temEventos;
  document.getElementById('calPdfEscopo').textContent = !fontesCompletas
    ? 'O PDF fica disponível quando todas as fontes carregarem.'
    : 'Inclui todos os eventos do mês exibido.';
}

function imprimirMesCalendario() {
  if (CAL_EL.Pdf.disabled) return;
  const { ano, mes } = calMesAtual;
  const itens = itensNoMes(eventosCalendario, ano, mes);
  const primeiro = new Date(ano, mes, 1);
  const impresso = document.getElementById('calImpressao');
  const mesExtenso = CAL_EL.MesTitulo.textContent;
  document.getElementById('calImpressaoMes').textContent = mesExtenso;
  document.getElementById('calImpressaoReferencia').textContent = `MMO-BSB · ${mesExtenso}`;
  const totais = Object.entries(TIPOS_CALENDARIO).map(([tipo, rotulo]) => {
    const total = itens.filter(item => item._tipo === tipo).length;
    const unidade = tipo === 'inscricao'
      ? (total === 1 ? 'marco de inscrição' : 'marcos de inscrição')
      : (total === 1 ? rotulo.singular : rotulo.plural).toLowerCase();
    return total ? `<span style="--tipo-cor:${rotulo.cor}"><b>${total}</b> ${unidade}</span>` : '';
  });
  document.getElementById('calImpressaoResumo').innerHTML = totais.join('');
  document.getElementById('calImpressaoEventos').innerHTML = itens.map(item => {
    const tipo = TIPOS_CALENDARIO[item._tipo];
    const { inicio, fim } = item._periodo;
    // Para um período que entra no mês vindo do mês anterior, destaca a
    // primeira data dentro do mês e escreve o intervalo oficial completo.
    const dia = inicio < primeiro ? primeiro : inicio;
    const periodo = fim && +inicio !== +fim ? formatarPeriodoAgenda(item._periodo) : '';
    const detalhes = [periodo, item.horario, item.local, item.publico].filter(Boolean).join(' · ');
    return `<tr style="--tipo-cor:${tipo.cor}">
      <td class="cal-impressao-data">
        <b>${String(dia.getDate()).padStart(2, '0')}</b>
        <span>${MESES_PT[dia.getMonth()]}</span>
      </td>
      <td class="cal-impressao-evento">
        <p class="cal-impressao-etapa">${item._tipo === 'inscricao' ? esc(item.fase) : tipo.singular + (item.fase ? ' · ' + esc(item.fase) : '')}</p>
        <strong>${esc(item.nome)}</strong>
        ${detalhes ? `<p class="cal-impressao-detalhes">${esc(detalhes)}</p>` : ''}
      </td>
    </tr>`;
  }).join('');
  const titulo = document.title;
  document.title = `Guia Olímpico - Agenda do mês - ${mesExtenso}`;
  impresso.hidden = false;
  document.body.classList.add('imprimir-calendario');
  window.addEventListener('afterprint', () => {
    document.title = titulo;
    impresso.hidden = true;
    document.body.classList.remove('imprimir-calendario');
  }, { once: true });
  window.print();
}

CAL_EL.Pdf.addEventListener('click', imprimirMesCalendario);

function renderAgenda(lista, geral = false, dia = false) {
  agendaNaTela = lista;
  const renderItem = (item, indice) => {
    const tipo = TIPOS_CALENDARIO[item._tipo];
    const { inicio, fim } = item._periodo;
    const periodo = fim && +inicio !== +fim ? formatarPeriodoAgenda(item._periodo) : '';
    const data = formatarPeriodoAgenda(item._periodo);
    const detalhes = [periodo, item.local, item.horario].filter(Boolean).join(' · ');
    const dataVisivel = '<b>' + String(inicio.getDate()).padStart(2, '0') + '</b><small>' +
      MESES_PT[inicio.getMonth()] + (geral ? ' ' + inicio.getFullYear() : '') + '</small>';
    return `<button type="button" class="agenda-evento" style="--tipo-cor:${tipo.cor}" data-evento-agenda="${indice}"
      aria-haspopup="dialog" aria-label="${tipo.singular}: ${esc(item.nome)}${item.fase ? ', ' + esc(item.fase) : ''}, ${esc(data)}">
      <span class="agenda-evento-data">${dataVisivel}</span>
      <span class="agenda-evento-info">
        <span class="agenda-evento-tipo">${tipo.singular}${item.fase ? ' · ' + esc(item.fase) : ''}</span>
        <strong>${esc(item.nome)}</strong>
        ${detalhes ? '<small>' + esc(detalhes) + '</small>' : ''}
      </span>
    </button>`;
  };
  const vazio = geral ? 'Tente outro nome ou ajuste os filtros.'
    : dia ? 'Nenhum evento confirmado para este dia.' : 'Nenhum evento confirmado neste mês.';
  CAL_EL.Body.innerHTML = lista.length ? lista.map(renderItem).join('') : '<p class="cal-empty">' + vazio + '</p>';
}

function renderFontesCalendario() {
  const falhas = Object.keys(fontesCalendario).filter(tipo => !fontesCalendario[tipo]);
  CAL_EL.Fontes.innerHTML = falhas.length
    ? `<p>Não foi possível atualizar: ${falhas.map(tipo => tipo === 'eventos' ? 'eventos' : 'inscrições').join(', ')}.</p><button type="button" class="chip" data-tentar-calendario>Tentar novamente</button>`
    : '';
}

function consultaCalendarioAtiva(busca) {
  return Boolean(busca || calTipo !== 'todos' || calAreaAtiva !== 'Todas' || calPublicoAtivo);
}

function renderCalendario() {
  const { Busca, Grade, GradeWrap, MesTitulo, MesSalto, Stats, IrLista, AgendaTitulo } = CAL_EL;
  const busca = norm(Busca.value);
  const consultaAtiva = consultaCalendarioAtiva(busca);
  GradeWrap.hidden = false;
  IrLista.disabled = false;
  AgendaTitulo.textContent = consultaAtiva ? 'Resultados da consulta' : 'Agenda';
  AgendaTitulo.closest('.cal-agenda').classList.toggle('cal-busca-geral', consultaAtiva);
  const diaComFoco = Grade.contains(document.activeElement);
  const hoje = hojeSemHora();
  const mesHoje = { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  const chaveMes = ({ ano, mes }) => ano * 12 + mes;
  const meses = mesesDisponiveis(eventosCalendario);
  if (!calMesAtual) {
    calMesAtual = meses.find(m => chaveMes(m) >= chaveMes(mesHoje)) || mesHoje;
  }
  const { ano, mes } = calMesAtual;
  const titulo = MESES_PT_LONGO[mes] + ' de ' + ano;
  MesTitulo.textContent = titulo[0].toUpperCase() + titulo.slice(1);
  const chavesMeses = meses.map(chaveMes).join(',');
  if (MesSalto.dataset.meses !== chavesMeses) {
    MesSalto.dataset.meses = chavesMeses;
    MesSalto.replaceChildren(new Option('Ir para um mês com eventos', ''),
      ...meses.map(m => new Option(MESES_PT[m.mes] + ' ' + m.ano, chaveMes(m))));
  }
  MesSalto.value = meses.some(m => chaveMes(m) === chaveMes(calMesAtual)) ? chaveMes(calMesAtual) : '';
  MesSalto.disabled = meses.length === 0;
  const noMes = itensNoMes(eventosCalendario, ano, mes);
  atualizarBotaoPdf();
  const diaComEventos = new Map();
  const primeiro = (new Date(ano, mes, 1).getDay() + 6) % 7;
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  const primeiroDoMes = new Date(ano, mes, 1), ultimoDoMes = new Date(ano, mes, ultimo);
  for (const item of noMes) {
    const inicio = item._periodo.inicio >= primeiroDoMes ? item._periodo.inicio.getDate() : 1;
    const fim = item._periodo.fim || item._periodo.inicio;
    const ultimoDia = fim <= ultimoDoMes ? fim.getDate() : ultimo;
    for (let dia = inicio; dia <= ultimoDia; dia++) {
      if (!diaComEventos.has(dia)) diaComEventos.set(dia, []);
      diaComEventos.get(dia).push(item);
    }
  }
  const diaAtual = diaComFoco ? Number(document.activeElement.dataset.dia) : null;
  Grade.innerHTML = '<span class="cal-dia vazio" aria-hidden="true"></span>'.repeat(primeiro) +
    Array.from({ length: ultimo }, (_, i) => {
      const dia = i + 1;
      const doDia = diaComEventos.get(dia) || [];
      const tipos = [...new Set(doDia.map(item => item._tipo))];
      const marcas = tipos.map(tipo => `<span class="cal-dia-ponto" style="background:${TIPOS_CALENDARIO[tipo].cor}"></span>`).join('');
      const descricao = tipos.map(tipo => TIPOS_CALENDARIO[tipo].plural.toLowerCase()).join(', ');
      const selecionado = calDiaSelecionado === dia;
      const ehHoje = ano === mesHoje.ano && mes === mesHoje.mes && dia === hoje.getDate();
      return `<button type="button" class="cal-dia${selecionado ? ' selecionado' : ''}${ehHoje ? ' hoje' : ''}"
        data-dia="${dia}" aria-pressed="${selecionado}" ${ehHoje ? 'aria-current="date"' : ''} aria-label="${dia} de ${MESES_PT_LONGO[mes]}${descricao ? ': ' + descricao : ''}">
        <span class="cal-dia-num">${dia}</span><span class="cal-dia-pontos" aria-hidden="true">${marcas}</span></button>`;
    }).join('');
  if (diaAtual) Grade.querySelector(`[data-dia="${diaAtual}"]`)?.focus({ preventScroll: true });

  const lista = consultaAtiva ? noMes.filter(item =>
    (calTipo === 'todos' || item._tipo === calTipo) &&
    (calAreaAtiva === 'Todas' || item.area === calAreaAtiva) &&
    atendeFiltroPublico(item.publico, calPublicoAtivo) &&
    (!busca || item._busca.includes(busca))
  )
    : calDiaSelecionado ? diaComEventos.get(calDiaSelecionado) || [] : noMes;
  if (consultaAtiva) {
    const quantidade = lista.length + (lista.length === 1 ? ' evento encontrado' : ' eventos encontrados') +
      ' em ' + MESES_PT_LONGO[mes] + ' ' + ano;
    Stats.textContent = Object.values(fontesCalendario).every(Boolean) ? quantidade : quantidade + ' nas fontes disponíveis';
  } else {
    const rotulo = calDiaSelecionado ? `${calDiaSelecionado} de ${MESES_PT_LONGO[mes]}` : `${MESES_PT_LONGO[mes]} ${ano}`;
    Stats.innerHTML = `<strong>${lista.length}</strong> ${lista.length === 1 ? 'evento' : 'eventos'} em ${rotulo}` +
      (calDiaSelecionado ? ' · <button type="button" class="cal-ver-mes">Ver mês inteiro</button>' : '');
  }
  renderAgenda(lista, consultaAtiva, Boolean(calDiaSelecionado));
  renderFontesCalendario();
}

function selecionarMesUnificado(ano, mes) {
  calMesAtual = { ano, mes };
  calDiaSelecionado = null;
  renderCalendario();
}

function calNavegar(delta) {
  if (!calMesAtual) return;
  const destino = new Date(calMesAtual.ano, calMesAtual.mes + delta, 1);
  selecionarMesUnificado(destino.getFullYear(), destino.getMonth());
}

CAL_EL.Prev.addEventListener('click', () => calNavegar(-1));
CAL_EL.Next.addEventListener('click', () => calNavegar(1));
CAL_EL.Hoje.addEventListener('click', () => {
  const hoje = hojeSemHora();
  selecionarMesUnificado(hoje.getFullYear(), hoje.getMonth());
});
CAL_EL.MesSalto.addEventListener('change', e => {
  if (e.target.value === '') return;
  const chave = Number(e.target.value);
  selecionarMesUnificado(Math.floor(chave / 12), chave % 12);
});
CAL_EL.Grade.addEventListener('click', e => {
  const botao = e.target.closest('[data-dia]');
  if (!botao) return;
  const dia = +botao.dataset.dia;
  calDiaSelecionado = calDiaSelecionado === dia ? null : dia;
  renderCalendario();
  if (calDiaSelecionado && e.detail > 0 && CAL_EL.IrLista.getClientRects().length) {
    rolarERealcarLista(CAL_EL.Stats);
  }
});
CAL_EL.Stats.addEventListener('click', e => {
  if (!e.target.closest('.cal-ver-mes')) return;
  const dia = calDiaSelecionado;
  calDiaSelecionado = null;
  renderCalendario();
  CAL_EL.Grade.querySelector(`[data-dia="${dia}"]`)?.focus();
});
CAL_EL.IrLista.addEventListener('click', () => {
  CAL_EL.Stats.focus({ preventScroll: true });
  rolarERealcarLista(CAL_EL.Stats);
});
CAL_EL.Busca.addEventListener('input', debounce(() => {
  if (calendarioCarregado) renderCalendario();
}, 180));
CAL_EL.Limpar.addEventListener('click', () => {
  if (!consultaCalendarioAtiva(norm(CAL_EL.Busca.value))) return;
  CAL_EL.Busca.value = '';
  calDiaSelecionado = null;
  definirTipoCalendario('todos');
  calAreaAtiva = 'Todas';
  atualizarArea('calArea', calAreaAtiva);
  definirPublicoCalendario('');
  CAL_EL.Busca.focus();
});
CAL_EL.Fontes.addEventListener('click', e => {
  const botao = e.target.closest('[data-tentar-calendario]');
  if (!botao) return;
  botao.disabled = true;
  carregarCalendario(true).then(() => {
    if (document.activeElement === document.body) CAL_EL.Busca.focus({ preventScroll: true });
  });
});
function abrirEventoAgenda(evento, origem) {
  const overlay = document.getElementById('modalOverlay');
  const painel = document.getElementById('modal');
  const tipo = TIPOS_CALENDARIO[evento._tipo];
  const tom = fichaArea(evento.area).cor;
  overlay.style.setProperty('--modal-color', tom);
  painel.style.setProperty('--modal-color', tom);
  painel.scrollTop = 0;
  document.getElementById('modalBadge').className = 'modal-badge ficha-area';
  document.getElementById('modalBadge').textContent = tipo.singular;
  document.getElementById('modalTitulo').textContent = evento.nome;
  modalOlimpiadaAtual = null;

  const ficha = TODOS.find(o => o.id === (evento._tipo === 'inscricao' ? evento.id : evento.olimpiadaId));
  const campos = [
    ['Data ou período', formatarPeriodoAgenda(evento._periodo)],
    ['Fase', evento.fase], ['Área', evento.area], ['Público-alvo', evento.publico],
    ['Local', evento.local], ['Horário', evento.horario]
  ];
  const corpo = document.getElementById('modalBody');
  corpo.innerHTML = htmlCamposFicha(campos) + htmlLinksFicha({
    site: urlFicha(evento.site) || ficha?.site,
    instagram: urlFicha(evento.instagram) || ficha?.instagram,
    regulamento: ficha?.regulamento
  }, true);
  if (ficha) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'ficha-acao ficha-acao-principal';
    botao.textContent = 'Ver ficha da olimpíada';
    botao.addEventListener('click', () => abrirModal(ficha));
    corpo.append(botao);
  }
  abrirPainelLateral(origem);
}
CAL_EL.Body.addEventListener('click', e => {
  const card = e.target.closest('[data-evento-agenda]');
  if (card) abrirEventoAgenda(agendaNaTela[Number(card.dataset.eventoAgenda)], card);
});

function carregarCalendario(forcar = false) {
  if (cargaCalendario) return cargaCalendario;
  if (calendarioCarregado && !forcar) {
    renderCalendario();
    return Promise.resolve();
  }
  cargaCalendario = (async () => {
    const [inscricoes, eventos] = await Promise.allSettled([
      obterCatalogo(forcar && !catalogoDisponivel),
      fetchEventos(forcar && !fontesCalendario.eventos)
    ]);
    fontesCalendario = {
      inscricao: inscricoes.status === 'fulfilled',
      eventos: eventos.status === 'fulfilled'
    };
    if (fontesCalendario.eventos) {
      eventosPublicos = prepararEventos(eventos.value);
    }
    calendarioCarregado = true;
    montarAgenda();
  })().finally(() => { cargaCalendario = null; });
  return cargaCalendario;
}

function prepararEventos(itens) {
  return itens.flatMap(item => {
    const inicio = dataConfirmadaCalendario(item.dataInicio);
    const fim = dataConfirmadaCalendario(item.dataFim);
    if (!inicio || (item.dataFim && (!fim || fim < inicio)) || dataProvisoriaCalendario(item.data, item.fase)) return [];
    return [{
      ...item, _tipo: item.tipo, _periodo: { inicio, fim, eRange: !!fim && +fim !== +inicio },
      _busca: norm(item.nome)
    }];
  });
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) atualizarDataDoPainel();
});
abrirAbaDaURL();

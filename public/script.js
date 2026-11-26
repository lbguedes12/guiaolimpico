// Painel Olímpico do Movimento Meninas Olímpicas Brasília.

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
       subtítulo (<h4>) em vez de parágrafo/item.
   Todo texto passa por esc() antes de virar HTML — a formatação é aplicada
   estruturalmente (por linha), nunca interpretando marcação dentro do texto
   já escapado, então não há caminho de injeção via conteúdo da planilha. */
function parseTextoDetalhe(texto) {
  const linhas = String(texto ?? '').split('\n').map(l => l.trim()).filter(Boolean);
  let html = '';
  let listaAberta = false;
  const fecharLista = () => { if (listaAberta) { html += '</ul>'; listaAberta = false; } };

  for (const linha of linhas) {
    const matchSubtitulo = linha.match(/^\*\*(.+)\*\*$/);
    if (matchSubtitulo) {
      fecharLista();
      html += `<h4>${esc(matchSubtitulo[1].trim())}</h4>`;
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
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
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


function inscricaoLabel(txt) {
  const lo = (txt||'').toLowerCase();
  if (lo.includes('convite'))   return '🔒 Apenas por convite';
  if (lo.includes('escola'))    return '🏫 Via escola';
  if (lo.includes('estudante')) return '✍️ Inscrição direta';
  return txt;
}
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
let ultimoFocoModal = null, ultimoFocoModalProva = null;
function toggleSort() {
  const aberto = document.getElementById('sortDropdown').classList.toggle('aberto');
  document.getElementById('sortBtn').setAttribute('aria-expanded', String(aberto));
}
function setSortOpcao(s) {
  sortAtual = s;
  document.querySelectorAll('.sort-option').forEach(o => o.classList.toggle('ativo', o.dataset.sort === s));
  const labels = { padrao: 'Ordenar', asc: 'Nome A→Z', desc: 'Nome Z→A', termino_asc: 'Encerramento', area: 'Por área' };
  document.getElementById('sortLabel').textContent = labels[s] || 'Ordenar';
  document.getElementById('sortBtn').classList.toggle('ativo', s !== 'padrao');
  document.getElementById('sortDropdown').classList.remove('aberto');
  document.getElementById('sortBtn').setAttribute('aria-expanded', 'false');
  // Devolve o foco ao botão que abriu o menu — a opção clicada some do
  // layout ao fechar o dropdown, então sem isso o foco ficava "perdido" no
  // body, prejudicando quem navega por teclado ou leitor de tela.
  document.getElementById('sortBtn').focus();
  filtrar();
}
document.addEventListener('click', e => {
  if (!document.getElementById('sortWrap').contains(e.target)) {
    document.getElementById('sortDropdown').classList.remove('aberto');
    document.getElementById('sortBtn').setAttribute('aria-expanded', 'false');
  }
});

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
let TODOS = [], areaAtiva = 'Todas', soAbertas = false, buscaAtual = '';

function filtrar() {
  let lista = TODOS;
  if (soAbertas)   lista = lista.filter(o => ['aberta','urgente'].includes(o._status));
  if (areaAtiva !== 'Todas') lista = lista.filter(o => o.area === areaAtiva);
  if (buscaAtual) {
    const q = norm(buscaAtual);
    lista = lista.filter(o => o._busca.includes(q));
  }
  lista = aplicarOrdenacao(lista);
  renderCards(lista);
}

function renderFiltros(olimpiadas) {
  const qtdAbertas   = olimpiadas.filter(o => ['aberta','urgente'].includes(o._status)).length;
  const wrapFixos = document.getElementById('filtrosFixos');

  const htmlFixos = `<button class="chip chip-abertas${soAbertas ? ' ativo' : ''}" id="chipAbertas" aria-pressed="${soAbertas}"><span class="dot-pulse"></span> Abertas agora (${qtdAbertas})</button>`;
  wrapFixos.innerHTML = htmlFixos;

  document.getElementById('chipAbertas').addEventListener('click', () => {
    soAbertas = !soAbertas;
    const btn = document.getElementById('chipAbertas');
    btn.classList.toggle('ativo', soAbertas);
    btn.setAttribute('aria-pressed', String(soAbertas));
    filtrar();
  });
}

document.getElementById('busca').addEventListener('input', debounce(e => { buscaAtual = e.target.value.trim(); filtrar(); }, 180));

/* DROPDOWN DE ÁREA — usado em todas as larguras de tela (ver comentário no HTML) */
function toggleAreaDropdown() {
  const btn  = document.getElementById('areaDropdownBtn');
  const menu = document.getElementById('areaDropdownMenu');
  const aberto = menu.classList.toggle('aberto');
  btn.classList.toggle('aberto', aberto);
  btn.setAttribute('aria-expanded', String(aberto));
}
// Fecha ao clicar fora
document.addEventListener('click', e => {
  const wrap = document.getElementById('areaDropdownWrap');
  if (wrap && !wrap.contains(e.target)) {
    document.getElementById('areaDropdownMenu')?.classList.remove('aberto');
    document.getElementById('areaDropdownBtn')?.classList.remove('aberto');
    document.getElementById('areaDropdownBtn')?.setAttribute('aria-expanded', 'false');
  }
});
function renderAreaDropdown(olimpiadas) {
  const menu = document.getElementById('areaDropdownMenu');
  if (!menu) return;
  const areas = ['Todas', ...new Set(olimpiadas.map(o => o.area).filter(Boolean))];
  menu.innerHTML = areas.map(area => {
    const info = area === 'Todas' ? null : areaInfo(area);
    const cor  = info ? info.cor : null;
    const emoji = info ? info.emoji : '✨';
    return `<button class="area-dropdown-option${area==='Todas'?' ativo':''}" data-area="${esc(area)}">
      ${cor ? `<span class="area-cor-dot" style="background:${cor}"></span>` : '<span style="width:9px;height:9px;display:inline-block"></span>'}
      ${emoji} ${area === 'Todas' ? 'Todas as áreas' : esc(area)}
    </button>`;
  }).join('');
}
// Listener delegado: evita reconstruir onclick inline a cada render e
// elimina o risco de quebra de string ao injetar nomes de área no HTML.
document.getElementById('areaDropdownMenu')?.addEventListener('click', e => {
  const btn = e.target.closest('.area-dropdown-option');
  if (btn) selecionarAreaDropdown(btn.dataset.area);
});
function selecionarAreaDropdown(area) {
  areaAtiva = area;
  // Atualizar label do botão
  const info = area === 'Todas' ? null : areaInfo(area);
  const emoji = info ? info.emoji : '✨';
  const label = area === 'Todas' ? '✨ Todas as áreas' : `${emoji} ${area}`;
  document.getElementById('areaDropdownLabel').textContent = label;
  // Marcar opção ativa no menu
  document.querySelectorAll('.area-dropdown-option').forEach(b => {
    b.classList.toggle('ativo', b.dataset.area === area);
  });
  // Fechar menu e devolver o foco ao botão que o abriu (mesmo raciocínio
  // aplicado ao dropdown de ordenação, acima).
  document.getElementById('areaDropdownMenu').classList.remove('aberto');
  document.getElementById('areaDropdownBtn').classList.remove('aberto');
  document.getElementById('areaDropdownBtn').setAttribute('aria-expanded', 'false');
  document.getElementById('areaDropdownBtn').focus();
  filtrar();
}

// Escape também fecha os dropdowns de "Ordenar" e "Área" quando abertos —
// complementa os handlers de Escape dos modais (mais abaixo), sem conflito,
// já que múltiplos listeners para a mesma tecla convivem normalmente.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  document.getElementById('sortDropdown').classList.remove('aberto');
  document.getElementById('sortBtn').setAttribute('aria-expanded', 'false');
  document.getElementById('areaDropdownMenu')?.classList.remove('aberto');
  document.getElementById('areaDropdownBtn')?.classList.remove('aberto');
  document.getElementById('areaDropdownBtn')?.setAttribute('aria-expanded', 'false');
});

/* MODAL */
const FICHA_AREAS = {
  matematica: ['matematica', '◈'],
  fisica: ['fisica', '◉'],
  quimica: ['quimica', '⬡'],
  biologia: ['biologia', '✳'],
  astronomia: ['astronomia', '✦'],
  tecnologia: ['tecnologia', '⌘'], informatica: ['tecnologia', '⌘'], robotica: ['tecnologia', '⌘'],
  economia: ['economia', '◫'], financas: ['economia', '◫'],
  historia: ['humanas', '◇'], geografia: ['humanas', '◇'], humanas: ['humanas', '◇'],
  linguistica: ['linguagens', '≋'], portugues: ['linguagens', '≋'], linguagens: ['linguagens', '≋'],
  ciencias: ['ciencias', '✧']
};
function fichaArea(area) {
  const chave = norm(area);
  const entrada = Object.entries(FICHA_AREAS).find(([nome]) => chave.includes(nome));
  const [tom, emoji] = entrada?.[1] || ['ciencias', '✧'];
  return { cor: 'var(--tom-' + tom + ')', emoji, label: area };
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

function formatarPeriodoAgenda({ inicio, fim }) {
  const data = formatoDataAgenda.format(inicio);
  return fim && +fim !== +inicio ? `${data} a ${formatoDataAgenda.format(fim)}` : data;
}

function htmlCamposFicha(campos) {
  const linhas = campos.filter(([, valor]) => valor).map(([rotulo, valor]) =>
    `<div><dt>${rotulo}</dt><dd>${esc(valor)}</dd></div>`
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
  ['edital', 'Edital', '<path d="M13 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9zM13 3v6h6M9 13h6M9 17h6"/>'],
  ['informacoesUrl', 'Mais informações', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>'],
  ['regulamento', 'Regulamento', '<path d="M6 3h9l3 3v15H6zM9 10h6M9 14h6"/>']
];

function iconeLinkFicha(conteudo) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${conteudo}</svg>`;
}

function htmlLinksFicha(item) {
  const links = LINKS_FICHA.map(([campo, rotulo, icone]) => {
    const url = urlFicha(item[campo]) ||
      (campo === 'informacoesUrl' && urlFicha(item.detalhes));
    return url ? `<a class="ficha-acao" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${rotulo} (abre em nova aba)">${iconeLinkFicha(icone)}${rotulo}</a>` : '';
  });
  if (item.detalhes && !urlFicha(item.detalhes)) {
    links.push(`<button type="button" class="ficha-acao modal-detalhes-btn" onclick="mostrarDetalheOlimpiada()">${iconeLinkFicha(LINKS_FICHA[3][2])}Ver detalhes</button>`);
  }
  const acoes = links.join('');
  return acoes ? `<div class="ficha-acoes">${acoes}</div>` : '';
}

function abrirModal(o) {
  const overlay = document.getElementById('modalOverlay');
  const modal = document.getElementById('modal');
  ultimoFocoModal = document.activeElement;
  overlay.style.setProperty('--modal-color', fichaArea(o.area).cor);
  modal.style.setProperty('--modal-color', fichaArea(o.area).cor);
  modal.scrollTop = 0;
  document.getElementById('modalBadge').className = 'modal-badge ficha-area';
  document.getElementById('modalBadge').textContent = o.area;
  document.getElementById('modalTitulo').textContent = o.nome;

  const participacao = classificarParticipacao(o.inscricao);
  const comoParticipar = participacao === 'inscricao' ? inscricaoLabel(o.inscricao).replace(/^[^\p{L}]+/u, '') : '';
  let body = htmlCamposFicha([['Público-alvo', o.publico], ['Organização', o.organizacao], ['Como participar', comoParticipar]]);
  if (participacao === 'convite') {
    body += '<p class="ficha-participacao portal-convite">Participação por convite</p>';
  } else if (participacao === 'indefinida') {
    body += '<p class="ficha-participacao">Forma de participação a verificar</p>';
  } else if (!o._inscricao.dIni && !o._inscricao.dFim) {
    body += '<p class="ficha-participacao">Datas de inscrição ainda não divulgadas</p>';
  }
  body += '<section class="modal-section" id="fichaCronograma" aria-label="Datas oficiais"></section>';
  if (o.obs.length) {
    body += '<section class="modal-section"><h3 class="modal-section-title">Observações</h3>' +
      o.obs.map(item => '<p class="ficha-observacao">' + esc(item) + '</p>').join('') + '</section>';
  }
  body += htmlLinksFicha(o);
  modalBodyOriginal = body;
  modalOlimpiadaAtual = o;
  document.getElementById('modalBody').innerHTML = body;
  overlay.inert = false;
  overlay.classList.add('aberto');
  document.body.style.overflow = 'hidden';
  document.getElementById('modalFechar').focus();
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
  let html = `<div class="modal-detalhe-texto">${parseTextoDetalhe(o.detalhes)}</div>`;
  html += `<button type="button" class="modal-voltar-btn" onclick="voltarDoDetalhe()"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>Voltar</button>`;

  document.getElementById('modalBody').innerHTML = html;
  // O container que rola é o .modal (overflow-y no CSS), não o modalBody —
  // ao trocar o conteúdo, sem isto o scroll ficava na posição do conteúdo
  // anterior (perto do fim, junto ao botão "Voltar"), então o texto novo
  // já aparecia cortado ali embaixo em vez de começar do topo.
  document.getElementById('modal').scrollTop = 0;
  // O botão "Voltar" substitui o botão fechar como próximo destino natural
  // do foco — mantém a navegação por teclado dentro do modal previsível.
  // preventScroll é essencial aqui: o botão Voltar fica no FIM do conteúdo
  // novo, então sem essa opção o próprio .focus() rola o modal de volta
  // para baixo automaticamente (comportamento padrão do navegador ao focar
  // um elemento fora da área visível), desfazendo o scrollTop = 0 acima.
  document.querySelector('.modal-voltar-btn').focus({ preventScroll: true });
}

/* Restaura o conteúdo original do modal (informações gerais da olimpíada),
   sem fechar/reabrir o modal — inverso de mostrarDetalheOlimpiada(). */
function voltarDoDetalhe() {
  document.getElementById('modalBody').innerHTML = modalBodyOriginal;
  atualizarCronogramaFicha();
  document.getElementById('modal').scrollTop = 0;
  // preventScroll pelo mesmo motivo de mostrarDetalheOlimpiada() acima —
  // o botão "Mais informações" pode estar mais abaixo no conteúdo restaurado.
  document.querySelector('.modal-detalhes-btn')?.focus({ preventScroll: true });
}

function fecharModal() {
  const overlay = document.getElementById('modalOverlay');
  // GUARDA (auditoria 2026-07): sem isto, os 3 listeners globais de Escape
  // (fecharModal/fecharModalProva/fecharModalResultado) rodavam sempre os
  // 3 incondicionalmente a cada Escape, mesmo com só um overlay aberto de
  // fato — hoje inofensivo (overlays cobrem a tela inteira e impedem abrir
  // dois ao mesmo tempo), mas uma mudança futura que permita overlays
  // simultâneos faria este fechar "no escuro" resetar body.style.overflow
  // e inert de um modal que devia continuar aberto.
  if (!overlay.classList.contains('aberto')) return;
  overlay.classList.remove('aberto');
  overlay.inert = true;
  document.body.style.overflow = '';
  // Devolve o foco ao card que abriu o modal, se ele ainda existir na
  // página (pode ter sumido caso a lista tenha sido refiltrada enquanto
  // o modal estava aberto).
  if (ultimoFocoModal && document.body.contains(ultimoFocoModal)) ultimoFocoModal.focus();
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

function cartaoPortal({ item, titulo, etiqueta, cor, marca, descricao, rotulo, informacao, status, convite }) {
  return `<article class="card portal-card" style="--tom:${cor}" data-idx="${item._idx}" role="button" tabindex="0"
    aria-haspopup="dialog" aria-label="Ver ficha completa: ${esc(titulo)}">
    <div class="portal-card-corpo">
      <div class="portal-card-topo"><span class="portal-etiqueta">${esc(etiqueta || 'Olimpíada')}</span><span class="portal-marca" aria-hidden="true">${marca}</span></div>
      <h2>${esc(titulo)}</h2>
      ${descricao ? '<p>' + esc(descricao) + '</p>' : ''}
    </div>
    <div class="portal-card-info${convite ? ' portal-convite' : ''}">
      <strong>${esc(rotulo)}</strong>${informacao ? '<div>' + informacao + '</div>' : ''}
    </div>
    <div class="portal-card-rodape"><span>${esc(status)}</span><span class="portal-acao">Ver ficha completa <span aria-hidden="true">↗</span></span></div>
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
      item: o, titulo: o.nome, etiqueta: o.area, cor: info.cor, marca: info.emoji,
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
  if (card) abrirModal(TODOS[+card.dataset.idx]);
});
document.getElementById('grid').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.card');
  if (!card) return;
  e.preventDefault();
  abrirModal(TODOS[+card.dataset.idx]);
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
const ABAS_ORDEM = ['olimpiadas', 'calendario', 'vagas', 'trilhas'];
const ABA_TAB_ID = { olimpiadas: 'tabOlimpiadas', calendario: 'tabCalendario', vagas: 'tabVagas', trilhas: 'tabTrilhas' };

function trocarAba(aba, registrar = true) {
  if (aba !== 'olimpiadas') document.getElementById('toast').classList.remove('visivel');
  if (aba === 'resultados') aba = 'calendario';
  if (aba !== 'inicio' && !ABAS_ORDEM.includes(aba)) aba = 'inicio';
  const selecionada = ABA_TAB_ID[aba] ? document.getElementById(ABA_TAB_ID[aba]) : null;
  const idSecao = selecionada?.getAttribute('aria-controls') || 'secaoInicio';
  document.querySelectorAll('.page-section').forEach(secao => secao.classList.toggle('ativa', secao.id === idSecao));
  document.querySelectorAll('.page-tab').forEach(tab => {
    const ativo = tab === selecionada;
    tab.classList.toggle('ativo', ativo);
    tab.setAttribute('aria-selected', String(ativo));
    tab.tabIndex = ativo ? 0 : -1;
  });
  document.body.classList.toggle('modo-entrada', aba === 'inicio');
  if (registrar && location.hash !== '#' + aba) history.pushState(null, '', '#' + aba);
  const foco = selecionada || document.querySelector('.inicio-card');
  if (registrar) foco?.focus({ preventScroll: true });
  scrollSuave({ top: 0 });
  atualizarDataDoPainel();
  if (aba === 'olimpiadas') carregarOlimpiadas();
  if (aba === 'calendario') carregarCalendario();
  if (aba === 'vagas') carregarVagas();
  if (aba === 'trilhas') carregarTrilhas();
}

function abrirAbaDaURL() {
  trocarAba(location.hash.slice(1) || 'inicio', false);
}
window.addEventListener('popstate', abrirAbaDaURL);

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

let PROVAS_TODAS  = [];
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

function fecharModalCalendario(cfg) {
  const overlay = cfg.els.overlay;
  // GUARDA (auditoria 2026-07): mesmo raciocínio de fecharModal() acima —
  // evita fechar "no escuro" quando o overlay já está fechado.
  if (!overlay.classList.contains('aberto')) return;
  overlay.classList.remove('aberto');
  overlay.inert = true;
  document.body.style.overflow = '';
  const ultimoFoco = cfg.getUltimoFoco();
  if (ultimoFoco && document.body.contains(ultimoFoco)) ultimoFoco.focus();
  cfg.setUltimoFoco(null);
}

const CAL_CFG = {
  els: { overlay: document.getElementById('provaOverlay') },
  getUltimoFoco: () => ultimoFocoModalProva, setUltimoFoco: (v) => { ultimoFocoModalProva = v; },
  montarColunaData: (item, per, cor) => {
    if (per) {
      if (per.eRange) {
        const mesmoMes = per.inicio.getMonth() === per.fim.getMonth()
                       && per.inicio.getFullYear() === per.fim.getFullYear();
        if (mesmoMes) {
          // Caso comum: início e fim no mesmo mês — "22–25" + "Jul"
          const d1 = String(per.inicio.getDate()).padStart(2,'0');
          const d2 = String(per.fim.getDate()).padStart(2,'0');
          const mesS = MESES_PT[per.inicio.getMonth()];
          return `
            <div class="prova-date-col" style="--pc:${cor}">
              <span class="pd-range">${d1}–${d2}</span>
              <span class="pd-mes">${mesS}</span>
              <span class="pd-range-label">período</span>
            </div>`;
        }
        // Período cruza o mês (ou o ano): a coluna é estreita demais para
        // "24 de Agosto a 9 de Setembro", então cada ponta vira "DD/MM"
        // empilhada com uma seta entre elas; se o ano também mudar, ele é
        // anexado só na ponta necessária ("28/12" → "05/01/27").
        const fmtCurta = (dt, incluirAno) => {
          const dd = String(dt.getDate()).padStart(2,'0');
          const mm = String(dt.getMonth()+1).padStart(2,'0');
          return incluirAno ? `${dd}/${mm}/${String(dt.getFullYear()).slice(-2)}` : `${dd}/${mm}`;
        };
        const anosDiferentes = per.inicio.getFullYear() !== per.fim.getFullYear();
        return `
          <div class="prova-date-col prova-date-col--cross" style="--pc:${cor}">
            <span class="pd-cross">${fmtCurta(per.inicio, anosDiferentes)}</span>
            <span class="pd-cross-seta" aria-hidden="true">↓</span>
            <span class="pd-cross">${fmtCurta(per.fim, anosDiferentes)}</span>
            <span class="pd-range-label">período</span>
          </div>`;
      }
      const dia  = String(per.inicio.getDate()).padStart(2,'0');
      const mesS = MESES_PT[per.inicio.getMonth()];
      return `
        <div class="prova-date-col" style="--pc:${cor}">
          <span class="pd-day">${dia}</span>
          <span class="pd-mes">${mesS}</span>
        </div>`;
    }
    return `
      <div class="prova-date-col" style="--pc:${cor}">
        <span class="pd-range" style="font-size:.65rem">${esc(item.data) || '?'}</span>
        <span class="pd-range-label">data</span>
      </div>`;
  },
  montarTags: (item, per) => {
    let tagsHtml = '';
    if (per && per.eRange) {
      const duracao = Math.round((per.fim - per.inicio) / 86400000) + 1;
      tagsHtml += `<span class="prova-tag periodo-range">📆 ${duracao} dias de aplicação</span>`;
    }
    if (item.publico) tagsHtml += `<span class="prova-tag publico">👥 ${esc(item.publico)}</span>`;
    if (item.local)   tagsHtml += `<span class="prova-tag local">📍 ${esc(item.local)}</span>`;
    if (item.horario) tagsHtml += `<span class="prova-tag horario">🕐 ${esc(item.horario)}</span>`;
    return tagsHtml;
  },
  montarColunaDias: (item, per, hoje) => {
    if (!per) return '';
    const diasR   = Math.round((per.inicio - hoje) / 86400000);
    const diasFim = per.fim ? Math.round((per.fim - hoje) / 86400000) : null;

    let cls = 'passado', label = 'data passada', numStr = '';
    if (diasR === 0) {
      cls = 'hoje'; label = per.eRange ? 'começa hoje' : 'hoje!'; numStr = '🎯';
    } else if (diasFim !== null && diasFim >= 0 && diasR < 0) {
      cls = 'hoje'; label = 'em curso'; numStr = '▶';
    } else if (diasFim !== null && diasFim < 0 && diasR < 0) {
      numStr = `${Math.abs(diasFim)}d`;
    } else if (diasR > 0 && diasR <= 14) {
      cls = 'breve'; label = 'para início'; numStr = `${diasR}d`;
    } else if (diasR > 14) {
      cls = 'futuro'; label = 'para início'; numStr = `${diasR}d`;
    } else {
      numStr = `${Math.abs(diasR)}d`;
    }
    return `
      <div class="prova-dias-col">
        <span class="prova-dias-num ${cls}">${numStr}</span>
        <span class="prova-dias-label">${label}</span>
      </div>`;
  },
};

function abrirModalProva(idx) {
  const p     = PROVAS_TODAS[idx];
  const info  = areaInfo(p.area);
  const cor   = info.cor;
  const per   = p._periodo;
  const hoje  = hojeSemHora();

  const overlay = document.getElementById('provaOverlay');
  const modal   = document.getElementById('provaModal');
  ultimoFocoModalProva = document.activeElement;
  overlay.style.setProperty('--pm-color', cor);
  modal.style.setProperty('--pm-color', cor);
  overlay.style.setProperty('--modal-color', cor);
  modal.scrollTop = 0;
  modal.style.setProperty('--modal-color', cor);

  document.getElementById('pmBadge').textContent  = `${info.emoji} ${info.label || 'Olimpíada'}`;
  document.getElementById('pmTitulo').textContent = p.nome;
  document.getElementById('pmFase').textContent   = p.fase || '';
  document.getElementById('pmFase').style.display = p.fase ? '' : 'none';

  let body = '';


  if (per) {
    let valorPeriodo, labelPeriodo, diasInfo = '';
    if (per.eRange) {
      const d1   = per.inicio.getDate();
      const d2   = per.fim.getDate();
      const mes1 = MESES_PT_LONGO[per.inicio.getMonth()];
      const mes2 = MESES_PT_LONGO[per.fim.getMonth()];
      const ano1 = per.inicio.getFullYear();
      const ano2 = per.fim.getFullYear();

      if (ano1 !== ano2) {
        // Períodos que cruzam o ano (ex.: 28/12/2026 a 05/01/2027)
        valorPeriodo = `${d1} de ${mes1} de ${ano1} a ${d2} de ${mes2} de ${ano2}`;
      } else if (per.inicio.getMonth() !== per.fim.getMonth()) {
        // Períodos que cruzam o mês, mesmo ano (ex.: 24/08 a 09/09/2026)
        valorPeriodo = `${d1} de ${mes1} a ${d2} de ${mes2} de ${ano1}`;
      } else {
        // Mesmo mês (caso mais comum)
        valorPeriodo = `${d1} a ${d2} de ${mes1} de ${ano1}`;
      }
      labelPeriodo  = 'Período de realização';
      const duracao = Math.round((per.fim - per.inicio) / 86400000) + 1;
      diasInfo = `${duracao} dia${duracao !== 1 ? 's' : ''} de duração`;

      const diasIni = Math.round((per.inicio - hoje) / 86400000);
      const diasFim = Math.round((per.fim - hoje) / 86400000);
      let statusCls, statusTxt;
      if (diasIni > 0 && diasIni <= 14) { statusCls = 'breve';   statusTxt = `⏳ Começa em ${diasIni} dia${diasIni !== 1 ? 's' : ''}`; }
      else if (diasIni > 14)             { statusCls = 'futuro';  statusTxt = `📅 Começa em ${diasIni} dias`; }
      else if (diasFim >= 0)             { statusCls = 'hoje';    statusTxt = `▶️ Em andamento — encerra em ${diasFim} dia${diasFim !== 1 ? 's' : ''}`; }
      else                               { statusCls = 'passado'; statusTxt = 'Período informado já passou'; }
      body += `<div class="pm-status ${statusCls}">${statusTxt}</div>`;
    } else {
      const d    = per.inicio;
      const semana = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
      valorPeriodo = `${d.getDate()} de ${MESES_PT_LONGO[d.getMonth()]} de ${d.getFullYear()} (${semana[d.getDay()]})`;
      labelPeriodo = 'Data de realização';

      const diasR = Math.round((d - hoje) / 86400000);
      let statusCls, statusTxt;
      if (diasR === 0)           { statusCls = 'hoje';    statusTxt = `🎯 É hoje!`; }
      else if (diasR > 0 && diasR <= 14) { statusCls = 'breve';  statusTxt = `⏳ Em ${diasR} dia${diasR !== 1 ? 's' : ''}`; }
      else if (diasR > 14)       { statusCls = 'futuro';  statusTxt = `📅 Em ${diasR} dias`; }
      else                       { statusCls = 'passado'; statusTxt = `Data informada há ${Math.abs(diasR)} dias`; }
      body += `<div class="pm-status ${statusCls}">${statusTxt}</div>`;
    }

    body += per.eRange ? `
    <div class="pm-periodo">
      <span class="pm-periodo-icon">📅</span>
      <div class="pm-periodo-info">
        <span class="pm-periodo-label">${labelPeriodo}</span>
        <span class="pm-periodo-valor">${valorPeriodo}</span>
        ${diasInfo ? `<span class="pm-periodo-dias">${diasInfo}</span>` : ''}
      </div>
    </div>
    <div class="pm-periodo-grid">
      <div class="pm-periodo-box">
        <span class="pm-periodo-box-label">🟢 Início</span>
        <span class="pm-periodo-box-val">${String(per.inicio.getDate()).padStart(2,'0')}/${String(per.inicio.getMonth()+1).padStart(2,'0')}/${per.inicio.getFullYear()}</span>
        <span class="pm-periodo-box-dia">${['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][per.inicio.getDay()]}</span>
      </div>
      <div class="pm-periodo-arrow">→</div>
      <div class="pm-periodo-box encerramento">
        <span class="pm-periodo-box-label">🔴 Encerramento</span>
        <span class="pm-periodo-box-val">${String(per.fim.getDate()).padStart(2,'0')}/${String(per.fim.getMonth()+1).padStart(2,'0')}/${per.fim.getFullYear()}</span>
        <span class="pm-periodo-box-dia">${['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][per.fim.getDay()]}</span>
      </div>
    </div>` : `
    <div class="pm-periodo">
      <span class="pm-periodo-icon">📅</span>
      <div class="pm-periodo-info">
        <span class="pm-periodo-label">${labelPeriodo}</span>
        <span class="pm-periodo-valor">${valorPeriodo}</span>
        ${diasInfo ? `<span class="pm-periodo-dias">${diasInfo}</span>` : ''}
      </div>
    </div>`;
  } else if (p.data) {
    body += `
    <div class="pm-periodo">
      <span class="pm-periodo-icon">📅</span>
      <div class="pm-periodo-info">
        <span class="pm-periodo-label">Data / período</span>
        <span class="pm-periodo-valor">${esc(p.data)}</span>
      </div>
    </div>`;
  }

  const svgUsers   = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
  const svgPin     = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;
  const svgClock   = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`;

  if (p.publico) body += `<div class="pm-row">${svgUsers}<div class="pm-row-content"><span class="pm-row-label">Público-alvo</span><span class="pm-row-value">${esc(p.publico)}</span></div></div>`;
  if (p.local)   body += `<div class="pm-row">${svgPin}<div class="pm-row-content"><span class="pm-row-label">Local de realização</span><span class="pm-row-value">${esc(p.local)}</span></div></div>`;
  if (p.horario) body += `<div class="pm-row">${svgClock}<div class="pm-row-content"><span class="pm-row-label">Horário</span><span class="pm-row-value">${esc(p.horario)}</span></div></div>`;

  document.getElementById('pmBody').innerHTML = body + htmlLinksFicha(p);
  overlay.inert = false;
  overlay.classList.add('aberto');
  document.body.style.overflow = 'hidden';
  document.getElementById('pmFechar').focus();
}

function fecharModalProva() { fecharModalCalendario(CAL_CFG); }
document.getElementById('pmFechar').addEventListener('click', fecharModalProva);
document.getElementById('provaOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('provaOverlay')) fecharModalProva();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModalProva(); });
criarFocusTrap(document.getElementById('provaModal'));


let RESULTADOS_TODOS = [];

/* Parser CSV da aba "Calendário de Resultados": A=Olimpíada B=Área C=Fase D=Data E=Site F=Instagram */

const RES_CFG = {
  els: { overlay: document.getElementById('resultadoOverlay') },
  getUltimoFoco: () => ultimoFocoModalResultado, setUltimoFoco: (v) => { ultimoFocoModalResultado = v; },
  montarColunaData: (item, per, cor) => {
    if (per) {
      const dia  = String(per.inicio.getDate()).padStart(2,'0');
      const mesS = MESES_PT[per.inicio.getMonth()];
      return `
        <div class="prova-date-col" style="--pc:${cor}">
          <span class="pd-day">${dia}</span>
          <span class="pd-mes">${mesS}</span>
        </div>`;
    }
    return `
      <div class="prova-date-col" style="--pc:${cor}">
        <span class="pd-range" style="font-size:.65rem">${esc(item.data) || '?'}</span>
        <span class="pd-range-label">data</span>
      </div>`;
  },
  montarTags: (item) => {
    let tagsHtml = '';
    const temSite  = isValidURL(normalizarURL(item.site));
    const temInsta = isValidURL(normalizarURL(item.instagram));
    if (temSite)  tagsHtml += `<span class="prova-tag publico">🔗 Site oficial</span>`;
    if (temInsta) tagsHtml += `<span class="prova-tag local">📷 Instagram</span>`;
    return tagsHtml;
  },
  montarColunaDias: (item, per, hoje) => {
    if (!per) return '';
    const diasR = Math.round((per.inicio - hoje) / 86400000);
    let cls = 'passado', label = 'data prevista', numStr = '';
    if (diasR === 0) {
      cls = 'hoje'; label = 'hoje!'; numStr = '🎯';
    } else if (diasR > 0 && diasR <= 14) {
      cls = 'breve'; label = 'para divulgar'; numStr = `${diasR}d`;
    } else if (diasR > 14) {
      cls = 'futuro'; label = 'para divulgar'; numStr = `${diasR}d`;
    } else {
      numStr = `${Math.abs(diasR)}d`;
    }
    return `
      <div class="prova-dias-col">
        <span class="prova-dias-num ${cls}">${numStr}</span>
        <span class="prova-dias-label">${label}</span>
      </div>`;
  },
};

function abrirModalResultado(idx) {
  const r     = RESULTADOS_TODOS[idx];
  const info  = areaInfo(r.area);
  const cor   = info.cor;
  const per   = r._periodo;
  const hoje  = hojeSemHora();

  const overlay = document.getElementById('resultadoOverlay');
  const modal   = document.getElementById('resultadoModal');
  ultimoFocoModalResultado = document.activeElement;
  overlay.style.setProperty('--pm-color', cor);
  modal.style.setProperty('--pm-color', cor);
  overlay.style.setProperty('--modal-color', cor);
  modal.scrollTop = 0;
  modal.style.setProperty('--modal-color', cor);

  document.getElementById('rmBadge').textContent  = `${info.emoji} ${info.label || 'Olimpíada'}`;
  document.getElementById('rmTitulo').textContent = r.nome;
  document.getElementById('rmFase').textContent   = r.fase || '';
  document.getElementById('rmFase').style.display = r.fase ? '' : 'none';

  let body = '';


  if (per) {
    const d = per.inicio;
    const semana = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
    const valorData = `${d.getDate()} de ${MESES_PT_LONGO[d.getMonth()]} de ${d.getFullYear()} (${semana[d.getDay()]})`;

    const diasR = Math.round((d - hoje) / 86400000);
    let statusCls, statusTxt;
    if (diasR === 0)                   { statusCls = 'hoje';    statusTxt = 'Divulgação prevista para hoje'; }
    else if (diasR > 0 && diasR <= 14) { statusCls = 'breve';   statusTxt = `⏳ Em ${diasR} dia${diasR !== 1 ? 's' : ''}`; }
    else if (diasR > 14)               { statusCls = 'futuro';  statusTxt = `📅 Em ${diasR} dias`; }
    else                                { statusCls = 'passado'; statusTxt = 'Data prevista já passou. Confira a fonte oficial.'; }
    body += `<div class="pm-status ${statusCls}">${statusTxt}</div>`;

    body += `
    <div class="pm-periodo">
      <span class="pm-periodo-icon">📅</span>
      <div class="pm-periodo-info">
        <span class="pm-periodo-label">Data prevista de divulgação</span>
        <span class="pm-periodo-valor">${valorData}</span>
      </div>
    </div>`;
  } else if (r.data) {
    body += `
    <div class="pm-periodo">
      <span class="pm-periodo-icon">📅</span>
      <div class="pm-periodo-info">
        <span class="pm-periodo-label">Data prevista de divulgação</span>
        <span class="pm-periodo-valor">${esc(r.data)}</span>
      </div>
    </div>`;
  }

  const siteUrl  = normalizarURL(r.site);
  const instaUrl = normalizarURL(r.instagram);
  const temSite  = isValidURL(siteUrl);
  const temInsta = isValidURL(instaUrl);

  if (temSite || temInsta) {
    body += `<div class="modal-section"><div class="modal-section-title">Links Oficiais</div><div class="modal-links">`;
    if (temSite)  body += `<a class="modal-link-btn site" href="${esc(siteUrl)}" target="_blank" rel="noopener noreferrer"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Site Oficial</a>`;
    if (temInsta) body += `<a class="modal-link-btn insta" href="${esc(instaUrl)}" target="_blank" rel="noopener noreferrer"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>Instagram</a>`;
    body += `</div></div>`;
  }

  document.getElementById('rmBody').innerHTML = body;
  overlay.inert = false;
  overlay.classList.add('aberto');
  document.body.style.overflow = 'hidden';
  document.getElementById('rmFechar').focus();
}

function fecharModalResultado() { fecharModalCalendario(RES_CFG); }
document.getElementById('rmFechar').addEventListener('click', fecharModalResultado);
document.getElementById('resultadoOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('resultadoOverlay')) fecharModalResultado();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModalResultado(); });
criarFocusTrap(document.getElementById('resultadoModal'));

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

  grid.innerHTML = lista.map(v => {
    const status  = v._status;
    const urgente = status === 'urgente';
    const gi      = v._idx;
    const statusHtml = status ? `<span class="status-badge ${status}"><span class="dot"></span>${statusLabel(status)}</span>` : '';

    let diasHtml = '';
    if ((status === 'urgente' || status === 'aberta') && v.termino) {
      const d = v._diasRestantes;
      if (d !== null && d >= 0 && d <= 30) {
        const critico = d <= 7;
        diasHtml = `<span class="dias-pill${critico?' critico':''}"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>${d === 0 ? 'Último dia!' : `${d}d`}</span>`;
      }
    }

    let datesHtml = '';
    if (v.inicio || v.termino) {
      datesHtml = `<div class="card-dates">`;
      if (v.inicio)  datesHtml += `<div class="date-line"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>Início: <strong>${esc(v.inicio)}</strong></div>`;
      if (v.termino) datesHtml += `<div class="date-line${urgente?' destaque':''}"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>Término: <strong>${esc(v.termino)}</strong>${urgente?' ⚠️':''}</div>`;
      datesHtml += `</div>`;
    } else {
      datesHtml = `<div class="card-dates"><div class="date-line">Datas a confirmar</div></div>`;
    }

    return `
    <article class="card" style="--area-color:var(--dourado-vagas)"
      data-idx="${gi}" role="button" tabindex="0" aria-label="Ver detalhes: ${esc(v.universidade)}">
      <div class="card-body">
        <div class="card-top">
          <h2>${esc(v.universidade)}</h2>
          ${v.sigla ? `<span class="area-badge sigla-vaga" style="margin-top:2px">🎓 ${esc(v.sigla)}</span>` : ''}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">
          ${statusHtml}
          ${diasHtml}
        </div>
      </div>
      <div class="card-footer">
        ${datesHtml}
        <div class="ver-mais" style="--area-color:var(--dourado-vagas)">Ver mais
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </article>`;
  }).join('');

}

/* MODAL — reaproveita o MESMO overlay/modal genérico já usado por
   abrirModal() (aba Olimpíadas): é um único diálogo compartilhado, populado
   com um conteúdo diferente dependendo de quem o abriu. fecharModal(),
   o focus trap e os listeners de Escape/clique-fora já existentes cobrem
   este modal também, sem precisar de nenhuma duplicação de DOM. */
function abrirModalVaga(v) {
  const overlay = document.getElementById('modalOverlay');
  const modal   = document.getElementById('modal');
  const status  = v._status;
  const urgente = status === 'urgente';
  const corDourada = 'var(--dourado-vagas)';

  ultimoFocoModal = document.activeElement;

  overlay.style.setProperty('--modal-color', corDourada);
  modal.scrollTop = 0;
  modal.style.setProperty('--modal-color', corDourada);
  document.getElementById('modalBadge').className = 'modal-badge sigla-vaga';
  document.getElementById('modalBadge').textContent  = `🎓 ${v.sigla || 'Vaga Olímpica'}`;
  document.getElementById('modalTitulo').textContent = v.universidade;

  const siteUrl  = normalizarURL(v.site);
  const editalUrl = normalizarURL(v.edital);
  const temSite  = isValidURL(siteUrl);
  const temEdital = isValidURL(editalUrl);

  let body = '';

  if (status) {
    const cfg = {
      urgente:    { t: '⚡ Inscrições encerram em breve!', bg: '#fef2f2', c: '#b91c1c' },
      aberta:     { t: '✅ Inscrições abertas',            bg: '#eef8f1', c: '#1c7a41' },
      aguardando: { t: '🕐 Inscrições ainda não abertas',  bg: '#fffbeb', c: '#92400e' },
      encerrada:  { t: '🔒 Aguardando abertura de inscrições', bg: '#f9fafb', c: '#6b7280' },
    }[status];
    if (cfg) body += `<div style="background:${cfg.bg};border-radius:8px;padding:10px 14px;font-size:.82rem;font-weight:700;color:${cfg.c}">${cfg.t}</div>`;

    if ((status === 'urgente' || status === 'aberta') && v.termino) {
      const dias = v._diasRestantes;
      if (dias !== null && dias >= 0) {
        const cls = dias <= 7 ? '' : 'aviso';
        const txt = dias === 0 ? '⏳ Último dia de inscrição!' : `⏳ ${dias} dia${dias!==1?'s':''} restante${dias!==1?'s':''} para o encerramento`;
        body += `<div class="countdown-box ${cls}">${txt}</div>`;
      }
    }
    if (status === 'aguardando' && v.inicio) {
      const hoje = hojeSemHora();
      const dIni = parseDateBR(v.inicio);
      const diasAte = dIni ? Math.round((dIni - hoje)/86400000) : null;
      if (diasAte !== null && diasAte >= 0) {
        body += `<div class="countdown-box aviso">📅 Abre em ${diasAte} dia${diasAte!==1?'s':''}</div>`;
      }
    }
  }

  // Colunas C-F: textos mais longos, cada um em seu próprio bloco legível
  // (em vez do .modal-row compacto, pensado para valores curtos).
  const blocos = [
    { label: '📝 Processo de Seleção',    valor: v.processo,   multi: true },
    { label: '🏅 Premiações Válidas',      valor: v.premiacoes, multi: true },
    { label: '📊 Sistema de Pontuação',    valor: v.pontuacao,  multi: true },
    { label: '⚖️ Critérios de Desempate',  valor: v.desempate,  multi: true },
  ].filter(b => b.valor);
  if (blocos.length) {
    body += `<div class="modal-section"><div class="modal-section-title">Critérios do Processo Seletivo</div>`;
    blocos.forEach(b => {
      body += `<div class="vaga-info-block"><span class="vaga-info-label">${b.label}</span><span class="vaga-info-text">${b.multi ? escNL(b.valor) : esc(b.valor)}</span></div>`;
    });
    body += `</div>`;
  }

  body += `<div class="modal-section"><div class="modal-section-title">Período de Inscrições</div><div class="dates-grid"><div class="date-card"><span class="date-card-label">📅 Início</span><span class="date-card-value">${esc(v.inicio)||'A confirmar'}</span></div><div class="date-card encerramento"><span class="date-card-label">⏰ Encerramento</span><span class="date-card-value${urgente?' urgente':''}">${esc(v.termino)||'A confirmar'}${urgente?' ⚠️':''}</span></div></div></div>`;

  if (temSite || temEdital) {
    body += `<div class="modal-section"><div class="modal-section-title">Links Oficiais</div><div class="modal-links">`;
    if (temSite)   body += `<a class="modal-link-btn site" href="${esc(siteUrl)}" target="_blank" rel="noopener noreferrer"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Site Oficial</a>`;
    if (temEdital) body += `<a class="modal-link-btn outline" href="${esc(editalUrl)}" target="_blank" rel="noopener noreferrer"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/></svg>Edital Oficial</a>`;
    body += `</div></div>`;
  }

  document.getElementById('modalBody').innerHTML = body;
  overlay.inert = false;
  overlay.classList.add('aberto');
  document.body.style.overflow = 'hidden';
  document.getElementById('modalFechar').focus();
}

document.getElementById('gridVagas').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) abrirModalVaga(VAGAS_TODAS[+card.dataset.idx]);
});
document.getElementById('gridVagas').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.card');
  if (!card) return;
  e.preventDefault();
  abrirModalVaga(VAGAS_TODAS[+card.dataset.idx]);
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

  grid.innerHTML = lista.map(t => {
    const gi = t._idx;
    return `
    <article class="card" style="--area-color:var(--verde-trilhas)"
      data-idx="${gi}" role="button" tabindex="0" aria-label="Ver trilha: ${esc(t.nome)}">
      <div class="card-body">
        <div class="card-top">
          <h2>${esc(t.nome)}</h2>
          <span class="area-badge sigla-vaga" style="margin-top:2px">🏆 ${esc(t.id)}</span>
        </div>
        ${t.descricao ? `<p style="font-size:.82rem;color:var(--text-soft);line-height:1.5;margin-top:6px">${esc(t.descricao)}</p>` : ''}
      </div>
      <div class="card-footer">
        ${t.vagasEquipe ? `<span class="trilha-vagas-badge">🇧🇷 ${esc(t.vagasEquipe)} vaga${t.vagasEquipe==='1'?'':'s'} na equipe</span>` : '<span></span>'}
        <div class="ver-mais" style="--area-color:var(--verde-trilhas)">Ver trilha
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </article>`;
  }).join('');

}

/* MODAL — mesmo overlay/modal compartilhado de sempre. Logo + fallback
   seguem exatamente o padrão de mostrarDetalheOlimpiada()/logoFallbackHTML()
   do Projeto 2, mas exibidos direto (sem um botão "Mais informações" na
   frente) porque aqui a olimpíada internacional já É o assunto principal
   do card — não existe uma "visão resumida" separada para esconder atrás. */
function abrirModalTrilha(t) {
  const overlay = document.getElementById('modalOverlay');
  const modal   = document.getElementById('modal');
  const corVerde = 'var(--verde-trilhas)';

  ultimoFocoModal = document.activeElement;

  overlay.style.setProperty('--modal-color', corVerde);
  modal.scrollTop = 0;
  modal.style.setProperty('--modal-color', corVerde);
  document.getElementById('modalBadge').className = 'modal-badge sigla-vaga';
  document.getElementById('modalBadge').textContent  = `🏆 ${t.id}`;
  document.getElementById('modalTitulo').textContent = t.nome;

  const siteUrl = normalizarURL(t.site);
  const instaUrl = normalizarURL(t.instagram);
  const temSite = isValidURL(siteUrl);
  const temInsta = isValidURL(instaUrl);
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

  if (t.oQueE) body += `<div class="modal-section"><div class="modal-section-title">O que é?</div><div class="modal-detalhe-texto">${parseTextoDetalhe(t.oQueE)}</div></div>`;
  if (t.comoChegarLa) body += `<div class="modal-section"><div class="modal-section-title">Como chegar lá?</div><div class="modal-detalhe-texto">${parseTextoDetalhe(t.comoChegarLa)}</div></div>`;

  if (temSite || temInsta) {
    body += `<div class="modal-section"><div class="modal-section-title">Links Oficiais</div><div class="modal-links">`;
    if (temSite)  body += `<a class="modal-link-btn site" href="${esc(siteUrl)}" target="_blank" rel="noopener noreferrer"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Site Oficial</a>`;
    if (temInsta) body += `<a class="modal-link-btn outline" href="${esc(instaUrl)}" target="_blank" rel="noopener noreferrer"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/></svg>Instagram</a>`;
    body += `</div></div>`;
  }

  document.getElementById('modalBody').innerHTML = body;
  overlay.inert = false;
  overlay.classList.add('aberto');
  document.body.style.overflow = 'hidden';
  document.getElementById('modalFechar').focus();
}

document.getElementById('gridTrilhas').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) abrirModalTrilha(TRILHAS_TODAS[+card.dataset.idx]);
});
document.getElementById('gridTrilhas').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.card');
  if (!card) return;
  e.preventDefault();
  abrirModalTrilha(TRILHAS_TODAS[+card.dataset.idx]);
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
    renderAreaDropdown(TODOS);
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
  ['Busca', 'Grade', 'GradeWrap', 'MesTitulo', 'MesSalto', 'Hoje', 'Body', 'Stats', 'Prev', 'Next', 'Fontes', 'IrLista'].map(id => [id, document.getElementById('cal' + id)])
);
let calTipo = 'todos';
let fontesCalendario = {};
let eventosCalendario = [];
let catalogoDisponivel = false;
let calendarioCarregado = false;
let cargaCalendario;

function periodoDeMarco(data) {
  return data ? { inicio: data, fim: null, eRange: false } : null;
}

function montarAgenda() {
  const inscricoes = TODOS.flatMap(o => {
    const { dIni, dFim } = o._inscricao;
    if (!dIni && !dFim && !o.inicio && !o.termino) return [];
    const base = { ...o, _tipo: 'inscricao' };
    if (dIni && dFim && +dIni === +dFim) {
      return [{ ...base, fase: 'Abertura e encerramento das inscrições', _periodo: periodoDeMarco(dIni) }];
    }
    const marcos = [];
    if (dIni || o.inicio) marcos.push({ ...base, fase: 'Abertura das inscrições', _periodo: periodoDeMarco(dIni) });
    if (dFim || o.termino) marcos.push({ ...base, fase: 'Encerramento das inscrições', _periodo: periodoDeMarco(dFim) });
    return marcos;
  });
  eventosCalendario = [...inscricoes, ...PROVAS_TODAS, ...RESULTADOS_TODOS];
  if (calendarioCarregado) renderCalendario();
}

function renderCalendario() {
  const { Busca, Grade, GradeWrap, MesTitulo, MesSalto, Stats, Body, Fontes, IrLista } = CAL_EL;
  IrLista.disabled = false;
  const diaComFoco = Grade.contains(document.activeElement);
  const busca = norm(Busca.value);
  const base = eventosCalendario.filter(item =>
    calTipo === 'todos' || item._tipo === calTipo
  );
  const filtrados = busca ? base.filter(item => item._busca.includes(busca)) : base;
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
  const noMes = itensNoMes(filtrados, ano, mes);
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
  GradeWrap.hidden = false;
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

  const lista = calDiaSelecionado ? diaComEventos.get(calDiaSelecionado) || [] : noMes;
  const pendentes = calDiaSelecionado ? [] : filtrados.filter(item => !item._periodo);
  const rotulo = calDiaSelecionado ? `${calDiaSelecionado} de ${MESES_PT_LONGO[mes]}` : `${MESES_PT_LONGO[mes]} ${ano}`;
  Stats.innerHTML = `<strong>${lista.length}</strong> ${lista.length === 1 ? 'evento' : 'eventos'} em ${rotulo}` +
    (calDiaSelecionado ? ' · <button type="button" class="cal-ver-mes">Ver mês inteiro</button>' : '');

  const renderLista = itens => itens.map(item => {
    const tipo = TIPOS_CALENDARIO[item._tipo];
    const cfg = item._tipo === 'resultado' ? RES_CFG : CAL_CFG;
    const ehInscricao = item._tipo === 'inscricao';
    return `<div class="prova-card" style="--pc:${tipo.cor}" data-tipo-evento="${item._tipo}" data-idx="${item._idx}"
        role="button" tabindex="0" aria-label="${tipo.singular}: ${esc(item.nome)}${item.fase ? ', ' + esc(item.fase) : ''}">
      ${item._periodo ? cfg.montarColunaData(item, item._periodo, tipo.cor) : '<div class="prova-date-col"><span class="pd-range-label">Sem data</span></div>'}
      <div class="prova-info">
        <h2 class="prova-nome">${esc(item.nome)}</h2>
        ${item.fase ? `<div class="prova-fase">${esc(item.fase)}</div>` : ''}
        <div class="prova-tags"><span class="prova-tag cal-tipo-tag">${tipo.singular}</span>${ehInscricao ? '' : cfg.montarTags(item, item._periodo)}</div>
      </div>
      ${ehInscricao ? '' : cfg.montarColunaDias(item, item._periodo, hoje)}
    </div>`;
  }).join('');
  Body.innerHTML = (lista.length ? renderLista(lista) : '<p class="cal-empty">Nenhum evento para este período e filtros.</p>') +
    (pendentes.length ? `<details class="cal-pendentes"><summary>Datas a confirmar (${pendentes.length})</summary><div class="prova-list">${renderLista(pendentes)}</div></details>` : '');
  const falhas = Object.keys(fontesCalendario).filter(tipo => !fontesCalendario[tipo]);
  Fontes.innerHTML = falhas.length
    ? `<p>Não foi possível atualizar: ${falhas.map(tipo => tipo === 'eventos' ? 'eventos' : 'inscrições').join(', ')}.</p><button type="button" class="chip" data-tentar-calendario>Tentar novamente</button>`
    : '';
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
  if (!calendarioCarregado) return;
  calDiaSelecionado = null;
  renderCalendario();
}, 180));
document.getElementById('calTipos').addEventListener('click', e => {
  const botao = e.target.closest('[data-tipo]');
  if (!botao || !calendarioCarregado) return;
  calTipo = botao.dataset.tipo;
  calDiaSelecionado = null;
  document.querySelectorAll('#calTipos [data-tipo]').forEach(item =>
    item.setAttribute('aria-pressed', String(item === botao))
  );
  renderCalendario();
});
CAL_EL.Fontes.addEventListener('click', e => {
  const botao = e.target.closest('[data-tentar-calendario]');
  if (!botao) return;
  botao.disabled = true;
  carregarCalendario(true).then(() => {
    if (document.activeElement === document.body) CAL_EL.Busca.focus({ preventScroll: true });
  });
});
function abrirEventoAgenda(card) {
  const idx = +card.dataset.idx;
  if (card.dataset.tipoEvento === 'inscricao') abrirModal(TODOS[idx]);
  else if (card.dataset.tipoEvento === 'resultado') abrirModalResultado(idx);
  else abrirModalProva(idx);
}
CAL_EL.Body.addEventListener('click', e => {
  const card = e.target.closest('[data-tipo-evento]');
  if (card) abrirEventoAgenda(card);
});
CAL_EL.Body.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('[data-tipo-evento]');
  if (!card) return;
  e.preventDefault();
  abrirEventoAgenda(card);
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
      PROVAS_TODAS = prepararEventos(eventos.value.filter(item => item.tipo !== 'resultado'));
      RESULTADOS_TODOS = prepararEventos(eventos.value.filter(item => item.tipo === 'resultado'));
    }
    calendarioCarregado = true;
    montarAgenda();
  })().finally(() => { cargaCalendario = null; });
  return cargaCalendario;
}

function prepararEventos(itens) {
  return itens.map((item, _idx) => {
    const inicio = parseDateBR(item.dataInicio);
    const fim = parseDateBR(item.dataFim);
    const periodo = inicio
      ? { inicio, fim, eRange: !!fim && +fim !== +inicio }
      : /\b\d{4}\b/.test(item.data) ? parsePeriodoProva(item.data) : null;
    return {
      ...item, _idx, _tipo: item.tipo, _periodo: periodo,
      _busca: norm([item.nome, item.area, item.fase, item.local].filter(Boolean).join(' '))
    };
  });
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) atualizarDataDoPainel();
});
abrirAbaDaURL();

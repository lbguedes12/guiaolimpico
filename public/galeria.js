import { normalizar, premiacoes, rotulosPremiacao } from './galeria-campos.js';

const $ = id => document.getElementById(id);
const saida = $('galeriaResultados');
const status = $('galeriaStatus');
const tentar = $('galeriaTentar');
const mais = $('galeriaMais');
const formNome = $('galeriaConsultaNome');
const instrucaoNome = 'A busca pelo nome consulta todas as edições publicadas.';
const instrucaoEdicao = () => lista.size ? 'Escolha uma Olimpíada e o ano da edição.' : 'As primeiras premiações aparecerão aqui após a publicação.';
const lista = new Map();
let olimpiada, edicao, consulta, pagina;
let carregado = false;
let modo = 'edicao';
let leitura = 0;
let requisicao;

function elemento(tag, material = '', classe = '') {
  const el = document.createElement(tag);
  el.textContent = material;
  if (classe) el.className = classe;
  return el;
}

async function api(rota, dados) {
  const controller = new AbortController();
  requisicao = controller;
  const prazo = setTimeout(() => controller.abort(new DOMException('Tempo de conexão esgotado', 'TimeoutError')), 10000);
  try {
    const r = await fetch('/api/public/galeria/' + rota, {
      signal: controller.signal,
      ...(dados && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) })
    });
    if (!r.ok) throw new Error('Não foi possível carregar os resultados.');
    return await r.json();
  } catch (erro) {
    throw controller.signal.reason ?? erro;
  } finally {
    clearTimeout(prazo);
    if (requisicao === controller) requisicao = null;
  }
}

function botao(prefixo) {
  return $(prefixo + 'Btn');
}

function preencher(prefixo, opcoes, escolhido, inicial) {
  const btn = botao(prefixo);
  btn.disabled = !opcoes.length;
  btn.querySelector('.btn-label').textContent = opcoes.find(o => o.id === escolhido)?.rotulo || inicial;
  const botoes = opcoes.map(o => {
    const item = elemento('button', o.rotulo, 'area-dropdown-option');
    item.dataset.id = o.id;
    item.type = 'button';
    return item;
  });
  const menu = $(prefixo + 'Menu');
  menu.replaceChildren(...botoes);
  marcarOpcao(menu, 'id', String(escolhido));
}

function novaLeitura() {
  requisicao?.abort();
  requisicao = null;
  return ++leitura;
}

function prepararTela(mensagem) {
  status.textContent = mensagem;
  tentar.hidden = true;
  mais.hidden = true;
  saida.replaceChildren();
  return novaLeitura();
}

function falha(token, erro, acao) {
  if (token !== leitura || erro?.name === 'AbortError') return;
  status.textContent = erro?.name === 'TimeoutError'
    ? 'A Galeria demorou para responder. Tente novamente.'
    : 'Não foi possível carregar a Galeria. Tente novamente em instantes.';
  tentar.onclick = acao;
  tentar.hidden = false;
}

async function carregarCatalogo() {
  if (carregado || requisicao || modo !== 'edicao') return;
  const token = prepararTela('Carregando edições…');
  try {
    const rows = await api('catalogo');
    if (token !== leitura) return;
    for (const row of rows) {
      if (!lista.has(row.id)) lista.set(row.id, { id: row.id, rotulo: row.nome, anos: [] });
      lista.get(row.id).anos.push({ id: row.edicao, rotulo: String(row.ano) });
    }
    carregado = true;
    preencher('galeriaOlimpiada', [...lista.values()], olimpiada?.id, 'Selecionar Olimpíada');
    if (modo === 'edicao' && !olimpiada) status.textContent = instrucaoEdicao();
  } catch (erro) {
    falha(token, erro, carregarCatalogo);
  }
}

function medalha(categoria) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const desenho = categoria === 'mencao'
    ? '<path d="M6 3h12v17l-6-3-6 3z"/><path d="m12 6 1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 8.3l2-.3z"/>'
    : '<circle cx="12" cy="15.5" r="5.5"/><path d="M8.5 11 4 3h5l3 5 3-5h5l-4.5 8"/>';
  svg.innerHTML = desenho;
  return svg;
}

function nomeERotulo(r) {
  const item = elemento('li');
  item.append(elemento('strong', r.nome));
  if (r.complemento) item.append(elemento('span', r.complemento, 'galeria-complemento'));
  return item;
}

function renderEdicao(rows) {
  const titulo = elemento('h2', olimpiada.rotulo, 'galeria-titulo-resultados');
  titulo.append(elemento('span', edicao.rotulo, 'galeria-ano'));
  saida.append(titulo);
  const grupos = elemento('div', '', 'galeria-grupos');
  for (const [id, rotulo] of Object.entries(premiacoes)) {
    const premios = rows.filter(r => r.premiacao === id);
    if (!premios.length) continue;
    const grupo = elemento('section', '', 'galeria-grupo premio-' + id);
    const cabecalho = elemento('h3');
    cabecalho.append(medalha(id), elemento('span', rotulo));
    const nomes = elemento('ul', '', 'galeria-nomes');
    nomes.classList.toggle('galeria-nomes-extensa', premios.length > 12);
    nomes.append(...premios.map(nomeERotulo));
    grupo.append(cabecalho, nomes);
    grupos.append(grupo);
  }
  saida.append(grupos);
}

async function carregarEdicao() {
  const token = prepararTela('Carregando resultados da edição…');
  try {
    const rows = await api('edicao?id=' + edicao.id);
    if (token !== leitura) return;
    status.textContent = rows.length ? rows.length + (rows.length === 1 ? ' premiação' : ' premiações') : 'Ainda não há resultados publicados para esta edição.';
    if (rows.length) renderEdicao(rows);
  } catch (erro) {
    falha(token, erro, carregarEdicao);
  }
}

seletores.push(
  prepararSeletor(botao('galeriaOlimpiada'), $('galeriaOlimpiadaMenu'), opcao => {
    if (olimpiada?.id === Number(opcao.dataset.id)) return;
    olimpiada = lista.get(Number(opcao.dataset.id));
    edicao = null;
    preencher('galeriaOlimpiada', [...lista.values()], olimpiada.id, '');
    preencher('galeriaAno', olimpiada.anos, null, 'Selecionar ano');
    prepararTela('Escolha o ano da edição.');
  }),
  prepararSeletor(botao('galeriaAno'), $('galeriaAnoMenu'), opcao => {
    edicao = olimpiada.anos.find(ano => ano.id === Number(opcao.dataset.id));
    preencher('galeriaAno', olimpiada.anos, edicao.id, '');
    carregarEdicao();
  })
);

async function buscar(adicionar = false) {
  const token = adicionar ? novaLeitura() : prepararTela('Pesquisando premiações…');
  if (adicionar) mais.disabled = true;
  tentar.hidden = true;
  try {
    const { itens, proximo } = await api('busca', { nome: consulta, apos: adicionar ? pagina : null });
    if (token !== leitura) return;
    if (!itens.length && !adicionar) {
      status.textContent = 'Nenhuma premiação encontrada para esse nome. Experimente buscar por parte do nome.';
      return;
    }
    let grupos = saida.querySelector('ul');
    if (!grupos) {
      grupos = elemento('ul', '', 'galeria-achados');
      saida.append(grupos);
    }
    for (const r of itens) {
      const li = nomeERotulo(r);
      li.append(elemento('span', r.olimpiada + ' · ' + r.ano + ' · ' + rotulosPremiacao[r.premiacao], 'galeria-contexto'));
      grupos.append(li);
    }
    status.textContent = grupos.childElementCount + (grupos.childElementCount === 1 ? ' premiação encontrada' : ' premiações encontradas');
    pagina = proximo;
    if (adicionar && !pagina) status.focus();
    mais.hidden = !pagina;
  } catch (erro) {
    falha(token, erro, () => buscar(adicionar));
  } finally {
    if (token === leitura) mais.disabled = false;
  }
}

function mudarModo(novo) {
  if (modo === novo) return;
  modo = novo;
  const porEdicao = modo === 'edicao';
  $('galeriaModoEdicao').setAttribute('aria-pressed', String(porEdicao));
  $('galeriaModoNome').setAttribute('aria-pressed', String(!porEdicao));
  $('galeriaConsultaEdicao').hidden = !porEdicao;
  formNome.hidden = porEdicao;
  seletores.forEach(s => s.abrir(false));
  prepararTela(porEdicao ? instrucaoEdicao() : instrucaoNome);
  if (porEdicao && edicao) carregarEdicao();
  else if (porEdicao && !carregado) carregarCatalogo();
  else if (!porEdicao) formNome.elements.nome.focus();
}

$('galeriaLimparEdicao').addEventListener('click', () => {
  olimpiada = edicao = null;
  seletores.forEach(s => s.abrir(false));
  preencher('galeriaOlimpiada', [...lista.values()], null, 'Selecionar Olimpíada');
  preencher('galeriaAno', [], null, 'Selecionar ano');
  prepararTela(instrucaoEdicao());
  if (!carregado) carregarCatalogo();
});

$('galeriaLimparNome').addEventListener('click', () => {
  formNome.reset();
  consulta = pagina = null;
  prepararTela(instrucaoNome);
  formNome.elements.nome.focus();
});

formNome.addEventListener('submit', event => {
  event.preventDefault();
  consulta = formNome.elements.nome.value.trim();
  if (normalizar(consulta).length < 3) {
    prepararTela('Digite ao menos três caracteres do nome.');
    return;
  }
  mais.disabled = false;
  buscar();
});
mais.addEventListener('click', () => buscar(true));
$('galeriaModoEdicao').addEventListener('click', () => mudarModo('edicao'));
$('galeriaModoNome').addEventListener('click', () => mudarModo('nome'));
document.addEventListener('guia:galeria', carregarCatalogo);
if (location.hash === '#galeria') carregarCatalogo();

import { secoes, tiposEvento } from './campos.js';
import { configurarGaleria } from './admin-galeria.js';

const $ = id => document.getElementById(id);
const loginForm = $('login');
const dialog = $('dialogo');
const editor = $('editor');
let atual = 'olimpiadas';
let registros = [];
let referencias = {};
let selecionado = null;
let leitura = 0;
let editando = false;

function aviso(message, error = false) {
  $('status').textContent = message;
  $('status').toggleAttribute('data-erro', error);
}

function erroEditor(message) {
  $('editor-erro').hidden = !message;
  $('editor-erro').textContent = message;
}

async function api(path, method = 'GET', body) {
  const response = await fetch('/api/admin/' + path, {
    method, cache: 'no-store',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && path !== 'entrar') mostrarLogin();
    throw new Error(data?.erro || 'Não foi possível concluir a operação.');
  }
  if (data === null) throw new Error('O servidor retornou uma resposta inválida.');
  return data;
}

function mostrarLogin() {
  ++leitura;
  if (dialog.open) dialog.close();
  galeria.fechar();
  atual = 'olimpiadas';
  $('painel').hidden = true;
  $('sair').hidden = true;
  loginForm.hidden = false;
  loginForm.elements.senha.focus();
}

function detalhe(row) {
  if (atual === 'eventos') {
    const periodo = [row.dataInicio, row.dataFim].filter(Boolean).map(data => data.split('-').reverse().join('/'));
    return [tiposEvento[row.tipo], referencias.olimpiadas?.find(item => item.id === row.olimpiadaId)?.nome,
      periodo.join(' a ') || row.data || 'Data a confirmar'].filter(Boolean).join(' · ');
  }
  if (atual === 'etapas') return [referencias.trilhas?.find(item => item.id === row.trilhaId)?.nome, 'Etapa ' + row.ordem].filter(Boolean).join(' · ');
  return row.area || row.sigla || '';
}

function render() {
  const norma = value => String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const term = norma($('termo').value.trim());
  const list = $('registros');
  list.replaceChildren();
  const section = secoes[atual];
  for (const row of registros) {
    const name = row[section.nome] || (atual === 'vagas' ? row.sigla : tiposEvento[row.tipo]);
    const secondary = detalhe(row);
    if (term && !norma(name + ' ' + secondary).includes(term)) continue;
    const li = document.createElement('li');
    const summary = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = name;
    summary.append(title);
    if (secondary) {
      const sub = document.createElement('small');
      sub.textContent = secondary;
      summary.append(sub);
    }
    const state = document.createElement('span');
    state.className = row.publicado ? 'estado publico' : 'estado';
    state.textContent = row.publicado ? 'Publicado' : 'Rascunho';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Editar';
    edit.setAttribute('aria-label', 'Editar ' + name);
    edit.addEventListener('click', () => abrir(row));
    li.append(summary, state, edit);
    list.append(li);
  }
  if (!list.children.length) {
    const li = document.createElement('li');
    li.className = 'vazio';
    li.textContent = term ? 'Nenhum registro corresponde à busca.' : 'Nenhum registro cadastrado.';
    list.append(li);
  }
}

async function carregar(section = atual, message = '') {
  const token = ++leitura;
  const changed = section !== atual;
  atual = section;
  $('secaoEditorial').hidden = section === 'galeria';
  for (const b of $('abas').children) b.setAttribute('aria-current', String(b.dataset.secao === section));
  if (section === 'galeria') {
    aviso('');
    await galeria.abrir();
    return;
  }
  galeria.fechar();
  const config = secoes[section];
  $('secao').textContent = config.titulo;
  $('novo').textContent = 'Adicionar ' + config.singular.toLowerCase();
  $('novo').disabled = true;
  if (changed) $('termo').value = '';
  $('registros').replaceChildren();
  registros = [];
  aviso('Carregando registros…');
  try {
    const related = section === 'eventos' ? 'olimpiadas' : section === 'etapas' ? 'trilhas' : null;
    const [data, options] = await Promise.all([api(section), related ? api(related) : []]);
    if (token !== leitura) return;
    if (related) referencias[related] = options;
    registros = data;
    aviso(message);
    render();
    $('novo').disabled = false;
  } catch (error) {
    if (token === leitura || $('painel').hidden) aviso(error.message, true);
  }
}

function campo([name, label, kind = 'text', required = false], value) {
  const group = document.createElement('label');
  group.textContent = label;
  const choices = kind === 'tipoEvento'
    ? Object.entries(tiposEvento).map(([id, nome]) => ({ id, nome }))
    : referencias[kind];
  const input = document.createElement(choices ? 'select' : kind === 'textarea' ? 'textarea' : 'input');
  input.name = name;
  input.required = required && name !== 'universidade';
  if (choices) {
    input.add(new Option('Selecione', ''));
    for (const item of choices) input.add(new Option(item.nome, item.id));
  } else if (kind === 'textarea') {
    group.classList.add('largo');
    input.maxLength = 24000;
  } else {
    input.type = kind;
    if (kind === 'number') input.min = required ? '1' : '0';
    else input.maxLength = 800;
  }
  if (name === 'ordem' && ['vagas', 'trilhas'].includes(atual)) input.placeholder = 'Em branco: ao fim da lista';
  if (name === 'data') input.placeholder = 'Mantenha vazio para datas ainda não definidas';
  input.value = value ?? '';
  group.append(input);
  return group;
}

function abrir(row = null) {
  selecionado = row;
  const section = secoes[atual];
  $('editor-titulo').textContent = (row ? 'Editar ' : 'Adicionar ') + section.singular.toLowerCase();
  $('campos').replaceChildren(...section.campos.map(field => campo(field, row?.[field[0]])));
  editor.elements.publicado.checked = !!row?.publicado;
  $('excluir').hidden = !row;
  erroEditor('');
  dialog.showModal();
}

function bloquear(busy) {
  editando = busy;
  for (const button of editor.querySelectorAll('button')) button.disabled = busy;
}

async function gravar(remove) {
  if (editando) return;
  if (remove && !window.confirm('Excluir este registro permanentemente?')) return;
  const values = Object.fromEntries(new FormData(editor));
  values.publicado = editor.elements.publicado.checked;
  const path = atual + (selecionado ? '/' + selecionado.id : '');
  bloquear(true);
  erroEditor('');
  try {
    await api(path, remove ? 'DELETE' : selecionado ? 'PUT' : 'POST', remove ? undefined : values);
    dialog.close();
    await carregar(atual, remove ? 'Registro excluído.' : 'Registro salvo.');
    $('secao').focus();
  } catch (error) {
    if (dialog.open) erroEditor(error.message);
    else aviso(error.message, true);
  } finally {
    bloquear(false);
  }
}

async function mostrarPainel() {
  loginForm.reset();
  loginForm.hidden = true;
  $('sair').hidden = false;
  $('painel').hidden = false;
  await carregar();
}

const galeria = configurarGaleria(api);
for (const [key, { titulo }] of Object.entries({ ...secoes, galeria: { titulo: 'Galeria de Honra' } })) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.secao = key;
  button.textContent = titulo;
  button.addEventListener('click', () => carregar(key));
  $('abas').append(button);
}
$('busca').addEventListener('submit', event => event.preventDefault());
$('termo').addEventListener('input', render);
$('novo').addEventListener('click', () => abrir());
$('cancelar').addEventListener('click', () => dialog.close());
$('excluir').addEventListener('click', () => gravar(true));
dialog.addEventListener('cancel', event => { if (editando) event.preventDefault(); });
editor.addEventListener('submit', event => { event.preventDefault(); gravar(false); });
loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = loginForm.querySelector('button');
  button.disabled = true;
  aviso('Verificando senha…');
  try {
    await api('entrar', 'POST', { senha: loginForm.elements.senha.value });
    await mostrarPainel();
  } catch (error) {
    aviso(error.message, true);
  } finally {
    button.disabled = false;
  }
});
$('sair').addEventListener('click', async () => {
  try {
    await api('sair', 'POST');
    mostrarLogin();
    aviso('Sessão encerrada.');
  } catch (error) { aviso(error.message, true); }
});

try {
  if ((await api('sessao')).autenticado) await mostrarPainel();
  else { mostrarLogin(); aviso(''); }
} catch (error) {
  mostrarLogin();
  aviso(error.message, true);
}

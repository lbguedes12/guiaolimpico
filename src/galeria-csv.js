import { InputError } from './input-error.js';
const limite = 300;

export function lerCsv(texto) {
  if (typeof texto !== 'string' || !texto.trim()) throw new InputError('Selecione um CSV com dados.');
  texto = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const separador = texto.split('\n', 1)[0].includes(';') ? ';' : ',';
  const linhas = [];
  let campos = [], campo = '', aspas = false, fechou = false, numero = 1, inicio = 1;

  for (let i = 0; i <= texto.length; i++) {
    const c = texto[i] ?? '\n';
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') { aspas = false; fechou = true; }
      else { campo += c; if (c === '\n') numero++; }
      continue;
    }
    if (c === separador || c === '\n') {
      campos.push(campo);
      campo = '';
      fechou = false;
      if (c === '\n') {
        if (campos.length > 1 || campos[0].trim()) linhas.push({ linha: inicio, campos });
        if (linhas.length > limite + 1) throw new InputError('Use até 300 linhas de dados por arquivo.');
        campos = [];
        inicio = ++numero;
      }
    } else if (fechou) {
      if (c !== ' ' && c !== '\t') throw new InputError('Confira as aspas na linha ' + inicio + '.');
    } else if (c === '"') {
      if (campo.trim()) throw new InputError('Confira as aspas na linha ' + inicio + '.');
      campo = '';
      aspas = true;
    } else campo += c;
  }
  if (aspas) throw new InputError('Há um campo sem aspas de fechamento na linha ' + inicio + '.');
  const cabecalho = linhas.shift()?.campos.map(c => c.trim().toLowerCase()).join(',');
  if (cabecalho !== 'nome,premiacao,complemento') {
    throw new InputError('Use as colunas nome, premiacao e complemento, nessa ordem.');
  }
  if (!linhas.length) throw new InputError('O arquivo contém somente o cabeçalho.');
  return linhas;
}

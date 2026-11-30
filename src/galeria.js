import { InputError } from './input-error.js';
import { normalizar, premiacoes } from '../public/galeria-campos.js';
import { lerCsv } from './galeria-csv.js';

const premiosDeCsv = new Map([
  ['ouro', 'ouro'], ['medalha de ouro', 'ouro'],
  ['prata', 'prata'], ['medalha de prata', 'prata'],
  ['bronze', 'bronze'], ['medalha de bronze', 'bronze'],
  ['mencao', 'mencao'], ['mencao honrosa', 'mencao']
]);

const join = ' FROM galeria_premiacoes p JOIN galeria_edicoes e ON e.id = p.edicao_id JOIN galeria_olimpiadas o ON o.id = e.olimpiada_id';
const limitado = 50;

function lerId(valor) {
  if (!/^[1-9]\d*$/.test(String(valor)) || !Number.isSafeInteger(Number(valor))) throw new InputError('Selecione um registro válido.');
  return Number(valor);
}

function texto(valor, campo, max, obrigatorio = true) {
  if (typeof valor !== 'string') throw new InputError('Informe ' + campo + '.');
  const limpo = valor.trim().replace(/\s+/g, ' ');
  if ((obrigatorio && !normalizar(limpo)) || limpo.length > max || /[\u0000-\u001f\u007f]/.test(limpo)) {
    throw new InputError('Confira ' + campo + ' (até ' + max + ' caracteres).');
  }
  return limpo;
}

function registro(body) {
  const nome = texto(body?.nome, 'o nome', 160);
  const complemento = texto(body?.complemento ?? '', 'o complemento', 100, false);
  if (!Object.hasOwn(premiacoes, body.premiacao)) throw new InputError('Categoria de premiação inválida.');
  return [nome, normalizar(nome), body.premiacao, complemento, normalizar(complemento)];
}

export async function galeriaPublica(db, request, url, rota, { json, fail, readBody }) {
  const method = request.method;
  if (rota === 'catalogo' && method === 'GET') {
    const { results } = await db.prepare(
      'SELECT o.id, o.nome, e.id AS edicao, e.ano FROM galeria_edicoes e JOIN galeria_olimpiadas o ON o.id = e.olimpiada_id' +
      ' WHERE EXISTS (SELECT 1 FROM galeria_premiacoes p WHERE p.edicao_id = e.id AND p.publicado = 1)' +
      ' ORDER BY o.nome_chave, e.ano DESC'
    ).all();
    return json(results);
  }
  if (rota === 'edicao' && method === 'GET') {
    let id;
    try { id = lerId(url.searchParams.get('id')); } catch (e) {
      if (!(e instanceof InputError)) throw e;
      return fail(e.message);
    }
    const { results } = await db.prepare('SELECT nome, premiacao, complemento FROM galeria_premiacoes WHERE edicao_id = ? AND publicado = 1 ORDER BY nome_chave, id').bind(id).all();
    return json(results);
  }
  if (rota === 'busca' && method === 'POST') {
    let termo, apos;
    try {
      const body = await readBody(request);
      termo = normalizar(texto(body?.nome, 'o nome', 160));
      if (termo.length < 3) return fail('Digite ao menos três caracteres.');
      apos = body.apos == null ? 0 : lerId(body.apos);
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      return fail(e.message);
    }
    const { results } = await db.prepare(
      'SELECT p.id, p.nome, p.premiacao, p.complemento, o.nome AS olimpiada, e.ano' + join +
      ' WHERE p.publicado = 1 AND p.id > ? AND instr(p.nome_chave, ?) > 0 ORDER BY p.id LIMIT ?'
    ).bind(apos, termo, limitado + 1).all();
    const itens = results.slice(0, limitado);
    return json({ itens, proximo: results.length > limitado ? itens.at(-1).id : null });
  }
  return fail('Rota inexistente.', 404);
}

const destinos = {
  olimpiadas: {
    tabela: 'galeria_olimpiadas', campos: 'nome, nome_chave', colunas: 'id, nome',
    ordem: 'nome_chave, id', validar: b => { const nome = texto(b?.nome, 'o nome da Olimpíada', 160); return [nome, normalizar(nome)]; }
  },
  edicoes: {
    tabela: 'galeria_edicoes', campos: 'olimpiada_id, ano', colunas: 'id, olimpiada_id, ano',
    ordem: 'ano DESC, id', vinculo: 'olimpiada_id',
    validar: b => {
      if (!/^\d{4}$/.test(String(b?.ano)) || Number(b.ano) < 1900) throw new InputError('Informe o ano da edição com quatro dígitos (a partir de 1900).');
      return [lerId(b.olimpiada_id), Number(b.ano)];
    }
  },
  premiacoes: {
    tabela: 'galeria_premiacoes', campos: 'edicao_id, nome, nome_chave, premiacao, complemento, complemento_chave, publicado',
    colunas: 'id, edicao_id, nome, premiacao, complemento, publicado', ordem: 'nome_chave, id', vinculo: 'edicao_id',
    validar: b => {
      if (typeof b?.publicado !== 'boolean') throw new InputError('Informe o estado de publicação.');
      return [lerId(b.edicao_id), ...registro(b), Number(b.publicado)];
    }
  }
};

const chave = (nome, categoria, complemento) => JSON.stringify([nome, categoria, complemento]);

async function importar(db, body, confirmar, json, fail) {
  const edicao = lerId(body?.edicao_id);
  if (!await db.prepare('SELECT id FROM galeria_edicoes WHERE id = ?').bind(edicao).first()) return fail('Edição não encontrada.', 404);
  const linhas = lerCsv(body.csv);
  const { results } = await db.prepare('SELECT nome_chave, premiacao, complemento_chave FROM galeria_premiacoes WHERE edicao_id = ?').bind(edicao).all();
  const existentes = new Set(results.map(r => chave(r.nome_chave, r.premiacao, r.complemento_chave)));
  const vistos = new Set();
  const validos = [];
  const previa = linhas.map(({ linha, campos }) => {
    const [nome = '', premiacao = '', complemento = ''] = campos;
    const item = { linha, nome: nome.slice(0, 160), premiacao: premiacao.slice(0, 40), complemento: complemento.slice(0, 100), estado: 'valido' };
    try {
      if (campos.length !== 3) throw new InputError('São esperadas três colunas.');
      const dados = registro({ nome, premiacao: premiosDeCsv.get(normalizar(premiacao)), complemento });
      const id = chave(dados[1], dados[2], dados[4]);
      if (existentes.has(id) || vistos.has(id)) {
        return { ...item, estado: 'duplicado', mensagem: existentes.has(id) ? 'Já cadastrado nesta edição.' : 'Repetido no arquivo.' };
      }
      vistos.add(id);
      const registroValido = { ...item, nome: dados[0], premiacao: dados[2], complemento: dados[3] };
      validos.push({ dados: [edicao, ...dados], id, linha: registroValido });
      return registroValido;
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      return { ...item, estado: 'invalido', mensagem: e.message };
    }
  });

  let importados = 0;
  if (confirmar && validos.length) {
    const comandos = [];
    for (let i = 0; i < validos.length; i += 15) {
      const grupo = validos.slice(i, i + 15);
      comandos.push(db.prepare('INSERT INTO galeria_premiacoes (edicao_id,nome,nome_chave,premiacao,complemento,complemento_chave) VALUES ' +
        grupo.map(() => '(?,?,?,?,?,?)').join(',') +
        ' ON CONFLICT(edicao_id,nome_chave,premiacao,complemento_chave) DO NOTHING' +
        ' RETURNING nome_chave, premiacao, complemento_chave').bind(...grupo.flatMap(r => r.dados)));
    }
    const feitos = await db.batch(comandos);
    const inseridos = new Set(feitos.flatMap(r => r.results.map(p => chave(p.nome_chave, p.premiacao, p.complemento_chave))));
    for (const { id, linha } of validos) {
      if (!inseridos.has(id)) Object.assign(linha, { estado: 'duplicado', mensagem: 'Registrado durante a importação.' });
    }
    importados = inseridos.size;
  }
  return json({
    linhas: previa, validos: validos.length, importados,
    invalidos: previa.filter(r => r.estado === 'invalido').length,
    duplicados: previa.filter(r => r.estado === 'duplicado').length
  });
}

export async function galeriaAdmin(db, request, rota, { json, fail, readBody }) {
  const method = request.method;
  const url = new URL(request.url);
  try {
    if (method === 'POST' && (rota === 'previa' || rota === 'importar')) {
      const body = await readBody(request);
      if (rota === 'importar' && body?.confirmado !== true) return fail('Confirme a importação.');
      return await importar(db, body, rota === 'importar', json, fail);
    }
    if (method === 'POST' && rota === 'publicar') {
      const body = await readBody(request);
      if (body?.confirmado !== true) return fail('Confirme a publicação.');
      if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > 90) return fail('Selecione entre 1 e 90 registros revisados.');
      const ids = [...new Set(body.ids.map(lerId))];
      const result = await db.prepare('UPDATE galeria_premiacoes SET publicado = 1 WHERE edicao_id = ? AND publicado = 0 AND id IN (' +
        ids.map(() => '?').join(',') + ')').bind(lerId(body.edicao_id), ...ids).run();
      return json({ publicados: result.meta.changes });
    }

    const match = rota.match(/^([a-z]+)(?:\/([1-9]\d*))?$/);
    if (!match || !Object.hasOwn(destinos, match[1])) return fail('Rota inexistente.', 404);
    const { tabela, campos, colunas, ordem, vinculo, validar } = destinos[match[1]];
    const id = match[2] ? lerId(match[2]) : null;
    if (method === 'GET' && id === null) {
      const sql = 'SELECT ' + colunas + ' FROM ' + tabela + (vinculo ? ' WHERE ' + vinculo + ' = ?' : '') + ' ORDER BY ' + ordem;
      const statement = db.prepare(sql);
      return json((await (vinculo ? statement.bind(lerId(url.searchParams.get('vinculo'))) : statement).all()).results);
    }
    if (method === 'DELETE' && id !== null) {
      const r = await db.prepare('DELETE FROM ' + tabela + ' WHERE id = ?').bind(id).run();
      return r.meta.changes ? json({ ok: true }) : fail('Registro não encontrado.', 404);
    }
    if (method === 'POST' && id === null || method === 'PUT' && id !== null) {
      const dados = validar(await readBody(request));
      if (id === null) {
        const r = await db.prepare('INSERT INTO ' + tabela + ' (' + campos + ') VALUES (' + dados.map(() => '?').join(',') + ')').bind(...dados).run();
        return json({ id: r.meta.last_row_id }, 201);
      }
      const r = await db.prepare('UPDATE ' + tabela + ' SET ' + campos.split(', ').map(c => c + ' = ?').join(', ') + ' WHERE id = ?').bind(...dados, id).run();
      return r.meta.changes ? json({ id }) : fail('Registro não encontrado.', 404);
    }
    return fail('Método não permitido.', 405);
  } catch (e) {
    const msg = String(e.message);
    if (msg.includes('FOREIGN KEY')) return fail('Confira o vínculo. Registros com dependências precisam ser tratados primeiro.', 409);
    if (msg.includes('UNIQUE')) return fail('Já existe um registro com estes dados.', 409);
    if (e instanceof InputError) return fail(msg);
    throw e;
  }
}

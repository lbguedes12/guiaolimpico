import { InputError } from './input-error.js';
import { secoes, tiposEvento } from '../public/campos.js';
import { authenticated, login, logout } from './auth.js';
import { dataISOValida } from './datas.js';
import { galeriaAdmin, galeriaPublica } from './galeria.js';

const eventosPublicos = `SELECT e.id, e.olimpiadaId, e.tipo, o.nome, o.area, e.fase,
  COALESCE(NULLIF(e.publico, ''), o.publico) AS publico, e.data, e.dataInicio, e.dataFim,
  e.local, e.horario, COALESCE(NULLIF(e.site, ''), o.site) AS site,
  COALESCE(NULLIF(e.instagram, ''), o.instagram) AS instagram
  FROM eventos e JOIN olimpiadas o ON o.id = e.olimpiadaId
  WHERE e.publicado = 1 AND o.publicado = 1`;

const ordemEditorial = 'ordem IS NULL, ordem, id';

const reads = {
  olimpiadas: 'SELECT id, nome, area, publico, inscricao, obs, inicio, termino, site, instagram, detalhes, organizacao, regulamento FROM olimpiadas WHERE publicado = 1 ORDER BY ordem, id',
  eventos: eventosPublicos + ' ORDER BY e.id',
  provas: eventosPublicos + " AND e.tipo = 'prova' ORDER BY e.id",
  resultados: eventosPublicos + " AND e.tipo = 'resultado' ORDER BY e.id",
  vagas: 'SELECT id, universidade, sigla, processo, premiacoes, pontuacao, desempate, inicio, termino, site, edital FROM vagas WHERE publicado = 1 ORDER BY ' + ordemEditorial,
  trilhas: 'SELECT codigo AS id, nome, area, vagasEquipe, descricao, oQueE, comoChegarLa, site, instagram FROM trilhas WHERE publicado = 1 ORDER BY ' + ordemEditorial,
  etapas: 'SELECT t.codigo AS trilhaId, e.ordem, e.tipo, e.nome, e.observacao FROM etapas e JOIN trilhas t ON t.id = e.trilhaId WHERE e.publicado = 1 AND t.publicado = 1 ORDER BY e.trilhaId, e.ordem'
};

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: {
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers
  } });
}

function fail(message, status = 400) {
  return json({ erro: message }, status);
}

function publicDate(value) {
  return value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
}

function validate(section, body, table, currentId) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new InputError('Dados inválidos.');
  const data = {};
  for (const [name, label, type, required] of section.campos) {
    const raw = body[name];
    const value = typeof raw === 'string' ? raw.trim() : raw;
    const empty = value === '' || value === null || value === undefined;
    if (required && empty && (name !== 'universidade' || body.publicado)) throw new InputError('Preencha ' + label + '.');

    if (name === 'ordem' && (table === 'vagas' || table === 'trilhas') && empty) {
      if (currentId === null || Object.hasOwn(body, name)) data[name] = null;
      continue;
    }
    if (type === 'number' || type === 'trilhas' || type === 'olimpiadas') {
      const min = required ? 1 : 0;
      const number = empty ? (name === 'ordem' ? 0 : null) : Number(value);
      if (!empty && (!/^[0-9]+$/.test(String(value)) || !Number.isSafeInteger(number) || number < min)) {
        throw new InputError(label + ' deve ser um número inteiro válido.');
      }
      data[name] = number;
      continue;
    }

    const text = empty ? '' : value;
    if (typeof text !== 'string' || text.length > (type === 'textarea' ? 24000 : 800)) throw new InputError(label + ' inválido ou muito longo.');
    if (type === 'tipoEvento' && !Object.hasOwn(tiposEvento, text)) throw new InputError('Selecione um tipo de evento.');
    if (type === 'date' && text && !dataISOValida(text)) throw new InputError(label + ' inválida.');
    if (type === 'url' && text) {
      const url = URL.parse(text);
      if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new InputError(label + ' deve ser um link HTTP ou HTTPS.');
    }
    data[name] = text;
  }
  if (data.inicio && data.termino && data.inicio > data.termino) throw new InputError('O encerramento deve ocorrer após a abertura.');
  if (data.dataFim && (!data.dataInicio || data.dataFim < data.dataInicio)) throw new InputError('Informe uma data inicial válida antes da data final.');
  if (typeof body.publicado !== 'boolean') throw new InputError('Estado de publicação inválido.');
  data.publicado = Number(body.publicado);
  return data;
}

async function readPublic(db, name) {
  if (!Object.hasOwn(reads, name)) return fail('Seção inexistente.', 404);
  const { results } = await db.prepare(reads[name]).all();
  if (name === 'olimpiadas' || name === 'vagas') {
    for (const row of results) {
      row.inicio = publicDate(row.inicio);
      row.termino = publicDate(row.termino);
    }
  }
  if (name === 'olimpiadas') {
    for (const row of results) row.obs = row.obs.split(/[;\n]/).map(text => text.trim()).filter(Boolean);
  }
  if (name === 'vagas') {
    for (const row of results) {
      row.pontuacao = row.pontuacao.replaceAll(';', '\n');
      row.desempate = row.desempate.replaceAll(';', '\n');
    }
  }
  return json(results, 200, { 'Cache-Control': 'public, max-age=30' });
}

async function readBody(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new InputError('Envie dados em JSON.');
  const reader = request.body?.getReader();
  if (!reader) throw new InputError('Dados ausentes.');
  let size = 0;
  let text = '';
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 200000) {
      await reader.cancel();
      throw new InputError('Pedido muito grande.');
    }
    text += decoder.decode(value, { stream: true });
  }
  try { return JSON.parse(text + decoder.decode()); }
  catch { throw new InputError('JSON inválido.'); }
}

async function admin(request, env, path, origin) {
  const { DB } = env;
  const method = request.method;
  if (method !== 'GET' && request.headers.get('Origin') !== origin) return fail('Origem não autorizada.', 403);
  if (path === 'sessao' && method === 'GET') return json({ autenticado: await authenticated(request, env) });
  if (path === 'entrar' && method === 'POST') {
    let body;
    try { body = await readBody(request); }
    catch (error) {
      if (!(error instanceof InputError)) throw error;
      return fail(error.message);
    }
    const result = await login(request, env, body?.senha);
    const messages = { 401: 'Senha incorreta.', 429: 'Limite de tentativas atingido. Tente novamente em alguns minutos.', 503: 'O acesso administrativo está temporariamente indisponível.' };
    return result.cookie ? json({ ok: true }, 200, { 'Set-Cookie': result.cookie }) : fail(messages[result.status], result.status);
  }
  if (!(await authenticated(request, env))) return fail('Entre no painel para continuar.', 401);
  if (path === 'sair' && method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': await logout(request, env) });
  if (path.startsWith('galeria/')) {
    return await galeriaAdmin(DB, request, path.slice('galeria/'.length), { json, fail, readBody });
  }

  const match = path.match(/^([a-z]+)(?:\/([1-9]\d*))?$/);
  if (!match || !Object.hasOwn(secoes, match[1])) return fail('Rota inexistente.', 404);
  const table = match[1];
  const id = match[2] ? Number(match[2]) : null;
  if (id !== null && !Number.isSafeInteger(id)) return fail('Registro inválido.');

  if (method === 'GET' && id === null) {
    const order = table === 'olimpiadas' ? 'ordem, id' : table === 'etapas' ? 'trilhaId, ordem' : ['vagas', 'trilhas'].includes(table) ? ordemEditorial : 'id';
    const { results } = await DB.prepare('SELECT * FROM ' + table + ' ORDER BY ' + order).all();
    return json(results);
  }

  try {
    if (method === 'DELETE' && id !== null) {
      const result = await DB.prepare('DELETE FROM ' + table + ' WHERE id = ?').bind(id).run();
      return result.meta.changes ? json({ ok: true }) : fail('Registro não encontrado.', 404);
    }
    if (method === 'POST' && id === null || method === 'PUT' && id !== null) {
      let record;
      try { record = validate(secoes[table], await readBody(request), table, id); }
      catch (error) {
        if (!(error instanceof InputError)) throw error;
        return fail(error.message);
      }
      const fields = Object.keys(record);
      const values = Object.values(record);
      if (id === null) {
        const query = 'INSERT INTO ' + table + ' (' + fields.join(', ') + ') VALUES (' + fields.map(() => '?').join(', ') + ')';
        const result = await DB.prepare(query).bind(...values).run();
        return json({ id: result.meta.last_row_id }, 201);
      }
      const query = 'UPDATE ' + table + ' SET ' + fields.map(field => field + ' = ?').join(', ') + ' WHERE id = ?';
      const result = await DB.prepare(query).bind(...values, id).run();
      return result.meta.changes ? json({ id }) : fail('Registro não encontrado.', 404);
    }
  } catch (error) {
    const message = String(error?.message);
    if (message.includes('FOREIGN KEY')) return fail('Confira o vínculo. Para excluir um registro com dependências, mova ou exclua os registros vinculados primeiro.', 409);
    if (message.includes('UNIQUE')) return fail('O código da trilha ou a posição da etapa já está em uso.', 409);
    throw error;
  }
  return fail('Método não permitido.', 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/public/galeria/')) {
        return await galeriaPublica(env.DB, request, url, url.pathname.slice('/api/public/galeria/'.length), { json, fail, readBody });
      }
      if (url.pathname.startsWith('/api/public/') && request.method === 'GET') {
        return await readPublic(env.DB, url.pathname.slice('/api/public/'.length));
      }
      if (url.pathname.startsWith('/api/admin/')) {
        return await admin(request, env, url.pathname.slice('/api/admin/'.length), url.origin);
      }
      if (url.pathname.startsWith('/api/')) return fail('Rota inexistente.', 404);
      return await env.ASSETS.fetch(request);
    } catch {
      console.error('Falha inesperada no Worker.');
      return fail('O serviço está temporariamente indisponível.', 500);
    }
  }
};

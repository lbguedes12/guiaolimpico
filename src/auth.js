const encoder = new TextEncoder();
const COOKIE = 'mmo_sessao';
const SESSION_SECONDS = 8 * 60 * 60;

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function equals(a, b) {
  const [left, right] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

function cookie(request, value, age) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return COOKIE + '=' + value + '; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=' + age + secure;
}

function validSecret(password) {
  return typeof password === 'string' && password.length >= 16 && password.length <= 512;
}

async function sessionKey(token, password) {
  return digest(JSON.stringify(['mmo-session-v2', password, token]));
}

async function tokenHash(request, password) {
  if (!validSecret(password)) return null;
  const match = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)mmo_sessao=([a-f0-9-]{73})(?=;|$)/);
  return match ? sessionKey(match[1], password) : null;
}

export async function authenticated(request, env) {
  const hash = await tokenHash(request, env.ADMIN_PASSWORD);
  if (!hash) return false;
  return !!(await env.DB.prepare('SELECT 1 FROM sessoes WHERE token = ? AND expira > ?')
    .bind(hash, Math.floor(Date.now() / 1000)).first());
}

export async function login(request, env, password) {
  if (!validSecret(env.ADMIN_PASSWORD)) return { status: 503 };
  const now = Math.floor(Date.now() / 1000);
  const window = now - now % 600;
  const key = await digest(request.headers.get('CF-Connecting-IP') || 'local');
  const limit = await env.DB.prepare(
    'INSERT INTO tentativas (chave, janela, total) VALUES (?, ?, 1) ' +
    'ON CONFLICT(chave) DO UPDATE SET total = CASE WHEN janela = excluded.janela THEN total + 1 ELSE 1 END, ' +
    'janela = excluded.janela WHERE janela <> excluded.janela OR total < 8 RETURNING total'
  ).bind(key, window).first();
  if (!limit) return { status: 429 };
  if (typeof password !== 'string' || password.length > 512 || !(await equals(password, env.ADMIN_PASSWORD))) {
    return { status: 401 };
  }

  const token = crypto.randomUUID() + '-' + crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sessoes (token, expira) VALUES (?, ?)').bind(await sessionKey(token, env.ADMIN_PASSWORD), now + SESSION_SECONDS),
    env.DB.prepare('DELETE FROM sessoes WHERE expira <= ?').bind(now),
    env.DB.prepare('DELETE FROM tentativas WHERE chave = ? OR janela < ?').bind(key, window - 3600)
  ]);
  return { status: 200, cookie: cookie(request, token, SESSION_SECONDS) };
}

export async function logout(request, env) {
  const hash = await tokenHash(request, env.ADMIN_PASSWORD);
  if (hash) await env.DB.prepare('DELETE FROM sessoes WHERE token = ?').bind(hash).run();
  return cookie(request, '', 0);
}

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

async function tokenHash(request) {
  const match = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)mmo_sessao=([a-f0-9-]{73})(?=;|$)/);
  return match ? digest(match[1]) : null;
}

export async function authenticated(request, db) {
  const hash = await tokenHash(request);
  if (!hash) return false;
  return !!(await db.prepare('SELECT 1 FROM sessoes WHERE token = ? AND expira > ?')
    .bind(hash, Math.floor(Date.now() / 1000)).first());
}

export async function login(request, env, password) {
  if (typeof env.ADMIN_PASSWORD !== 'string' || env.ADMIN_PASSWORD.length < 16) return { status: 503 };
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
    env.DB.prepare('INSERT INTO sessoes (token, expira) VALUES (?, ?)').bind(await digest(token), now + SESSION_SECONDS),
    env.DB.prepare('DELETE FROM sessoes WHERE expira <= ?').bind(now),
    env.DB.prepare('DELETE FROM tentativas WHERE chave = ? OR janela < ?').bind(key, window - 3600)
  ]);
  return { status: 200, cookie: cookie(request, token, SESSION_SECONDS) };
}

export async function logout(request, db) {
  const hash = await tokenHash(request);
  if (hash) await db.prepare('DELETE FROM sessoes WHERE token = ?').bind(hash).run();
  return cookie(request, '', 0);
}

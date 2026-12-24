import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const DURACAO = 1000 * 60 * 60 * 12;
const COOKIE = 'sessao';
const resumo = (t) => crypto.createHash('sha256').update(t).digest('hex');

export async function gerarSenha(senha) {
  const sal = crypto.randomBytes(16);
  return `${sal.toString('hex')}:${(await scrypt(senha, sal, 64)).toString('hex')}`;
}
const FALSA = `${'00'.repeat(16)}:${'00'.repeat(64)}`;
export async function conferirSenha(senha, guardada = FALSA) {
  const [sal, hash] = guardada.split(':');
  const calc = await scrypt(senha, Buffer.from(sal, 'hex'), 64);
  return crypto.timingSafeEqual(calc, Buffer.from(hash, 'hex'));
}

export async function garantirAdmin(db, env = process.env) {
  if (db.prepare('SELECT 1 FROM usuarios LIMIT 1').get()) return;
  const email = env.ADMIN_EMAIL || 'admin@paroquia.local';
  const senha = env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  if (senha.length < 10) throw new Error('ADMIN_PASSWORD precisa ter pelo menos 10 caracteres.');
  db.prepare("INSERT INTO usuarios (nome, email, senha, papel) VALUES ('Administrador', ?, ?, 'admin')").run(email, await gerarSenha(senha));
  if (!env.ADMIN_PASSWORD) console.log(`\nPrimeiro acesso ao painel\n  E-mail: ${email}\n  Senha:  ${senha}\nTroque a senha depois de entrar.\n`);
}

const lerCookie = (req) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

export function criarSessao(db, req, res, usuario) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessoes VALUES (?, ?, ?, ?)').run(resumo(token), usuario.id, crypto.randomBytes(24).toString('base64url'), Date.now() + DURACAO);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: DURACAO, path: '/admin' });
}
export function encerrarSessao(db, req, res) {
  const t = lerCookie(req);
  if (t) db.prepare('DELETE FROM sessoes WHERE token = ?').run(resumo(t));
  res.clearCookie(COOKIE, { path: '/admin' });
}
export function carregarSessao(db) {
  return (req, res, next) => {
    const t = lerCookie(req);
    const s = t && db.prepare(`SELECT u.id, u.nome, u.email, u.papel, s.csrf, s.token FROM sessoes s
      JOIN usuarios u ON u.id = s.usuario_id WHERE s.token = ? AND s.expira > ?`).get(resumo(t), Date.now());
    req.usuario = s || null;
    res.locals.usuario = req.usuario;
    res.locals.csrf = s?.csrf || '';
    next();
  };
}
export const exigirLogin = (req, res, next) => (req.usuario ? next() : res.redirect('/admin/entrar'));
export const exigirPapel = (...papeis) => (req, res, next) => {
  if (papeis.includes(req.usuario.papel)) return next();
  const e = new Error('Seu usuário não tem acesso a esta área.'); e.status = 403; next(e);
};
// Chamado depois que o corpo do formulário já foi lido (inclusive multipart).
export function conferirCsrf(req, res, next) {
  const a = Buffer.from(String(req.body?._csrf || '')), b = Buffer.from(req.usuario?.csrf || '');
  if (b.length && a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
  const e = new Error('A página expirou. Volte, atualize e tente de novo.'); e.status = 403; next(e);
}

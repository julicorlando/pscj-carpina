// Gera uma senha nova para um usuário do painel. Uso: npm run nova-senha [-- email]
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './db.js';
import { gerarSenha } from './auth.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = abrirBanco(process.env.DATA_DIR || path.join(raiz, 'data'));
const email = process.argv[2];
const u = email ? db.prepare('SELECT * FROM usuarios WHERE email = ?').get(email)
  : db.prepare("SELECT * FROM usuarios WHERE papel = 'admin' ORDER BY id LIMIT 1").get();
if (!u) { console.error('Usuário não encontrado.'); process.exit(1); }
const senha = crypto.randomBytes(9).toString('base64url');
db.prepare('UPDATE usuarios SET senha = ? WHERE id = ?').run(await gerarSenha(senha), u.id);
db.prepare('DELETE FROM sessoes WHERE usuario_id = ?').run(u.id);
console.log(`E-mail: ${u.email}\nSenha nova: ${senha}\nTroque a senha depois de entrar.`);
db.close();

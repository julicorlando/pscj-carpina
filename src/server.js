import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { abrirBanco, lerConfig, limpar } from './db.js';
import { garantirAdmin } from './auth.js';
import { rotasPublicas } from './publico.js';
import { rotasAdmin } from './admin.js';
import * as cal from './calendario.js';
import { formatar, mapa, telefone } from './util.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function criarApp({ dados = process.env.DATA_DIR || path.join(raiz, 'data'), env = process.env } = {}) {
  const db = abrirBanco(dados);
  await garantirAdmin(db, env);
  limpar(db);
  setInterval(() => limpar(db), 6 * 36e5).unref();
  const uploads = path.join(dados, 'uploads');
  fs.mkdirSync(uploads, { recursive: true });

  const app = express();
  app.set('trust proxy', Number(env.TRUST_PROXY ?? 1));
  app.set('view engine', 'ejs');
  app.set('views', path.join(raiz, 'views'));
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: {
      defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:'], styleSrc: ["'self'"], scriptSrc: ["'self'"], fontSrc: ["'self'"],
      objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"],
    } },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }));
  const demo = env.DEMONSTRACAO === '1';
  if (demo) app.use((req, res, next) => { res.set('X-Robots-Tag', 'noindex, nofollow'); next(); });
  app.use(compression());

  const est = { maxAge: '7d' };
  app.use('/fontes', express.static(path.join(raiz, 'node_modules/@fontsource/federo/files'), est));
  app.use('/fontes', express.static(path.join(raiz, 'node_modules/@fontsource/cabin/files'), est));
  app.use('/uploads', express.static(uploads, { maxAge: '30d', immutable: true }));
  app.use(express.static(path.join(raiz, 'public'), { maxAge: '1h' }));
  app.get('/saude', (req, res) => { db.prepare('SELECT 1').get(); res.json({ ok: true }); });

  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use((req, res, next) => {
    const cfg = lerConfig(db);
    Object.assign(res.locals, {
      cfg, cal, formatar, mapa, telefone, caminho: req.originalUrl.split('?')[0], semIndice: false, imagem: '', usuario: null, demo,
      tempo: cal.tempoLiturgico(cal.agora().data), ano: cal.agora().data.slice(0, 4),
      base: (env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, ''),
      zap: (texto) => `https://wa.me/${cfg.whatsapp}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`,
    });
    next();
  });
  app.use('/admin', rotasAdmin(db, uploads));
  app.use(rotasPublicas(db));

  app.use((req, res) => res.status(404).render('erro', { pagina: '', titulo: 'Página não encontrada', descricao: '', semIndice: true, mensagem: 'O endereço pode ter mudado. Os horários de missa e os contatos estão no menu.' }));
  app.use((e, req, res, next) => {
    if (res.headersSent) return next(e);
    const status = e.code === 'LIMIT_FILE_SIZE' ? 413 : e.status || 500;
    if (status >= 500) console.error(e);
    const mensagem = status === 413 ? 'O arquivo é grande demais. Envie uma imagem de até 8 MB.' : status < 500 ? e.message : 'O site encontrou um problema. Tente de novo em alguns minutos.';
    res.status(status).render('erro', { pagina: '', titulo: 'Não foi possível abrir', descricao: '', semIndice: true, mensagem });
  });
  return { app, db };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { app, db } = await criarApp();
  const porta = Number(process.env.PORT) || 3000;
  const srv = app.listen(porta, () => console.log(`Site da paróquia em http://localhost:${porta}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => srv.close(() => { db.close(); process.exit(0); }));
}

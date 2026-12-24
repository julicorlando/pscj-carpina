import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as cal from './calendario.js';
import { dataValida } from './util.js';
import { avisarTelegram } from './avisos.js';

export function rotasPublicas(db) {
  const r = Router();
  const todas = (sql, ...p) => db.prepare(sql).all(...p);
  const comunidades = () => todas('SELECT * FROM comunidades ORDER BY ordem, nome');
  const atendimento = (tipo) => cal.agruparAtendimentos(todas('SELECT * FROM atendimentos WHERE tipo = ? ORDER BY dia, inicio', tipo));
  const proximos = (n) => todas(`SELECT * FROM eventos WHERE publicado = 1 AND COALESCE(NULLIF(data_fim,''), data) >= ? ORDER BY data, hora LIMIT ?`, cal.agora().data, n);
  const comMissas = () => comunidades().map((c) => ({ ...c, missas: todas('SELECT dia, hora, semana_mes FROM missas WHERE ativo = 1 AND comunidade_id = ? ORDER BY semana_mes, (dia + 6) % 7, hora', c.id) }));
  const destaque = () => {
    const h = cal.agora().data;
    const e = db.prepare("SELECT * FROM eventos WHERE publicado = 1 AND destaque = 1 AND COALESCE(NULLIF(data_fim,''), data) >= ? ORDER BY data LIMIT 1").get(h);
    return e ? { ...e, faltam: cal.diferenca(h, e.data) } : null;
  };
  const secretariaAberta = () => {
    const a = cal.agora();
    return !!db.prepare("SELECT 1 FROM atendimentos WHERE tipo='secretaria' AND dia=? AND inicio<=? AND fim>?").get(cal.diaDaSemana(a.data), a.hora, a.hora);
  };

  r.get('/', (req, res) => res.render('inicio', {
    pagina: 'inicio', titulo: '', descricao: 'Horários de missa, confissões, secretaria e comunidades da Paróquia do Sagrado Coração de Jesus, no Bairro Novo, em Carpina, Pernambuco.',
    proxima: cal.proximaMissa(db), semana: cal.semana(db, cal.agora().data),
    secretaria: atendimento('secretaria'), confissoes: atendimento('confissao'), aberta: secretariaAberta(),
    destaque: destaque(), batismo: db.prepare("SELECT descricao FROM sacramentos WHERE nome LIKE 'Batismo%' LIMIT 1").get(),
    noticias: todas('SELECT * FROM noticias WHERE publicado = 1 AND data <= ? ORDER BY data DESC, id DESC LIMIT 3', cal.agora().data),
    eventos: proximos(4), comunidades: comMissas(),
  }));

  r.get('/missas', (req, res) => {
    const lista = comunidades();
    const local = lista.find((c) => c.id === Number(req.query.local)) || null;
    const grade = cal.DIAS.map((nome, dia) => ({
      nome, missas: todas(`SELECT m.hora, m.nota, m.semana_mes, k.nome AS local, k.matriz FROM missas m JOIN comunidades k ON k.id = m.comunidade_id
        WHERE m.ativo = 1 AND m.dia = ? AND (? IS NULL OR k.id = ?) ORDER BY m.semana_mes, m.hora, k.matriz DESC, k.nome`, dia, local?.id ?? null, local?.id ?? null),
    }));
    const especiais = todas('SELECT data FROM dias_especiais WHERE data >= ? ORDER BY data LIMIT 12', cal.agora().data)
      .map((e) => cal.missasDoDia(db, e.data)).map((d) => ({ ...d, missas: d.missas.filter((m) => !local || m.comunidade_id === local.id) }))
      .filter((d) => d.missas.length);
    res.render('missas', { pagina: 'missas', titulo: 'Horários de missa', descricao: 'Horários de missa na Matriz e nas comunidades, com dias de confissão.',
      grade: [...grade.slice(1), grade[0]], especiais, comunidades: lista, local, confissoes: atendimento('confissao'), atividades: todas('SELECT * FROM atividades WHERE ativo = 1 ORDER BY (dia + 6) % 7, inicio') });
  });

  r.get('/agenda', (req, res) => res.render('agenda', { pagina: 'agenda', titulo: 'Agenda', descricao: 'Próximas festas, novenas e encontros da paróquia.', eventos: proximos(100) }));

  r.get('/noticias', (req, res) => {
    const pag = Math.max(1, Math.min(1000, parseInt(req.query.pagina, 10) || 1));
    const linhas = todas('SELECT * FROM noticias WHERE publicado = 1 AND data <= ? ORDER BY data DESC, id DESC LIMIT 11 OFFSET ?', cal.agora().data, (pag - 1) * 10);
    res.render('noticias', { pagina: 'noticias', titulo: 'Notícias', descricao: 'Notícias e avisos da paróquia.', noticias: linhas.slice(0, 10), pag, mais: linhas.length > 10 });
  });
  r.get('/noticias/:slug', (req, res, next) => {
    const n = db.prepare('SELECT * FROM noticias WHERE slug = ? AND publicado = 1 AND data <= ?').get(req.params.slug, cal.agora().data);
    if (!n) return next();
    res.render('noticia', { pagina: 'noticias', titulo: n.titulo, descricao: n.resumo || n.titulo, imagem: n.imagem, n });
  });

  r.get('/comunidades', (req, res) => {
    const lista = comMissas();
    res.render('comunidades', { pagina: 'comunidades', titulo: 'Comunidades', descricao: 'Endereços e missas da Matriz e das comunidades da paróquia em Carpina.', lista });
  });
  r.get('/paroquia', (req, res) => res.render('paroquia', { pagina: 'paroquia', titulo: 'A paróquia', descricao: 'História da Paróquia do Sagrado Coração de Jesus, de Carpina, e quem são seus padres.', clero: todas('SELECT * FROM clero ORDER BY ordem, nome') }));
  r.get('/sacramentos', (req, res) => res.render('sacramentos', { pagina: 'sacramentos', titulo: 'Sacramentos', descricao: 'Como pedir batismo, crisma, matrimônio e outros sacramentos.', lista: todas('SELECT * FROM sacramentos ORDER BY ordem, nome') }));
  r.get('/dizimo', (req, res) => res.render('dizimo', { pagina: 'dizimo', titulo: 'Dízimo e ofertas', descricao: 'Como contribuir com a paróquia.' }));
  r.get('/privacidade', (req, res) => res.render('privacidade', { pagina: '', titulo: 'Privacidade', descricao: 'Como a paróquia trata os dados enviados pelo site.' }));

  // ---- Pedidos ----
  const TIPOS = { oracao: 'Pedido de oração', intencao: 'Intenção de missa', contato: 'Mensagem à secretaria' };
  const tela = (res, dados = {}, erros = {}, status = 200) => res.status(status).render('pedidos', {
    pagina: 'pedidos', titulo: 'Pedidos e contato', descricao: 'Envie um pedido de oração, uma intenção de missa ou uma mensagem para a secretaria.',
    tipos: TIPOS, dados, erros, comunidades: comunidades(), hoje: cal.agora().data, secretaria: atendimento('secretaria'),
  });
  r.get('/pedidos', (req, res) => tela(res, { tipo: TIPOS[req.query.tipo] ? req.query.tipo : 'oracao' }));
  r.get('/pedidos/enviado', (req, res) => res.render('enviado', { pagina: 'pedidos', titulo: 'Pedido enviado', descricao: '', semIndice: true }));
  r.post('/pedidos',
    rateLimit({ windowMs: 15 * 60e3, limit: 8, standardHeaders: true, legacyHeaders: false,
      handler: (req, res) => tela(res, req.body || {}, { geral: 'Muitos envios seguidos. Espere 15 minutos ou fale com a secretaria pelo WhatsApp.' }, 429) }),
    (req, res) => {
      const t = (c, max) => (typeof req.body[c] === 'string' ? req.body[c].trim().slice(0, max) : '');
      const d = { tipo: t('tipo', 20), nome: t('nome', 120), contato: t('contato', 160), mensagem: t('mensagem', 2000), data_desejada: t('data_desejada', 10), comunidade: t('comunidade', 120), consentimento: req.body.consentimento };
      if (t('site', 200)) return res.redirect(303, '/pedidos/enviado'); // campo invisível: só robôs preenchem
      const e = {};
      if (!TIPOS[d.tipo]) { d.tipo = 'oracao'; e.tipo = 'Escolha o tipo de pedido.'; }
      if (d.mensagem.length < 3) e.mensagem = 'Escreva o seu pedido.';
      if (d.tipo !== 'oracao' && !d.nome) e.nome = 'Informe o seu nome.';
      const contatoOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contato) || (/^[\d\s()+-]+$/.test(d.contato) && d.contato.replace(/\D/g, '').length >= 10);
      if (d.tipo !== 'oracao' && !d.contato) e.contato = 'Informe um WhatsApp ou e-mail para a secretaria responder.';
      else if (d.contato && !contatoOk) e.contato = 'Confira o contato. Use o WhatsApp com DDD ou um e-mail.';
      if (d.tipo !== 'intencao') { d.data_desejada = ''; d.comunidade = ''; }
      if (d.data_desejada && (!dataValida(d.data_desejada) || d.data_desejada < cal.agora().data)) e.data_desejada = 'Escolha uma data a partir de hoje.';
      if (!d.consentimento) e.consentimento = 'Marque a autorização para enviar o pedido.';
      if (Object.keys(e).length) return tela(res, d, e, 422);
      db.prepare(`INSERT INTO pedidos (tipo, nome, contato, mensagem, data_desejada, comunidade, consentimento_em)
        VALUES (@tipo, @nome, @contato, @mensagem, @data_desejada, @comunidade, datetime('now'))`).run({ ...d, consentimento: undefined });
      avisarTelegram(TIPOS[d.tipo]);
      res.redirect(303, '/pedidos/enviado');
    });

  // ---- Para buscadores e integrações ----
  r.get('/api/missas', (req, res) => {
    const p = cal.proximaMissa(db);
    res.json({ proxima: p && { data: p.data, hora: p.hora, local: p.local },
      semana: cal.semana(db, cal.agora().data).map((d) => ({ data: d.data, dia: cal.DIAS[d.dow], especial: d.especial?.titulo ?? null, atividades: d.atividades.map(({ titulo, inicio, fim, local }) => ({ titulo, inicio, fim, local })), missas: d.missas.map(({ hora, local, nota }) => ({ hora, local, nota })) })) });
  });
  r.get('/robots.txt', (req, res) => res.type('text').send(res.locals.demo ? 'User-agent: *\nDisallow:\n' : `User-agent: *\nDisallow: /admin\nSitemap: ${res.locals.base}/sitemap.xml\n`));
  r.get('/sitemap.xml', (req, res) => {
    const urls = ['/', '/missas', '/agenda', '/noticias', '/comunidades', '/paroquia', '/sacramentos', '/dizimo', '/pedidos', '/privacidade',
      ...todas('SELECT slug FROM noticias WHERE publicado = 1 AND data <= ?', cal.agora().data).map((n) => `/noticias/${n.slug}`)];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${res.locals.base}${u}</loc></url>`).join('')}</urlset>`);
  });
  return r;
}

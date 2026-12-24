import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import sharp from 'sharp';
import { recursos, camposConfig } from './recursos.js';
import * as auth from './auth.js';
import { agora, DIAS } from './calendario.js';
import { lerConfig, limpar } from './db.js';
import { dataValida, horaValida, slugificar } from './util.js';

export function rotasAdmin(db, pastaUploads) {
  const r = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 2 } });
  const anotar = (req, acao) => db.prepare('INSERT INTO historico (usuario, acao) VALUES (?, ?)').run(req.usuario?.nome || '', acao);
  const comunidades = () => db.prepare('SELECT id, nome FROM comunidades ORDER BY ordem, nome').all();
  const erro = (msg, status = 404) => Object.assign(new Error(msg), { status });

  async function salvarImagem(arquivo) {
    try {
      const nome = `${crypto.randomUUID()}.webp`;
      const dados = await sharp(arquivo.buffer, { limitInputPixels: 50e6 }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      await fs.promises.writeFile(path.join(pastaUploads, nome), dados);
      return nome;
    } catch { return null; }
  }
  const apagarImagem = (nome) => { if (nome && /^[\w-]+\.webp$/.test(nome)) fs.promises.unlink(path.join(pastaUploads, nome)).catch(() => {}); };

  // Lê e valida um formulário a partir da definição dos campos.
  async function ler(campos, req, atual = {}) {
    const v = {}, e = {};
    for (const c of campos) {
      const bruto = typeof req.body[c.nome] === 'string' ? req.body[c.nome].trim() : '';
      if (c.tipo === 'checkbox') { v[c.nome] = req.body[c.nome] ? 1 : 0; continue; }
      if (c.tipo === 'imagem') {
        const arq = req.files?.find((f) => f.fieldname === c.nome);
        v[c.nome] = req.body[`${c.nome}_remover`] ? '' : atual[c.nome] || '';
        if (arq?.size) {
          const nome = await salvarImagem(arq);
          if (nome) v[c.nome] = nome; else e[c.nome] = 'Não foi possível abrir a imagem. Envie um arquivo JPG, PNG ou WebP.';
        }
        continue;
      }
      v[c.nome] = bruto;
      if (!bruto) { if (c.obrigatorio) e[c.nome] = 'Preencha este campo.'; if (c.tipo === 'number') v[c.nome] = c.padrao ?? 0; continue; }
      if (bruto.length > (c.max || 5000)) e[c.nome] = `Use no máximo ${c.max || 5000} caracteres.`;
      if (c.tipo === 'date' && !dataValida(bruto)) e[c.nome] = 'Data inválida.';
      if (c.tipo === 'time' && !horaValida(bruto)) e[c.nome] = 'Horário inválido.';
      if (c.tipo === 'url' && !/^https:\/\/\S+$/.test(bruto)) e[c.nome] = 'O endereço precisa começar com https://';
      if (c.tipo === 'number') { v[c.nome] = Number(bruto); if (!Number.isInteger(v[c.nome])) e[c.nome] = 'Use um número inteiro.'; }
      if (c.tipo === 'select' && !c.opcoes.some((o) => String(o.valor) === bruto)) e[c.nome] = 'Escolha uma opção.';
      if (c.tipo === 'comunidade' && !comunidades().some((k) => String(k.id) === bruto)) e[c.nome] = 'Escolha uma comunidade.';
    }
    if (v.inicio && v.fim && v.fim <= v.inicio) e.fim = 'O término precisa ser depois do começo.';
    if (v.data_fim && v.data_fim < v.data) e.data_fim = 'O último dia precisa ser depois do primeiro.';
    return { v, e };
  }

  r.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  r.use(auth.carregarSessao(db));

  // ---- Entrada ----
  r.get('/entrar', (req, res) => (req.usuario ? res.redirect('/admin') : res.render('admin/entrar', { titulo: 'Entrar', erro: '', email: '' })));
  r.post('/entrar', rateLimit({ windowMs: 15 * 60e3, limit: 10, skipSuccessfulRequests: true, legacyHeaders: false,
    requestWasSuccessful: (q, s) => s.statusCode < 400,
    handler: (req, res) => res.status(429).render('admin/entrar', { titulo: 'Entrar', erro: 'Muitas tentativas. Espere 15 minutos.', email: '' }) }),
  async (req, res) => {
    const email = String(req.body.email || '').trim().slice(0, 200), senha = String(req.body.senha || '').slice(0, 200);
    const u = db.prepare('SELECT * FROM usuarios WHERE email = ?').get(email);
    if (!(await auth.conferirSenha(senha, u?.senha)) || !u) return res.status(401).render('admin/entrar', { titulo: 'Entrar', erro: 'E-mail ou senha incorretos.', email });
    auth.criarSessao(db, req, res, u);
    res.redirect(303, '/admin');
  });

  r.use(auth.exigirLogin);
  r.use((req, res, next) => {
    res.locals.recursos = recursos;
    res.locals.DIAS = DIAS;
    res.locals.vePedidos = req.usuario.papel !== 'editor';
    res.locals.novos = res.locals.vePedidos ? db.prepare("SELECT COUNT(*) n FROM pedidos WHERE status = 'novo'").get().n : 0;
    res.locals.ok = { salvo: 'Alterações salvas.', apagado: 'Item apagado.', senha: 'Senha alterada.' }[req.query.ok] || '';
    next();
  });
  const post = [upload.any(), auth.conferirCsrf];

  r.post('/sair', ...post, (req, res) => { auth.encerrarSessao(db, req, res); res.redirect(303, '/admin/entrar'); });

  r.get('/', (req, res) => {
    const semEspecial = db.prepare(`SELECT d.* FROM dias_especiais d WHERE d.substitui = 1 AND d.data >= ?
      AND NOT EXISTS (SELECT 1 FROM celebracoes c WHERE c.data = d.data) ORDER BY d.data`).all(agora().data);
    res.render('admin/painel', { titulo: 'Início', semEspecial, historico: db.prepare('SELECT *, datetime(em, \'-3 hours\') AS quando FROM historico ORDER BY id DESC LIMIT 12').all(),
      eventos: db.prepare('SELECT * FROM eventos WHERE data >= ? ORDER BY data LIMIT 5').all(agora().data) });
  });

  // ---- Conteúdo ----
  const recurso = (req, res, next) => { req.rec = recursos[req.params.recurso]; next(Object.hasOwn(recursos, req.params.recurso) ? undefined : erro('Página não encontrada.')); };
  const item = (req, res, next) => {
    req.item = req.params.id === 'novo' ? null : db.prepare(`SELECT * FROM ${req.rec.tabela} WHERE id = ?`).get(Number(req.params.id) || 0);
    next(req.item === undefined ? erro('Este item não existe mais.') : undefined);
  };
  const formulario = (req, res, valores, erros = {}) => res.status(Object.keys(erros).length ? 422 : 200)
    .render('admin/formulario', { titulo: req.item ? 'Editar' : req.rec.novo, rec: req.rec, item: req.item, valores, erros, comunidades: comunidades() });

  r.get('/conteudo/:recurso', recurso, (req, res) => res.render('admin/lista', {
    titulo: req.rec.titulo, rec: req.rec, comunidades: comunidades(), linhas: db.prepare(`SELECT * FROM ${req.rec.tabela} ORDER BY ${req.rec.ordenar}`).all(),
  }));
  r.get('/conteudo/:recurso/:id', recurso, item, (req, res) => formulario(req, res,
    req.item || Object.fromEntries(req.rec.campos.map((c) => [c.nome, c.padrao === 'hoje' ? agora().data : c.padrao ?? '']))));
  r.post('/conteudo/:recurso/:id', recurso, item, ...post, async (req, res) => {
    const { rec } = req;
    const { v, e } = await ler(rec.campos, req, req.item || {});
    const imagens = rec.campos.filter((c) => c.tipo === 'imagem').map((c) => c.nome);
    if (rec.chave === 'especiais' && v.data && db.prepare('SELECT 1 FROM dias_especiais WHERE data = ? AND id <> ?').get(v.data, req.item?.id || 0)) e.data = 'Já existe um dia especial nesta data.';
    if (Object.keys(e).length) {
      for (const i of imagens) if (v[i] && v[i] !== req.item?.[i]) { apagarImagem(v[i]); v[i] = req.item?.[i] || ''; }
      return formulario(req, res, v, e);
    }
    if (rec.chave === 'noticias' && !req.item) {
      const base = slugificar(v.titulo); let s = base, n = 2;
      while (db.prepare('SELECT 1 FROM noticias WHERE slug = ?').get(s)) s = `${base}-${n++}`;
      v.slug = s;
    }
    const col = Object.keys(v);
    if (req.item) db.prepare(`UPDATE ${rec.tabela} SET ${col.map((c) => `${c} = @${c}`).join(', ')} WHERE id = @id`).run({ ...v, id: req.item.id });
    else db.prepare(`INSERT INTO ${rec.tabela} (${col.join(', ')}) VALUES (${col.map((c) => `@${c}`).join(', ')})`).run(v);
    for (const i of imagens) if (req.item?.[i] && req.item[i] !== v[i]) apagarImagem(req.item[i]);
    anotar(req, `${rec.titulo}: ${req.item ? 'editou' : 'adicionou'} ${v.titulo || v.nome || 'um horário'}`);
    res.redirect(303, `/admin/conteudo/${rec.chave}?ok=salvo`);
  });
  r.post('/conteudo/:recurso/:id/apagar', recurso, item, ...post, (req, res, next) => {
    if (!req.item) return next(erro('Este item não existe mais.'));
    db.prepare(`DELETE FROM ${req.rec.tabela} WHERE id = ?`).run(req.item.id);
    for (const c of req.rec.campos) if (c.tipo === 'imagem') apagarImagem(req.item[c.nome]);
    anotar(req, `${req.rec.titulo}: apagou ${req.item.titulo || req.item.nome || 'um horário'}`);
    res.redirect(303, `/admin/conteudo/${req.rec.chave}?ok=apagado`);
  });

  // ---- Pedidos (administração e secretaria) ----
  const sec = auth.exigirPapel('admin', 'secretaria');
  r.get('/pedidos', sec, (req, res) => {
    const status = ['novo', 'andamento', 'concluido'].includes(req.query.status) ? req.query.status : 'novo';
    res.render('admin/pedidos', { titulo: 'Pedidos', status,
      contagem: Object.fromEntries(db.prepare('SELECT status, COUNT(*) n FROM pedidos GROUP BY status').all().map((x) => [x.status, x.n])),
      lista: db.prepare("SELECT *, datetime(criado_em, '-3 hours') AS quando FROM pedidos WHERE status = ? ORDER BY id DESC LIMIT 300").all(status) });
  });
  r.post('/pedidos/:id', sec, ...post, (req, res) => {
    const id = Number(req.params.id) || 0, volta = ['novo', 'andamento', 'concluido'].includes(req.body.volta) ? req.body.volta : 'novo';
    if (req.body.acao === 'apagar') { db.prepare('DELETE FROM pedidos WHERE id = ?').run(id); anotar(req, `Pedidos: apagou o pedido nº ${id}`); }
    else if (['novo', 'andamento', 'concluido'].includes(req.body.acao)) {
      db.prepare("UPDATE pedidos SET status = @s, concluido_em = CASE WHEN @s = 'concluido' THEN datetime('now') END WHERE id = @id").run({ s: req.body.acao, id });
    }
    res.redirect(303, `/admin/pedidos?status=${volta}`);
  });

  // ---- Configurações e usuários (administração) ----
  const adm = auth.exigirPapel('admin');
  r.get('/configuracoes', adm, (req, res) => res.render('admin/config', { titulo: 'Configurações', grupos: camposConfig, valores: lerConfig(db), erros: {}, comunidades: [] }));
  r.post('/configuracoes', adm, ...post, async (req, res) => {
    const atual = lerConfig(db);
    const { v, e } = await ler(camposConfig.flatMap((g) => g[1]), req, atual);
    v.whatsapp = v.whatsapp.replace(/\D/g, '');
    if (v.retencao_dias < 1) e.retencao_dias = 'Use pelo menos 1 dia.';
    if (Object.keys(e).length) {
      if (v.brasao !== atual.brasao) { apagarImagem(v.brasao); v.brasao = atual.brasao; }
      return res.status(422).render('admin/config', { titulo: 'Configurações', grupos: camposConfig, valores: v, erros: e, comunidades: [] });
    }
    const st = db.prepare('INSERT INTO config VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor');
    db.transaction(() => { for (const [k, x] of Object.entries(v)) st.run(k, String(x)); })();
    if (atual.brasao && atual.brasao !== v.brasao) apagarImagem(atual.brasao);
    limpar(db);
    anotar(req, 'Configurações: atualizou os dados do site');
    res.redirect(303, '/admin/configuracoes?ok=salvo');
  });

  const telaUsuarios = (res, erros = {}, valores = {}) => res.status(Object.keys(erros).length ? 422 : 200).render('admin/usuarios', { titulo: 'Usuários', erros, valores, lista: db.prepare('SELECT id, nome, email, papel FROM usuarios ORDER BY nome').all() });
  r.get('/usuarios', adm, (req, res) => telaUsuarios(res));
  r.post('/usuarios', adm, ...post, async (req, res) => {
    const v = { nome: String(req.body.nome || '').trim().slice(0, 120), email: String(req.body.email || '').trim().slice(0, 200), papel: String(req.body.papel), senha: String(req.body.senha || '') };
    const e = {};
    if (!v.nome) e.nome = 'Informe o nome.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = 'Informe um e-mail válido.';
    else if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(v.email)) e.email = 'Este e-mail já tem acesso.';
    if (!['admin', 'secretaria', 'editor'].includes(v.papel)) e.papel = 'Escolha uma opção.';
    if (v.senha.length < 10 || v.senha.length > 200) e.senha = 'A senha precisa ter pelo menos 10 caracteres.';
    if (Object.keys(e).length) return telaUsuarios(res, e, v);
    db.prepare('INSERT INTO usuarios (nome, email, senha, papel) VALUES (?, ?, ?, ?)').run(v.nome, v.email, await auth.gerarSenha(v.senha), v.papel);
    anotar(req, `Usuários: deu acesso a ${v.nome}`);
    res.redirect(303, '/admin/usuarios?ok=salvo');
  });
  r.post('/usuarios/:id/apagar', adm, ...post, (req, res) => {
    const id = Number(req.params.id);
    if (id === req.usuario.id) return telaUsuarios(res, { geral: 'Você não pode remover o próprio acesso.' });
    const u = db.prepare('SELECT nome FROM usuarios WHERE id = ?').get(id);
    if (u) { db.prepare('DELETE FROM usuarios WHERE id = ?').run(id); anotar(req, `Usuários: removeu o acesso de ${u.nome}`); }
    res.redirect(303, '/admin/usuarios?ok=apagado');
  });

  r.get('/senha', (req, res) => res.render('admin/senha', { titulo: 'Trocar senha', erros: {} }));
  r.post('/senha', ...post, async (req, res) => {
    const u = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.usuario.id), nova = String(req.body.nova || ''), e = {};
    if (!(await auth.conferirSenha(String(req.body.atual || '').slice(0, 200), u.senha))) e.atual = 'A senha atual não confere.';
    if (nova.length < 10 || nova.length > 200) e.nova = 'A nova senha precisa ter pelo menos 10 caracteres.';
    if (Object.keys(e).length) return res.status(422).render('admin/senha', { titulo: 'Trocar senha', erros: e });
    db.prepare('UPDATE usuarios SET senha = ? WHERE id = ?').run(await auth.gerarSenha(nova), u.id);
    db.prepare('DELETE FROM sessoes WHERE usuario_id = ? AND token <> ?').run(u.id, req.usuario.token);
    res.redirect(303, '/admin/senha?ok=senha');
  });
  return r;
}

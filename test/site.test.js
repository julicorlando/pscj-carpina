import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { criarApp } from '../src/server.js';
import * as cal from '../src/calendario.js';
import { formatar } from '../src/util.js';

const dados = fs.mkdtempSync(path.join(os.tmpdir(), 'paroquia-'));
let base, srv, db;
before(async () => {
  const x = await criarApp({ dados, env: { ADMIN_EMAIL: 'a@a.com', ADMIN_PASSWORD: 'senha-de-teste' } });
  db = x.db; srv = x.app.listen(0); base = `http://localhost:${srv.address().port}`;
});
after(() => { srv.close(); db.close(); fs.rmSync(dados, { recursive: true }); });
const f = (u, o = {}) => fetch(base + u, { redirect: 'manual', ...o });
const form = (d) => ({ method: 'POST', body: new URLSearchParams(d) });

async function entrar(email = 'a@a.com', senha = 'senha-de-teste') {
  const r = await f('/admin/entrar', form({ email, senha }));
  assert.equal(r.status, 303);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.match(r.headers.get('set-cookie'), /HttpOnly/);
  const csrf = (await (await f('/admin', { headers: { cookie } })).text()).match(/name="_csrf" value="([^"]+)"/)[1];
  const enviar = (u, d, semCsrf) => { const b = new FormData(); if (!semCsrf) b.set('_csrf', csrf); for (const [k, v] of Object.entries(d)) b.set(k, v); return f(u, { method: 'POST', body: b, headers: { cookie } }); };
  return { cookie, enviar, ver: async (u) => f(u, { headers: { cookie } }) };
}

test('calendário litúrgico', () => {
  assert.equal(cal.pascoa(2026), '2026-04-05');
  assert.equal(cal.pascoa(2027), '2027-03-28');
  const t = (d) => cal.tempoLiturgico(d);
  assert.deepEqual(t('2026-11-28').cor, 'verde'); assert.equal(t('2026-11-29').cor, 'roxo');
  assert.equal(t('2026-12-13').cor, 'rosa'); assert.equal(t('2026-12-24').cor, 'roxo'); assert.equal(t('2026-12-25').cor, 'branco');
  assert.equal(t('2027-01-10').cor, 'branco'); assert.equal(t('2027-01-11').cor, 'verde');
  assert.equal(t('2027-02-10').nome, 'Quaresma'); assert.equal(t('2027-02-09').nome, 'Tempo Comum');
  assert.equal(t('2027-03-19').nome, 'Solenidade de São José');
  assert.equal(t('2027-03-21').cor, 'vermelho'); assert.equal(t('2027-05-16').nome, 'Pentecostes');
});
test('próxima missa respeita programação especial e fuso', () => {
  assert.deepEqual(cal.agora(new Date('2026-12-24T01:30:00Z')), { data: '2026-12-23', hora: '22:30' });
  const p = (data, hora) => cal.proximaMissa(db, { data, hora });
  assert.deepEqual([p('2026-12-23', '21:00').hora, p('2026-12-23', '21:00').outras.length], ['17:00', 1]);
  assert.equal(p('2026-12-24', '18:00').hora, '20:00');
  assert.equal(p('2026-12-25', '18:00').local, 'Igreja Matriz');
  assert.equal(cal.missasDoDia(db, '2026-12-24').atividades.length, 0);
  assert.equal(cal.missasDoDia(db, '2027-01-07').atividades.length, 1);
});
test('missas mensais caem no dia certo', () => {
  const tem = (d) => cal.missasDoDia(db, d).missas.length;
  assert.deepEqual(['2027-01-01', '2027-01-08', '2027-01-15'].map(tem), [2, 1, 0]);
  assert.deepEqual(['2027-01-13', '2027-01-20', '2027-01-27'].map(tem), [0, 1, 0]);
  assert.ok(cal.cabeNoMes('2027-01-31', 'u') && !cal.cabeNoMes('2027-01-24', 'u'));
  assert.equal(cal.nomeDoDia(5, '2'), '2ª sexta-feira do mês');
  assert.equal(cal.nomeDoDia(0, 'u'), 'Último domingo do mês');
  assert.equal(cal.tempoLiturgico('2027-06-04').nome, 'Solenidade do Sagrado Coração de Jesus');
});
test('todas as páginas públicas abrem', async () => {
  for (const u of ['/', '/missas', '/missas?local=5', '/agenda', '/noticias', '/noticias/missas-natal-e-ano-novo-2026', '/comunidades', '/paroquia', '/sacramentos', '/dizimo', '/pedidos', '/pedidos/enviado', '/privacidade', '/sitemap.xml', '/robots.txt', '/api/missas', '/saude']) assert.equal((await f(u)).status, 200, u);
  assert.equal((await f('/nao-existe')).status, 404);
  assert.equal((await f('/')).headers.get('set-cookie'), null);
});
test('pedido: validação, robô e gravação', async () => {
  assert.equal((await f('/pedidos', form({ tipo: 'contato', mensagem: 'oi, tudo bem' }))).status, 422);
  await f('/pedidos', form({ tipo: 'oracao', mensagem: 'spam spam', site: 'x', consentimento: 1 }));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM pedidos').get().n, 0);
  assert.equal((await f('/pedidos', form({ tipo: 'oracao', mensagem: '<script>alert(1)</script>', consentimento: 1 }))).status, 303);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM pedidos').get().n, 1);
});
test('painel: acesso, CSRF, edição e imagem', async () => {
  assert.equal((await f('/admin/pedidos')).status, 302);
  assert.equal((await f('/admin/entrar', form({ email: 'a@a.com', senha: 'errada' }))).status, 401);
  const a = await entrar();
  for (const u of ['', '/pedidos', '/configuracoes', '/usuarios', '/senha', ...['missas', 'atividades', 'especiais', 'celebracoes', 'atendimentos', 'noticias', 'eventos', 'comunidades', 'clero', 'sacramentos'].flatMap((r) => [`/conteudo/${r}`, `/conteudo/${r}/novo`, `/conteudo/${r}/1`])]) assert.equal((await a.ver(`/admin${u}`)).status, 200, u);
  assert.equal((await a.ver('/admin/conteudo/constructor')).status, 404);
  const pedidos = await (await a.ver('/admin/pedidos')).text();
  assert.ok(pedidos.includes('&lt;script&gt;') && !pedidos.includes('<script>alert'));
  assert.equal((await a.enviar('/admin/conteudo/eventos/novo', { titulo: 'x', data: '2027-01-01' }, true)).status, 403);
  assert.equal((await a.enviar('/admin/conteudo/eventos/novo', { titulo: 'x', data: '2027-02-31' })).status, 422);
  const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: 'red' } }).png().toBuffer();
  const n = { titulo: 'Festa de São José', corpo: 'Olá', data: '2026-01-01', publicado: '1' };
  assert.equal((await a.enviar('/admin/conteudo/noticias/novo', { ...n, imagem: new Blob([png]) })).status, 303);
  const nova = db.prepare("SELECT * FROM noticias WHERE slug = 'festa-de-sao-jose'").get();
  assert.equal((await f(`/uploads/${nova.imagem}`)).headers.get('content-type'), 'image/webp');
  assert.equal((await a.enviar('/admin/conteudo/noticias/novo', { ...n, imagem: new Blob(['<svg onload=1>']) })).status, 422);
  assert.equal((await a.enviar(`/admin/conteudo/noticias/${nova.id}/apagar`, {})).status, 303);
  assert.equal((await f('/noticias/festa-de-sao-jose')).status, 404);
  assert.equal((await a.enviar('/admin/pedidos/1', { acao: 'concluido', volta: 'novo' })).status, 303);
  assert.equal(db.prepare('SELECT status FROM pedidos WHERE id = 1').get().status, 'concluido');
  await a.enviar('/admin/usuarios', { nome: 'Pascom', email: 'p@p.com', papel: 'editor', senha: 'outra-senha-1' });
  const p = await entrar('p@p.com', 'outra-senha-1');
  for (const u of ['pedidos', 'configuracoes', 'usuarios']) assert.equal((await p.ver(`/admin/${u}`)).status, 403, u);
  assert.equal((await p.enviar('/admin/pedidos/1', { acao: 'apagar' })).status, 403);
  await a.enviar('/admin/sair', {});
  assert.equal((await a.ver('/admin')).status, 302);
});
test('configurações salvam e aparecem no site', async () => {
  const a = await entrar();
  const c = Object.fromEntries(db.prepare('SELECT * FROM config').all().map((x) => [x.chave, x.valor])); delete c.brasao;
  assert.equal((await a.enviar('/admin/configuracoes', { ...c, aviso: 'Aviso <b>novo</b>', instagram: 'javascript:alert(1)' })).status, 422);
  assert.equal((await a.enviar('/admin/configuracoes', { ...c, aviso: 'Aviso <b>novo</b>' })).status, 303);
  assert.ok((await (await f('/')).text()).includes('Aviso &lt;b&gt;novo&lt;/b&gt;'));
});
test('modo de demonstração avisa e sai dos buscadores', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-'));
  const x = await criarApp({ dados: d, env: { ADMIN_PASSWORD: 'senha-de-teste', DEMONSTRACAO: '1' } });
  const s = x.app.listen(0), r = await fetch(`http://localhost:${s.address().port}/`);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.ok((await r.text()).includes('Versão de demonstração'));
  assert.equal((await f('/')).headers.get('x-robots-tag'), null);
  s.close(); x.db.close(); fs.rmSync(d, { recursive: true });
});
test('texto das notícias é sempre escapado', () => {
  assert.equal(formatar('## Oi\n<img src=x>\n\n- a\n- b'), '<h2>Oi</h2><p>&lt;img src=x&gt;</p>\n<ul><li>a</li><li>b</li></ul>');
});

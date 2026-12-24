import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { semear } from './seed.js';

export function abrirBanco(pasta) {
  if (pasta !== ':memory:') fs.mkdirSync(pasta, { recursive: true });
  const db = new Database(pasta === ':memory:' ? pasta : path.join(pasta, 'paroquia.db'));
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS comunidades (
      id INTEGER PRIMARY KEY, nome TEXT NOT NULL, endereco TEXT, bairro TEXT, descricao TEXT,
      foto TEXT, matriz INTEGER NOT NULL DEFAULT 0, ordem INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS missas (
      id INTEGER PRIMARY KEY, comunidade_id INTEGER NOT NULL REFERENCES comunidades(id) ON DELETE CASCADE,
      dia INTEGER NOT NULL CHECK (dia BETWEEN 0 AND 6), hora TEXT NOT NULL, semana_mes TEXT NOT NULL DEFAULT '', nota TEXT, ativo INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS atividades (
      id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, dia INTEGER NOT NULL CHECK (dia BETWEEN 0 AND 6), semana_mes TEXT NOT NULL DEFAULT '',
      inicio TEXT NOT NULL, fim TEXT, local TEXT, ativo INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS dias_especiais (
      id INTEGER PRIMARY KEY, data TEXT NOT NULL UNIQUE, titulo TEXT NOT NULL, substitui INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS celebracoes (
      id INTEGER PRIMARY KEY, data TEXT NOT NULL, hora TEXT NOT NULL,
      comunidade_id INTEGER NOT NULL REFERENCES comunidades(id) ON DELETE CASCADE, titulo TEXT);
    CREATE INDEX IF NOT EXISTS idx_celebracoes_data ON celebracoes(data);
    CREATE TABLE IF NOT EXISTS atendimentos (
      id INTEGER PRIMARY KEY, tipo TEXT NOT NULL CHECK (tipo IN ('secretaria','confissao')),
      dia INTEGER NOT NULL CHECK (dia BETWEEN 0 AND 6), inicio TEXT NOT NULL, fim TEXT NOT NULL, nota TEXT);
    CREATE TABLE IF NOT EXISTS eventos (
      id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, data TEXT NOT NULL, data_fim TEXT, hora TEXT,
      local TEXT, descricao TEXT, destaque INTEGER NOT NULL DEFAULT 0, publicado INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS noticias (
      id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, resumo TEXT, corpo TEXT NOT NULL,
      imagem TEXT, data TEXT NOT NULL, publicado INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS clero (
      id INTEGER PRIMARY KEY, nome TEXT NOT NULL, funcao TEXT, foto TEXT, ordem INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sacramentos (
      id INTEGER PRIMARY KEY, nome TEXT NOT NULL, descricao TEXT, orientacao TEXT, ordem INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY, tipo TEXT NOT NULL CHECK (tipo IN ('oracao','intencao','contato')),
      nome TEXT, contato TEXT, mensagem TEXT NOT NULL, data_desejada TEXT, comunidade TEXT,
      status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','andamento','concluido')),
      consentimento_em TEXT NOT NULL, criado_em TEXT NOT NULL DEFAULT (datetime('now')), concluido_em TEXT);
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY, nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, senha TEXT NOT NULL,
      papel TEXT NOT NULL DEFAULT 'editor' CHECK (papel IN ('admin','secretaria','editor')));
    CREATE TABLE IF NOT EXISTS sessoes (
      token TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      csrf TEXT NOT NULL, expira INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS historico (
      id INTEGER PRIMARY KEY, usuario TEXT, acao TEXT NOT NULL, em TEXT NOT NULL DEFAULT (datetime('now')));
  `);
  if (!db.prepare('SELECT 1 FROM config LIMIT 1').get()) semear(db);
  return db;
}

export const lerConfig = (db) =>
  Object.fromEntries(db.prepare('SELECT chave, valor FROM config').all().map((r) => [r.chave, r.valor]));

// LGPD: pedidos concluídos somem depois do prazo definido nas configurações.
export function limpar(db) {
  const dias = Math.max(1, Number(lerConfig(db).retencao_dias) || 90);
  db.prepare("DELETE FROM pedidos WHERE status = 'concluido' AND concluido_em < datetime('now', ?)").run(`-${dias} days`);
  db.prepare('DELETE FROM sessoes WHERE expira < ?').run(Date.now());
}

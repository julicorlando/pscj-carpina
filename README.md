# Paróquia do Sagrado Coração de Jesus, Carpina

Site público e painel administrativo. Node.js 22, Express 5, EJS e SQLite. Não precisa de banco externo.

## Rodar no computador

```
npm install
cp .env.example .env    # preencha ADMIN_EMAIL e ADMIN_PASSWORD; apague a linha SITE_URL
npm run dev
```

Site em http://localhost:3000 e painel em http://localhost:3000/admin. Sem `ADMIN_PASSWORD`, uma senha é criada e mostrada uma única vez no terminal. Testes: `npm test`.

## Publicar no Coolify

1. Envie esta pasta para um repositório privado no GitHub.
2. No Coolify, crie um recurso a partir do repositório com o tipo **Dockerfile** e a porta **3000**.
3. Em *Storages*, crie um volume montado em `/dados`. **Sem ele, o banco e as fotos somem a cada deploy.**
4. Cadastre as variáveis de `.env.example` e informe o domínio com https.
5. Depois do primeiro acesso, troque a senha no painel e remova `ADMIN_PASSWORD`.

Use só uma instância: o SQLite não deve ser compartilhado entre réplicas.

Se houver a Cloudflare na frente do Coolify, defina `TRUST_PROXY=2` para o limite de envios contar cada visitante.

## Esqueci a senha do painel

No Coolify, abra **Terminal** no container `site` e rode `npm run nova-senha`. Para outro usuário: `npm run nova-senha -- email@exemplo.com`.

## Backup

Copie a cada dia o volume `/dados`. Com o site no ar, gere uma cópia consistente do banco:

```
node -e "new (require('better-sqlite3'))('/dados/paroquia.db').backup('/dados/backup.db')"
```

## Onde fica cada coisa

| Arquivo | O que faz |
|---|---|
| `src/calendario.js` | Datas no fuso de Pernambuco, próxima missa, tempo litúrgico |
| `src/seed.js` | Dados iniciais, gravados só quando o banco está vazio |
| `src/recursos.js` | Campos do painel: cada item gera lista e formulário |
| `src/publico.js`, `src/admin.js` | Rotas do site e do painel |
| `src/auth.js` | Senhas (scrypt), sessões e proteção CSRF |

## Perfis do painel

- **Administração**: tudo, com configurações e usuários.
- **Secretaria**: conteúdo e pedidos.
- **Pascom**: só conteúdo, sem ver os pedidos.

## Integração

`GET /api/missas` devolve a próxima missa e os horários dos próximos sete dias em JSON.

# Buckme

Controle financeiro pessoal: fluxo do mês, contas, cartões, empréstimos, Uber, metas e moto.

## Rodar

```bash
npm install      # só na primeira vez
npm run db:local # só na primeira vez: cria o banco local
npm run dev:api  # API e banco local; deixe aberto num terminal
npm run dev      # em outro terminal; abre em http://localhost:5173
```

No celular (mesma rede Wi-Fi): use o endereço "Network" que aparece no terminal.

A senha do ambiente local fica em `.dev.vars` (fora do git), com `SENHA=...` e `CHAVE_SESSAO=...`.

## Publicar (Cloudflare Workers + D1)

```bash
npm run deploy
npx wrangler secret put SENHA          # trocar a senha do login
```

## Estrutura

```
src/
  App.jsx            topo, menu e navegação entre telas
  store.jsx          estado global, salvo no navegador e na nuvem
  styles.css         tema roxo
  lib/               regras e cálculos (sem React)
    calc.js          contas do mês, faturas, empréstimos, caixinhas
    format.js        datas, moeda, utilitários
    state.js         estado inicial e migração de dados
    sync.js          sincronização com a API (versões, offline, conflito)
    constants.js     categorias e cores de cartão
  components/        peças reutilizáveis (ícones, cartão, gráfico)
  views/             uma tela por arquivo
worker/index.js        API: login e dados
worker/dica.js         dica de como fechar as contas (API do Claude; secret ANTHROPIC_API_KEY)
migrations/            tabelas do banco D1
legacy/buckme-v1.html  versão antiga em HTML único
```

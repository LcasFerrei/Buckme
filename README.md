# Buckme

Controle financeiro pessoal: fluxo do mês, contas, cartões, empréstimos, Uber, metas e moto.

## Rodar

```bash
npm install      # só na primeira vez
npm run dev      # abre em http://localhost:5173
```

No celular (mesma rede Wi-Fi): use o endereço "Network" que aparece no terminal.

## Estrutura

```
src/
  App.jsx            topo, menu e navegação entre telas
  store.jsx          estado global + salvamento no navegador (localStorage)
  styles.css         tema roxo
  lib/               regras e cálculos (sem React)
    calc.js          contas do mês, faturas, empréstimos, caixinhas
    format.js        datas, moeda, utilitários
    state.js         estado inicial e migração de dados
    constants.js     categorias e cores de cartão
  components/        peças reutilizáveis (ícones, cartão, gráfico)
  views/             uma tela por arquivo
legacy/buckme-v1.html  versão antiga em HTML único
```

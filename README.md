# Central de Pós-Vendas — protótipo (AgenciaLink)

MVP navegável para ver e opinar. **Todos os dados são fictícios e nada é enviado a sistema, cliente ou colega.**

Vai continuar o desenvolvimento? Veja [docs/COMO_CONTINUAR.md](docs/COMO_CONTINUAR.md).

## Como abrir

Dê **dois cliques em `index.html`** (Chrome ou Edge). Não precisa instalar nada.

Roteiro de 5 minutos:

1. **Moderação**: veja uma ficha "Pronta para aprovar" e outras pendentes, com campo, regra e motivo. Aprove uma e devolva outra.
2. **Entregas**: avance a linha do tempo da venda aprovada até encerrar.
3. **Ficha do consultor**: preencha uma ficha, ou use "Puxar dados do SISCON".
4. **Painel**: veja etapas, pendências, tempo parado e motivos de devolução, e envie o relatório do dia no Talks (simulado).

Um aviso vermelho de **"falha simulada"** é proposital, para mostrar o que acontece quando um sistema cai: clique em "Tentar de novo" ou, para uma demonstração sem erros, mude **Falhas simuladas** para "nenhuma".

No topo, **Falhas simuladas** muda a frequência de erros dos sistemas de mentira, e **Reiniciar dados** (dois cliques) volta aos exemplos. O que você fizer fica salvo só neste navegador.

## Pastas

```
index.html              página única
css/estilo.css
js/dominio/             tabela de preços, formatos e regras do robô
js/adaptadores/         contrato.js, simulado.js, real.js e config.js (escolhe qual usar)
js/servicos/fluxo.js    o processo (papel que o n8n terá)
js/telas/               ficha, moderação, entregas, painel
js/dados/               exemplos fictícios e armazenamento da Central
docs/                   ANOTACOES.md e PERGUNTAS_EVERTON.md
testes/                 testes das regras e do fluxo (opcional: `node --test`)
```

## Simulado x real

| Parte | Hoje |
|---|---|
| Telas, regras do robô e fluxo | Funcionam de verdade, no navegador |
| HelpDesk, SIFAL, SISCON, Talks, e-mail/WhatsApp | **Simulados**, com atraso e falhas ocasionais |
| Implementação real dos adaptadores | **Pendente** (`js/adaptadores/real.js`) |
| Motor de automação (n8n) | Não existe ainda |
| Banco de dados | `localStorage` do navegador |
| Preços, planos, códigos, consultores, clientes | **Inventados** |
| Login e permissões | Não há |

## Ligar um sistema real depois

As telas só falam com `CPV.integracoes.<sistema>`. Implemente os métodos daquele sistema em `real.js`, no formato descrito em `contrato.js`, e troque `'simulado'` por `'real'` em `config.js`. Como este código roda no navegador, a chamada real deve passar por um servidor ou pelo n8n: **nunca coloque senha ou chave aqui**.

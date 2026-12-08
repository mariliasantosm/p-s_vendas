# Central de Pós-Vendas — protótipo (AgenciaLink)

MVP navegável para ver e opinar. **Todos os dados são fictícios e nada é enviado a sistema, cliente ou colega.**

Vai continuar o desenvolvimento? Veja [docs/COMO_CONTINUAR.md](docs/COMO_CONTINUAR.md).

## Como abrir

Dê **dois cliques em `index.html`** (Chrome ou Edge). Não precisa instalar nada.

Roteiro de 5 minutos (os seletores ficam no topo da tela):

1. **Painel** (tela inicial): cartões, etapas, motivos de devolução, pendências com tempo parado e o relatório do dia.
2. **Visão: Consultor**, escolha um nome: **Nova ficha**, preencha e envie. Em **Minhas fichas** ele vê só as próprias.
3. **Visão: Pós-Vendas** > **Fila de moderação**: abra a ficha, clique em **Assumir**, depois aprove ou devolva.
4. Se devolveu, volte à visão do Consultor, abra a ficha devolvida, corrija e reenvie.
5. **Entregas**: na venda aprovada o robô já fez as etapas automáticas; conclua as manuais.
6. **Sincronizar agora** (teste) simula uma venda nova chegando do SISCON e a consulta de pagamento. Sozinha, a rotina roda a cada 1, 5 ou 10 minutos.

[Como funciona](docs/COMO_FUNCIONA.md) explica o processo e responde as perguntas comuns.

Um aviso vermelho de **"falha simulada"** é proposital, para mostrar o que acontece quando um sistema cai. Para uma demonstração sem erros, mude **Falhas simuladas** (menu lateral) para "nenhuma". **Reiniciar dados** (dois cliques) volta aos exemplos. O que você fizer fica salvo só neste navegador.

## Pastas

```
index.html              página única
css/estilo.css
js/dominio/             tabela de preços, formatos e regras do robô
js/adaptadores/         contrato.js, simulado.js, real.js e config.js (escolhe qual usar)
js/servicos/fluxo.js    o processo (papel que o n8n terá)
js/telas/               painel, minhas fichas, ficha, moderação, entregas
js/nucleo/              utilidades e quem está usando (sessao.js)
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
| Login e permissões | Não há: visão e nome são escolhidos no topo |
| Rotina do SISCON | Simulada por um relógio na própria página (só roda com a página aberta) |

## Ligar um sistema real depois

As telas só falam com `CPV.integracoes.<sistema>`. Implemente os métodos daquele sistema em `real.js`, no formato descrito em `contrato.js`, e troque `'simulado'` por `'real'` em `config.js`. Como este código roda no navegador, a chamada real deve passar por um servidor ou pelo n8n: **nunca coloque senha ou chave aqui**.

# Instruções para o assistente de IA

Este é o protótipo da **Central de Pós-Vendas** da AgenciaLink. Quem vai continuar o projeto entende o processo de Pós-Vendas, mas não é da área de programação.

## Como conversar

- Responda em português do Brasil, em linguagem simples.
- Antes de mudar, diga em poucas frases o que vai fazer. Depois, diga como conferir na tela.
- Uma mudança de cada vez. Se uma regra de negócio não estiver clara, pergunte; não invente.

## Regras que não podem ser quebradas

- Use somente **dados fictícios**. Nunca coloque dados de clientes, senhas, chaves ou links internos com acesso.
- Não conecte a nenhum sistema real sem autorização da TI.
- Mantenha HTML, CSS e JavaScript simples, que abrem com dois cliques em `index.html`. Não converta para React ou outro framework, não use `import`/`export` e não instale pacotes.
- As telas falam com os sistemas somente por `CPV.integracoes.<sistema>`. Nunca chame o simulado direto.
- Novo método de integração: descreva em `js/adaptadores/contrato.js` e crie em `simulado.js` e `real.js`.
- A aprovação da ficha é sempre humana. O robô nunca corrige preço negociado nem mescla cadastros.
- Texto digitado por pessoas deve passar por `CPV.util.escapar` antes de ir para a tela.

## Onde mexer

| Para mudar | Arquivo |
|---|---|
| Preços, planos, produtos, etapas, consultores, quem aprova | `js/dominio/catalogo.js` |
| Visão Consultor / Pós-Vendas (quem está usando) | `js/nucleo/sessao.js` |
| Topo, menu e relógio da sincronização | `index.html` e `js/app.js` |
| Regras do robô e mensagem de devolução | `js/dominio/robo.js` |
| Passo a passo do processo e relatório do dia | `js/servicos/fluxo.js` |
| Telas | `js/telas/` |
| Exemplos fictícios | `js/dados/exemplos.js` |
| Aparência | `css/estilo.css` |

Um arquivo `.js` novo precisa ser incluído em `index.html`, na ordem certa.

## Antes de dizer que terminou

1. Se o Node estiver instalado, rode `node --test`.
2. Peça para abrir `index.html`, clicar em **Reiniciar dados** (duas vezes) e testar a tela alterada.
3. Atualize `docs/ANOTACOES.md` quando surgir uma dúvida, uma decisão ou uma API necessária.

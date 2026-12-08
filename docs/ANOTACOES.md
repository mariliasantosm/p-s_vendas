# Anotações da Central de Pós-Vendas

Três listas vivas: atualize a cada conversa. Última atualização: 08/12/2026.

## A) APIs necessárias por sistema

| Sistema | Operação | Leitura / gravação | Para quê | Status conhecido |
|---|---|---|---|---|
| HelpDesk | Abrir chamado de Vistoria de Entrega (categoria, origem, prioridade ALTA, mensagem padrão) | Gravação | Etapa "Vistoria de entrega" | **Já existe API de abertura de chamados** e uma ferramenta de abertura feita pelo Lucas |
| HelpDesk | Listar chamados por status e tempo parado | Leitura | Painel | A confirmar se a mesma API lista |
| SIFAL | Criar cadastro | Gravação | Após aprovação | Não se sabe se há API (depende do Everton, TI) |
| SIFAL | Criar solução | Gravação | Etapa "Solução configurada" | Idem |
| SIFAL | Criar financeiro | Gravação | Após aprovação | Idem |
| SIFAL | Ler situação de pagamento | Leitura | Etapa "Pagamento confirmado" | Idem |
| SISCON | Listar fichas | Leitura | Puxar dados para a ficha e checar duplicidade | Não se sabe se há API (depende do Everton, TI) |
| SISCON | Ler detalhes da ficha | Leitura | Preencher a ficha | Idem |
| SISCON | Alterar status | Gravação | Devolver, suspender, aprovar, encerrar | Idem |
| Talks | Enviar mensagem em canal | Gravação | Avisar consultor e equipe | Não se sabe se há API (depende do Everton, TI) |
| E-mail / WhatsApp | Enviar mensagem com modelo | Gravação | Boas-vindas e avisos ao cliente | Canal ainda não definido |

O formato de entrada e saída de cada operação está em `js/adaptadores/contrato.js`.

## Rotina de sincronização com o SISCON

No protótipo, um relógio na página simula a rotina (1, 5 ou 10 minutos, padrão 5). Ela traz fichas novas, consulta pagamentos pendentes e retoma etapas automáticas que falharam.

**Na versão real isso é uma rotina do n8n:** consulta periódica a cada 5 a 10 minutos, ou aviso imediato por webhook, se o SIFAL/SISCON permitir. **A decisão depende do Everton** (o que esses sistemas oferecem).

## B) Confirmar com o Alexandre

- [ ] A ficha nova **substitui por completo** o preenchimento no SISCON ou **convive** com ele?
- [ ] Quais campos são o **essencial** que vai ao SIFAL?
- [ ] **SISCON e SISCOB** são o mesmo sistema? (Marília indica que é o SISCON; confirmar.)
- [ ] Quais **produtos e códigos de venda** entram primeiro?
- [ ] **Quem aprova** condições comerciais (anistia, fidelidade, desconto fora da tabela)?

Dúvidas que surgiram ao montar o protótipo (cada uma está implementada com uma suposição):

| Dúvida | O que o protótipo faz hoje |
|---|---|
| Qual é a tabela de preços vigente e quem a mantém? | Tabela **inventada** em `js/dominio/catalogo.js` |
| O que significam PPU-FLEX e COM SETUP? | Supõe que PPU-FLEX não cobra setup e COM SETUP cobra |
| Preço fora da tabela, mas com aprovação registrada, libera a ficha? | Sim: vira aviso e o valor negociado é mantido. Sem aprovação, é pendência |
| Quais campos são obrigatórios em cada produto? | Usuários em SIMP, B2COR CRM, SIVCOR e ChatCOR; logotipo, domínio, hospedagem, segmento e modelo para SITE, Landing Page e customização |
| Redes sociais fazem parte do mínimo do CID? | Não são obrigatórias |
| "Aprovado por" precisa de comprovação (anexo, login do aprovador)? | É só uma lista que o consultor escolhe. **Na versão real a aprovação precisa ser registrada por quem aprova** |
| Pode aprovar uma ficha com pendência? | Não: precisa corrigir ou devolver |
| Quando o aviso e o e-mail ao cliente devem sair? | Na aprovação da ficha |
| A vistoria é concluída pelo status do chamado? | A pessoa confirma na tela |
| A partir de quanto tempo uma venda está "parada"? | Mais de 24 horas |
| O que faz um cliente ser VIP? | Escolha manual na ficha; aparece com etiqueta (a fila segue da mais antiga para a mais nova) |
| Com "aguardar pagamento", a vistoria vem depois do pagamento? | Sim (suposição): solução com acesso retido, pagamento, acesso enviado, vistoria |
| Duas pessoas podem analisar a mesma ficha? | Não: quem "Assume" fica com ela até decidir ou soltar |

## C) O que já dá para fazer simulado agora

Já está no protótipo:

- Ficha do consultor com campos obrigatórios e validação na hora.
- Robô de conferência (formatos, obrigatórios por produto, duplicidade, tabela, parcelamento, condição especial, CID).
- Moderação: aprovar, devolver com mensagem pronta, suspender e reativar.
- Linha do tempo da entrega com chamado de vistoria, consulta de pagamento e encerramento.
- Painel de etapas, pendências, tempo parado e motivos de devolução.
- Relatório diário de Pós-Vendas montado sozinho, com envio no Talks (simulado). Falta Cobrança e Negociação.
- Falhas de integração, com "tentar de novo" sem duplicar registros.

Dá para fazer em seguida, ainda sem as APIs:

- [ ] Validar a lista de campos com consultores e Pós-Vendas usando casos fictícios.
- [ ] Trocar a tabela de preços fictícia pela oficial (sem dados de clientes).
- [ ] Revisar os textos das mensagens (devolução, vistoria, boas-vindas).
- [ ] Desenhar o fluxo no n8n apontando para respostas de teste.
- [ ] Conectar primeiro o HelpDesk, que já tem API (depois de ter a documentação e um ambiente de teste).

## O que dizem o levantamento e a reunião de 04/12/2026

**Prioridades da Raphaela:** criar a solução, criar o financeiro e abrir o chamado de vistoria. No protótipo, após a aprovação o robô cria cadastro, financeiro, solução e o chamado de vistoria sozinho (a ordem em relação ao pagamento ainda precisa ser confirmada). Os relatórios diários tomam cerca de 30 minutos por dia.

**Onde está o tempo dela:** cerca de 70% em chat e telefone e 30% em cobrança (estimativas dela). **A Central não reduz esses 70%.** Ideias para tratar à parte: central de ajuda para dúvidas simples, modelos de resposta e de cancelamento, e liberar a permissão de exclusão de usuários (não depende de desenvolvimento).

**Direção da reunião:** simplificar antes de automatizar, começar pelos produtos e códigos mais vendidos, manter decisão humana e levar o escopo ao Alexandre antes de desenvolver.

**Está nos documentos e ainda não está no protótipo:**

- [ ] Entrega direta pelo vendedor para produtos e códigos autorizados.
- [ ] Vendedor com acesso separado de verdade (hoje a visão "Consultor" é só demonstração).
- [ ] Classificação de auditoria digital ou telefônica (a reunião disse para não priorizar a classificação sofisticada).
- [ ] Cancelamento, downgrade e atualização cadastral.

**Confirmar com o Alexandre: a ordem das etapas.** No fluxo normal, a linha do tempo põe o pagamento depois da vistoria; com "aguardar pagamento", antes. O playbook diz que SITE/Landing Page só começam depois do setup pago, que ferramentas PPU são liberadas antes, e que o primeiro vencimento depende da data da vistoria. No SISCON há ficha "Aguard. Criar Solução" disparada pelo recebimento de PIX. A ordem provavelmente muda conforme o produto.

**Correspondência com os status do SISCON (proposta, a confirmar):**

| Na Central | Status no SISCON |
|---|---|
| Em moderação | Ficha Nova |
| Ficha aprovada | Auditada |
| Cadastro e financeiro | Financeiro Criado |
| Solução configurada | Solução Criada |
| Chamado de vistoria aberto | Ag. Vistoria de Entrega |
| Vistoria concluída | Vistoria Realizada |
| Pagamento confirmado | Pgto Efetuado |
| Devolvida / Suspensa | A definir |

Hoje o protótipo envia nomes próprios (por exemplo "Aprovada no pós-vendas"); trocar quando a lista for confirmada.

## Fora do protótipo (necessário para uso real)

Login e perfis de acesso, banco de dados compartilhado, upload de arquivos, servidor que guarda as credenciais, registro de auditoria e cuidados de LGPD com dados pessoais.

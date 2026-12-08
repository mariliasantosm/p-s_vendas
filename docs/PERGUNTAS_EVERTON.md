# Perguntas para o Everton (TI)

Contexto: queremos uma Central de Pós-Vendas que, depois da aprovação humana de uma ficha, grave o essencial no SIFAL, acompanhe a entrega e avise as pessoas. Um motor de automação (n8n) faria as chamadas.

## SIFAL (cadastro e financeiro)

1. Dá para **criar um cadastro** de fora do sistema? Por API, importação de arquivo ou outro meio?
2. Dá para **criar a solução** (produto, plano, usuários) e o **financeiro** (setup, parcelas, vencimento, mensalidade) da mesma forma?
3. Quais **campos são obrigatórios** em cada um (cadastro, solução, financeiro)? Há formatos ou listas de valores fixas?
4. Como evitar cadastro em dobro? Dá para buscar por CPF/CNPJ ou gravar o código da venda como referência externa?
5. Dá para **ler a situação de pagamento** de um financeiro? Quais situações existem? Há aviso automático quando o pagamento cai, ou só consulta?

## SISCON (ficha comercial)

6. Dá para **listar as fichas** e **ler os detalhes** de uma ficha de fora do sistema?
7. Dá para **alterar o status** da ficha? Quais status existem e quais mudanças são permitidas?
8. SISCON e SISCOB são o mesmo sistema? Se não, onde está cada informação?
- Quando entra uma ficha nova, o SISCON/SIFAL consegue **avisar na hora (webhook)**, ou a Central precisa consultar de 5 a 10 minutos?

Pagamento e vencimento:

- O SIFAL recebe o PIX ou boleto por rotina automática? Dá para a Central ser avisada por esse mesmo evento?
- Dá para bloquear e liberar o acesso do cliente de fora do sistema (para a opção "aguardar pagamento")?

## HelpDesk

9. Pode enviar a documentação da API de abertura de chamados? A ferramenta que o Lucas fez usa essa mesma API?
10. A API também **lista chamados** por status e data da última movimentação?
11. Quais são os códigos de **categoria**, **origem** e **prioridade** para a Vistoria de Entrega?

## Talks e mensagens ao cliente

12. O Talks aceita **webhook ou bot** para publicar em um canal ou mandar mensagem a uma pessoa?
13. **Qual canal envia e-mail e WhatsApp** ao cliente hoje? Dá para usar modelos aprovados?

## Acesso, segurança e limites

14. Como a Central deve se **autenticar**? É possível um **usuário de serviço com permissão limitada** (só as operações acima)?
15. Há restrição de rede (VPN, IP liberado)? Onde o n8n deve ficar hospedado?
16. Quais são os **limites de chamadas** de cada sistema (por minuto, por dia) e há horários de indisponibilidade?
17. Existe **ambiente de teste** com dados fictícios?
18. Se não houver API em algum sistema, o que é aceitável: importação de arquivo, acesso ao banco só para leitura, ou desenvolvimento de um serviço?

> Não envie senhas nem chaves por chat ou dentro deste projeto. Elas vão direto para o cofre de credenciais do servidor que fizer as chamadas.

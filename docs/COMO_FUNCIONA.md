# Como a Central vai funcionar

## O caminho de uma venda

| Etapa | Tipo | O que acontece | Sistema |
|---|---|---|---|
| Preencher e enviar a ficha | Consultor | Ficha em branco para cada venda; o robô confere enquanto digita | Central |
| Entrar na fila | Automático | A ficha aparece na Fila de moderação | Central |
| Assumir e analisar | Pós-Vendas | "Assumir" marca quem está com a ficha | Central |
| Ficha aprovada | Manual | Decisão sempre de uma pessoa (ou devolve ao consultor) | Central |
| Cadastro e financeiro criados | Automática | O robô cria logo após a aprovação | SIFAL |
| Solução configurada e acesso enviado | Automática | O robô configura e avisa o cliente (sem senha na mensagem) | SIFAL e e-mail |
| Vistoria de Entrega | Manual | O robô abre o chamado (prioridade ALTA); alguém faz a vistoria e conclui | HelpDesk |
| Pagamento confirmado | Automática | O robô consulta de tempos em tempos | SIFAL |
| Ficha encerrada | Manual | Alguém fecha a venda | Central e SISCON |

**Quando o consultor escolhe "Aguardar pagamento"**, a ordem muda: cadastro, solução configurada com o **acesso retido**, pagamento confirmado, acesso enviado, vistoria, encerramento.

## Perguntas comuns

**Vai ser preciso clicar todo dia para puxar do SISCON?** Não. Uma rotina busca sozinha (na versão real, no n8n, a cada 5 a 10 minutos, ou na hora, se o SISCON/SIFAL conseguir avisar). O botão "Sincronizar agora" é só para teste. E, para o que for preenchido direto na Central, não há nada para puxar.

**O consultor precisa ficar trocando de ficha numa lista?** Não. Ele abre **Nova ficha** (em branco) e acompanha as dele em **Minhas fichas**. Se for devolvida, abre, lê o motivo no topo, corrige e reenvia.

**E com 6 consultores ao mesmo tempo?** Todas as fichas caem numa fila única, da mais antiga para a mais nova, com filtro por consultor e por situação, busca e contador de cada um. "Assumir" evita duas pessoas na mesma ficha.

**O que é a linha do tempo de Entregas?** O acompanhamento de uma venda aprovada. Cada etapa mostra se é automática ou manual, quem fez, quando e em qual sistema. As automáticas andam sozinhas; nas manuais há o botão "Concluir etapa". Se uma automática falhar, o robô tenta de novo na próxima rodada.

**Como funcionam as APIs?** API é a "porta" que um sistema abre para outro ler ou gravar informação. A Central pede ao n8n, e o n8n fala com SIFAL, SISCON, HelpDesk e Talks. Hoje tudo é simulado. Ordem provável para ligar de verdade: HelpDesk (já tem API), depois SIFAL e SISCON, conforme o Everton confirmar.

## O que o protótipo ainda não faz

- Não há login: a visão e o nome são escolhidos no topo.
- Os dados ficam só no navegador de quem usa, então duas pessoas **não** enxergam as mesmas fichas. Para a fila ser compartilhada de verdade é preciso servidor, banco de dados e login.
- A rotina de sincronização só roda enquanto a página está aberta.

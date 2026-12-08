# Como continuar o projeto no Antigravity

Guia para a Raphaela. Os nomes de botões podem variar um pouco conforme a versão.

## Uma vez só

1. Crie uma conta no GitHub (github.com), se ainda não tiver, e aceite o convite para o projeto.
2. Instale o **Git** (git-scm.com) e o **Antigravity** (antigravity.google). Se o computador pedir permissão de administrador, chame a TI.
3. Abra o Antigravity, escolha clonar um repositório, cole o endereço do projeto e entre na sua conta do GitHub quando for pedido.

## Todo dia

1. Abra a pasta do projeto no Antigravity.
2. Peça ao assistente: **"Atualize o projeto com o que está no GitHub."**
3. Peça uma mudança por vez. Exemplo: *"Na ficha do consultor, inclua o campo X no bloco Cliente, obrigatório."*
4. Para ver o resultado, abra o `index.html` com dois cliques (ou recarregue a página).
5. Gostou? Peça: **"Salve e envie para o GitHub, explicando o que mudou."**
6. Não gostou? Peça, **antes de salvar**: *"Desfaça a última mudança."*

## Como conferir depois de uma mudança

Abra o `index.html`, clique em **Reiniciar dados** (duas vezes) e passe pelas duas visões: **Consultor** (enviar uma ficha) e **Pós-Vendas** (assumir, aprovar ou devolver, acompanhar em Entregas). Em "Falhas simuladas", deixe "nenhuma" enquanto testa.

## Onde ficam as regras novas

- Ordem e nome das etapas de entrega: `js/dominio/catalogo.js` (`etapas` e `etapasDe`).
- Rotina que busca fichas no SISCON: `js/servicos/fluxo.js` (`sincronizar`).
- Consultores e analistas fictícios: `js/dominio/catalogo.js`.

## Primeiro pedido sugerido

> Leia o README.md, o AGENTS.md e o docs/ANOTACOES.md e me explique, em linguagem simples, o que já existe e o que falta decidir.

## Cuidados

- **Nunca** cole no assistente nem salve no projeto dados de clientes, prints dos sistemas, senhas ou chaves. Use exemplos inventados.
- Conectar SIFAL, SISCON, HelpDesk ou Talks de verdade depende da TI (veja `PERGUNTAS_EVERTON.md`).
- O que você digita nas telas fica só no seu navegador. O GitHub guarda o código, não as fichas de teste.

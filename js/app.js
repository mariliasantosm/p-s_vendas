// Navegação por hash (#/tela/id) e controles do topo.
(function (global) {
  const CPV = global.CPV;
  const { util, repositorio, adaptadores } = CPV;
  const conteudo = document.getElementById('conteudo');

  const rota = () => {
    const [, tela = 'moderacao', id = null] = location.hash.split('/');
    return { tela: CPV.telas[tela] ? tela : 'moderacao', id };
  };

  function redesenhar() {
    const { tela, id } = rota();
    for (const link of document.querySelectorAll('#menu a')) link.classList.toggle('ativo', link.dataset.rota === tela);
    // Um contêiner novo a cada desenho descarta os eventos da tela anterior.
    const raiz = document.createElement('div');
    conteudo.replaceChildren(raiz);
    CPV.telas[tela].montar(raiz, id);
  }

  // Roda uma ação que chama integrações: mostra "carregando", trata o erro e redesenha.
  async function executar(botao, acao, mensagem, destino) {
    const irmaos = botao.closest('#detalhe')?.querySelectorAll('button') || [botao];
    irmaos.forEach((b) => (b.disabled = true));
    botao.classList.add('carregando');
    const origem = location.hash;
    try {
      const resposta = await acao();
      const [texto, tipo] = mensagem(resposta || {});
      util.avisar(texto, tipo);
    } catch (erro) {
      util.avisar(erro.message, 'erro');
    }
    // Se a pessoa já foi para outra tela, não a puxa de volta.
    // (só atualiza se a tela atual for desta mesma ficha, para não mostrar um estado velho)
    if (location.hash !== origem) {
      const id = destino.split('/')[2];
      if (rota().id === id && rota().tela !== 'ficha') redesenhar();
      return;
    }
    if (location.hash === destino) redesenhar();
    else location.hash = destino;
  }

  CPV.app = { redesenhar, executar };

  const seletorFalhas = document.getElementById('falhas');
  const salvo = new URLSearchParams(location.search).get('erros') ?? util.guardar.ler('cpv.falhas');
  if (salvo !== null && [...seletorFalhas.options].some((o) => o.value === String(salvo))) seletorFalhas.value = String(salvo);
  else seletorFalhas.value = '0.08';
  adaptadores.simulacao.ajustes.chanceFalha = Number(seletorFalhas.value);
  seletorFalhas.addEventListener('change', () => {
    adaptadores.simulacao.ajustes.chanceFalha = Number(seletorFalhas.value);
    util.guardar.gravar('cpv.falhas', seletorFalhas.value);
  });

  // Dois cliques para reiniciar, sem janela de confirmação do navegador.
  const botaoReiniciar = document.getElementById('reiniciar');
  let confirmar = null;
  botaoReiniciar.addEventListener('click', () => {
    if (!confirmar) {
      botaoReiniciar.textContent = 'Clique de novo para apagar';
      confirmar = setTimeout(() => {
        confirmar = null;
        botaoReiniciar.textContent = 'Reiniciar dados';
      }, 3000);
      return;
    }
    clearTimeout(confirmar);
    confirmar = null;
    botaoReiniciar.textContent = 'Reiniciar dados';
    repositorio.reiniciar();
    adaptadores.simulacao.reiniciar();
    util.avisar('Dados de exemplo restaurados.', 'ok');
    if (location.hash === '#/moderacao') redesenhar();
    else location.hash = '#/moderacao';
  });

  window.addEventListener('hashchange', () => {
    redesenhar();
    window.scrollTo(0, 0);
  });
  redesenhar();
})(window);

// Navegação por hash (#/tela/id), seletores de demonstração e relógio da sincronização.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, repositorio, adaptadores, sessao, fluxo } = CPV;
  const conteudo = document.getElementById('conteudo');
  const el = (id) => document.getElementById(id);

  // Telas de cada visão ("ficha" fica liberada para o Pós-Vendas poder corrigir uma ficha).
  const permitidas = { posvendas: ['painel', 'moderacao', 'entregas', 'ficha'], consultor: ['painel', 'minhas', 'ficha', 'entregas'] };

  const rota = () => {
    const [, tela = 'painel', id = null] = location.hash.split('/');
    return { tela: CPV.telas[tela] && permitidas[sessao.visao.ler()].includes(tela) ? tela : 'painel', id };
  };

  function redesenhar() {
    const { tela, id } = rota();
    const visao = sessao.visao.ler();
    for (const link of document.querySelectorAll('#menu a')) {
      link.classList.toggle('ativo', link.dataset.rota === (tela === 'ficha' && id ? 'minhas' : tela));
      link.hidden = !link.dataset.visoes.split(' ').includes(visao);
    }
    el('campo-consultor').hidden = visao !== 'consultor';
    el('campo-analista').hidden = visao !== 'posvendas';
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
    // Se a pessoa já foi para outra tela, não a puxa de volta;
    // só atualiza se a tela atual for desta mesma ficha, para não mostrar um estado velho.
    if (location.hash !== origem) {
      if (rota().id === destino.split('/')[2] && rota().tela !== 'ficha') redesenhar();
      return;
    }
    if (location.hash === destino) redesenhar();
    else location.hash = destino;
  }

  CPV.app = { redesenhar, executar };

  // ----- Seletores do topo -----
  function seletor(id, opcoes, atual, aoMudar) {
    const campo = el(id);
    campo.innerHTML = opcoes.map(([v, r]) => `<option value="${util.escapar(v)}">${util.escapar(r)}</option>`).join('');
    campo.value = atual;
    campo.addEventListener('change', () => aoMudar(campo.value));
  }
  const irParaPainel = () => {
    if (location.hash === '#/painel') redesenhar();
    else location.hash = '#/painel';
  };
  seletor('visao', [['posvendas', 'Pós-Vendas'], ['consultor', 'Consultor']], sessao.visao.ler(), (v) => { sessao.visao.gravar(v); irParaPainel(); });
  seletor('consultor', catalogo.consultores.map((c) => [c, c]), sessao.consultor.ler(), (v) => { sessao.consultor.gravar(v); irParaPainel(); });
  seletor('analista', catalogo.analistas.map((c) => [c, c]), sessao.analista.ler(), (v) => { sessao.analista.gravar(v); redesenhar(); });

  const salvo = new URLSearchParams(location.search).get('erros') ?? util.guardar.ler('cpv.falhas');
  const falhas = ['0', '0.08', '1'].includes(String(salvo)) ? String(salvo) : '0.08';
  adaptadores.simulacao.ajustes.chanceFalha = Number(falhas);
  seletor('falhas', [['0', 'nenhuma'], ['0.08', 'ocasionais'], ['1', 'sempre']], falhas, (v) => {
    adaptadores.simulacao.ajustes.chanceFalha = Number(v);
    util.guardar.gravar('cpv.falhas', v);
  });

  // ----- Sincronização com o SISCON -----
  seletor('intervalo', [['1', '1 min'], ['5', '5 min'], ['10', '10 min']], String(fluxo.estadoSincronizacao().intervalo), (v) => {
    fluxo.gravarSincronizacao({ intervalo: Number(v) });
    relogio();
  });
  if (!util.guardar.ler('cpv.sincronizacao')) fluxo.gravarSincronizacao({ tentativa: new Date().toISOString() });

  // Não redesenha por cima de algo que a pessoa está fazendo.
  const emUso = () =>
    ['ficha'].includes(rota().tela) ||
    document.querySelector('#formulario-acao:not(:empty), .carregando') ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && conteudo.contains(document.activeElement) ||
    el('relatorio') && el('relatorio').value !== el('relatorio').defaultValue;

  async function sincronizar(manual) {
    if (fluxo.ocupada('sincronizacao')) return;
    el('agora').disabled = true;
    try {
      const r = await fluxo.sincronizar();
      if (r.novas || r.pagamentos || r.etapas) {
        util.avisar(`Sincronização: ${r.novas} ficha(s) nova(s), ${r.pagamentos} pagamento(s) confirmado(s)${r.etapas ? `, ${r.etapas} entrega(s) retomada(s)` : ''}.`, 'ok');
        if (!emUso()) redesenhar();
      } else if (manual) {
        util.avisar(r.erro || 'Nada novo no SISCON.', r.erro ? 'erro' : '');
      }
    } catch (erro) {
      util.avisar(erro.message, 'erro');
    }
    el('agora').disabled = false;
    relogio();
  }

  function relogio() {
    const s = fluxo.estadoSincronizacao();
    const faltam = Math.max(0, Math.round((new Date(s.tentativa || s.ultima).getTime() + s.intervalo * 60000 - Date.now()) / 1000));
    const minutos = Math.floor((Date.now() - new Date(s.ultima).getTime()) / 60000);
    el('sync-texto').textContent = `Última sincronização com o SISCON: ${minutos < 1 ? 'há menos de 1 min' : `há ${minutos} min`}`;
    el('sync-proxima').textContent = s.erro
      ? `a última falhou; nova tentativa em ${Math.floor(faltam / 60)}:${String(faltam % 60).padStart(2, '0')}`
      : `próxima em ${Math.floor(faltam / 60)}:${String(faltam % 60).padStart(2, '0')}`;
    el('sync-proxima').classList.toggle('falha', Boolean(s.erro));
    if (!faltam && !fluxo.ocupada('sincronizacao')) sincronizar(false);
  }
  el('agora').addEventListener('click', () => sincronizar(true));
  setInterval(relogio, 1000);

  // Dois cliques para reiniciar, sem janela de confirmação do navegador.
  const botaoReiniciar = el('reiniciar');
  let confirmar = null;
  const rotuloReiniciar = botaoReiniciar.textContent;
  botaoReiniciar.addEventListener('click', () => {
    if (!confirmar) {
      botaoReiniciar.textContent = 'Clique de novo para apagar';
      confirmar = setTimeout(() => {
        confirmar = null;
        botaoReiniciar.textContent = rotuloReiniciar;
      }, 3000);
      return;
    }
    clearTimeout(confirmar);
    confirmar = null;
    botaoReiniciar.textContent = rotuloReiniciar;
    repositorio.reiniciar();
    adaptadores.simulacao.reiniciar();
    fluxo.gravarSincronizacao({ ultima: new Date().toISOString(), tentativa: new Date().toISOString(), erro: '' });
    util.avisar('Dados de exemplo restaurados.', 'ok');
    irParaPainel();
  });

  window.addEventListener('hashchange', () => {
    redesenhar();
    window.scrollTo(0, 0);
  });
  redesenhar();
  relogio();
})(window);

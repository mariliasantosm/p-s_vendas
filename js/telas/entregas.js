// Linha do tempo da entrega, venda por venda.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, repositorio, fluxo, sessao } = CPV;
  const esc = util.escapar;

  const barra = (f) => `<div class="progresso">${catalogo.etapasDe(f).map((e) => `<i class="${f.entrega.datas[e.id] ? 'feita' : ''}" title="${e.nome}"></i>`).join('')}</div>`;

  const seloTipo = (e) => (e.tipo === 'auto' ? '<span class="selo info">🤖 Automática</span>' : '<span class="selo pessoa">👤 Manual</span>');

  function controles(f, etapa) {
    if (fluxo.ocupada(f.id)) return '<p class="sub carregando">Processando</p>';
    const botao = (acao, texto, classe = '') => `<button class="botao pequeno ${classe}" data-acao="${acao}">${texto}</button>`;
    switch (etapa) {
      case 'cadastro':
        return `<p class="sub">O envio ao SIFAL não terminou. O robô tenta de novo na próxima sincronização.</p>${botao('repetirCadastro', 'Tentar agora', 'claro')}`;
      case 'solucao':
        return `<p class="sub">A solução ainda não foi criada. O robô tenta de novo na próxima sincronização.</p>${botao('configurarSolucao', 'Tentar agora', 'claro')}`;
      case 'vistoria':
        return f.entrega.ids.chamado
          ? `<p class="sub">Chamado ${esc(f.entrega.ids.chamado)} já aberto (prioridade ALTA). Marque quando a vistoria for feita.</p>${botao('confirmarVistoria', 'Concluir etapa', 'verde')}`
          : `<p class="sub">O chamado não foi aberto.</p>${botao('abrirVistoria', 'Tentar de novo')}`;
      case 'pagamento':
        return `<p class="sub">O robô consulta o SIFAL a cada ciclo da sincronização. Nada para fazer.</p>${botao('consultarPagamento', 'Consultar agora (teste)', 'claro')}`;
      case 'encerrada':
        return botao('encerrar', 'Concluir etapa', 'verde');
      default:
        return '';
    }
  }

  function detalhe(f, leitura) {
    const proxima = fluxo.proximaEtapa(f);
    const ids = {
      cadastro: [f.entrega.ids.cadastro, f.entrega.ids.financeiro].filter(Boolean).join(' · '),
      solucao: f.entrega.ids.solucao,
      vistoria: f.entrega.ids.chamado,
    };
    return `<section class="cartao">
        <div class="cabecalho">
          <div><h1>${esc(f.cliente.nome)}</h1><p class="sub">${esc(f.venda.codigo)} · ${esc(f.venda.consultor)} · ${f.produtos.map((p) => esc(catalogo.produtos[p.produto]?.nome)).join(', ')}</p></div>
          <div>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span> ' : ''}<span class="selo ${catalogo.aguardaPagamento(f) ? 'alerta' : ''}">${esc(catalogo.liberacoes[f.condicoes.liberacao || 'normal'])}</span></div>
        </div>
        <ol class="linha-tempo">${catalogo.etapasDe(f).map((e, i) => {
          const quando = f.entrega.datas[e.id];
          const atual = e.id === proxima;
          return `<li class="${quando ? 'feita' : atual ? 'atual' : ''}">
              <span class="ponto">${quando ? '✓' : i + 1}</span>
              <b>${esc(e.nome)}</b> ${seloTipo(e)}
              <div class="sub">Sistema: ${esc(e.sistema)}${ids[e.id] ? ` (${esc(ids[e.id])})` : ''}</div>
              <div class="sub">${quando ? `Feito por ${esc(f.entrega.por[e.id] || '—')} em ${util.dataHora(quando)}` : atual ? `Aguardando há ${util.tempoParado(f.controle.etapaDesde)}` : 'Ainda não'}</div>
              ${atual && !leitura ? `<div style="margin-top:8px">${controles(f, e.id)}</div>` : ''}
            </li>`;
        }).join('')}</ol>
        ${f.pendentesEnvio.length && !leitura ? `<div class="caixa erro"><b>${fluxo.ocupada(f.id) ? 'Enviando…' : 'Envios pendentes'}</b><ul>${f.pendentesEnvio.map((x) => `<li>${esc(x.rotulo)}</li>`).join('')}</ul><button class="botao claro pequeno" data-acao="reenviar"${fluxo.ocupada(f.id) ? ' disabled' : ''}>Tentar de novo</button></div>` : ''}
      </section>
      <section class="cartao"><h2>Histórico</h2><ul class="historico">${[...f.controle.historico].reverse().map((h) => `<li><time>${util.dataHora(h.quando)}</time><b>${esc(h.quem)}:</b> ${esc(h.texto)}</li>`).join('')}</ul></section>`;
  }

  function montar(raiz, id) {
    const leitura = sessao.visao.ler() === 'consultor';
    const lista = repositorio.todas()
      .filter((f) => ['em_entrega', 'encerrada'].includes(f.controle.status))
      .filter((f) => !leitura || f.venda.consultor === sessao.consultor.ler())
      .sort((a, b) => (a.controle.status === 'encerrada') - (b.controle.status === 'encerrada') || a.controle.etapaDesde.localeCompare(b.controle.etapaDesde));
    const atual = lista.find((f) => f.id === id) || lista[0] || null;

    raiz.innerHTML = `
      <div class="cabecalho"><div><h1>Entregas</h1><p class="sub">${leitura ? 'As suas vendas aprovadas (somente acompanhamento).' : 'Uma linha do tempo por venda aprovada.'}</p></div></div>
      <div class="caixa info legenda">🤖 <b>Automática</b>: o robô faz sozinho pelo sistema indicado. 👤 <b>Manual</b>: alguém marca em "Concluir etapa". Com "aguardar pagamento", o acesso só é enviado depois do pagamento.</div>
      <div class="mestre">
        <div class="lista">${lista.map((f) => `
          <a class="item${atual && f.id === atual.id ? ' ativo' : ''}" href="#/entregas/${esc(f.id)}">
            <div class="linha1"><span>${esc(f.cliente.nome)}</span>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span>' : ''}</div>
            <div class="linha2">${esc(f.venda.codigo)} · ${f.controle.status === 'encerrada' ? 'encerrada' : `há ${util.tempoParado(f.controle.etapaDesde)}`}</div>
            ${f.controle.status === 'encerrada' ? '<span class="selo ok">Concluída</span>' : `<span class="selo info">${esc(catalogo.esperando[fluxo.proximaEtapa(f)])}</span>`}
            ${barra(f)}
          </a>`).join('') || '<p class="sub">Nenhuma venda aprovada ainda.</p>'}
        </div>
        <div id="detalhe">${atual ? detalhe(atual, leitura) : ''}</div>
      </div>`;

    if (!atual) return;
    raiz.querySelector('#detalhe').addEventListener('click', (e) => {
      const botao = e.target.closest('[data-acao]');
      if (!botao) return;
      const acao = botao.dataset.acao;
      CPV.app.executar(botao, () => fluxo[acao](atual.id), (res) => {
        if (acao === 'consultarPagamento' && res.situacao !== 'pago') return ['Pagamento ainda em aberto no SIFAL (simulado).', ''];
        if (res && res.falhas) return ['Concluído, mas algum envio falhou: use "Tentar de novo".', 'erro'];
        return ['Feito (simulado).', 'ok'];
      }, `#/entregas/${atual.id}`);
    });
  }

  CPV.telas.entregas = { montar };
})(typeof window !== 'undefined' ? window : globalThis);

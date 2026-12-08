// Tela 3: linha do tempo da entrega, venda por venda.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, repositorio, fluxo } = CPV;
  const esc = util.escapar;

  const barra = (f) => `<div class="progresso">${catalogo.etapas.map((e) => `<i class="${f.entrega.datas[e.id] ? 'feita' : ''}" title="${e.nome}"></i>`).join('')}</div>`;

  function controles(f, etapa) {
    if (fluxo.ocupada(f.id)) return '<p class="sub carregando">Processando</p>';
    const botao = (acao, texto, classe = '') => `<button class="botao pequeno ${classe}" data-acao="${acao}">${texto}</button>`;
    switch (etapa) {
      case 'cadastro':
        return `<p class="sub">O envio ao SIFAL não terminou.</p>${botao('repetirCadastro', 'Tentar de novo no SIFAL')}`;
      case 'solucao':
        return botao('configurarSolucao', 'Criar solução no SIFAL');
      case 'vistoria':
        return f.entrega.ids.chamado
          ? `<p class="sub">Chamado ${esc(f.entrega.ids.chamado)} aberto. Confirme quando a vistoria for feita.</p>${botao('confirmarVistoria', 'Confirmar vistoria concluída')}`
          : botao('abrirVistoria', 'Abrir chamado de Vistoria (prioridade ALTA)');
      case 'pagamento':
        return `<p class="sub">No simulado, a 1ª consulta volta "em aberto" e a seguinte, "pago".</p>${botao('consultarPagamento', 'Consultar pagamento no SIFAL')}`;
      case 'encerrada':
        return botao('encerrar', 'Encerrar a venda');
      default:
        return '';
    }
  }

  function detalhe(f) {
    const proxima = fluxo.proximaEtapa(f);
    const ids = {
      cadastro: [f.entrega.ids.cadastro, f.entrega.ids.financeiro].filter(Boolean).join(' · '),
      solucao: f.entrega.ids.solucao,
      vistoria: f.entrega.ids.chamado,
    };
    return `<section class="cartao">
        <div class="cabecalho">
          <div><h1>${esc(f.cliente.nome)}</h1><p class="sub">${esc(f.venda.codigo)} · ${f.produtos.map((p) => esc(catalogo.produtos[p.produto]?.nome)).join(', ')}</p></div>
          <div>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span> ' : ''}<a href="#/moderacao/${esc(f.id)}">Ver ficha</a></div>
        </div>
        <ol class="linha-tempo">${catalogo.etapas.map((e, i) => {
          const quando = f.entrega.datas[e.id];
          const atual = e.id === proxima;
          return `<li class="${quando ? 'feita' : atual ? 'atual' : ''}">
              <span class="ponto">${quando ? '✓' : i + 1}</span>
              <b>${e.nome}</b>
              <div class="sub">${quando ? `Concluída em ${util.dataHora(quando)}` : atual ? `Aguardando há ${util.tempoParado(f.controle.etapaDesde)}` : 'Ainda não'}${ids[e.id] && quando ? ` · ${esc(ids[e.id])}` : ''}</div>
              ${atual ? `<div style="margin-top:6px">${controles(f, e.id)}</div>` : ''}
            </li>`;
        }).join('')}</ol>
        ${f.pendentesEnvio.length ? `<div class="caixa erro"><b>${fluxo.ocupada(f.id) ? 'Enviando…' : 'Envios pendentes'}</b><ul>${f.pendentesEnvio.map((x) => `<li>${esc(x.rotulo)}</li>`).join('')}</ul><button class="botao claro pequeno" data-acao="reenviar"${fluxo.ocupada(f.id) ? ' disabled' : ''}>Tentar de novo</button></div>` : ''}
      </section>
      <section class="cartao"><h2>Histórico</h2><ul class="historico">${[...f.controle.historico].reverse().map((h) => `<li><time>${util.dataHora(h.quando)}</time><b>${esc(h.quem)}:</b> ${esc(h.texto)}</li>`).join('')}</ul></section>`;
  }

  function montar(raiz, id) {
    const lista = repositorio.todas()
      .filter((f) => ['em_entrega', 'encerrada'].includes(f.controle.status))
      .sort((a, b) => (a.controle.status === 'encerrada') - (b.controle.status === 'encerrada') || a.controle.etapaDesde.localeCompare(b.controle.etapaDesde));
    const atual = lista.find((f) => f.id === id) || lista[0] || null;

    raiz.innerHTML = `
      <div class="cabecalho"><div><h1>Entregas</h1><p class="sub">Uma linha do tempo por venda aprovada.</p></div></div>
      <div class="mestre">
        <div class="lista">${lista.map((f) => `
          <a class="item${atual && f.id === atual.id ? ' ativo' : ''}" href="#/entregas/${esc(f.id)}">
            <div class="linha1"><span>${esc(f.cliente.nome)}</span>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span>' : ''}</div>
            <div class="linha2">${esc(f.venda.codigo)} · ${f.controle.status === 'encerrada' ? 'encerrada' : `próxima: ${catalogo.etapas.find((e) => e.id === fluxo.proximaEtapa(f))?.nome} · ${util.tempoParado(f.controle.etapaDesde)}`}</div>
            ${barra(f)}
          </a>`).join('') || '<p class="sub">Nenhuma venda aprovada ainda.</p>'}
        </div>
        <div id="detalhe">${atual ? detalhe(atual) : ''}</div>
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

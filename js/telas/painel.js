// Tela 4: painel da operação.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, robo, repositorio, fluxo } = CPV;
  const esc = util.escapar;

  function barras(pares) {
    const maximo = Math.max(1, ...pares.map(([, n]) => n));
    return pares.map(([nome, n]) => `<div class="barra"><span>${esc(nome)}</span><div><i style="width:${(n / maximo) * 100}%"></i></div><b>${n}</b></div>`).join('')
      || '<p class="sub">Sem dados ainda.</p>';
  }

  const contar = (itens) => Object.entries(itens.reduce((m, i) => ((m[i] = (m[i] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);

  const etapaDe = (f) => {
    if (f.controle.status !== 'em_entrega') return catalogo.status[f.controle.status];
    return `Entrega: ${catalogo.etapas.find((e) => e.id === fluxo.proximaEtapa(f))?.nome}`;
  };

  const linkDe = (f) => `#/${['em_entrega', 'encerrada'].includes(f.controle.status) ? 'entregas' : 'moderacao'}/${f.id}`;

  function montar(raiz) {
    const todas = repositorio.todas();
    const emModeracao = todas.filter((f) => f.controle.status === 'em_moderacao');
    const achados = emModeracao.map((f) => robo.pendencias(robo.analisar(f, todas)));
    const abertas = todas.filter((f) => f.controle.status !== 'encerrada');
    const paradas = abertas.filter((f) => util.horasDesde(f.controle.etapaDesde) >= catalogo.limites.horasParadoAlerta);

    const ordem = [
      catalogo.status.em_moderacao, catalogo.status.devolvida, catalogo.status.suspensa,
      ...catalogo.etapas.slice(1).map((e) => `Entrega: ${e.nome}`), catalogo.status.encerrada,
    ];
    const porEtapa = Object.fromEntries(contar(todas.map(etapaDe)));

    const numero = (n, texto) => `<div class="cartao"><strong>${n}</strong><span>${texto}</span></div>`;

    raiz.innerHTML = `
      <div class="cabecalho"><div><h1>Painel</h1><p class="sub">Calculado a partir das fichas deste navegador (dados fictícios).</p></div></div>
      <div class="numeros">
        ${numero(achados.filter((p) => !p.length).length, 'prontas para aprovar')}
        ${numero(achados.filter((p) => p.length).length, 'fichas com pendência')}
        ${numero(todas.filter((f) => f.controle.status === 'em_entrega').length, 'em entrega')}
        ${numero(paradas.length, `paradas há ${catalogo.limites.horasParadoAlerta / 24}+ dias`)}
        ${numero(todas.filter((f) => f.pendentesEnvio.length).length, 'com envio pendente')}
      </div>
      <section class="cartao"><h2>Relatório do dia</h2>
        <p class="sub">Montado sozinho a partir das fichas. Confira e envie. Cobrança e Negociação ainda não entram: a Central não tem esses dados.</p>
        <label class="campo c12"><textarea id="relatorio" rows="10" aria-label="Texto do relatório">${esc(fluxo.relatorioDoDia())}</textarea></label>
        <div class="acoes" style="margin-top:8px"><button type="button" class="botao" id="enviar-relatorio">Enviar no Talks (simulado)</button></div>
      </section>
      <div class="duas">
        <section class="cartao"><h2>Fichas por etapa</h2>${barras(ordem.filter((e) => porEtapa[e]).map((e) => [e, porEtapa[e]]))}</section>
        <section class="cartao"><h2>Pendências por regra (fichas a moderar)</h2>${barras(contar(achados.flat().map((a) => a.regra)))}</section>
        <section class="cartao"><h2>Tempo parado na etapa atual</h2><div class="tabela"><table>
          <thead><tr><th>Venda</th><th>Etapa</th><th>Parada há</th></tr></thead><tbody>
          ${[...abertas].sort((a, b) => a.controle.etapaDesde.localeCompare(b.controle.etapaDesde)).slice(0, 10).map((f) => `
            <tr><td><a href="${linkDe(f)}">${esc(f.venda.codigo)}</a><br><span class="sub">${esc(f.cliente.nome)}</span></td><td>${esc(etapaDe(f))}</td>
            <td><span class="selo ${util.horasDesde(f.controle.etapaDesde) >= catalogo.limites.horasParadoAlerta ? 'erro' : ''}">${util.tempoParado(f.controle.etapaDesde)}</span></td></tr>`).join('')}
          </tbody></table></div></section>
        <section class="cartao"><h2>Motivos de devolução (acumulado)</h2>${barras(contar(todas.flatMap((f) => f.controle.motivos || [])))}</section>
        <section class="cartao"><h2>Chamados no HelpDesk</h2><div id="chamados"></div></section>
        <section class="cartao"><h2>Últimas chamadas às integrações</h2><p class="sub">Desde que a página foi aberta.</p><div id="registro" class="tabela"></div></section>
      </div>`;

    const areaChamados = raiz.querySelector('#chamados');
    const areaRegistro = raiz.querySelector('#registro');

    function desenharRegistro() {
      const linhas = CPV.adaptadores.registro.slice(0, 10);
      areaRegistro.innerHTML = linhas.length
        ? `<table><thead><tr><th>Hora</th><th>Sistema</th><th>Operação</th><th>Resultado</th></tr></thead><tbody>${linhas.map((l) => `
            <tr><td>${util.dataHora(l.quando)}</td><td>${esc(l.sistema)} <span class="selo">${esc(l.modo)}</span></td><td>${esc(l.metodo)}</td>
            <td><span class="selo ${l.ok ? 'ok' : l.ok === false ? 'erro' : ''}">${l.ok ? 'ok' : l.ok === false ? 'falhou' : '…'}</span></td></tr>`).join('')}</tbody></table>`
        : '<p class="sub">Nenhuma chamada ainda.</p>';
    }

    async function carregarChamados() {
      areaChamados.innerHTML = '<p class="sub carregando">Consultando o HelpDesk</p>';
      try {
        const chamados = await CPV.integracoes.helpdesk.listarChamados({});
        areaChamados.innerHTML = `<div class="tabela"><table><thead><tr><th>Chamado</th><th>Status</th><th>Prioridade</th><th>Parado há</th></tr></thead><tbody>
          ${chamados.map((c) => `<tr><td>${esc(c.id)}<br><span class="sub">${esc(c.titulo)}</span></td><td>${esc(c.status)}</td><td><span class="selo erro">${esc(c.prioridade)}</span></td><td>${util.tempoParado(c.atualizadoEm)}</td></tr>`).join('')}
        </tbody></table></div>`;
      } catch (erro) {
        areaChamados.innerHTML = `<div class="caixa erro">${esc(erro.message)}</div><button class="botao claro pequeno">Tentar de novo</button>`;
        areaChamados.querySelector('button').addEventListener('click', carregarChamados);
      }
      desenharRegistro();
    }

    const botaoRelatorio = raiz.querySelector('#enviar-relatorio');
    botaoRelatorio.addEventListener('click', async () => {
      botaoRelatorio.disabled = true;
      botaoRelatorio.classList.add('carregando');
      try {
        await CPV.integracoes.talks.enviarMensagem({ canal: 'pos-vendas', texto: raiz.querySelector('#relatorio').value });
        util.avisar('Relatório enviado no Talks (simulado).', 'ok');
        botaoRelatorio.textContent = 'Enviado';
      } catch (erro) {
        util.avisar(erro.message, 'erro');
        botaoRelatorio.textContent = 'Tentar de novo';
        botaoRelatorio.disabled = false;
      }
      botaoRelatorio.classList.remove('carregando');
      desenharRegistro();
    });

    desenharRegistro();
    carregarChamados();
  }

  CPV.telas.painel = { montar };
})(typeof window !== 'undefined' ? window : globalThis);

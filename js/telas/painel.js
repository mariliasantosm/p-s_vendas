// Tela inicial: situação geral (Pós-Vendas) ou das próprias fichas (Consultor).
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, robo, repositorio, fluxo, sessao } = CPV;
  const esc = util.escapar;

  function barras(pares) {
    const maximo = Math.max(1, ...pares.map(([, n]) => n));
    return pares.map(([nome, n]) => `<div class="barra"><span>${esc(nome)}</span><div><i style="width:${(n / maximo) * 100}%"></i></div><b>${n}</b></div>`).join('')
      || '<p class="sub">Sem dados ainda.</p>';
  }

  const contar = (itens) => Object.entries(itens.reduce((m, i) => ((m[i] = (m[i] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);

  const etapaDe = (f) => {
    if (f.controle.status !== 'em_entrega') return catalogo.status[f.controle.status];
    return catalogo.esperando[fluxo.proximaEtapa(f)] || '';
  };

  const hoje = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();

  function montar(raiz) {
    const consultor = sessao.visao.ler() === 'consultor' ? sessao.consultor.ler() : null;
    const base = repositorio.todas();
    const todas = base.filter((f) => !consultor || f.venda.consultor === consultor);
    const por = (s) => todas.filter((f) => f.controle.status === s);
    const abertas = todas.filter((f) => f.controle.status !== 'encerrada');
    const atrasada = (f) => util.horasDesde(f.controle.etapaDesde) >= catalogo.limites.horasParadoAlerta;
    const pendenciasDe = (f) => (f.controle.status === 'em_moderacao' ? robo.pendencias(robo.analisar(f, base)) : []);

    const destino = (f) => {
      if (['em_entrega', 'encerrada'].includes(f.controle.status)) return `#/entregas/${f.id}`;
      if (!consultor) return `#/moderacao/${f.id}`;
      return f.controle.status === 'devolvida' ? `#/ficha/${f.id}` : '#/minhas';
    };

    const numero = (cor, n, texto, link) => `<a class="numero ${cor}" href="${link}"><strong>${n}</strong><span>${texto}</span></a>`;
    const fila = consultor ? '#/minhas' : '#/moderacao';
    const nomesEtapas = [catalogo.status.em_moderacao, catalogo.status.devolvida, catalogo.status.suspensa,
      ...catalogo.etapas.slice(1).map((e) => catalogo.esperando[e.id]), catalogo.status.encerrada];
    const volume = Object.fromEntries(contar(todas.map(etapaDe)));

    raiz.innerHTML = `
      <div class="cabecalho"><div><h1>Painel</h1><p class="sub">${consultor ? `Suas fichas, ${esc(consultor)}.` : 'Visão geral do Pós-Vendas.'} Dados fictícios.</p></div></div>
      <div class="numeros">
        ${numero('azul', por('em_moderacao').length, 'na fila de moderação', fila)}
        ${numero('vermelho', por('devolvida').length, 'devolvidas ao consultor', fila)}
        ${numero('azul', por('em_entrega').length, 'em entrega', '#/entregas')}
        ${numero('verde', todas.filter((f) => hoje(f.entrega.datas.encerrada)).length, 'encerradas hoje', '#/entregas')}
        ${numero('laranja', abertas.filter(atrasada).length, `paradas há mais de ${catalogo.limites.horasParadoAlerta} h`, '#/painel')}
      </div>
      <div class="duas">
        <section class="cartao"><h2>Etapas e volume</h2><p class="sub">Em que ponto cada ficha está.</p>${barras(nomesEtapas.filter((e) => volume[e]).map((e) => [e, volume[e]]))}</section>
        <section class="cartao"><h2>Motivos de devolução</h2><p class="sub">Acumulado. Mostra o que vale ensinar ou travar na ficha.</p>${barras(contar(todas.flatMap((f) => f.controle.motivos || [])))}</section>
      </div>
      <section class="cartao tabela"><h2>Pendências e tempo parado</h2><table>
        <thead><tr><th>Venda</th><th>Cliente</th><th>Consultor</th><th>Etapa</th><th>Pendências do robô</th><th>Parada há</th><th></th></tr></thead><tbody>
        ${[...abertas].sort((a, b) => a.controle.etapaDesde.localeCompare(b.controle.etapaDesde)).map((f) => {
          const n = pendenciasDe(f).length;
          return `<tr><td>${esc(f.venda.codigo)}</td><td>${esc(f.cliente.nome)}</td><td>${esc(f.venda.consultor)}</td><td>${esc(etapaDe(f))}</td>
            <td>${n ? `<span class="selo alerta">${n} pendência(s)</span>` : '—'}</td>
            <td><span class="selo ${atrasada(f) ? 'erro' : ''}">${util.tempoParado(f.controle.etapaDesde)}</span></td>
            <td><a href="${destino(f)}">Abrir</a></td></tr>`;
        }).join('') || '<tr><td colspan="7">Nada em aberto.</td></tr>'}
        </tbody></table></section>
      ${consultor ? '' : `
      <section class="cartao"><h2>Relatório do dia</h2>
        <p class="sub">Montado sozinho a partir das fichas. Confira e envie. Cobrança e Negociação ainda não entram: a Central não tem esses dados.</p>
        <textarea id="relatorio" rows="9" aria-label="Texto do relatório">${esc(fluxo.relatorioDoDia())}</textarea>
        <div class="acoes" style="margin-top:10px"><button type="button" class="botao" id="enviar-relatorio">Enviar no Talks (simulado)</button></div>
      </section>
      <div class="duas">
        <section class="cartao"><h2>Chamados no HelpDesk</h2><div id="chamados"></div></section>
        <section class="cartao"><h2>Últimas chamadas aos sistemas</h2><p class="sub">Desde que a página foi aberta.</p><div id="registro" class="tabela"></div></section>
      </div>`}`;

    if (consultor) return;

    const areaChamados = raiz.querySelector('#chamados');
    const areaRegistro = raiz.querySelector('#registro');

    function desenharRegistro() {
      const linhas = CPV.adaptadores.registro.slice(0, 8);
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

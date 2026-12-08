// Fila de moderação: uma lista só, de todos os consultores. O robô aponta; a pessoa decide.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, robo, repositorio, fluxo, sessao } = CPV;
  const esc = util.escapar;

  const memoria = { status: 'fila', consultor: '', busca: '' };

  function resultado(f, todas) {
    const achados = robo.analisar(f, todas);
    return { achados, pend: robo.pendencias(achados) };
  }

  const naFila = (f) => f.controle.status === 'em_moderacao';
  const filtros = {
    fila: ['Na fila', (f) => naFila(f)],
    pronta: ['Prontas para aprovar', (f, t) => naFila(f) && !resultado(f, t).pend.length],
    pendente: ['Com pendências', (f, t) => naFila(f) && resultado(f, t).pend.length > 0],
    devolvida: ['Devolvidas', (f) => f.controle.status === 'devolvida'],
    suspensa: ['Suspensas', (f) => f.controle.status === 'suspensa'],
    todas: ['Todas', () => true],
  };

  function seloRobo(f, r) {
    const st = f.controle.status;
    if (st === 'em_moderacao') {
      return r.pend.length ? `<span class="selo alerta">Pendente (${r.pend.length})</span>` : '<span class="selo ok">Pronta para aprovar</span>';
    }
    const cor = { devolvida: 'erro', em_entrega: 'info', encerrada: 'ok' }[st] || '';
    return `<span class="selo ${cor}">${esc(catalogo.status[st])}</span>`;
  }

  const seloDono = (f) => (f.controle.responsavel && naFila(f)
    ? `<span class="selo info">Em análise: ${esc(f.controle.responsavel)}</span>` : '');

  const dado = (rotulo, valor) => `<dt>${esc(rotulo)}</dt><dd>${valor || valor === 0 ? esc(valor) : '—'}</dd>`;

  function areaDeAcoes(f, r) {
    const st = f.controle.status;
    if (st === 'devolvida') {
      return `<div class="acoes"><a class="botao claro" href="#/ficha/${esc(f.id)}">Corrigir pelo consultor</a><button class="botao perigo" data-acao="abrir-suspender">Suspender</button></div>`;
    }
    if (st === 'suspensa') return '<div class="acoes"><button class="botao" data-acao="reativar">Retirar suspensão</button></div>';
    if (st !== 'em_moderacao') return `<div class="acoes"><a class="botao" href="#/entregas/${esc(f.id)}">Ver entrega</a></div>`;

    const dono = f.controle.responsavel;
    if (!dono) {
      return '<div class="caixa info">Assuma a ficha para decidir. Assim duas pessoas não analisam a mesma.</div><button class="botao" data-acao="assumir">Assumir</button>';
    }
    if (dono !== sessao.analista.ler()) {
      return `<div class="caixa info"><b>${esc(dono)}</b> está analisando esta ficha. Escolha outra na fila.</div>`;
    }
    return `<div class="acoes">
        <button class="botao verde" data-acao="aprovar"${r.pend.length ? ' disabled title="Resolva as pendências antes de aprovar"' : ''}>Aprovar</button>
        <button class="botao claro" data-acao="abrir-devolver">Devolver</button>
        <button class="botao perigo" data-acao="abrir-suspender">Suspender</button>
        <a class="botao claro" href="#/ficha/${esc(f.id)}">Corrigir ficha</a>
        <button class="botao claro" data-acao="largar">Soltar</button>
      </div>`;
  }

  function detalhe(f, r) {
    const st = f.controle.status;
    const c = f.cliente, d = f.condicoes, s = f.cid, resp = f.responsaveis;
    const tabela = r.achados.length
      ? `<div class="tabela"><table><thead><tr><th>Tipo</th><th>Campo</th><th>Regra</th><th>Motivo</th></tr></thead><tbody>
          ${r.achados.map((a) => `<tr><td><span class="selo ${a.gravidade === 'aviso' ? '' : 'alerta'}">${a.gravidade === 'aviso' ? 'Aviso' : 'Pendência'}</span></td><td>${esc(a.rotulo)}</td><td>${esc(a.regra)}</td><td>${esc(a.motivo)}</td></tr>`).join('')}
        </tbody></table></div>`
      : '<div class="caixa ok">O robô não encontrou pendências. A aprovação é sua.</div>';

    return `
      <section class="cartao">
        <div class="cabecalho">
          <div><h1>${esc(c.nome)}</h1><p class="sub">${esc(f.venda.codigo)} · ${esc(f.venda.consultor)} · ${esc(catalogo.status[st])} há ${util.tempoParado(f.controle.etapaDesde)}${f.controle.origem === 'SISCON' ? ' · veio do SISCON' : ''}</p></div>
          <div>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span> ' : ''}${seloRobo(f, r)} ${seloDono(f)}</div>
        </div>
        ${st === 'em_moderacao' || st === 'devolvida' ? tabela : ''}
        ${st === 'devolvida' ? `<h3>Mensagem enviada ao consultor</h3><div class="caixa erro" style="white-space:pre-line">${esc(f.controle.motivoDevolucao)}</div>` : ''}
        <div style="margin-top:14px">${areaDeAcoes(f, r)}</div>
        <div id="formulario-acao" style="margin-top:12px"></div>
        ${f.pendentesEnvio.length ? `<div class="caixa erro" style="margin-top:12px"><b>${fluxo.ocupada(f.id) ? 'Enviando…' : 'Envios pendentes'}</b><ul>${f.pendentesEnvio.map((e) => `<li>${esc(e.rotulo)}</li>`).join('')}</ul><button class="botao claro pequeno" data-acao="reenviar"${fluxo.ocupada(f.id) ? ' disabled' : ''}>Tentar de novo</button></div>` : ''}
      </section>
      <section class="cartao">
        <h2>Ficha</h2>
        <h3>Venda e cliente</h3><dl class="dados">
          ${dado('Orçamento', f.venda.orcamento)}${dado('Data', util.dataBR(f.venda.data))}${dado('Nome fantasia', c.fantasia)}${dado('CPF/CNPJ', c.documento)}
          ${dado('E-mail Master', c.email)}${dado('Telefone / WhatsApp', c.telefone)}
          ${dado('Endereço', `${c.logradouro || ''}, ${c.numero || ''} ${c.complemento || ''} — ${c.bairro || ''} — ${c.cidade || ''}/${c.uf || ''} — ${c.cep || ''}`)}
        </dl>
        <h3>Responsáveis</h3><dl class="dados">
          ${dado('Financeiro', resp.financeiro)}${dado('Nascimento', util.dataBR(resp.nascimento))}${dado('Sócios', resp.socios)}
        </dl>
        <h3>Produtos</h3><div class="tabela"><table><thead><tr><th>Produto</th><th>Plano</th><th>Usuários</th><th>Mensalidade</th></tr></thead><tbody>
          ${f.produtos.map((p) => `<tr><td>${esc(catalogo.produtos[p.produto]?.nome || p.produto)}</td><td>${esc(p.plano || '—')}</td><td>${esc(p.usuarios || '—')}</td><td>${util.moeda(p.mensalidade)}</td></tr>`).join('')}
        </tbody></table></div>
        <h3>Condições</h3><dl class="dados">
          ${dado('Código comercial', d.codigo)}${dado('Setup / adesão', util.moeda(d.setup))}${dado('Entrada', d.entrada ? util.moeda(d.entrada) : '')}${dado('Parcelas', d.parcelas)}
          ${dado('Dia de vencimento', d.diaVencimento)}${dado('Desconto', d.desconto ? `${d.desconto}%` : '')}${dado('Bônus', d.bonus)}
          ${dado('Condição especial', d.condicaoTipo ? `${catalogo.condicoesEspeciais[d.condicaoTipo]} — ${d.condicaoDescricao || ''}` : '')}${dado('Quem aprovou', d.aprovadoPor)}
          ${dado('Liberação do sistema', catalogo.liberacoes[d.liberacao || 'normal'])}
        </dl>
        <h3>CID</h3><dl class="dados">
          ${dado('Customização', s.customizacao ? 'Sim' : 'Não')}${dado('Logotipo', s.logotipo)}${dado('Domínio', s.dominio)}${dado('Hospedagem', s.hospedagem)}
          ${dado('Redes', s.redes)}${dado('Segmento', s.segmento)}${dado('Modelo', s.modelo)}
        </dl>
        <h3>Histórico</h3>
        <ul class="historico">${[...f.controle.historico].reverse().map((h) => `<li><time>${util.dataHora(h.quando)}</time><b>${esc(h.quem)}:</b> ${esc(h.texto)}</li>`).join('')}</ul>
      </section>`;
  }

  function montar(raiz, id) {
    const todas = repositorio.todas();
    const selecionada = id ? repositorio.obter(id) : null;
    // Se a ficha aberta não está no filtro escolhido, mostra o filtro dela sem esquecer a escolha da pessoa.
    let filtro = memoria.status;
    if (selecionada) {
      if (memoria.consultor && selecionada.venda.consultor !== memoria.consultor) memoria.consultor = '';
      if (!filtros[filtro][1](selecionada, todas)) {
        const st = selecionada.controle.status;
        filtro = st === 'em_moderacao' ? 'fila' : filtros[st] ? st : 'todas';
      }
    }

    const doConsultor = () => todas.filter((f) => !memoria.consultor || f.venda.consultor === memoria.consultor);
    const filtradas = () => {
      const busca = memoria.busca.trim().toLowerCase();
      return doConsultor()
        .filter((f) => filtros[filtro][1](f, todas))
        .filter((f) => !busca || [f.cliente.nome, f.venda.codigo, f.venda.consultor, f.venda.orcamento].join(' ').toLowerCase().includes(busca))
        .sort((a, b) => a.controle.etapaDesde.localeCompare(b.controle.etapaDesde)); // mais antiga primeiro
    };
    const atual = selecionada || filtradas()[0] || null;

    raiz.innerHTML = `
      <div class="cabecalho"><div><h1>Fila de moderação</h1><p class="sub">As fichas de todos os consultores caem aqui sozinhas, da mais antiga para a mais nova.</p></div></div>
      <div class="chips" aria-label="Fichas na fila por consultor">
        ${[['', 'Todos'], ...catalogo.consultores.map((c) => [c, c])].map(([valor, nome]) => `
          <button type="button" data-consultor="${esc(valor)}" class="${valor === memoria.consultor ? 'ativo' : ''}">${esc(nome)} <b>${todas.filter((f) => naFila(f) && (!valor || f.venda.consultor === valor)).length}</b></button>`).join('')}
      </div>
      <div class="mestre">
        <div>
          <input id="busca" type="search" placeholder="Buscar cliente, código ou orçamento…" value="${esc(memoria.busca)}">
          <div class="filtros">${Object.entries(filtros).map(([k, [nome, teste]]) => `<button type="button" data-status="${k}" class="${k === filtro ? 'ativo' : ''}">${nome} (${doConsultor().filter((f) => teste(f, todas)).length})</button>`).join('')}</div>
          <div class="lista" id="lista"></div>
        </div>
        <div id="detalhe">${atual ? detalhe(atual, resultado(atual, todas)) : '<div class="cartao">Nenhuma ficha neste filtro.</div>'}</div>
      </div>`;

    const desenharLista = () => {
      raiz.querySelector('#lista').innerHTML = filtradas().map((f) => `
        <a class="item${atual && f.id === atual.id ? ' ativo' : ''}" href="#/moderacao/${esc(f.id)}">
          <div class="linha1"><span>${esc(f.cliente.nome)}</span>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span>' : ''}</div>
          <div class="linha2">${esc(f.venda.codigo)} · ${esc(f.venda.consultor)} · há ${util.tempoParado(f.controle.etapaDesde)}</div>
          ${seloRobo(f, resultado(f, todas))} ${seloDono(f)}
        </a>`).join('') || '<p class="sub">Nenhuma ficha aqui.</p>';
    };
    desenharLista();

    const refiltrar = () => {
      if (location.hash === '#/moderacao') CPV.app.redesenhar();
      else location.hash = '#/moderacao';
    };
    raiz.querySelector('#busca').addEventListener('input', (e) => {
      memoria.busca = e.target.value;
      desenharLista();
    });
    raiz.querySelector('.chips').addEventListener('click', (e) => {
      const botao = e.target.closest('[data-consultor]');
      if (!botao) return;
      memoria.consultor = botao.dataset.consultor;
      refiltrar();
    });
    raiz.querySelector('.filtros').addEventListener('click', (e) => {
      const botao = e.target.closest('[data-status]');
      if (!botao) return;
      memoria.status = filtro = botao.dataset.status;
      refiltrar();
    });

    if (!atual) return;
    const area = raiz.querySelector('#detalhe');
    const r = resultado(atual, todas);
    const executar = (botao, acao, sucesso) => CPV.app.executar(botao, acao, sucesso, `#/moderacao/${atual.id}`);

    area.addEventListener('click', (e) => {
      const botao = e.target.closest('[data-acao]');
      if (!botao) return;
      const formulario = area.querySelector('#formulario-acao');
      switch (botao.dataset.acao) {
        case 'assumir':
          executar(botao, () => fluxo.assumir(atual.id), () => ['Ficha assumida por você.', 'ok']);
          break;
        case 'largar':
          executar(botao, () => fluxo.largar(atual.id), () => ['Ficha voltou para a fila.', '']);
          break;
        case 'aprovar':
          executar(botao, () => fluxo.aprovar(atual.id, repositorio.todas()), (res) => {
            if (res.erroRobo) return ['Ficha aprovada, mas um sistema falhou. Tente de novo em Entregas.', 'erro'];
            if (res.falhas) return ['Ficha aprovada. Algum aviso falhou: use "Tentar de novo".', 'erro'];
            return ['Ficha aprovada. O robô já seguiu com as etapas automáticas (simulado).', 'ok'];
          });
          break;
        case 'abrir-devolver':
          formulario.innerHTML = `<label class="campo c12"><span>Mensagem pronta para o consultor (pode editar)</span><textarea id="texto-acao" rows="9">${esc(robo.mensagemDevolucao(atual, r.achados))}</textarea></label>
            <div class="acoes" style="margin-top:8px"><button class="botao" data-acao="devolver">Enviar devolução</button></div>`;
          break;
        case 'abrir-suspender':
          formulario.innerHTML = `<label class="campo c12"><span>Motivo da suspensão</span><input id="texto-acao" placeholder="Ex.: cliente pediu para aguardar"></label>
            <div class="acoes" style="margin-top:8px"><button class="botao perigo" data-acao="suspender">Confirmar suspensão</button></div>`;
          break;
        case 'devolver': {
          const texto = area.querySelector('#texto-acao').value;
          const motivos = [...new Set(r.pend.map((a) => a.regra))];
          executar(botao, () => fluxo.devolver(atual.id, texto, motivos), (res) =>
            res.falhas ? ['Devolvida, mas algum envio falhou: use "Tentar de novo".', 'erro'] : ['Ficha devolvida e consultor avisado (simulado).', 'ok']);
          break;
        }
        case 'suspender': {
          const texto = area.querySelector('#texto-acao').value;
          executar(botao, () => fluxo.suspender(atual.id, texto), () => ['Ficha suspensa.', 'ok']);
          break;
        }
        case 'reativar':
          executar(botao, () => fluxo.reativar(atual.id), () => ['Suspensão retirada.', 'ok']);
          break;
        case 'reenviar':
          executar(botao, () => fluxo.reenviar(atual.id), (res) => (res.falhas ? ['Ainda há envios com falha.', 'erro'] : ['Envios concluídos.', 'ok']));
          break;
      }
    });
  }

  CPV.telas.moderacao = { montar };
})(typeof window !== 'undefined' ? window : globalThis);

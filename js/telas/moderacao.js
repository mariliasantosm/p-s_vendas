// Tela 2: moderação. O robô aponta; a pessoa decide.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, robo, repositorio, fluxo } = CPV;
  const esc = util.escapar;

  let filtro = 'moderacao';
  const filtros = {
    moderacao: ['A moderar', (f) => f.controle.status === 'em_moderacao'],
    devolvida: ['Devolvidas', (f) => f.controle.status === 'devolvida'],
    suspensa: ['Suspensas', (f) => f.controle.status === 'suspensa'],
    todas: ['Todas', () => true],
  };

  function resultado(f, todas) {
    const achados = robo.analisar(f, todas);
    return { achados, pend: robo.pendencias(achados), avisos: achados.filter((a) => a.gravidade === 'aviso') };
  }

  const seloRobo = (f, r) => {
    if (f.controle.status !== 'em_moderacao') return `<span class="selo">${esc(catalogo.status[f.controle.status])}</span>`;
    return r.pend.length
      ? `<span class="selo erro">Pendente (${r.pend.length})</span>`
      : '<span class="selo ok">Pronta para aprovar</span>';
  };

  const dado = (rotulo, valor) => `<dt>${esc(rotulo)}</dt><dd>${valor || valor === 0 ? esc(valor) : '—'}</dd>`;

  function detalhe(f, r) {
    const st = f.controle.status;
    const c = f.cliente, d = f.condicoes, s = f.cid;
    const tabela = r.achados.length
      ? `<div class="tabela"><table><thead><tr><th>Tipo</th><th>Campo</th><th>Regra</th><th>Motivo</th></tr></thead><tbody>
          ${r.achados.map((a) => `<tr><td><span class="selo ${a.gravidade === 'aviso' ? 'alerta' : 'erro'}">${a.gravidade === 'aviso' ? 'Aviso' : 'Pendência'}</span></td><td>${esc(a.rotulo)}</td><td>${esc(a.regra)}</td><td>${esc(a.motivo)}</td></tr>`).join('')}
        </tbody></table></div>`
      : '<div class="caixa ok">O robô não encontrou pendências. A aprovação é sua.</div>';

    let acoes = '';
    if (st === 'em_moderacao') {
      acoes = `<div class="acoes">
          <button class="botao" data-acao="aprovar"${r.pend.length ? ' disabled title="Resolva as pendências antes de aprovar"' : ''}>Aprovar</button>
          <button class="botao claro" data-acao="abrir-devolver">Devolver</button>
          <button class="botao perigo" data-acao="abrir-suspender">Suspender</button>
          <a class="botao claro" href="#/ficha/${esc(f.id)}">Corrigir ficha</a>
        </div>`;
    } else if (st === 'devolvida') {
      acoes = `<div class="acoes"><a class="botao" href="#/ficha/${esc(f.id)}">Consultor: corrigir e reenviar</a><button class="botao perigo" data-acao="abrir-suspender">Suspender</button></div>`;
    } else if (st === 'suspensa') {
      acoes = '<div class="acoes"><button class="botao" data-acao="reativar">Retirar suspensão</button></div>';
    } else {
      acoes = `<div class="acoes"><a class="botao" href="#/entregas/${esc(f.id)}">Ver entrega</a></div>`;
    }

    return `
      <section class="cartao">
        <div class="cabecalho">
          <div><h1>${esc(c.nome)}</h1><p class="sub">${esc(f.venda.codigo)} · ${esc(f.venda.consultor)} · ${esc(catalogo.status[st])} há ${util.tempoParado(f.controle.etapaDesde)}</p></div>
          <div>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span> ' : ''}${seloRobo(f, r)}</div>
        </div>
        ${st === 'em_moderacao' || st === 'devolvida' ? tabela : ''}
        ${st === 'devolvida' ? `<h3>Mensagem enviada ao consultor</h3><div class="caixa alerta" style="white-space:pre-line">${esc(f.controle.motivoDevolucao)}</div>` : ''}
        <div style="margin-top:12px">${acoes}</div>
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
          ${dado('Financeiro', f.responsaveis.financeiro)}${dado('Nascimento', util.dataBR(f.responsaveis.nascimento))}${dado('Sócios', f.responsaveis.socios)}
        </dl>
        <h3>Produtos</h3><div class="tabela"><table><thead><tr><th>Produto</th><th>Plano</th><th>Usuários</th><th>Mensalidade</th></tr></thead><tbody>
          ${f.produtos.map((p) => `<tr><td>${esc(catalogo.produtos[p.produto]?.nome || p.produto)}</td><td>${esc(p.plano || '—')}</td><td>${esc(p.usuarios || '—')}</td><td>${util.moeda(p.mensalidade)}</td></tr>`).join('')}
        </tbody></table></div>
        <h3>Condições</h3><dl class="dados">
          ${dado('Código comercial', d.codigo)}${dado('Setup / adesão', util.moeda(d.setup))}${dado('Entrada', d.entrada ? util.moeda(d.entrada) : '')}${dado('Parcelas', d.parcelas)}
          ${dado('Dia de vencimento', d.diaVencimento)}${dado('Desconto', d.desconto ? `${d.desconto}%` : '')}${dado('Bônus', d.bonus)}
          ${dado('Condição especial', d.condicaoTipo ? `${catalogo.condicoesEspeciais[d.condicaoTipo]} — ${d.condicaoDescricao || ''}` : '')}${dado('Quem aprovou', d.aprovadoPor)}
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
    if (selecionada && !filtros[filtro][1](selecionada)) {
      filtro = ['devolvida', 'suspensa'].includes(selecionada.controle.status) ? selecionada.controle.status
        : selecionada.controle.status === 'em_moderacao' ? 'moderacao' : 'todas';
    }
    // VIP primeiro, depois a mais antiga.
    const lista = todas.filter(filtros[filtro][1]).sort((a, b) =>
      (b.controle.perfil === 'VIP') - (a.controle.perfil === 'VIP') || a.controle.etapaDesde.localeCompare(b.controle.etapaDesde));
    const atual = selecionada || lista[0] || null;

    raiz.innerHTML = `
      <div class="cabecalho"><div><h1>Moderação</h1><p class="sub">VIP primeiro, depois as paradas há mais tempo. Aprovação final sempre humana.</p></div></div>
      <div class="mestre">
        <div>
          <div class="filtros">${Object.entries(filtros).map(([k, [nome, teste]]) => `<button type="button" data-filtro="${k}" class="${k === filtro ? 'ativo' : ''}">${nome} (${todas.filter(teste).length})</button>`).join('')}</div>
          <div class="lista">${lista.map((f) => `
            <a class="item${atual && f.id === atual.id ? ' ativo' : ''}" href="#/moderacao/${esc(f.id)}">
              <div class="linha1"><span>${esc(f.cliente.nome)}</span>${f.controle.perfil === 'VIP' ? '<span class="selo vip">VIP</span>' : ''}</div>
              <div class="linha2">${esc(f.venda.codigo)} · parada há ${util.tempoParado(f.controle.etapaDesde)}</div>
              ${seloRobo(f, resultado(f, todas))}
            </a>`).join('') || '<p class="sub">Nenhuma ficha aqui.</p>'}
          </div>
        </div>
        <div id="detalhe">${atual ? detalhe(atual, resultado(atual, todas)) : '<div class="cartao">Selecione uma ficha.</div>'}</div>
      </div>`;

    raiz.querySelector('.filtros').addEventListener('click', (e) => {
      const botao = e.target.closest('[data-filtro]');
      if (!botao) return;
      filtro = botao.dataset.filtro;
      if (location.hash === '#/moderacao') CPV.app.redesenhar();
      else location.hash = '#/moderacao';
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
        case 'aprovar':
          executar(botao, () => fluxo.aprovar(atual.id, repositorio.todas()), (res) => {
            if (res.erroCadastro) return ['Ficha aprovada, mas o SIFAL falhou. Tente de novo em Entregas.', 'erro'];
            if (res.falhas) return ['Ficha aprovada. Algum aviso falhou: use "Tentar de novo".', 'erro'];
            return ['Ficha aprovada. Cadastro e financeiro criados (simulado).', 'ok'];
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

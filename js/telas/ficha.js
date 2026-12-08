// Tela 1: ficha nova do consultor, com validação na hora.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, formatos, robo, repositorio, fluxo, sessao } = CPV;
  const esc = util.escapar;

  const opcoes = (lista, atual, vazio) =>
    (vazio ? `<option value="">${esc(vazio)}</option>` : '') +
    lista.map(([v, r]) => `<option value="${esc(v)}"${String(v) === String(atual ?? '') ? ' selected' : ''}>${esc(r)}</option>`).join('');

  function campo(nome, rotulo, valor, o = {}) {
    const obrig = o.obrigatorio ? ' <b>*</b>' : '';
    let controle;
    if (o.opcoes) controle = `<select name="${nome}">${opcoes(o.opcoes, valor, o.vazio)}</select>`;
    else if (o.area) controle = `<textarea name="${nome}" rows="2">${esc(valor)}</textarea>`;
    else controle = `<input name="${nome}" type="${o.tipo || 'text'}" value="${esc(valor)}"${o.mascara ? ` data-mascara="${o.mascara}"` : ''}${o.extra || ''}>`;
    return `<label class="campo ${o.classe || ''}" data-campo="${nome}"><span>${esc(rotulo)}${obrig}</span>${controle}<small></small></label>`;
  }

  function nova() {
    return {
      venda: { codigo: '', orcamento: '', consultor: sessao.visao.ler() === 'consultor' ? sessao.consultor.ler() : '', data: new Date().toLocaleDateString('sv-SE') },
      cliente: {}, responsaveis: {}, produtos: [],
      condicoes: { codigo: 'COM SETUP', setup: '', parcelas: 0, desconto: '', condicaoTipo: '', liberacao: 'normal' },
      cid: { customizacao: false }, controle: { perfil: 'Padrão' },
    };
  }

  function blocoProduto(chave, produto, item) {
    const planos = Object.entries(produto.planos).map(([n, p]) => [n, `${n} — ${util.moeda(p.mensalidade)}/mês, setup ${util.moeda(p.setup)}`]);
    const base = `produtos.${chave}`;
    return `<div class="produto${item ? ' marcado' : ''}">
      <label><input type="checkbox" name="${base}.marcado"${item ? ' checked' : ''}> ${esc(produto.nome)}</label>
      <div class="grade"${item ? '' : ' hidden'}>
        ${campo(`${base}.plano`, 'Plano', item?.plano, { opcoes: planos, vazio: 'Escolha…', classe: 'c6' })}
        ${campo(`${base}.usuarios`, 'Usuários', item?.usuarios, { tipo: 'number', classe: 'c3', extra: ' min="1"', obrigatorio: produto.exige.includes('usuarios') })}
        ${campo(`${base}.mensalidade`, 'Mensalidade negociada (R$)', item?.mensalidade, { tipo: 'number', classe: 'c3', extra: ' min="0" step="0.01"' })}
      </div>
    </div>`;
  }

  function html(f, corrigindo) {
    const v = f.venda, c = f.cliente, r = f.responsaveis, d = f.condicoes, s = f.cid;
    const O = true;
    return `
    <div class="cabecalho">
      <div>
        <h1>${corrigindo ? `Corrigir ficha ${esc(v.codigo)}` : 'Ficha nova do consultor'}</h1>
        <p class="sub">${corrigindo ? 'Corrija o que for preciso e envie de novo.' : 'Uma ficha em branco para cada venda.'} Campos com <b>*</b> são obrigatórios e o robô confere enquanto você digita.</p>
      </div>
      <div class="acoes" id="importar">
        <button type="button" class="botao claro" data-acao="buscar-siscon">Copiar dados de uma venda do SISCON (opcional)</button>
      </div>
    </div>
    ${corrigindo && f.controle.motivoDevolucao ? `<div class="caixa erro" style="white-space:pre-line"><b>Motivo da devolução</b>\n${esc(f.controle.motivoDevolucao)}</div>` : ''}
    <div class="colunas">
      <form id="ficha" novalidate autocomplete="off">
        <section class="cartao"><h2>Venda</h2><div class="grade">
          ${campo('venda.codigo', 'Código da venda', v.codigo, { classe: 'c3', obrigatorio: O })}
          ${campo('venda.orcamento', 'Orçamento', v.orcamento, { classe: 'c3', obrigatorio: O })}
          ${campo('venda.consultor', 'Consultor', v.consultor, { classe: 'c3', obrigatorio: O, opcoes: catalogo.consultores.map((x) => [x, x]), vazio: 'Escolha…' })}
          ${campo('venda.data', 'Data', v.data, { classe: 'c3', tipo: 'date', obrigatorio: O })}
        </div></section>

        <section class="cartao"><h2>Cliente</h2><div class="grade">
          ${campo('cliente.nome', 'Nome / razão social', c.nome, { classe: 'c6', obrigatorio: O })}
          ${campo('cliente.fantasia', 'Nome fantasia', c.fantasia, { classe: 'c6' })}
          ${campo('cliente.documento', 'CPF/CNPJ', c.documento, { obrigatorio: O, mascara: 'documento' })}
          ${campo('cliente.email', 'E-mail Master', c.email, { obrigatorio: O, tipo: 'email' })}
          ${campo('cliente.telefone', 'Telefone / WhatsApp', c.telefone, { obrigatorio: O, mascara: 'telefone' })}
          ${campo('cliente.cep', 'CEP', c.cep, { classe: 'c3', obrigatorio: O, mascara: 'cep' })}
          ${campo('cliente.logradouro', 'Endereço', c.logradouro, { classe: 'c6', obrigatorio: O })}
          ${campo('cliente.numero', 'Número', c.numero, { classe: 'c3', obrigatorio: O })}
          ${campo('cliente.complemento', 'Complemento', c.complemento, { classe: 'c3' })}
          ${campo('cliente.bairro', 'Bairro', c.bairro, { classe: 'c3' })}
          ${campo('cliente.cidade', 'Cidade', c.cidade, { classe: 'c4', obrigatorio: O })}
          ${campo('cliente.uf', 'UF', c.uf, { classe: 'c2', obrigatorio: O, extra: ' maxlength="2"' })}
        </div></section>

        <section class="cartao"><h2>Responsáveis</h2><div class="grade">
          ${campo('responsaveis.financeiro', 'Responsável financeiro', r.financeiro, { classe: 'c8', obrigatorio: O })}
          ${campo('responsaveis.nascimento', 'Nascimento', r.nascimento, { tipo: 'date', obrigatorio: O })}
          ${campo('responsaveis.socios', 'Sócios', r.socios, { classe: 'c12', area: true })}
        </div></section>

        <section class="cartao" data-campo="produtos"><h2>Produtos <b style="color:var(--erro)">*</b></h2>
          <p class="sub">Preços de uma tabela fictícia, só para o protótipo.</p>
          ${Object.entries(catalogo.produtos).map(([k, p]) => blocoProduto(k, p, f.produtos.find((i) => i.produto === k))).join('')}
          <small class="selo erro" data-erro-produtos hidden></small>
        </section>

        <section class="cartao"><h2>Condições</h2><div class="grade">
          ${campo('condicoes.codigo', 'Código comercial', d.codigo, { obrigatorio: O, opcoes: Object.keys(catalogo.codigosComerciais).map((x) => [x, x]) })}
          ${campo('condicoes.setup', 'Setup / adesão (R$)', d.setup, { tipo: 'number', obrigatorio: O, extra: ' min="0" step="0.01"' })}
          ${campo('condicoes.entrada', 'Entrada (R$)', d.entrada, { tipo: 'number', extra: ' min="0" step="0.01"' })}
          ${campo('condicoes.parcelas', 'Parcelas após a entrada', d.parcelas, { tipo: 'number', extra: ' min="0" step="1"' })}
          ${campo('condicoes.diaVencimento', 'Dia de vencimento', d.diaVencimento, { tipo: 'number', obrigatorio: O, extra: ' min="1" max="28"' })}
          ${campo('condicoes.desconto', 'Desconto (%)', d.desconto, { tipo: 'number', extra: ' min="0" max="100"' })}
          ${campo('condicoes.bonus', 'Bônus', d.bonus, { classe: 'c12' })}
          ${campo('condicoes.condicaoTipo', 'Condição especial', d.condicaoTipo, { opcoes: Object.entries(catalogo.condicoesEspeciais) })}
          ${campo('condicoes.aprovadoPor', 'Quem aprovou', d.aprovadoPor, { opcoes: catalogo.aprovadores.map((x) => [x, x]), vazio: 'Sem aprovação' })}
          ${campo('condicoes.condicaoDescricao', 'Descrição da condição', d.condicaoDescricao)}
          ${campo('condicoes.liberacao', 'Liberação do sistema', d.liberacao || 'normal', { classe: 'c12', obrigatorio: O, opcoes: Object.entries(catalogo.liberacoes) })}
        </div></section>

        <section class="cartao"><h2>CID — dados para site ou customização</h2>
          <p><label><input type="checkbox" name="cid.customizacao"${s.customizacao ? ' checked' : ''}> Esta venda tem customização</label></p>
          <div class="grade">
          <label class="campo" data-campo="cid.logotipo"><span>Logotipo</span><input type="file" name="cid.arquivo" accept="image/*,.pdf,.svg"><span class="sub" data-logo>${s.logotipo ? `Atual: ${esc(s.logotipo)}` : 'No protótipo só o nome do arquivo é guardado.'}</span><small></small></label>
          ${campo('cid.dominio', 'Domínio', s.dominio)}
          ${campo('cid.hospedagem', 'Hospedagem', s.hospedagem, { opcoes: [['AgenciaLink', 'AgenciaLink'], ['Do cliente', 'Do cliente']], vazio: 'Escolha…' })}
          ${campo('cid.redes', 'Redes sociais', s.redes)}
          ${campo('cid.segmento', 'Segmento', s.segmento)}
          ${campo('cid.modelo', 'Modelo', s.modelo, { opcoes: ['Modelo 1', 'Modelo 2', 'Modelo 3'].map((x) => [x, x]), vazio: 'Escolha…' })}
        </div></section>

        <section class="cartao"><h2>Controle</h2><div class="grade">
          ${campo('controle.perfil', 'Perfil do cliente', f.controle.perfil, { opcoes: [['Padrão', 'Padrão'], ['VIP', 'VIP']] })}
        </div></section>

        <div class="acoes">
          <button type="submit" class="botao">${corrigindo ? 'Reenviar para moderação' : 'Enviar para moderação'}</button>
          <a class="botao claro" href="${sessao.visao.ler() === 'consultor' ? '#/minhas' : '#/moderacao'}">Cancelar</a>
        </div>
      </form>
      <aside class="cartao lateral" id="conferencia"></aside>
    </div>`;
  }

  function lerFormulario(form, logotipoAtual, id) {
    const f = { venda: {}, cliente: {}, responsaveis: {}, produtos: [], condicoes: {}, cid: {}, controle: {} };
    for (const el of form.elements) {
      if (!el.name || el.name.startsWith('produtos.') || el.name === 'cid.arquivo') continue;
      const [grupo, chave] = el.name.split('.');
      f[grupo][chave] = el.type === 'checkbox' ? el.checked : el.value.trim();
    }
    for (const chave of Object.keys(catalogo.produtos)) {
      if (!form.elements[`produtos.${chave}.marcado`].checked) continue;
      const v = (n) => form.elements[`produtos.${chave}.${n}`].value;
      f.produtos.push({ produto: chave, plano: v('plano'), usuarios: v('usuarios'), mensalidade: v('mensalidade') });
    }
    f.cliente.uf = (f.cliente.uf || '').toUpperCase();
    f.cid.logotipo = logotipoAtual;
    if (id) f.id = id;
    return f;
  }

  function montar(raiz, id) {
    const existente = id ? repositorio.obter(id) : null;
    if (id && (!existente || !['devolvida', 'em_moderacao'].includes(existente.controle.status))) {
      raiz.innerHTML = '<div class="caixa alerta">Esta ficha não está disponível para correção. <a href="#/ficha">Abrir ficha nova</a>.</div>';
      return;
    }
    const inicial = existente || nova();
    raiz.innerHTML = html(inicial, Boolean(existente));

    const form = raiz.querySelector('#ficha');
    const painel = raiz.querySelector('#conferencia');
    const tocados = new Set();
    let tentouEnviar = false;
    let logotipo = inicial.cid.logotipo || '';
    let sisconParaDuplicidade = [];
    // O setup acompanha a tabela só enquanto o consultor não digitar outro valor.
    let setupManual = Boolean(existente);

    function conferir() {
      const f = lerFormulario(form, logotipo, id);
      const outras = [...repositorio.todas(), ...sisconParaDuplicidade];
      const achados = robo.analisar(f, outras);

      for (const alvo of form.querySelectorAll('.campo[data-campo]')) {
        const nome = alvo.dataset.campo;
        const mostrar = tentouEnviar || tocados.has(nome) || Boolean(existente);
        const deste = mostrar ? achados.filter((a) => a.campo === nome) : [];
        const grave = deste.find((a) => a.bloqueiaEnvio);
        const principal = grave || deste[0];
        alvo.classList.toggle('invalido', Boolean(grave));
        alvo.classList.toggle('atencao', Boolean(principal) && !grave);
        const small = alvo.querySelector('small');
        small.textContent = principal ? principal.motivo : '';
        small.className = principal && !grave ? 'aviso' : '';
      }
      const semProduto = form.querySelector('[data-erro-produtos]');
      const erroProduto = achados.find((a) => a.campo === 'produtos');
      semProduto.hidden = !(tentouEnviar && erroProduto);
      semProduto.textContent = erroProduto ? erroProduto.motivo : '';

      const bloqueios = achados.filter((a) => a.bloqueiaEnvio);
      const pend = robo.pendencias(achados).filter((a) => !a.bloqueiaEnvio);
      const avisos = achados.filter((a) => a.gravidade === 'aviso');
      const lista = (itens) => `<ul>${itens.map((a) => `<li><b>${esc(a.rotulo)}:</b> ${esc(a.motivo)}</li>`).join('')}</ul>`;
      const total = f.produtos.reduce((s, p) => s + Number(p.mensalidade || 0), 0);

      painel.innerHTML = `<h2>Conferência do robô</h2>
        <p class="sub">Mensalidade total: <b>${util.moeda(total)}</b><br>Setup pela tabela: <b>${util.moeda(catalogo.totalSetupTabela(f.produtos, f.condicoes.codigo))}</b></p>
        ${bloqueios.length ? `<div class="caixa erro"><b>${bloqueios.length} item(ns) impedem o envio</b>${tentouEnviar || existente ? lista(bloqueios) : ''}</div>` : ''}
        ${pend.length ? `<div class="caixa alerta"><b>Vai como pendente (${pend.length})</b>${lista(pend)}</div>` : ''}
        ${avisos.length ? `<div class="caixa alerta"><b>Avisos</b>${lista(avisos)}</div>` : ''}
        ${!bloqueios.length && !pend.length ? '<div class="caixa ok"><b>Pronta para a moderação.</b> A aprovação final é sempre de uma pessoa.</div>' : ''}`;
    }

    function ajustarPrecos(nomeAlterado) {
      const m = nomeAlterado.match(/^produtos\.(\w+)\.(marcado|plano)$/);
      if (m) {
        const [, chave] = m;
        const marcado = form.elements[`produtos.${chave}.marcado`];
        const bloco = marcado.closest('.produto');
        bloco.classList.toggle('marcado', marcado.checked);
        bloco.querySelector('.grade').hidden = !marcado.checked;
        const seletor = form.elements[`produtos.${chave}.plano`];
        const planos = catalogo.produtos[chave].planos;
        if (marcado.checked && !seletor.value && Object.keys(planos).length === 1) seletor.value = Object.keys(planos)[0];
        const plano = planos[seletor.value];
        // Sugere o preço da tabela ao escolher o plano; o consultor pode alterar.
        if (plano) form.elements[`produtos.${chave}.mensalidade`].value = plano.mensalidade;
      }
      if ((m || nomeAlterado === 'condicoes.codigo') && !setupManual) {
        const f = lerFormulario(form, logotipo, id);
        form.elements['condicoes.setup'].value = f.produtos.length ? catalogo.totalSetupTabela(f.produtos, f.condicoes.codigo) : '';
      }
    }

    form.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.mascara) el.value = formatos.mascaras[el.dataset.mascara](el.value);
      if (el.name === 'condicoes.setup') setupManual = el.value !== '';
      conferir();
    });
    form.addEventListener('change', (e) => {
      const el = e.target;
      if (el.name === 'cid.arquivo') {
        logotipo = el.files[0]?.name || logotipo;
        form.querySelector('[data-logo]').textContent = logotipo ? `Atual: ${logotipo}` : '';
        tocados.add('cid.logotipo');
      } else {
        tocados.add(el.name);
        ajustarPrecos(el.name);
      }
      conferir();
    });
    form.addEventListener('focusout', (e) => {
      if (e.target.name && e.target.type !== 'checkbox' && e.target.type !== 'file') {
        tocados.add(e.target.name);
        conferir();
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      tentouEnviar = true;
      conferir();
      try {
        const salva = fluxo.enviarFicha(lerFormulario(form, logotipo, id));
        util.avisar(`Ficha ${salva.venda.codigo} enviada para moderação.`, 'ok');
        location.hash = sessao.visao.ler() === 'consultor' ? '#/minhas' : `#/moderacao/${salva.id}`;
      } catch (erro) {
        util.avisar(erro.message, 'erro');
        const primeiro = form.querySelector('.campo.invalido input, .campo.invalido select, .campo.invalido textarea');
        if (primeiro) primeiro.focus();
      }
    });

    // Preenchimento a partir do SISCON (adaptador).
    const areaImportar = raiz.querySelector('#importar');
    areaImportar.addEventListener('click', async (e) => {
      const botao = e.target.closest('[data-acao="buscar-siscon"]');
      if (!botao) return;
      botao.disabled = true;
      botao.classList.add('carregando');
      try {
        const fichas = await CPV.integracoes.siscon.listarFichas();
        sisconParaDuplicidade = fichas;
        areaImportar.innerHTML = `<select id="escolha-siscon" aria-label="Ficha do SISCON">${opcoes(fichas.map((x) => [x.id, `${x.venda.codigo} — ${x.cliente.nome}`]), '', 'Escolha uma ficha do SISCON…')}</select>`;
      } catch (erro) {
        botao.disabled = false;
        botao.classList.remove('carregando');
        botao.textContent = 'Tentar de novo (SISCON)';
        util.avisar(erro.message, 'erro');
      }
    });
    areaImportar.addEventListener('change', async (e) => {
      if (e.target.id !== 'escolha-siscon' || !e.target.value) return;
      const seletor = e.target;
      seletor.disabled = true;
      try {
        const dados = await CPV.integracoes.siscon.lerFicha({ id: seletor.value });
        for (const grupo of ['venda', 'cliente']) {
          for (const [chave, valor] of Object.entries(dados[grupo])) {
            const el = form.elements[`${grupo}.${chave}`];
            if (el) {
              el.value = valor;
              tocados.add(el.name);
            }
          }
        }
        // A própria ficha de origem não conta como duplicidade.
        sisconParaDuplicidade = sisconParaDuplicidade.filter((x) => x.id !== dados.id);
        util.avisar('Dados do SISCON preenchidos. Complete o restante.', 'ok');
        conferir();
      } catch (erro) {
        seletor.value = '';
        util.avisar(erro.message, 'erro');
      }
      seletor.disabled = false;
    });

    conferir();
  }

  CPV.telas.ficha = { montar };
})(typeof window !== 'undefined' ? window : globalThis);

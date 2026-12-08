// O "robô": regras puras, sem tela e sem integração. Nunca altera a ficha; só aponta.
// Cada achado: { campo, rotulo, regra, motivo, gravidade: 'pendencia' | 'aviso', bloqueiaEnvio }
(function (global) {
  const CPV = global.CPV;
  const { catalogo, formatos, util } = CPV;

  const vazio = (v) => v === undefined || v === null || String(v).trim() === '';

  const obrigatorios = [
    ['venda.codigo', 'Código da venda'],
    ['venda.orcamento', 'Orçamento'],
    ['venda.consultor', 'Consultor'],
    ['venda.data', 'Data da venda'],
    ['cliente.nome', 'Nome / razão social'],
    ['cliente.documento', 'CPF/CNPJ'],
    ['cliente.email', 'E-mail Master'],
    ['cliente.telefone', 'Telefone / WhatsApp'],
    ['cliente.cep', 'CEP'],
    ['cliente.logradouro', 'Endereço'],
    ['cliente.numero', 'Número'],
    ['cliente.cidade', 'Cidade'],
    ['cliente.uf', 'UF'],
    ['responsaveis.financeiro', 'Responsável financeiro'],
    ['responsaveis.nascimento', 'Nascimento do responsável'],
    ['condicoes.codigo', 'Código comercial'],
    ['condicoes.diaVencimento', 'Dia de vencimento'],
    ['condicoes.setup', 'Setup / adesão'],
  ];

  const ler = (objeto, caminho) => caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), objeto);

  function analisar(ficha, outras = []) {
    const achados = [];
    const add = (campo, rotulo, regra, motivo, extra = {}) =>
      achados.push({ campo, rotulo, regra, motivo, gravidade: 'pendencia', bloqueiaEnvio: false, ...extra });
    const bloqueio = { bloqueiaEnvio: true };

    const c = ficha.cliente || {};
    const cond = ficha.condicoes || {};
    const itens = ficha.produtos || [];
    const cid = ficha.cid || {};

    for (const [campo, rotulo] of obrigatorios) {
      if (vazio(ler(ficha, campo))) add(campo, rotulo, 'Campo obrigatório', `${rotulo} não foi preenchido.`, bloqueio);
    }

    // Formatos
    if (!vazio(c.documento) && !formatos.documentoValido(c.documento)) {
      add('cliente.documento', 'CPF/CNPJ', 'Formato de CPF/CNPJ', 'CPF/CNPJ inválido (confira os dígitos).', bloqueio);
    }
    if (!vazio(c.email) && !formatos.emailValido(c.email)) {
      add('cliente.email', 'E-mail Master', 'Formato de e-mail', 'E-mail em formato inválido.', bloqueio);
    }
    if (!vazio(c.telefone) && !formatos.telefoneValido(c.telefone)) {
      add('cliente.telefone', 'Telefone / WhatsApp', 'Formato de telefone', 'Informe DDD e número (10 ou 11 dígitos).', bloqueio);
    }
    if (!vazio(c.cep) && !formatos.cepValido(c.cep)) {
      add('cliente.cep', 'CEP', 'Formato de CEP', 'CEP deve ter 8 dígitos.', bloqueio);
    }
    const dia = Number(cond.diaVencimento);
    if (!vazio(cond.diaVencimento) && !(Number.isInteger(dia) && dia >= 1 && dia <= 28)) {
      add('condicoes.diaVencimento', 'Dia de vencimento', 'Dia de vencimento', 'Use um dia entre 1 e 28.', bloqueio);
    }

    // Produtos
    if (!itens.length) add('produtos', 'Produtos', 'Campo obrigatório', 'Selecione ao menos um produto.', bloqueio);

    const foraDaTabela = [];
    for (const item of itens) {
      const produto = catalogo.produtos[item.produto];
      if (!produto) {
        add('produtos', 'Produtos', 'Produto desconhecido', `Produto "${item.produto}" não está na tabela.`);
        continue;
      }
      const campo = `produtos.${item.produto}`;
      const plano = produto.planos[item.plano];
      if (!plano) add(`${campo}.plano`, `${produto.nome}: plano`, 'Obrigatório por produto', `Escolha o plano do ${produto.nome}.`);
      if (produto.exige.includes('usuarios') && !(Number(item.usuarios) >= 1)) {
        add(`${campo}.usuarios`, `${produto.nome}: usuários`, 'Obrigatório por produto', `${produto.nome} precisa da quantidade de usuários.`);
      }
      if (vazio(item.mensalidade)) {
        add(`${campo}.mensalidade`, `${produto.nome}: mensalidade`, 'Obrigatório por produto', `Informe a mensalidade negociada do ${produto.nome}.`);
      } else if (plano && Math.abs(Number(item.mensalidade) - plano.mensalidade) > 0.005) {
        foraDaTabela.push({
          campo: `${campo}.mensalidade`,
          rotulo: `${produto.nome}: mensalidade`,
          texto: `Mensalidade ${util.moeda(item.mensalidade)}; a tabela vigente diz ${util.moeda(plano.mensalidade)}.`,
        });
      }
    }

    // Setup contra a tabela (só quando todos os produtos têm plano, senão a soma não faz sentido)
    const planosCompletos = itens.length && itens.every((i) => catalogo.produtos[i.produto]?.planos[i.plano]);
    if (planosCompletos && !vazio(cond.setup) && !vazio(cond.codigo)) {
      const tabela = catalogo.totalSetupTabela(itens, cond.codigo);
      if (Math.abs(Number(cond.setup) - tabela) > 0.005) {
        foraDaTabela.push({
          campo: 'condicoes.setup',
          rotulo: 'Setup / adesão',
          texto: `Setup ${util.moeda(cond.setup)}; a tabela vigente (${cond.codigo}) diz ${util.moeda(tabela)}.`,
        });
      }
    }

    // O preço negociado nunca é corrigido. Sem aprovação registrada vira pendência; com aprovação, aviso.
    const aprovado = !vazio(cond.aprovadoPor);
    for (const d of foraDaTabela) {
      add(
        d.campo,
        d.rotulo,
        'Tabela de preços',
        aprovado ? `${d.texto} Aprovado por ${cond.aprovadoPor}; o valor negociado é mantido.` : `${d.texto} Confirme o valor ou registre quem aprovou.`,
        { gravidade: aprovado ? 'aviso' : 'pendencia' }
      );
    }

    // Parcelamento
    if (Number(cond.parcelas) > catalogo.limites.maxParcelas) {
      add('condicoes.parcelas', 'Parcelas', 'Parcelamento máximo', `Permitido no máximo entrada + ${catalogo.limites.maxParcelas} parcelas (informado: entrada + ${cond.parcelas}).`);
    }

    // Condição especial
    const especiais = [];
    if (!vazio(cond.condicaoTipo)) especiais.push(catalogo.condicoesEspeciais[cond.condicaoTipo] || cond.condicaoTipo);
    if (Number(cond.desconto) > 0) especiais.push(`Desconto de ${cond.desconto}%`);
    if (especiais.length && !aprovado) {
      add('condicoes.aprovadoPor', 'Quem aprovou', 'Condição especial sem aprovação', `${especiais.join(' e ')} sem aprovação registrada.`);
    }
    if (!vazio(cond.condicaoTipo) && vazio(cond.condicaoDescricao)) {
      add('condicoes.condicaoDescricao', 'Descrição da condição', 'Condição especial', 'Descreva a condição especial combinada.');
    }

    // CID: site, landing page ou customização
    const precisaCid = cid.customizacao || itens.some((i) => catalogo.produtos[i.produto]?.exige.includes('cid'));
    if (precisaCid) {
      for (const [chave, rotulo] of [['logotipo', 'Logotipo'], ['dominio', 'Domínio'], ['hospedagem', 'Hospedagem'], ['segmento', 'Segmento'], ['modelo', 'Modelo']]) {
        if (vazio(cid[chave])) add(`cid.${chave}`, `CID: ${rotulo}`, 'Dados mínimos do CID', `${rotulo} é necessário para produzir o site ou a customização.`);
      }
    }

    // Duplicidade: só avisa, nunca mescla.
    const doc = formatos.alfanum(c.documento);
    const email = String(c.email || '').trim().toLowerCase();
    for (const outra of outras) {
      if (outra.id === ficha.id) continue;
      const o = outra.cliente || {};
      const codigo = outra.venda?.codigo || outra.id;
      const origem = outra.origem === 'SISCON' ? 'SISCON' : 'Central';
      if (!vazio(ficha.venda?.codigo) && outra.venda?.codigo === ficha.venda.codigo && origem === 'Central') {
        add('venda.codigo', 'Código da venda', 'Possível duplicidade', `Já existe outra ficha com o código ${codigo}.`, { gravidade: 'aviso' });
      } else if (doc && formatos.alfanum(o.documento) === doc) {
        add('cliente.documento', 'CPF/CNPJ', 'Possível duplicidade', `Mesmo CPF/CNPJ na venda ${codigo} (${origem}). Nada é mesclado.`, { gravidade: 'aviso' });
      } else if (email && String(o.email || '').trim().toLowerCase() === email) {
        add('cliente.email', 'E-mail Master', 'Possível duplicidade', `Mesmo e-mail na venda ${codigo} (${origem}). Nada é mesclado.`, { gravidade: 'aviso' });
      }
    }

    return achados;
  }

  const pendencias = (achados) => achados.filter((a) => a.gravidade === 'pendencia');

  function mensagemDevolucao(ficha, achados) {
    const lista = pendencias(achados).map((a) => `• ${a.rotulo}: ${a.motivo}`);
    const corpo = lista.length ? lista.join('\n') : '• (descreva o que precisa ser ajustado)';
    const consultor = ficha.venda.consultor || 'consultor';
    return `Olá, ${consultor}! A ficha ${ficha.venda.codigo || ''} (${ficha.cliente.nome || 'cliente sem nome'}) voltou para ajuste:\n\n${corpo}\n\nCorrija na Central de Pós-Vendas e envie de novo. Obrigada!`;
  }

  CPV.robo = { analisar, pendencias, mensagemDevolucao };
})(typeof window !== 'undefined' ? window : globalThis);

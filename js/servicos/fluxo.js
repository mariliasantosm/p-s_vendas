// Orquestração do processo. É o papel que o motor de automação (n8n) terá na versão real.
// Regras: a decisão é sempre humana; cada passo concluído é salvo na hora, para que
// "tentar de novo" continue de onde parou sem criar nada em dobro.
(function (global) {
  const CPV = global.CPV;
  const { repositorio, catalogo, robo } = CPV;
  const integ = () => CPV.integracoes;
  const MODERADORA = 'Pós-Vendas';
  const emAndamento = new Set();

  const agora = () => new Date().toISOString();

  function carregar(id, ...statusAceitos) {
    const ficha = repositorio.obter(id);
    if (!ficha) throw new Error('Ficha não encontrada.');
    if (statusAceitos.length && !statusAceitos.includes(ficha.controle.status)) {
      throw new Error(`Ação não permitida: a ficha está "${catalogo.status[ficha.controle.status]}".`);
    }
    return ficha;
  }

  // Impede dois cliques (ou duas abas da mesma tela) de rodarem a mesma ação ao mesmo tempo.
  async function exclusivo(id, acao) {
    if (emAndamento.has(id)) throw new Error('Esta ficha já tem uma ação em andamento.');
    emAndamento.add(id);
    try {
      return await acao();
    } finally {
      emAndamento.delete(id);
    }
  }

  // Mensagens e atualizações acessórias: se falharem, ficam na fila da ficha para reenvio.
  async function executarPendentes(ficha) {
    for (const envio of [...ficha.pendentesEnvio]) {
      try {
        await integ()[envio.sistema][envio.metodo](envio.dados);
        ficha.pendentesEnvio = ficha.pendentesEnvio.filter((e) => e !== envio);
        repositorio.registrar(ficha, 'Robô', `${envio.rotulo}: feito.`);
      } catch (erro) {
        envio.erro = erro.message;
        repositorio.registrar(ficha, 'Robô', `${envio.rotulo}: falhou (${erro.message})`);
      }
      repositorio.salvar(ficha);
    }
    return ficha.pendentesEnvio.length;
  }

  function enfileirar(ficha, sistema, metodo, rotulo, dados) {
    // Um novo status no SISCON substitui o anterior que ainda não tinha sido enviado.
    if (metodo === 'alterarStatus') ficha.pendentesEnvio = ficha.pendentesEnvio.filter((e) => e.metodo !== metodo);
    ficha.pendentesEnvio.push({ sistema, metodo, rotulo, dados });
  }

  const statusSiscon = (ficha, status) =>
    enfileirar(ficha, 'siscon', 'alterarStatus', `Status "${status}" no SISCON`, { codigoVenda: ficha.venda.codigo, status });

  function mudarStatus(ficha, status) {
    ficha.controle.status = status;
    ficha.controle.etapaDesde = agora();
  }

  function concluirEtapa(ficha, etapa) {
    ficha.entrega.datas[etapa] = agora();
    ficha.controle.etapaDesde = agora();
    repositorio.registrar(ficha, MODERADORA, `Etapa concluída: ${catalogo.etapas.find((e) => e.id === etapa).nome}.`);
  }

  const proximaEtapa = (ficha) => catalogo.etapas.find((e) => !ficha.entrega.datas[e.id])?.id || null;

  function exigirEtapa(ficha, etapa) {
    if (proximaEtapa(ficha) !== etapa) throw new Error('Esta etapa não é a próxima da venda.');
  }

  // SIFAL recebe só o essencial (lista a confirmar). O complementar fica na Central.
  async function enviarCadastroEFinanceiro(ficha) {
    const c = ficha.cliente;
    const referencia = ficha.venda.codigo;
    if (!ficha.entrega.ids.cadastro) {
      const r = await integ().sifal.criarCadastro({
        nome: c.nome, documento: c.documento, email: c.email, telefone: c.telefone,
        endereco: { cep: c.cep, logradouro: c.logradouro, numero: c.numero, cidade: c.cidade, uf: c.uf }, referencia,
      });
      ficha.entrega.ids.cadastro = r.id;
      repositorio.registrar(ficha, 'Robô', `Cadastro criado no SIFAL (${r.id}).`);
      repositorio.salvar(ficha);
    }
    if (!ficha.entrega.ids.financeiro) {
      const cond = ficha.condicoes;
      const r = await integ().sifal.criarFinanceiro({
        cadastroId: ficha.entrega.ids.cadastro, setup: Number(cond.setup), parcelas: Number(cond.parcelas || 0),
        diaVencimento: Number(cond.diaVencimento), codigoComercial: cond.codigo,
        mensalidade: ficha.produtos.reduce((s, p) => s + Number(p.mensalidade || 0), 0), referencia,
      });
      ficha.entrega.ids.financeiro = r.id;
      repositorio.registrar(ficha, 'Robô', `Financeiro criado no SIFAL (${r.id}).`);
    }
    concluirEtapa(ficha, 'cadastro');
    repositorio.salvar(ficha);
  }

  const aprovar = (id, outras) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao');
    if (robo.pendencias(robo.analisar(ficha, outras)).length) throw new Error('A ficha tem pendências. Devolva ou corrija antes de aprovar.');

    mudarStatus(ficha, 'em_entrega');
    ficha.controle.motivoDevolucao = '';
    concluirEtapa(ficha, 'aprovada');
    statusSiscon(ficha, 'Aprovada no pós-vendas');
    enfileirar(ficha, 'talks', 'enviarMensagem', 'Aviso no Talks', {
      canal: 'pos-vendas', texto: `Ficha ${ficha.venda.codigo} (${ficha.cliente.nome}) aprovada.`,
    });
    enfileirar(ficha, 'mensageria', 'enviar', 'E-mail de boas-vindas', {
      canal: 'email', para: ficha.cliente.email, modelo: 'boas-vindas', dados: { nome: ficha.cliente.nome },
    });
    repositorio.salvar(ficha);

    let erroCadastro = null;
    try {
      await enviarCadastroEFinanceiro(ficha);
    } catch (erro) {
      erroCadastro = erro;
      repositorio.registrar(ficha, 'Robô', `Cadastro/financeiro não concluído: ${erro.message}`);
      repositorio.salvar(ficha);
    }
    const falhas = await executarPendentes(ficha);
    return { erroCadastro, falhas };
  });

  const devolver = (id, mensagem, motivos) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao');
    if (!mensagem.trim()) throw new Error('Escreva a mensagem de devolução.');
    mudarStatus(ficha, 'devolvida');
    ficha.controle.motivoDevolucao = mensagem;
    ficha.controle.motivos = [...(ficha.controle.motivos || []), ...(motivos.length ? motivos : ['Outro motivo'])];
    repositorio.registrar(ficha, MODERADORA, `Devolvida ao consultor: ${motivos.join(', ') || 'outro motivo'}.`);
    statusSiscon(ficha, 'Devolvida ao consultor');
    enfileirar(ficha, 'talks', 'enviarMensagem', 'Mensagem de devolução no Talks', { canal: ficha.venda.consultor, texto: mensagem });
    repositorio.salvar(ficha);
    return { falhas: await executarPendentes(ficha) };
  });

  const suspender = (id, motivo) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao', 'devolvida');
    if (!motivo.trim()) throw new Error('Informe o motivo da suspensão.');
    ficha.controle.statusAnterior = ficha.controle.status;
    mudarStatus(ficha, 'suspensa');
    repositorio.registrar(ficha, MODERADORA, `Suspensa: ${motivo}`);
    statusSiscon(ficha, 'Suspensa');
    repositorio.salvar(ficha);
    return { falhas: await executarPendentes(ficha) };
  });

  const reativar = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'suspensa');
    const destino = ficha.controle.statusAnterior || 'em_moderacao';
    mudarStatus(ficha, destino);
    repositorio.registrar(ficha, MODERADORA, 'Suspensão retirada.');
    statusSiscon(ficha, catalogo.status[destino]);
    repositorio.salvar(ficha);
    return { falhas: await executarPendentes(ficha) };
  });

  const reenviar = (id) => exclusivo(id, async () => ({ falhas: await executarPendentes(carregar(id)) }));

  const repetirCadastro = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'cadastro');
    await enviarCadastroEFinanceiro(ficha);
  });

  const configurarSolucao = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'solucao');
    const r = await integ().sifal.criarSolucao({
      cadastroId: ficha.entrega.ids.cadastro, referencia: ficha.venda.codigo,
      produtos: ficha.produtos.map((p) => ({ nome: catalogo.produtos[p.produto].nome, plano: p.plano, usuarios: p.usuarios })),
    });
    ficha.entrega.ids.solucao = r.id;
    concluirEtapa(ficha, 'solucao');
    repositorio.salvar(ficha);
  });

  const abrirVistoria = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'vistoria');
    if (ficha.entrega.ids.chamado) return;
    const produtos = ficha.produtos.map((p) => catalogo.produtos[p.produto].nome).join(', ');
    const r = await integ().helpdesk.abrirChamado({
      titulo: `Vistoria de Entrega — ${ficha.venda.codigo}`,
      categoria: 'Vistoria de Entrega',
      origem: 'Central de Pós-Vendas',
      prioridade: 'ALTA',
      mensagem: `Favor realizar a vistoria de entrega da venda ${ficha.venda.codigo} (${ficha.cliente.nome}). Produtos: ${produtos}. Cliente ${ficha.controle.perfil}.`,
      referencia: ficha.venda.codigo,
    });
    ficha.entrega.ids.chamado = r.id;
    repositorio.registrar(ficha, 'Robô', `Chamado de Vistoria de Entrega aberto no HelpDesk (${r.id}), prioridade ALTA.`);
    repositorio.salvar(ficha);
  });

  const confirmarVistoria = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'vistoria');
    if (!ficha.entrega.ids.chamado) throw new Error('Abra o chamado de vistoria primeiro.');
    concluirEtapa(ficha, 'vistoria');
    repositorio.salvar(ficha);
  });

  const consultarPagamento = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'pagamento');
    const r = await integ().sifal.lerSituacaoPagamento({ financeiroId: ficha.entrega.ids.financeiro });
    if (r.situacao === 'pago') concluirEtapa(ficha, 'pagamento');
    else repositorio.registrar(ficha, 'Robô', 'Consulta no SIFAL: pagamento ainda em aberto.');
    repositorio.salvar(ficha);
    return r;
  });

  const encerrar = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'encerrada');
    concluirEtapa(ficha, 'encerrada');
    mudarStatus(ficha, 'encerrada');
    statusSiscon(ficha, 'Encerrada');
    repositorio.salvar(ficha);
    return { falhas: await executarPendentes(ficha) };
  });

  // Envio (ou reenvio) da ficha pelo consultor.
  function enviarFicha(dados) {
    const anterior = dados.id ? repositorio.obter(dados.id) : null;
    if (anterior && !['devolvida', 'em_moderacao'].includes(anterior.controle.status)) {
      throw new Error('Esta ficha não pode mais ser alterada pelo consultor.');
    }
    const bloqueios = robo.analisar(dados, []).filter((a) => a.bloqueiaEnvio);
    if (bloqueios.length) throw new Error('Há campos obrigatórios ou formatos a corrigir.');

    const ficha = {
      ...dados,
      id: anterior ? anterior.id : repositorio.novoId(),
      controle: anterior
        ? { ...anterior.controle, perfil: dados.controle.perfil }
        : { perfil: dados.controle.perfil, motivoDevolucao: '', motivos: [], historico: [] },
      entrega: anterior ? anterior.entrega : { datas: {}, ids: {} },
      pendentesEnvio: anterior ? anterior.pendentesEnvio : [],
    };
    mudarStatus(ficha, 'em_moderacao');
    repositorio.registrar(ficha, ficha.venda.consultor, anterior ? 'Ficha corrigida e reenviada.' : 'Ficha enviada para moderação.');
    return repositorio.salvar(ficha);
  }

  // Relatório diário de Pós-Vendas. Na versão real o n8n o enviaria em horário marcado.
  function relatorioDoDia() {
    const todas = repositorio.todas();
    const por = (s) => todas.filter((f) => f.controle.status === s);
    const moderar = por('em_moderacao');
    const comPendencia = moderar.filter((f) => robo.pendencias(robo.analisar(f, todas)).length);
    const entregas = por('em_entrega');
    const paradas = todas
      .filter((f) => f.controle.status !== 'encerrada' && CPV.util.horasDesde(f.controle.etapaDesde) >= catalogo.limites.horasParadoAlerta)
      .sort((a, b) => a.controle.etapaDesde.localeCompare(b.controle.etapaDesde));
    const ranking = Object.entries(todas.reduce((m, f) => ((m[f.venda.consultor] = (m[f.venda.consultor] || 0) + 1), m), {}))
      .sort((a, b) => b[1] - a[1]);

    return [
      `Relatório de Pós-Vendas — ${new Date().toLocaleDateString('pt-BR')}`,
      '',
      `Fichas a moderar: ${moderar.length} (prontas: ${moderar.length - comPendencia.length}, com pendência: ${comPendencia.length})`,
      `Devolvidas: ${por('devolvida').length} · Suspensas: ${por('suspensa').length}`,
      `Em entrega: ${entregas.length} · Encerradas: ${por('encerrada').length}`,
      ...catalogo.etapas.slice(1)
        .map((e) => [e.nome, entregas.filter((f) => proximaEtapa(f) === e.id).length])
        .filter(([, n]) => n)
        .map(([nome, n]) => `  - aguardando ${nome.toLowerCase()}: ${n}`),
      '',
      `Paradas há ${catalogo.limites.horasParadoAlerta / 24} dias ou mais: ${paradas.length}`,
      ...paradas.map((f) => `  - ${f.venda.codigo} ${f.cliente.nome}: ${CPV.util.tempoParado(f.controle.etapaDesde)}`),
      '',
      'Fichas por consultor (todas as fichas da Central):',
      ...ranking.map(([nome, n], i) => `  ${i + 1}. ${nome}: ${n}`),
    ].join('\n');
  }

  CPV.fluxo = {
    relatorioDoDia,
    ocupada: (id) => emAndamento.has(id),
    enviarFicha, aprovar, devolver, suspender, reativar, reenviar, proximaEtapa,
    repetirCadastro, configurarSolucao, abrirVistoria, confirmarVistoria, consultarPagamento, encerrar,
  };
})(typeof window !== 'undefined' ? window : globalThis);

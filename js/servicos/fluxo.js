// Orquestração do processo. É o papel que o motor de automação (n8n) terá na versão real.
// Regras: a decisão é sempre humana; cada passo concluído é salvo na hora, para que
// "tentar de novo" continue de onde parou sem criar nada em dobro.
(function (global) {
  const CPV = global.CPV;
  const { repositorio, catalogo, robo, sessao, util } = CPV;
  const integ = () => CPV.integracoes;
  const emAndamento = new Set();
  const CHAVE_SYNC = 'cpv.sincronizacao';

  const agora = () => new Date().toISOString();
  const analista = () => sessao.analista.ler();

  function carregar(id, ...statusAceitos) {
    const ficha = repositorio.obter(id);
    if (!ficha) throw new Error('Ficha não encontrada.');
    if (statusAceitos.length && !statusAceitos.includes(ficha.controle.status)) {
      throw new Error(`Ação não permitida: a ficha está "${catalogo.status[ficha.controle.status]}".`);
    }
    return ficha;
  }

  // Impede dois cliques de rodarem a mesma ação ao mesmo tempo.
  async function exclusivo(id, acao) {
    if (emAndamento.has(id)) throw new Error('Esta ficha já tem uma ação em andamento.');
    emAndamento.add(id);
    try {
      return await acao();
    } finally {
      emAndamento.delete(id);
    }
  }

  // Ficha assumida por outra pessoa não pode ser decidida.
  function exigirDono(ficha) {
    const dono = ficha.controle.responsavel;
    if (dono && dono !== analista()) throw new Error(`Esta ficha está em análise por ${dono}.`);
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

  // A mensagem nunca leva senha: só avisa que o acesso foi liberado pelo canal seguro.
  const enviarAcesso = (ficha) =>
    enfileirar(ficha, 'mensageria', 'enviar', 'E-mail de liberação do acesso', {
      canal: 'email', para: ficha.cliente.email, modelo: 'acesso-liberado', dados: { nome: ficha.cliente.nome },
    });

  function mudarStatus(ficha, status) {
    ficha.controle.status = status;
    ficha.controle.etapaDesde = agora();
  }

  function concluirEtapa(ficha, etapa, quem) {
    ficha.entrega.datas[etapa] = agora();
    ficha.entrega.por[etapa] = quem;
    ficha.controle.etapaDesde = agora();
    repositorio.registrar(ficha, quem, `Etapa concluída: ${catalogo.etapasDe(ficha).find((e) => e.id === etapa).nome}.`);
  }

  const proximaEtapa = (ficha) => catalogo.etapasDe(ficha).find((e) => !ficha.entrega.datas[e.id])?.id || null;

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
    concluirEtapa(ficha, 'cadastro', 'Robô');
    repositorio.salvar(ficha);
  }

  async function criarSolucao(ficha) {
    const r = await integ().sifal.criarSolucao({
      cadastroId: ficha.entrega.ids.cadastro, referencia: ficha.venda.codigo,
      produtos: ficha.produtos.map((p) => ({ nome: catalogo.produtos[p.produto].nome, plano: p.plano, usuarios: p.usuarios })),
    });
    ficha.entrega.ids.solucao = r.id;
    concluirEtapa(ficha, 'solucao', 'Robô');
    if (!catalogo.aguardaPagamento(ficha)) enviarAcesso(ficha);
    repositorio.salvar(ficha);
  }

  async function abrirChamado(ficha) {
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
  }

  // O que o robô faz sozinho. Para no primeiro erro; o botão da etapa tenta de novo.
  async function seguirAutomatico(ficha) {
    try {
      if (proximaEtapa(ficha) === 'cadastro') await enviarCadastroEFinanceiro(ficha);
      if (proximaEtapa(ficha) === 'solucao') await criarSolucao(ficha);
      if (proximaEtapa(ficha) === 'vistoria' && !ficha.entrega.ids.chamado) await abrirChamado(ficha);
      return null;
    } catch (erro) {
      repositorio.registrar(ficha, 'Robô', `Parou em uma etapa automática: ${erro.message}`);
      repositorio.salvar(ficha);
      return erro;
    }
  }

  const assumir = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao');
    exigirDono(ficha);
    ficha.controle.responsavel = analista();
    repositorio.registrar(ficha, analista(), 'Assumiu a análise.');
    repositorio.salvar(ficha);
  });

  const largar = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao');
    exigirDono(ficha);
    ficha.controle.responsavel = '';
    repositorio.registrar(ficha, analista(), 'Devolveu a ficha para a fila sem decidir.');
    repositorio.salvar(ficha);
  });

  const aprovar = (id, outras) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao');
    exigirDono(ficha);
    if (robo.pendencias(robo.analisar(ficha, outras)).length) throw new Error('A ficha tem pendências. Devolva ou corrija antes de aprovar.');

    mudarStatus(ficha, 'em_entrega');
    ficha.controle.motivoDevolucao = '';
    concluirEtapa(ficha, 'aprovada', analista());
    statusSiscon(ficha, 'Aprovada no pós-vendas');
    enfileirar(ficha, 'talks', 'enviarMensagem', 'Aviso no Talks', {
      canal: 'pos-vendas', texto: `Ficha ${ficha.venda.codigo} (${ficha.cliente.nome}) aprovada.`,
    });
    enfileirar(ficha, 'mensageria', 'enviar', 'E-mail de boas-vindas', {
      canal: 'email', para: ficha.cliente.email, modelo: 'boas-vindas', dados: { nome: ficha.cliente.nome },
    });
    repositorio.salvar(ficha);

    const erroRobo = await seguirAutomatico(ficha);
    const falhas = await executarPendentes(ficha);
    return { erroRobo, falhas };
  });

  const devolver = (id, mensagem, motivos) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao');
    exigirDono(ficha);
    if (!mensagem.trim()) throw new Error('Escreva a mensagem de devolução.');
    mudarStatus(ficha, 'devolvida');
    ficha.controle.responsavel = '';
    ficha.controle.motivoDevolucao = mensagem;
    ficha.controle.motivos = [...(ficha.controle.motivos || []), ...(motivos.length ? motivos : ['Outro motivo'])];
    repositorio.registrar(ficha, analista(), `Devolvida ao consultor: ${motivos.join(', ') || 'outro motivo'}.`);
    statusSiscon(ficha, 'Devolvida ao consultor');
    enfileirar(ficha, 'talks', 'enviarMensagem', 'Mensagem de devolução no Talks', { canal: ficha.venda.consultor, texto: mensagem });
    repositorio.salvar(ficha);
    return { falhas: await executarPendentes(ficha) };
  });

  const suspender = (id, motivo) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_moderacao', 'devolvida');
    exigirDono(ficha);
    if (!motivo.trim()) throw new Error('Informe o motivo da suspensão.');
    ficha.controle.statusAnterior = ficha.controle.status;
    ficha.controle.responsavel = '';
    mudarStatus(ficha, 'suspensa');
    repositorio.registrar(ficha, analista(), `Suspensa: ${motivo}`);
    statusSiscon(ficha, 'Suspensa');
    repositorio.salvar(ficha);
    return { falhas: await executarPendentes(ficha) };
  });

  const reativar = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'suspensa');
    const destino = ficha.controle.statusAnterior || 'em_moderacao';
    mudarStatus(ficha, destino);
    repositorio.registrar(ficha, analista(), 'Suspensão retirada.');
    statusSiscon(ficha, catalogo.status[destino]);
    repositorio.salvar(ficha);
    return { falhas: await executarPendentes(ficha) };
  });

  const reenviar = (id) => exclusivo(id, async () => ({ falhas: await executarPendentes(carregar(id)) }));

  // "Tentar de novo" de uma etapa automática: retoma de onde parou.
  const retomar = (etapa) => (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, etapa);
    const erro = await seguirAutomatico(ficha);
    const falhas = await executarPendentes(ficha);
    if (erro) throw erro;
    return { falhas };
  });
  const repetirCadastro = retomar('cadastro');
  const configurarSolucao = retomar('solucao');
  const abrirVistoria = retomar('vistoria');

  const confirmarVistoria = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'vistoria');
    if (!ficha.entrega.ids.chamado) throw new Error('Abra o chamado de vistoria primeiro.');
    concluirEtapa(ficha, 'vistoria', analista());
    repositorio.salvar(ficha);
  });

  const consultarPagamento = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'pagamento');
    const r = await integ().sifal.lerSituacaoPagamento({ financeiroId: ficha.entrega.ids.financeiro });
    if (r.situacao !== 'pago') {
      repositorio.registrar(ficha, 'Robô', 'Consulta no SIFAL: pagamento ainda em aberto.');
      repositorio.salvar(ficha);
      return r;
    }
    concluirEtapa(ficha, 'pagamento', 'Robô');
    if (catalogo.aguardaPagamento(ficha)) enviarAcesso(ficha);
    repositorio.salvar(ficha);
    await seguirAutomatico(ficha);
    await executarPendentes(ficha);
    return r;
  });

  const encerrar = (id) => exclusivo(id, async () => {
    const ficha = carregar(id, 'em_entrega');
    exigirEtapa(ficha, 'encerrada');
    concluirEtapa(ficha, 'encerrada', analista());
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
        ? { ...anterior.controle, perfil: dados.controle.perfil, responsavel: '' }
        : { perfil: dados.controle.perfil, motivoDevolucao: '', motivos: [], historico: [] },
      entrega: anterior ? anterior.entrega : { datas: {}, ids: {}, por: {} },
      pendentesEnvio: anterior ? anterior.pendentesEnvio : [],
    };
    mudarStatus(ficha, 'em_moderacao');
    repositorio.registrar(ficha, ficha.venda.consultor, anterior ? 'Ficha corrigida e reenviada.' : 'Ficha enviada para moderação.');
    return repositorio.salvar(ficha);
  }

  // ----- Rotina periódica (na versão real: n8n a cada 5 a 10 minutos, ou webhook) -----
  const estadoSincronizacao = () => util.guardar.ler(CHAVE_SYNC) || { ultima: agora(), intervalo: 5, erro: '' };
  const gravarSincronizacao = (mudancas) => util.guardar.gravar(CHAVE_SYNC, { ...estadoSincronizacao(), ...mudancas });

  async function importarDoSiscon() {
    const lista = await integ().siscon.listarFichas();
    let novas = 0;
    const existe = (codigo) => repositorio.todas().some((f) => f.venda.codigo === codigo);
    for (const resumo of lista.filter((s) => s.status === 'Aguardando pós-vendas')) {
      if (existe(resumo.venda.codigo)) continue;
      const d = await integ().siscon.lerFicha({ id: resumo.id });
      if (existe(d.venda.codigo)) continue;
      repositorio.salvar({
        id: `SIS-${d.id}`,
        venda: d.venda, cliente: d.cliente, responsaveis: d.responsaveis || {}, produtos: d.produtos || [],
        condicoes: { liberacao: 'normal', ...d.condicoes }, cid: d.cid || {},
        controle: {
          perfil: d.perfil || 'Padrão', origem: 'SISCON', status: 'em_moderacao', motivoDevolucao: '', motivos: [],
          etapaDesde: agora(), historico: [{ quando: agora(), quem: 'Robô', texto: 'Ficha trazida do SISCON pela rotina.' }],
        },
        entrega: { datas: {}, ids: {}, por: {} },
        pendentesEnvio: [],
      });
      novas++;
    }
    return novas;
  }

  const sincronizar = () => exclusivo('sincronizacao', async () => {
    const resultado = { novas: 0, pagamentos: 0, etapas: 0, erro: '' };
    let siscon = false;
    try {
      resultado.novas = await importarDoSiscon();
      siscon = true;
    } catch (erro) {
      resultado.erro = erro.message;
    }
    for (const { id } of repositorio.todas().filter((f) => f.controle.status === 'em_entrega')) {
      if (emAndamento.has(id)) continue;
      const f = repositorio.obter(id);
      try {
        const etapa = proximaEtapa(f);
        if (etapa === 'pagamento') {
          if ((await consultarPagamento(id)).situacao === 'pago') resultado.pagamentos++;
        } else if (['cadastro', 'solucao'].includes(etapa) || (etapa === 'vistoria' && !f.entrega.ids.chamado)) {
          // Retoma o que ficou parado em uma etapa automática.
          await exclusivo(id, async () => {
            const erro = await seguirAutomatico(f);
            await executarPendentes(f);
            if (erro) throw erro;
          });
          resultado.etapas++;
        }
      } catch (erro) {
        resultado.erro = erro.message;
      }
    }
    // "ultima" só avança quando o SISCON respondeu; "tentativa" conta o ciclo.
    gravarSincronizacao({ tentativa: agora(), erro: resultado.erro, ...(siscon ? { ultima: agora() } : {}) });
    return resultado;
  });

  // Relatório diário de Pós-Vendas. Na versão real o n8n o enviaria em horário marcado.
  function relatorioDoDia() {
    const todas = repositorio.todas();
    const por = (s) => todas.filter((f) => f.controle.status === s);
    const moderar = por('em_moderacao');
    const comPendencia = moderar.filter((f) => robo.pendencias(robo.analisar(f, todas)).length);
    const entregas = por('em_entrega');
    const paradas = todas
      .filter((f) => f.controle.status !== 'encerrada' && util.horasDesde(f.controle.etapaDesde) >= catalogo.limites.horasParadoAlerta)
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
        .map((e) => [catalogo.esperando[e.id], entregas.filter((f) => proximaEtapa(f) === e.id).length])
        .filter(([, n]) => n)
        .map(([nome, n]) => `  - ${nome}: ${n}`),
      '',
      `Paradas há mais de ${catalogo.limites.horasParadoAlerta} h: ${paradas.length}`,
      ...paradas.map((f) => `  - ${f.venda.codigo} ${f.cliente.nome}: ${util.tempoParado(f.controle.etapaDesde)}`),
      '',
      'Fichas por consultor (todas as fichas da Central):',
      ...ranking.map(([nome, n], i) => `  ${i + 1}. ${nome}: ${n}`),
    ].join('\n');
  }

  CPV.fluxo = {
    ocupada: (id) => emAndamento.has(id),
    relatorioDoDia, sincronizar, estadoSincronizacao, gravarSincronizacao,
    enviarFicha, assumir, largar, aprovar, devolver, suspender, reativar, reenviar, proximaEtapa,
    repetirCadastro, configurarSolucao, abrirVistoria, confirmarVistoria, consultarPagamento, encerrar,
  };
})(typeof window !== 'undefined' ? window : globalThis);

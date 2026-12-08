// Dados 100% FICTÍCIOS, um exemplo para cada regra do robô. E-mails em domínio .test.
(function (global) {
  const CPV = global.CPV;
  const { formatos, catalogo } = CPV;

  const haDias = (d) => new Date(Date.now() - d * 864e5).toISOString();
  const cnpj = (base) => formatos.mascaras.documento(base + formatos.dvCNPJ(base));
  const cpf = (base) => formatos.mascaras.documento(base + formatos.dvCPF(base));

  const item = (produto, plano, usuarios = '', mensalidade) => ({
    produto,
    plano,
    usuarios,
    mensalidade: mensalidade ?? catalogo.produtos[produto].planos[plano].mensalidade,
  });

  function ficha(n, nome, extra) {
    const itens = extra.produtos || [item('simp', 'Essencial', 3)];
    const dias = extra.dias ?? 1;
    const codigo = `V-2026-${String(n).padStart(4, '0')}`;
    const email = `contato${n}@cliente-ficticio.test`;
    const cond = {
      codigo: 'COM SETUP', setup: catalogo.totalSetupTabela(itens, 'COM SETUP'), entrada: '', parcelas: 2, diaVencimento: 10,
      desconto: '', bonus: '', condicaoTipo: '', condicaoDescricao: '', aprovadoPor: '', liberacao: 'normal', ...extra.condicoes,
    };
    return {
      id: `F${n}`,
      venda: { codigo, orcamento: `ORC-${7000 + n}`, consultor: catalogo.consultores[n % catalogo.consultores.length], data: haDias(dias + 1).slice(0, 10) },
      cliente: {
        nome, fantasia: nome.split(' ')[0], documento: cnpj(`9900${String(n).padStart(4, '0')}0001`), email,
        telefone: `(11) 90000-${String(n).padStart(4, '0')}`, cep: '01000-000', logradouro: 'Rua Fictícia', numero: String(100 + n),
        complemento: '', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP', ...extra.cliente,
      },
      responsaveis: { financeiro: `Responsável Fictício ${n}`, nascimento: '1985-03-15', socios: 'Sócio Exemplo A; Sócia Exemplo B' },
      produtos: itens,
      condicoes: cond,
      cid: { customizacao: false, logotipo: '', dominio: '', hospedagem: '', redes: '', segmento: '', modelo: '', ...extra.cid },
      controle: {
        perfil: extra.perfil || 'Padrão', status: extra.status || 'em_moderacao', motivoDevolucao: extra.motivo || '',
        motivos: extra.motivos || [], etapaDesde: haDias(dias),
        historico: [{ quando: haDias(dias), quem: 'Sistema (exemplo)', texto: extra.historico || 'Ficha enviada para moderação.' }],
      },
      entrega: { datas: {}, ids: {}, por: {}, ...extra.entrega },
      pendentesEnvio: [],
    };
  }

  const cidCompleto = { logotipo: 'logo-ficticio.png', dominio: 'empresa-ficticia.test', hospedagem: 'AgenciaLink', redes: '@empresa.ficticia', segmento: 'Corretora de seguros', modelo: 'Modelo 2' };

  function fichas() {
    // "ate" = quantas etapas já foram concluídas.
    const emEntrega = (n, nome, ate, dias, extra = {}) => {
      const datas = {};
      const por = {};
      const etapas = catalogo.etapasDe({ condicoes: extra.condicoes || {} });
      etapas.slice(0, ate).forEach((e, i) => {
        datas[e.id] = haDias(dias + (ate - 1 - i) * 0.5);
        por[e.id] = e.tipo === 'auto' ? 'Robô' : catalogo.analistas[0];
      });
      const ids = {};
      if (datas.cadastro) Object.assign(ids, { cadastro: `CAD-SIM-${n}`, financeiro: `FIN-SIM-${n}` });
      if (datas.solucao) ids.solucao = `SOL-SIM-${n}`;
      if (datas.vistoria || etapas[ate]?.id === 'vistoria') ids.chamado = `HD-SIM-${n}`;
      return ficha(n, nome, { ...extra, dias, status: ate >= 6 ? 'encerrada' : 'em_entrega', historico: 'Ficha aprovada na moderação.', entrega: { datas, ids, por } });
    };

    return [
      ficha(1, 'Aurora Corretora Fictícia Ltda', { perfil: 'VIP', dias: 0.2, produtos: [item('simp', 'Profissional', 8), item('crm', 'Pro', 8)] }),
      ficha(2, 'Boreal Seguros Exemplo ME', { dias: 3, cliente: { documento: '12.345.678/0001-00', email: 'financeiro@boreal', telefone: '(11) 1234' } }),
      ficha(3, 'Cometa Consultoria de Mentira', { dias: 2.5, produtos: [item('chatcor', 'Plus', 5, 150)] }),
      ficha(4, 'Delta Benefícios Imaginários', { dias: 1, condicoes: { parcelas: 8 } }),
      ficha(5, 'Estrela Saúde Fictícia', { dias: 4, condicoes: { condicaoTipo: 'anistia', condicaoDescricao: 'Anistia de 2 mensalidades antigas (exemplo).' } }),
      ficha(6, 'Farol Planos Exemplo', { dias: 0.5, produtos: [item('site', 'Institucional'), item('simp', 'Essencial', '')], cid: { dominio: 'farol-exemplo.test' } }),
      ficha(7, 'Girassol Seguros Teste', { dias: 0.1, cliente: { email: 'contato10@cliente-ficticio.test' } }),
      ficha(8, 'Horizonte Vida Fictícia', {
        dias: 5, status: 'devolvida', motivo: 'Faltam os dados do CID para o site.', motivos: ['Dados mínimos do CID'],
        historico: 'Devolvida: faltam os dados do CID.', produtos: [item('landing', 'Única')],
      }),
      ficha(9, 'Ipê Corretora Simulada', { dias: 6, status: 'suspensa', historico: 'Suspensa: cliente pediu para aguardar.' }),
      emEntrega(10, 'Jatobá Seguros Fictícios', 2, 3, { produtos: [item('sivcor', 'Padrão', 4)] }),
      emEntrega(11, 'Lírio Assessoria Exemplo', 3, 1, { perfil: 'VIP', produtos: [item('site', 'Completo'), item('cardcor', 'Único')], cid: cidCompleto }),
      emEntrega(12, 'Manacá Corretagem Teste', 4, 4, { cliente: { documento: cpf('111222333') } }),
      emEntrega(13, 'Nimbus Proteção Imaginária', 6, 2),
      emEntrega(14, 'Oliva Consultoria Fictícia', 3, 0.3, { condicoes: { liberacao: 'aguardar' }, produtos: [item('chatcor', 'Padrão', 2)] }),
      emEntrega(15, 'Pitanga Seguros de Teste', 6, 0.01, { produtos: [item('cardcor', 'Único')] }),
    ];
  }

  // O que o SISCON simulado "já tem". A primeira serve para testar o preenchimento automático.
  function fichasSiscon() {
    return [
      {
        id: 'SC-501', origem: 'SISCON', status: 'Em negociação',
        venda: { codigo: 'V-2026-0501', orcamento: 'ORC-7501', consultor: catalogo.consultores[0], data: haDias(1).slice(0, 10) },
        cliente: {
          nome: 'Orquídea Seguros Fictícios Ltda', fantasia: 'Orquídea', documento: cnpj('990005010001'), email: 'master@orquidea.test',
          telefone: '(21) 90000-0501', cep: '20000-000', logradouro: 'Avenida Exemplo', numero: '501', bairro: 'Centro', cidade: 'Rio de Janeiro', uf: 'RJ',
        },
      },
      {
        id: 'SC-502', origem: 'SISCON', status: 'Em negociação',
        venda: { codigo: 'V-2026-0502', orcamento: 'ORC-7502', consultor: catalogo.consultores[1], data: haDias(2).slice(0, 10) },
        cliente: {
          nome: 'Pau-Brasil Benefícios de Teste', fantasia: 'Pau-Brasil', documento: cnpj('990005020001'), email: 'master@paubrasil.test',
          telefone: '(31) 90000-0502', cep: '30000-000', logradouro: 'Rua Modelo', numero: '502', bairro: 'Savassi', cidade: 'Belo Horizonte', uf: 'MG',
        },
      },
    ];
  }

  // Vendas que "chegam" ao SISCON durante a demonstração, uma a cada consulta.
  function chegadasSiscon() {
    const venda = (n, nome, produtos, condicoes = {}) => {
      const f = ficha(n, nome, { produtos, condicoes });
      return {
        id: `SC-${n}`, origem: 'SISCON', status: 'Aguardando pós-vendas',
        venda: { ...f.venda, data: haDias(0).slice(0, 10) }, cliente: f.cliente, responsaveis: f.responsaveis,
        produtos: f.produtos, condicoes: f.condicoes, cid: f.cid, perfil: 'Padrão',
      };
    };
    return [
      venda(601, 'Quaresmeira Seguros Fictícios', [item('simp', 'Profissional', 4)]),
      venda(602, 'Resedá Benefícios de Teste', [item('sivcor', 'Padrão', 2)], { parcelas: 6 }),
      venda(603, 'Sibipiruna Corretora Exemplo', [item('landing', 'Única')]),
      venda(604, 'Tipuana Proteção Imaginária', [item('crm', 'Start', 3)]),
    ];
  }

  function chamadosHelpDesk() {
    return [
      { id: 'HD-SIM-12', titulo: 'Vistoria de Entrega — V-2026-0012', categoria: 'Vistoria de Entrega', origem: 'Central de Pós-Vendas', prioridade: 'ALTA', status: 'Aberto', atualizadoEm: haDias(4) },
      { id: 'HD-SIM-90', titulo: 'Vistoria de Entrega — venda antiga (exemplo)', categoria: 'Vistoria de Entrega', origem: 'Central de Pós-Vendas', prioridade: 'ALTA', status: 'Aguardando cliente', atualizadoEm: haDias(8) },
    ];
  }

  CPV.exemplos = { fichas, fichasSiscon, chegadasSiscon, chamadosHelpDesk };
})(typeof window !== 'undefined' ? window : globalThis);

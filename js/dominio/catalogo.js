// Configuração de negócio. TUDO AQUI É PROVISÓRIO E FICTÍCIO: preços, planos, códigos e
// campos obrigatórios precisam ser confirmados (ver docs/ANOTACOES.md).
(function (global) {
  const CPV = global.CPV;

  // exige: 'usuarios' e/ou 'cid' (dados mínimos para site).
  const produtos = {
    simp: { nome: 'SIMP', exige: ['usuarios'], planos: { Essencial: { setup: 300, mensalidade: 149 }, Profissional: { setup: 500, mensalidade: 249 } } },
    crm: { nome: 'B2COR CRM', exige: ['usuarios'], planos: { Start: { setup: 400, mensalidade: 199 }, Pro: { setup: 600, mensalidade: 349 } } },
    cardcor: { nome: 'CardCOR', exige: [], planos: { Único: { setup: 100, mensalidade: 39 } } },
    sivcor: { nome: 'SIVCOR', exige: ['usuarios'], planos: { Padrão: { setup: 350, mensalidade: 179 } } },
    chatcor: { nome: 'ChatCOR', exige: ['usuarios'], planos: { Padrão: { setup: 200, mensalidade: 129 }, Plus: { setup: 300, mensalidade: 219 } } },
    site: { nome: 'SITE', exige: ['cid'], planos: { Institucional: { setup: 900, mensalidade: 99 }, Completo: { setup: 1500, mensalidade: 159 } } },
    landing: { nome: 'Landing Page', exige: ['cid'], planos: { Única: { setup: 450, mensalidade: 59 } } },
  };

  // PPU-FLEX: suposição de que é a venda sem setup. Confirmar o significado de cada código.
  const codigosComerciais = {
    'COM SETUP': { cobraSetup: true },
    'PPU-FLEX': { cobraSetup: false },
  };

  const condicoesEspeciais = { '': 'Nenhuma', anistia: 'Anistia', fidelidade: 'Fidelidade', desconto: 'Desconto fora da tabela' };

  const aprovadores = ['Diretoria', 'Gerência Comercial'];
  const consultores = ['Ana (fictícia)', 'Bruno (fictício)', 'Carla (fictícia)', 'Diego (fictício)', 'Elisa (fictícia)', 'Fábio (fictício)'];

  const analistas = ['Analista 1 (fictícia)', 'Analista 2 (fictício)'];

  const liberacoes = { normal: 'Liberar normalmente', aguardar: 'Aguardar pagamento' };

  const limites = { maxParcelas: 4, horasParadoAlerta: 24 };

  const status = {
    em_moderacao: 'Em moderação',
    devolvida: 'Devolvida ao consultor',
    suspensa: 'Suspensa',
    em_entrega: 'Em entrega',
    encerrada: 'Encerrada',
  };

  // Ordem do fluxo normal. "tipo": quem conclui a etapa; "sistema": onde ela acontece.
  const etapas = [
    { id: 'aprovada', tipo: 'manual', nome: 'Ficha aprovada', sistema: 'Central' },
    { id: 'cadastro', tipo: 'auto', nome: 'Cadastro e financeiro criados', sistema: 'SIFAL' },
    { id: 'solucao', tipo: 'auto', nome: 'Solução configurada e acesso enviado', sistema: 'SIFAL e e-mail' },
    { id: 'vistoria', tipo: 'manual', nome: 'Vistoria de Entrega aberta e concluída', sistema: 'HelpDesk (chamado aberto pelo robô)' },
    { id: 'pagamento', tipo: 'auto', nome: 'Pagamento confirmado', sistema: 'SIFAL' },
    { id: 'encerrada', tipo: 'manual', nome: 'Ficha encerrada', sistema: 'Central e SISCON' },
  ];

  // Como chamar uma venda que está parada ANTES de concluir a etapa.
  const esperando = {
    cadastro: 'Aguardando cadastro no SIFAL', solucao: 'Aguardando configurar a solução',
    vistoria: 'Aguardando a vistoria', pagamento: 'Aguardando pagamento', encerrada: 'Falta encerrar',
  };

  const aguardaPagamento = (ficha) => ficha.condicoes?.liberacao === 'aguardar';

  // "Aguardar pagamento": a solução fica pronta, mas o acesso e a vistoria vêm depois do pagamento.
  function etapasDe(ficha) {
    if (!aguardaPagamento(ficha)) return etapas;
    const por = Object.fromEntries(etapas.map((e) => [e.id, e]));
    return [
      por.aprovada, por.cadastro,
      { ...por.solucao, nome: 'Solução configurada (acesso retido)', sistema: 'SIFAL' },
      { ...por.pagamento, nome: 'Pagamento confirmado e acesso enviado', sistema: 'SIFAL e e-mail' },
      por.vistoria, por.encerrada,
    ];
  }

  const totalSetupTabela = (itens, codigo) => {
    if (codigosComerciais[codigo] && !codigosComerciais[codigo].cobraSetup) return 0;
    return itens.reduce((soma, i) => soma + (produtos[i.produto]?.planos[i.plano]?.setup || 0), 0);
  };

  CPV.catalogo = { produtos, codigosComerciais, condicoesEspeciais, aprovadores, consultores, analistas, liberacoes, limites, status, etapas, esperando, etapasDe, aguardaPagamento, totalSetupTabela };
})(typeof window !== 'undefined' ? window : globalThis);

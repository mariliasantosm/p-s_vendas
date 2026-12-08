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
  const consultores = ['Consultora Ana (fictícia)', 'Consultor Bruno (fictício)', 'Consultora Carla (fictícia)'];

  const limites = { maxParcelas: 4, horasParadoAlerta: 48 };

  const status = {
    em_moderacao: 'Em moderação',
    devolvida: 'Devolvida ao consultor',
    suspensa: 'Suspensa',
    em_entrega: 'Em entrega',
    encerrada: 'Encerrada',
  };

  const etapas = [
    { id: 'aprovada', nome: 'Ficha aprovada' },
    { id: 'cadastro', nome: 'Cadastro e financeiro' },
    { id: 'solucao', nome: 'Solução configurada' },
    { id: 'vistoria', nome: 'Vistoria de entrega' },
    { id: 'pagamento', nome: 'Pagamento confirmado' },
    { id: 'encerrada', nome: 'Encerrada' },
  ];

  const totalSetupTabela = (itens, codigo) => {
    if (codigosComerciais[codigo] && !codigosComerciais[codigo].cobraSetup) return 0;
    return itens.reduce((soma, i) => soma + (produtos[i.produto]?.planos[i.plano]?.setup || 0), 0);
  };

  CPV.catalogo = { produtos, codigosComerciais, condicoesEspeciais, aprovadores, consultores, limites, status, etapas, totalSetupTabela };
})(typeof window !== 'undefined' ? window : globalThis);

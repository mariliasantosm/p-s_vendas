// CONTRATO dos adaptadores. As telas e o fluxo só usam CPV.integracoes.<sistema>.<método>().
// Toda implementação (simulada ou real) precisa ter exatamente estes métodos, todos assíncronos.
//
// helpdesk.abrirChamado({ titulo, categoria, origem, prioridade, mensagem, referencia }) -> { id, status }
// helpdesk.listarChamados({ status? }) -> [{ id, titulo, categoria, origem, prioridade, status, atualizadoEm }]
// sifal.criarCadastro({ nome, documento, email, telefone, endereco, referencia }) -> { id }
// sifal.criarSolucao({ cadastroId, produtos: [{ nome, plano, usuarios }], referencia }) -> { id }
// sifal.criarFinanceiro({ cadastroId, setup, parcelas, diaVencimento, mensalidade, codigoComercial, referencia }) -> { id }
// sifal.lerSituacaoPagamento({ financeiroId }) -> { situacao: 'pago' | 'em_aberto', consultadoEm }
// siscon.listarFichas() -> [{ id, status, venda, cliente }]
// siscon.lerFicha({ id }) -> { id, status, venda, cliente, responsaveis?, produtos?, condicoes?, cid?, perfil? }
// siscon.alterarStatus({ codigoVenda, status }) -> { ok, encontrada }
// talks.enviarMensagem({ canal, texto }) -> { id }
// mensageria.enviar({ canal: 'email' | 'whatsapp', para, modelo, dados }) -> { id }
//
// "referencia" é o código da venda: a implementação real deve usá-lo para não criar em dobro.
(function (global) {
  const CPV = global.CPV;

  const contratos = {
    helpdesk: ['abrirChamado', 'listarChamados'],
    sifal: ['criarCadastro', 'criarSolucao', 'criarFinanceiro', 'lerSituacaoPagamento'],
    siscon: ['listarFichas', 'lerFicha', 'alterarStatus'],
    talks: ['enviarMensagem'],
    mensageria: ['enviar'],
  };

  const nomes = { helpdesk: 'HelpDesk', sifal: 'SIFAL', siscon: 'SISCON', talks: 'Talks', mensageria: 'Mensageria' };

  class ErroIntegracao extends Error {
    constructor(sistema, metodo, mensagem) {
      super(`${nomes[sistema] || sistema}: ${mensagem}`);
      this.name = 'ErroIntegracao';
      this.sistema = sistema;
      this.metodo = metodo;
    }
  }

  const implementacoes = { simulado: {}, real: {} };
  const registro = [];

  // Monta CPV.integracoes a partir da escolha por sistema, conferindo o contrato e registrando chamadas.
  function montar(escolha) {
    const integracoes = {};
    for (const [sistema, metodos] of Object.entries(contratos)) {
      const modo = escolha[sistema];
      const impl = implementacoes[modo]?.[sistema];
      if (!impl) throw new Error(`Sem implementação "${modo}" para ${sistema}.`);
      integracoes[sistema] = {};
      for (const metodo of metodos) {
        if (typeof impl[metodo] !== 'function') throw new Error(`${sistema} (${modo}) não implementa ${metodo}().`);
        integracoes[sistema][metodo] = async (dados = {}) => {
          const linha = { quando: new Date().toISOString(), sistema: nomes[sistema], metodo, modo, ok: null, detalhe: '' };
          registro.unshift(linha);
          registro.length = Math.min(registro.length, 60);
          try {
            const resposta = await impl[metodo](dados);
            linha.ok = true;
            return resposta;
          } catch (erro) {
            linha.ok = false;
            linha.detalhe = erro.message;
            throw erro;
          }
        };
      }
    }
    return integracoes;
  }

  Object.assign(CPV.adaptadores, { contratos, nomes, ErroIntegracao, implementacoes, montar, registro });
})(typeof window !== 'undefined' ? window : globalThis);

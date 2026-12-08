// Implementações SIMULADAS: dados de mentira, com atraso e falhas ocasionais. Nada sai do navegador.
(function (global) {
  const CPV = global.CPV;
  const { guardar, copiar } = CPV.util;
  const { ErroIntegracao, implementacoes } = CPV.adaptadores;
  const CHAVE = 'cpv.simulado.v2';

  const ajustes = { atrasoMin: 250, atrasoMax: 800, chanceFalha: 0.08 };

  function base() {
    return guardar.ler(CHAVE) || {
      seq: 100,
      chamados: CPV.exemplos.chamadosHelpDesk(),
      siscon: CPV.exemplos.fichasSiscon(),
      chegadas: CPV.exemplos.chegadasSiscon(),
      porReferencia: {},
      consultasPagamento: {},
      mensagens: [],
    };
  }

  const reiniciar = () => guardar.apagar(CHAVE);

  // A falha é sorteada ANTES de gravar, como se o sistema externo não tivesse recebido o pedido.
  function simular(sistema, metodo, acao) {
    return new Promise((resolver, rejeitar) => {
      const atraso = ajustes.atrasoMin + Math.random() * (ajustes.atrasoMax - ajustes.atrasoMin);
      setTimeout(() => {
        if (Math.random() < ajustes.chanceFalha) {
          rejeitar(new ErroIntegracao(sistema, metodo, 'falha simulada (sistema fora do ar). Tente de novo.'));
          return;
        }
        const dados = base();
        try {
          const resposta = acao(dados);
          guardar.gravar(CHAVE, dados);
          resolver(copiar(resposta));
        } catch (erro) {
          rejeitar(erro);
        }
      }, atraso);
    });
  }

  // Mesmo tipo + mesma referência devolve o mesmo registro (não duplica ao tentar de novo).
  function criarUnico(d, prefixo, referencia) {
    const chave = `${prefixo}:${referencia}`;
    if (!d.porReferencia[chave]) d.porReferencia[chave] = `${prefixo}-SIM-${++d.seq}`;
    return d.porReferencia[chave];
  }

  implementacoes.simulado.helpdesk = {
    abrirChamado: (p) => simular('helpdesk', 'abrirChamado', (d) => {
      const id = criarUnico(d, 'HD', p.referencia);
      if (!d.chamados.some((c) => c.id === id)) {
        d.chamados.push({ ...p, id, status: 'Aberto', atualizadoEm: new Date().toISOString() });
      }
      return { id, status: 'Aberto' };
    }),
    listarChamados: ({ status } = {}) => simular('helpdesk', 'listarChamados', (d) => d.chamados.filter((c) => !status || c.status === status)),
  };

  implementacoes.simulado.sifal = {
    criarCadastro: (p) => simular('sifal', 'criarCadastro', (d) => ({ id: criarUnico(d, 'CAD', p.referencia) })),
    criarSolucao: (p) => simular('sifal', 'criarSolucao', (d) => ({ id: criarUnico(d, 'SOL', p.referencia) })),
    criarFinanceiro: (p) => simular('sifal', 'criarFinanceiro', (d) => ({ id: criarUnico(d, 'FIN', p.referencia) })),
    // Na 1ª consulta o pagamento está em aberto; da 2ª em diante, pago.
    lerSituacaoPagamento: ({ financeiroId }) => simular('sifal', 'lerSituacaoPagamento', (d) => {
      const vezes = (d.consultasPagamento[financeiroId] = (d.consultasPagamento[financeiroId] || 0) + 1);
      return { situacao: vezes > 1 ? 'pago' : 'em_aberto', consultadoEm: new Date().toISOString() };
    }),
  };

  implementacoes.simulado.siscon = {
    listarFichas: () => simular('siscon', 'listarFichas', (d) => {
      if (d.chegadas.length) d.siscon.push(d.chegadas.shift()); // simula uma venda nova
      return d.siscon;
    }),
    lerFicha: ({ id }) => simular('siscon', 'lerFicha', (d) => {
      const ficha = d.siscon.find((f) => f.id === id);
      if (!ficha) throw new ErroIntegracao('siscon', 'lerFicha', `ficha ${id} não encontrada.`);
      return ficha;
    }),
    alterarStatus: ({ codigoVenda, status }) => simular('siscon', 'alterarStatus', (d) => {
      const ficha = d.siscon.find((f) => f.venda.codigo === codigoVenda);
      if (ficha) ficha.status = status;
      return { ok: true, encontrada: Boolean(ficha) };
    }),
  };

  implementacoes.simulado.talks = {
    enviarMensagem: (p) => simular('talks', 'enviarMensagem', (d) => {
      const id = `TLK-SIM-${++d.seq}`;
      d.mensagens.push({ id, sistema: 'Talks', ...p });
      return { id };
    }),
  };

  implementacoes.simulado.mensageria = {
    enviar: (p) => simular('mensageria', 'enviar', (d) => {
      const id = `MSG-SIM-${++d.seq}`;
      d.mensagens.push({ id, sistema: 'Mensageria', ...p });
      return { id };
    }),
  };

  CPV.adaptadores.simulacao = { ajustes, reiniciar };
})(typeof window !== 'undefined' ? window : globalThis);

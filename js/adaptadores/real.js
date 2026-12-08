// ESQUELETO das implementações REAIS — TODAS PENDENTES. Não há endereço nem credencial aqui.
// Quando houver API: as chamadas devem passar pelo motor de automação (n8n) ou por um servidor
// da Central. Chaves e senhas NUNCA podem ficar neste código, que roda no navegador.
(function (global) {
  const CPV = global.CPV;
  const { contratos, ErroIntegracao, implementacoes } = CPV.adaptadores;

  const pendencias = {
    helpdesk: 'PENDENTE: já existe API de abertura de chamados (e a ferramenta do Lucas). Falta obter a documentação e confirmar a listagem.',
    sifal: 'PENDENTE: não se sabe se há API. Depende do Everton (TI).',
    siscon: 'PENDENTE: não se sabe se há API. Depende do Everton (TI).',
    talks: 'PENDENTE: não se sabe se há API, webhook ou bot. Depende do Everton (TI).',
    mensageria: 'PENDENTE: canal de e-mail/WhatsApp ainda não definido.',
  };

  for (const [sistema, metodos] of Object.entries(contratos)) {
    implementacoes.real[sistema] = {};
    for (const metodo of metodos) {
      // Substituir método a método, mantendo o formato de entrada e saída descrito em contrato.js.
      implementacoes.real[sistema][metodo] = async () => {
        throw new ErroIntegracao(sistema, metodo, pendencias[sistema]);
      };
    }
  }

  CPV.adaptadores.pendencias = pendencias;
})(typeof window !== 'undefined' ? window : globalThis);

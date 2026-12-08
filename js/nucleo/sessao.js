// Quem está usando. No protótipo é escolhido no topo; na versão real vem do login.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo } = CPV;

  function escolha(chave, opcoes) {
    return {
      ler() {
        const salvo = util.guardar.ler(chave);
        return opcoes.includes(salvo) ? salvo : opcoes[0];
      },
      gravar(v) { util.guardar.gravar(chave, v); },
    };
  }

  CPV.sessao = {
    visao: escolha('cpv.visao', ['posvendas', 'consultor']),
    consultor: escolha('cpv.consultor', catalogo.consultores),
    analista: escolha('cpv.analista', catalogo.analistas),
  };
})(typeof window !== 'undefined' ? window : globalThis);

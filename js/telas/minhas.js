// Área do consultor: cada um acompanha as próprias fichas.
// No protótipo escolhe-se o nome; na versão real o login define quem é.
(function (global) {
  const CPV = global.CPV;
  const { util, catalogo, repositorio, fluxo, sessao } = CPV;
  const esc = util.escapar;

  const situacao = (f) => {
    const st = f.controle.status;
    if (st === 'em_entrega') return `Em entrega · ${catalogo.esperando[fluxo.proximaEtapa(f)]}`;
    return catalogo.status[st];
  };
  const cor = { em_moderacao: 'info', devolvida: 'erro', suspensa: 'alerta', em_entrega: 'info', encerrada: 'ok' };
  const atualizadaEm = (f) => f.controle.historico.at(-1)?.quando;

  function montar(raiz) {
    const consultor = sessao.consultor.ler();
    const minhas = repositorio.todas()
      .filter((f) => f.venda.consultor === consultor)
      .sort((a, b) => (b.controle.status === 'devolvida') - (a.controle.status === 'devolvida') || b.venda.data.localeCompare(a.venda.data));
    const devolvidas = minhas.filter((f) => f.controle.status === 'devolvida').length;

    raiz.innerHTML = `
      <div class="cabecalho">
        <div><h1>Minhas fichas</h1><p class="sub">Só as de ${esc(consultor)}. No sistema real o login define quem é.</p></div>
        <a class="botao" href="#/ficha">+ Nova ficha</a>
      </div>
      ${devolvidas ? `<div class="caixa erro"><b>${devolvidas} ficha(s) devolvida(s) esperando a sua correção.</b></div>` : ''}
      <section class="cartao tabela"><table>
        <thead><tr><th>Código</th><th>Cliente</th><th>Status</th><th>Última atualização</th><th></th></tr></thead>
        <tbody>${minhas.map((f) => `<tr>
          <td>${esc(f.venda.codigo)}</td>
          <td>${esc(f.cliente.nome)}${f.controle.status === 'devolvida' ? `<div class="sub" style="white-space:pre-line">${esc(f.controle.motivoDevolucao)}</div>` : ''}</td>
          <td><span class="selo ${cor[f.controle.status]}">${esc(situacao(f))}</span></td>
          <td>${util.dataHora(atualizadaEm(f))}</td>
          <td>${f.controle.status === 'devolvida' ? `<a class="botao pequeno" href="#/ficha/${esc(f.id)}">Abrir e corrigir</a>` : ['em_entrega', 'encerrada'].includes(f.controle.status) ? `<a href="#/entregas/${esc(f.id)}">Acompanhar</a>` : f.controle.status === 'em_moderacao' ? `<a href="#/ficha/${esc(f.id)}">Editar</a>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="5">Nenhuma ficha ainda.</td></tr>'}</tbody>
      </table></section>`;

  }

  CPV.telas.minhas = { montar };
})(typeof window !== 'undefined' ? window : globalThis);

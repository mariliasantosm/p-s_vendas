// ÚNICO lugar que escolhe entre simulado e real. Troque sistema por sistema quando a API existir.
(function (global) {
  const CPV = global.CPV;

  CPV.integracoes = CPV.adaptadores.montar({
    helpdesk: 'simulado',
    sifal: 'simulado',
    siscon: 'simulado',
    talks: 'simulado',
    mensageria: 'simulado',
  });
})(typeof window !== 'undefined' ? window : globalThis);

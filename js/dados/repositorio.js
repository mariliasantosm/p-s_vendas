// Banco da própria Central (onde ficam os dados complementares). No MVP é o localStorage.
(function (global) {
  const CPV = global.CPV;
  const { guardar, copiar } = CPV.util;
  const CHAVE = 'cpv.fichas.v3';

  function todas() {
    let lista = guardar.ler(CHAVE);
    if (!lista) {
      lista = CPV.exemplos.fichas();
      guardar.gravar(CHAVE, lista);
    }
    return lista;
  }

  const obter = (id) => todas().find((f) => f.id === id) || null;

  function salvar(ficha) {
    const lista = todas();
    const i = lista.findIndex((f) => f.id === ficha.id);
    if (i >= 0) lista[i] = copiar(ficha);
    else lista.push(copiar(ficha));
    guardar.gravar(CHAVE, lista);
    return ficha;
  }

  function registrar(ficha, quem, texto) {
    ficha.controle.historico.push({ quando: new Date().toISOString(), quem, texto });
  }

  const novoId = () => `F${Date.now().toString(36)}`;

  const reiniciar = () => guardar.apagar(CHAVE);

  CPV.repositorio = { todas, obter, salvar, registrar, novoId, reiniciar };
})(typeof window !== 'undefined' ? window : globalThis);

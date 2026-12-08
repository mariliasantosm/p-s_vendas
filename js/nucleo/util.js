// Namespace único da aplicação e utilitários pequenos.
(function (global) {
  const CPV = (global.CPV = global.CPV || { telas: {}, adaptadores: {} });

  const escapar = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const copiar = (v) => JSON.parse(JSON.stringify(v));

  // localStorage com reserva em memória (modo anônimo, testes no Node, bloqueio em file://).
  const memoria = {};
  const guardar = {
    ler(chave) {
      try {
        const bruto = global.localStorage.getItem(chave);
        if (bruto !== null) return JSON.parse(bruto);
      } catch (e) { /* usa a memória */ }
      return chave in memoria ? copiar(memoria[chave]) : null;
    },
    gravar(chave, valor) {
      memoria[chave] = copiar(valor);
      try { global.localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* fica só na memória */ }
    },
    apagar(chave) {
      delete memoria[chave];
      try { global.localStorage.removeItem(chave); } catch (e) { /* nada a fazer */ }
    },
  };

  const moeda = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const dataHora = (iso) =>
    iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

  const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

  const horasDesde = (iso) => Math.max(0, (Date.now() - new Date(iso).getTime()) / 36e5);

  const tempoParado = (iso) => {
    const h = horasDesde(iso);
    if (h < 1) return 'menos de 1 h';
    if (h < 24) return `${Math.floor(h)} h`;
    const d = Math.floor(h / 24);
    return d === 1 ? '1 dia' : `${d} dias`;
  };

  function avisar(texto, tipo) {
    const area = global.document && global.document.getElementById('avisos');
    if (!area) return;
    const item = global.document.createElement('div');
    item.className = tipo || '';
    item.textContent = texto;
    area.appendChild(item);
    setTimeout(() => item.remove(), tipo === 'erro' ? 7000 : 4000);
  }

  CPV.util = { escapar, copiar, guardar, moeda, dataHora, dataBR, horasDesde, tempoParado, avisar };
})(typeof window !== 'undefined' ? window : globalThis);

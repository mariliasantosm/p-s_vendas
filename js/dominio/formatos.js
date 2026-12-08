// Validação e máscara de formatos brasileiros.
(function (global) {
  const CPV = global.CPV;
  const digitos = (v) => String(v || '').replace(/\D/g, '');
  const alfanum = (v) => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '');

  function dvCPF(base) {
    let d = base;
    for (let n = 0; n < 2; n++) {
      let soma = 0;
      for (let i = 0; i < d.length; i++) soma += Number(d[i]) * (d.length + 1 - i);
      d += String(((soma * 10) % 11) % 10);
    }
    return d.slice(-2);
  }

  // Vale para o CNPJ numérico e para o alfanumérico (valor do caractere = código ASCII - 48).
  function dvCNPJ(base) {
    let d = base;
    for (let n = 0; n < 2; n++) {
      let soma = 0;
      let peso = 2;
      for (let i = d.length - 1; i >= 0; i--) {
        soma += (d.charCodeAt(i) - 48) * peso;
        peso = peso === 9 ? 2 : peso + 1;
      }
      const resto = soma % 11;
      d += String(resto < 2 ? 0 : 11 - resto);
    }
    return d.slice(-2);
  }

  function documentoValido(valor) {
    if (!/^[0-9A-Za-z.\-\/\s]+$/.test(String(valor || ''))) return false;
    const v = alfanum(valor);
    if (/^(.)\1+$/.test(v)) return false;
    if (/^\d{11}$/.test(v)) return dvCPF(v.slice(0, 9)) === v.slice(9);
    if (/^[0-9A-Z]{12}\d{2}$/.test(v)) return dvCNPJ(v.slice(0, 12)) === v.slice(12);
    return false;
  }

  const emailValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());

  // DDD + 8 dígitos (fixo) ou DDD + 9 + 8 dígitos (celular).
  const telefoneValido = (v) => /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(digitos(v));

  const cepValido = (v) => /^\d{5}-?\d{3}$/.test(String(v || '').trim());

  const mascaras = {
    documento(v) {
      const s = alfanum(v).slice(0, 14);
      if (s.length <= 11 && /^\d*$/.test(s)) {
        return s.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
      }
      // CNPJ: 00.000.000/0000-00
      const separador = { 2: '.', 5: '.', 8: '/', 12: '-' };
      return [...s].map((c, i) => (separador[i] || '') + c).join('');
    },
    telefone(v) {
      const s = digitos(v).slice(0, 11);
      if (s.length <= 2) return s;
      const resto = s.slice(2);
      const corte = resto.length > 8 ? 5 : 4;
      return `(${s.slice(0, 2)}) ${resto.slice(0, corte)}${resto.length > corte ? '-' + resto.slice(corte) : ''}`;
    },
    cep(v) {
      const s = digitos(v).slice(0, 8);
      return s.length > 5 ? `${s.slice(0, 5)}-${s.slice(5)}` : s;
    },
  };

  CPV.formatos = { digitos, alfanum, dvCPF, dvCNPJ, documentoValido, emailValido, telefoneValido, cepValido, mascaras };
})(typeof window !== 'undefined' ? window : globalThis);

// Testes das regras e do fluxo, sem dependências:  node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function carregar() {
  const contexto = vm.createContext({ setTimeout, console });
  for (const arquivo of [
    'nucleo/util', 'dominio/catalogo', 'nucleo/sessao', 'dominio/formatos', 'dominio/robo', 'dados/exemplos', 'dados/repositorio',
    'adaptadores/contrato', 'adaptadores/simulado', 'adaptadores/real', 'adaptadores/config', 'servicos/fluxo',
  ]) {
    vm.runInContext(readFileSync(new URL(`../js/${arquivo}.js`, import.meta.url), 'utf8'), contexto, { filename: `${arquivo}.js` });
  }
  const { CPV } = contexto;
  Object.assign(CPV.adaptadores.simulacao.ajustes, { atrasoMin: 0, atrasoMax: 1, chanceFalha: 0 });
  return CPV;
}

const regrasDe = (CPV, id) => {
  const todas = CPV.repositorio.todas();
  return [...CPV.robo.analisar(CPV.repositorio.obter(id), todas)].map((a) => `${a.gravidade}:${a.regra}`);
};

test('CPF e CNPJ (numérico e alfanumérico)', () => {
  const { formatos } = carregar();
  assert.ok(formatos.documentoValido('529.982.247-25'));
  assert.ok(formatos.documentoValido('11.222.333/0001-81'));
  assert.ok(formatos.documentoValido('12.ABC.345/01DE-35'));
  assert.ok(!formatos.documentoValido('111.111.111-11'));
  assert.ok(!formatos.documentoValido('12.345.678/0001-00'));
});

test('máscaras de CPF, CNPJ, telefone e CEP', () => {
  const { mascaras } = carregar().formatos;
  assert.equal(mascaras.documento('52998224725'), '529.982.247-25');
  assert.equal(mascaras.documento('11222333000181'), '11.222.333/0001-81');
  assert.equal(mascaras.documento('12abc34501de35'), '12.ABC.345/01DE-35');
  assert.equal(mascaras.telefone('11900000001'), '(11) 90000-0001');
  assert.equal(mascaras.cep('01000000'), '01000-000');
});

test('cada exemplo dispara a regra esperada', () => {
  const CPV = carregar();
  const pend = (id) => regrasDe(CPV, id).filter((r) => r.startsWith('pendencia'));
  assert.deepEqual(pend('F1'), []);
  assert.ok(pend('F2').includes('pendencia:Formato de CPF/CNPJ'));
  assert.ok(pend('F2').includes('pendencia:Formato de e-mail'));
  assert.ok(pend('F2').includes('pendencia:Formato de telefone'));
  assert.deepEqual(pend('F3'), ['pendencia:Tabela de preços']);
  assert.deepEqual(pend('F4'), ['pendencia:Parcelamento máximo']);
  assert.deepEqual(pend('F5'), ['pendencia:Condição especial sem aprovação']);
  assert.ok(pend('F6').includes('pendencia:Dados mínimos do CID'));
  assert.ok(pend('F6').includes('pendencia:Obrigatório por produto'));
  assert.deepEqual(pend('F7'), []);
});

test('duplicidade só avisa e preço negociado nunca é alterado', () => {
  const CPV = carregar();
  const todas = CPV.repositorio.todas();
  const repetida = { ...CPV.repositorio.obter('F1'), id: 'nova' };
  const achados = CPV.robo.analisar(repetida, todas);
  assert.ok(achados.some((a) => a.regra === 'Possível duplicidade'));
  assert.equal(CPV.robo.pendencias(achados).length, 0);

  const f = CPV.repositorio.obter('F3');
  f.condicoes.aprovadoPor = 'Diretoria';
  const comAprovacao = CPV.robo.analisar(f, []);
  assert.equal(CPV.robo.pendencias(comAprovacao).length, 0);
  assert.equal(f.produtos[0].mensalidade, 150);
});

test('fluxo completo: aprovar até encerrar', async () => {
  const CPV = carregar();
  const { fluxo, repositorio } = CPV;
  await assert.rejects(fluxo.aprovar('F4', repositorio.todas()), /pendências/);
  await fluxo.aprovar('F1', repositorio.todas());
  assert.equal(repositorio.obter('F1').controle.status, 'em_entrega');
  await assert.rejects(fluxo.encerrar('F1'), /próxima/);
  // o robô já criou solução e chamado
  assert.equal(fluxo.proximaEtapa(repositorio.obter('F1')), 'vistoria');
  const chamados = await CPV.integracoes.helpdesk.listarChamados({});
  assert.equal([...chamados].find((c) => c.id === repositorio.obter('F1').entrega.ids.chamado).prioridade, 'ALTA');
  await fluxo.confirmarVistoria('F1');
  assert.equal((await fluxo.consultarPagamento('F1')).situacao, 'em_aberto');
  assert.equal((await fluxo.consultarPagamento('F1')).situacao, 'pago');
  await fluxo.encerrar('F1');
  assert.equal(repositorio.obter('F1').controle.status, 'encerrada');
});

test('falha de integração: guarda o que faltou e conclui ao tentar de novo', async () => {
  const CPV = carregar();
  const { fluxo, repositorio, adaptadores } = CPV;
  adaptadores.simulacao.ajustes.chanceFalha = 1;
  const r = await fluxo.aprovar('F1', repositorio.todas());
  assert.ok(r.erroRobo);
  assert.equal(r.falhas, 3);
  assert.equal(fluxo.proximaEtapa(repositorio.obter('F1')), 'cadastro');

  adaptadores.simulacao.ajustes.chanceFalha = 0;
  await fluxo.repetirCadastro('F1');
  assert.equal((await fluxo.reenviar('F1')).falhas, 0);
  const f = repositorio.obter('F1');
  assert.equal(fluxo.proximaEtapa(f), 'vistoria');
  assert.ok(f.entrega.ids.cadastro && f.entrega.ids.financeiro && f.entrega.ids.solucao && f.entrega.ids.chamado);
});

test('devolver, suspender e envio com campos faltando', async () => {
  const CPV = carregar();
  const { fluxo, repositorio, robo } = CPV;
  const f = repositorio.obter('F4');
  const msg = robo.mensagemDevolucao(f, robo.analisar(f, []));
  assert.match(msg, /entrada \+ 4/);
  await fluxo.devolver('F4', msg, ['Parcelamento máximo']);
  assert.equal(repositorio.obter('F4').controle.status, 'devolvida');
  await fluxo.suspender('F4', 'teste');
  await fluxo.reativar('F4');
  assert.equal(repositorio.obter('F4').controle.status, 'devolvida');
  const corrigida = repositorio.obter('F4');
  corrigida.condicoes.parcelas = 4;
  fluxo.enviarFicha(corrigida);
  assert.equal(repositorio.obter('F4').controle.status, 'em_moderacao');
  corrigida.cliente.documento = '';
  assert.throws(() => fluxo.enviarFicha(corrigida), /obrigatórios/);
});

test('relatório do dia resume a situação das fichas', () => {
  const texto = carregar().fluxo.relatorioDoDia();
  assert.match(texto, /Fichas a moderar: 7 \(prontas: 2, com pendência: 5\)/);
  assert.match(texto, /Em entrega: 4 · Encerradas: 2/);
});

test('assumir impede que duas pessoas decidam a mesma ficha', async () => {
  const CPV = carregar();
  const { fluxo, repositorio, sessao, catalogo } = CPV;
  await fluxo.assumir('F1');
  sessao.analista.gravar(catalogo.analistas[1]);
  await assert.rejects(fluxo.assumir('F1'), /em análise por/);
  await assert.rejects(fluxo.aprovar('F1', repositorio.todas()), /em análise por/);
  await assert.rejects(fluxo.devolver('F1', 'x', []), /em análise por/);
  sessao.analista.gravar(catalogo.analistas[0]);
  await fluxo.aprovar('F1', repositorio.todas());
  assert.equal(repositorio.obter('F1').entrega.por.aprovada, catalogo.analistas[0]);
});

test('aguardar pagamento: acesso e vistoria só depois de pago', async () => {
  const CPV = carregar();
  const { fluxo, repositorio, adaptadores } = CPV;
  const f = repositorio.obter('F1');
  f.condicoes.liberacao = 'aguardar';
  repositorio.salvar(f);
  const acessos = () => repositorio.obter('F1').controle.historico.filter((h) => /liberação do acesso: feito/.test(h.texto)).length;
  await fluxo.aprovar('F1', repositorio.todas());
  assert.equal(fluxo.proximaEtapa(repositorio.obter('F1')), 'pagamento');
  assert.equal(acessos(), 0);
  assert.ok(!repositorio.obter('F1').entrega.ids.chamado);
  await fluxo.consultarPagamento('F1');
  assert.equal((await fluxo.consultarPagamento('F1')).situacao, 'pago');
  assert.equal(acessos(), 1);
  assert.equal(fluxo.proximaEtapa(repositorio.obter('F1')), 'vistoria');
  assert.ok(repositorio.obter('F1').entrega.ids.chamado);
  assert.ok(adaptadores);
});

test('rotina do SISCON traz fichas novas sem duplicar', async () => {
  const CPV = carregar();
  const { fluxo, repositorio } = CPV;
  const antes = repositorio.todas().length;
  assert.equal((await fluxo.sincronizar()).novas, 1);
  assert.equal(repositorio.todas().length, antes + 1);
  for (let i = 0; i < 6; i++) await fluxo.sincronizar();
  assert.equal(repositorio.todas().length, antes + 4);
  const codigos = [...repositorio.todas()].map((f) => f.venda.codigo);
  assert.equal(new Set(codigos).size, codigos.length);
});

test('rotina retoma sozinha uma etapa automática parada', async () => {
  const CPV = carregar();
  const { fluxo, repositorio } = CPV;
  assert.equal(fluxo.proximaEtapa(repositorio.obter('F10')), 'solucao');
  assert.ok((await fluxo.sincronizar()).etapas >= 1);
  const f = repositorio.obter('F10');
  assert.equal(fluxo.proximaEtapa(f), 'vistoria');
  assert.ok(f.entrega.ids.chamado);
});

test('rotina com SISCON fora do ar guarda o erro e não muda a última sincronização', async () => {
  const CPV = carregar();
  const { fluxo, adaptadores } = CPV;
  fluxo.gravarSincronizacao({ ultima: '2026-01-01T00:00:00.000Z' });
  adaptadores.simulacao.ajustes.chanceFalha = 1;
  assert.match((await fluxo.sincronizar()).erro, /SISCON|SIFAL/);
  assert.equal(fluxo.estadoSincronizacao().ultima, '2026-01-01T00:00:00.000Z');
});

test('esqueleto real responde "pendente" e cumpre o mesmo contrato', async () => {
  const CPV = carregar();
  const reais = CPV.adaptadores.montar({ helpdesk: 'real', sifal: 'real', siscon: 'real', talks: 'real', mensageria: 'real' });
  await assert.rejects(reais.sifal.criarCadastro({}), /PENDENTE/);
});

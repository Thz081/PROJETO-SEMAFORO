const test = require('node:test');
const assert = require('node:assert/strict');

// O módulo real abre uma conexão ao ser carregado.
const caminho = require.resolve('../src/database/db');
const banco = { query: test.mock.fn() };
require.cache[caminho] = { exports: banco };
const { buscarStatusAtual } = require('../src/controllers/sensorController');
delete require.cache[caminho];

async function consultar(query) {
  banco.query.mock.mockImplementation(query);
  const resposta = {
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; }
  };
  await buscarStatusAtual({}, resposta);
  return resposta;
}

test('classifica as leituras nos limites de cada faixa', async () => {
  const leituras = [50, 51, 65, 66, 80, 81].map((decibeis, sala_id) => ({ sala_id, decibeis }));
  const resposta = await consultar(async () => [leituras]);
  assert.equal(resposta.code, 200);
  const faixas = ['Calmo', 'Normal', 'Normal', 'Moderado', 'Moderado', 'Preocupante'];
  assert.deepEqual(resposta.body, leituras.map((item, i) => ({ ...item, status: faixas[i] })));
});

test('retorna uma lista vazia se ainda não há leituras', async () => {
  const resposta = await consultar(async () => [[]]);
  assert.equal(resposta.code, 200);
  assert.deepEqual(resposta.body, []);
});

test('avisa quando a consulta falha', async t => {
  t.mock.method(console, 'error', () => {});
  const resposta = await consultar(async () => { throw new Error('falha simulada'); });
  assert.equal(resposta.code, 500);
  assert.deepEqual(resposta.body, { status: 'erro', mensagem: 'Falha ao buscar.' });
});

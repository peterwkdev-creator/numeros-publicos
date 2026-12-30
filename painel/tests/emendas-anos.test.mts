/**
 * A geometria do gráfico de emendas por ano e o número da tabela ao lado
 * (Fase B item 5, 30/12/2026). Os casos são os de borda que o revisor de
 * 30/12 achou: série com estorno, tudo nulo menos um ano, a barra maior na
 * borda direita (sob a tracejada do Banco do Brasil), tudo zero e o estorno
 * pequeno contra um teto grande.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  A, ALTURA_MINIMA, M, TOPO_DIVISA, geometriaEmendasAnos, numeroDaSerie,
  subiuDepoisDoBB,
} from "../lib/emendas-anos.ts";

const BB = 2024;
const curto = (v: number) => `R$ ${Math.abs(v)}`; // só a largura importa
const serie = (valores: (number | null)[]) =>
  valores.map((reais, i) => ({ ano: 2015 + i, reais }));

test("série com estorno: a barra negativa desce do zero, a positiva sobe", () => {
  const g = geometriaEmendasAnos(serie([100, -20, null, 50]), BB, curto)!;
  const [b0, b1, b2, b3] = g.barras;
  assert.ok(g.zero < A - M.base, "a folga negativa sobe o zero");
  assert.equal(b0!.y! + b0!.altura, g.zero, "a positiva termina no zero");
  assert.equal(b0!.y, M.topo, "a maior encosta no topo");
  assert.equal(b1!.y, g.zero, "a negativa começa no zero");
  assert.ok(b1!.altura > 0);
  assert.equal(b2!.y, null, "ano sem pagamento: sem barra");
  assert.ok(Math.abs(b3!.altura - b0!.altura / 2) < 1e-9, "metade do valor, metade da altura");
  assert.equal(g.maior, 0);
});

test("tudo nulo menos um ano: a única barra é a maior e leva o número", () => {
  const g = geometriaEmendasAnos(
    serie([null, null, null, null, null, 7, null, null, null, null, null, null]),
    BB, curto)!;
  assert.equal(g.maior, 5);
  assert.equal(g.barras.filter((b) => b.y !== null).length, 1);
  assert.equal(g.zero, A - M.base, "sem negativo, o zero na base");
  assert.equal(g.numero!.ancora, "middle");
  assert.equal(g.numero!.y, M.topo - 3);
});

test("a maior na borda direita: ancorada para dentro e a tracejada não a risca", () => {
  const g = geometriaEmendasAnos(
    serie([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1_000_000, 900]), BB, curto)!;
  assert.equal(g.maior, 10);
  assert.equal(g.numero!.ancora, "end");
  assert.ok(g.divisa !== null);
  // A tracejada se interrompe à altura do número: nenhum trecho cobre o y dele.
  assert.equal(g.trechosDivisa.length, 2);
  for (const [y1, y2] of g.trechosDivisa) {
    assert.ok(y2 < g.numero!.y - 8 || y1 > g.numero!.y, `trecho ${y1}–${y2}`);
  }
  assert.equal(g.trechosDivisa[0]![0], TOPO_DIVISA);
  assert.equal(g.trechosDivisa[1]![1], A - M.base);
});

test("a maior no último ano com Banco do Brasil (índice 9): centrada e a tracejada interrompida", () => {
  const g = geometriaEmendasAnos(
    serie([1, 1, 1, 1, 1, 1, 1, 1, 1, 1_000_000, 1, 900]), BB, curto)!;
  assert.equal(g.maior, 9);
  assert.equal(g.numero!.ancora, "middle");
  assert.equal(g.trechosDivisa.length, 2);
  for (const [y1, y2] of g.trechosDivisa) {
    assert.ok(y2 < g.numero!.y - 8 || y1 > g.numero!.y, `trecho ${y1}–${y2}`);
  }
});

test("a maior uma coluna antes (índice 8): centrada, longe da divisa, a tracejada inteira", () => {
  const g = geometriaEmendasAnos(
    serie([1, 1, 1, 1, 1, 1, 1, 1, 1_000_000, 1, 1, 900]), BB, curto)!;
  assert.equal(g.maior, 8);
  assert.equal(g.numero!.ancora, "middle");
  assert.deepEqual(g.trechosDivisa, [[TOPO_DIVISA, A - M.base]]);
});

test("a maior longe da divisa: a tracejada inteira", () => {
  const g = geometriaEmendasAnos(
    serie([1_000, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]), BB, curto)!;
  assert.equal(g.numero!.ancora, "start");
  assert.deepEqual(g.trechosDivisa, [[TOPO_DIVISA, A - M.base]]);
});

test("tudo zero: o zero fica na base, e não no topo", () => {
  const g = geometriaEmendasAnos(serie([0, null, 0]), BB, curto)!;
  assert.equal(g.zero, A - M.base);
  assert.ok(g.barras.every((b) => b.altura === 0));
  assert.equal(g.maior, -1);
  assert.equal(g.numero, null);
});

test("estorno pequeno contra teto grande: a barra tem altura mínima", () => {
  const g = geometriaEmendasAnos(serie([10_000_000, -10, 5]), BB, curto)!;
  assert.equal(g.barras[1]!.altura, ALTURA_MINIMA);
  assert.equal(g.barras[1]!.y, g.zero);
  assert.equal(g.barras[2]!.altura, ALTURA_MINIMA);
  assert.equal(g.barras[2]!.y, g.zero - ALTURA_MINIMA);
});

test("sem o que desenhar: null", () => {
  assert.equal(geometriaEmendasAnos(serie([null, null]), BB, curto), null);
  assert.equal(geometriaEmendasAnos(serie([5]), BB, curto), null);
});

test("número da tabela: o que arredonda a zero sai '< 0,01', nunca '0,00'", () => {
  assert.equal(numeroDaSerie("0,00", 1_200), "< 0,01");
  assert.equal(numeroDaSerie("0,00", -1_200), "−< 0,01");
  assert.equal(numeroDaSerie("−0,00", -1_200), "−< 0,01");
  assert.equal(numeroDaSerie("0", 0.4), "< 1");
  assert.equal(numeroDaSerie("0,00", 0), "0,00", "zero de verdade fica zero");
  assert.equal(numeroDaSerie("1,25", 1_250_000), "1,25");
  assert.equal(numeroDaSerie("−10,00", -10_000_000), "−10,00");
  assert.equal(numeroDaSerie("—", null), "—");
});

test("a subida depois do Banco do Brasil só onde o ano seguinte subiu", () => {
  const com = (r24: number | null, r25: number | null) =>
    serie([1, 1, 1, 1, 1, 1, 1, 1, 1, r24, r25, 1]); // 2015..2026
  assert.equal(subiuDepoisDoBB(com(10, 20), BB), true);
  assert.equal(subiuDepoisDoBB(com(-5, 1), BB), true, "estorno em 2024");
  assert.equal(subiuDepoisDoBB(com(20, 20), BB), false, "empate");
  assert.equal(subiuDepoisDoBB(com(20, 10), BB), false, "caiu");
  assert.equal(subiuDepoisDoBB(com(null, 10), BB), false, "2024 sem pagamento");
  assert.equal(subiuDepoisDoBB(com(10, null), BB), false, "2025 sem pagamento");
  assert.equal(subiuDepoisDoBB(serie([1, 2]), BB), false, "série sem os dois anos");
});

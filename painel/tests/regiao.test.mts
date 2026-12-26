// A tabela da região imediata (Fase B, 17/12/2026): ordem pela população,
// colunas só com dado, mediana com o próprio município, lugar contado do
// maior valor e a frase só de fatos.
import assert from "node:assert/strict";
import { test } from "node:test";

import type { SnapshotCaged } from "../lib/caged.ts";
import type { SnapshotEmendas } from "../lib/emendas.ts";
import type { SnapshotIdeb } from "../lib/ideb.ts";
import {
  frasesDaRegiao, indicadoresDe, pessoalComparavel, pibPorHabitanteDe, tabelaDaRegiao,
  type IndicadoresRegiao,
} from "../lib/regiao.ts";

function ind(p: Partial<IndicadoresRegiao>): IndicadoresRegiao {
  return {
    populacao: null, pibPorHabitante: null, pessoal: null, ideb: null,
    emendasPorHabitante: null, saldoCaged: null, ...p,
  };
}

const membros = [
  { codigo: 1, nome: "Alfa", indicadores: ind({ populacao: 5_000, pibPorHabitante: 30_000, pessoal: 50, saldoCaged: -3 }) },
  { codigo: 2, nome: "Beta", indicadores: ind({ populacao: 80_000, pibPorHabitante: 20_000, pessoal: 40, saldoCaged: 120 }) },
  { codigo: 3, nome: "Gama", indicadores: ind({ populacao: 12_000, pibPorHabitante: 25_000, pessoal: null, saldoCaged: 7 }) },
  { codigo: 4, nome: "Delta", indicadores: ind({ populacao: null, pibPorHabitante: null, pessoal: 45, saldoCaged: 0 }) },
];

test("tabelaDaRegiao: ordem, colunas, mediana e lugar", () => {
  const t = tabelaDaRegiao(membros, 3);
  assert.deepEqual(t.linhas.map((x) => x.nome), ["Beta", "Gama", "Alfa", "Delta"]);
  assert.deepEqual(t.linhas.map((x) => x.atual), [false, true, false, false]);
  // Ideb e emendas sem valor em ninguém: a coluna não entra.
  assert.deepEqual(t.colunas, ["populacao", "pibPorHabitante", "pessoal", "saldoCaged"]);
  assert.equal(t.mediana.populacao, 12_000);
  assert.equal(t.mediana.pessoal, 45);
  assert.equal(t.mediana.saldoCaged, 3.5);
  assert.deepEqual(t.lugar.populacao, { lugar: 2, de: 3 });
  assert.deepEqual(t.lugar.pibPorHabitante, { lugar: 2, de: 3 });
  assert.deepEqual(t.lugar.saldoCaged, { lugar: 2, de: 4 });
  assert.equal(t.lugar.pessoal, null);
  assert.equal(t.lugar.ideb, null);
});

test("frasesDaRegiao: posição em fatos, sem adjetivo", () => {
  const t = tabelaDaRegiao(membros, 3);
  // "(entre N com o dado)" só quando a conta não pega a região inteira
  // (revisão de 26/12/2026: comparar com o total, não com a população).
  assert.deepEqual(frasesDaRegiao("Gama", "Beta", t.linhas.length, t.lugar), [
    "Gama é o 2º mais populoso dos 4 municípios da região imediata de Beta (entre 3 com o dado)"
      + " e o 2º em PIB por habitante (entre 3 com o dado).",
    "Do maior para o menor valor, fica em 2º no saldo do Caged.",
  ]);
  const b = tabelaDaRegiao(membros, 2);
  assert.match(frasesDaRegiao("Beta", "Beta", 4, b.lugar)[0]!, /^Beta é o mais populoso dos 4 /);
});

test("pibPorHabitanteDe: PIB em mil reais sobre a população do Censo", () => {
  assert.equal(pibPorHabitanteDe({ "pib-municipal": 1_000, "populacao-censo-2022": 50 }), 20_000);
  assert.equal(pibPorHabitanteDe({ "pib-municipal": 1_000, "populacao-censo-2022": 0 }), null);
  assert.equal(pibPorHabitanteDe({ "populacao-censo-2022": 50 }), null);
});

// Casos de borda pedidos pelo revisor (26/12/2026, MENOR 6).

test("tabelaDaRegiao: região de 2 municípios ainda dá lugar; sozinho, não", () => {
  const dois = [
    { codigo: 1, indicadores: ind({ populacao: 3_000, saldoCaged: 5 }) },
    { codigo: 2, indicadores: ind({ populacao: 9_000, saldoCaged: -1 }) },
  ];
  const t = tabelaDaRegiao(dois, 1);
  assert.deepEqual(t.lugar.populacao, { lugar: 2, de: 2 });
  assert.deepEqual(t.lugar.saldoCaged, { lugar: 1, de: 2 });
  assert.equal(t.mediana.populacao, 6_000);
  const so = tabelaDaRegiao([dois[0]!], 1);
  assert.equal(so.lugar.populacao, null);
  assert.deepEqual(frasesDaRegiao("Um", "Um", 1, so.lugar), []);
});

test("tabelaDaRegiao: população igual mantém a ordem recebida", () => {
  const iguais = [
    { codigo: 7, indicadores: ind({ populacao: 4_000 }) },
    { codigo: 8, indicadores: ind({ populacao: 9_000 }) },
    { codigo: 9, indicadores: ind({ populacao: 4_000 }) },
    { codigo: 6, indicadores: ind({ populacao: 4_000 }) },
  ];
  assert.deepEqual(tabelaDaRegiao(iguais, 7).linhas.map((x) => x.codigo), [8, 7, 9, 6]);
});

test("tabelaDaRegiao: empate divide o lugar e não pula ninguém", () => {
  const empate = [
    { codigo: 1, indicadores: ind({ ideb: 6 }) },
    { codigo: 2, indicadores: ind({ ideb: 6 }) },
    { codigo: 3, indicadores: ind({ ideb: 5 }) },
  ];
  assert.deepEqual(tabelaDaRegiao(empate, 1).lugar.ideb, { lugar: 1, de: 3 });
  assert.deepEqual(tabelaDaRegiao(empate, 2).lugar.ideb, { lugar: 1, de: 3 });
  assert.deepEqual(tabelaDaRegiao(empate, 3).lugar.ideb, { lugar: 3, de: 3 });
});

test("tabelaDaRegiao: coluna sem valor em ninguém não entra nem vira frase", () => {
  const t = tabelaDaRegiao(membros, 2);
  assert.ok(!t.colunas.includes("emendasPorHabitante"));
  assert.equal(t.mediana.emendasPorHabitante, null);
  const frases = frasesDaRegiao("Beta", "Beta", 4, t.lugar).join(" ");
  assert.doesNotMatch(frases, /emendas|Ideb/);
});

test("pessoalComparavel: o implausível fica de fora da comparação", () => {
  assert.equal(pessoalComparavel({ faixa: "implausivel", percentual: 95 }), null);
  assert.equal(pessoalComparavel({ faixa: "normal", percentual: 48.5 }), 48.5);
  assert.equal(pessoalComparavel(null), undefined);
});

// Fontes mínimas: só os campos que `indicadoresDe` lê.
const fontes = {
  ideb: { edicoes: [2021, 2023], serie: { "1": [[0, 5.0], [1, 5.4]], "2": [[0, 4.8]] } } as unknown as SnapshotIdeb,
  caged: { competencias: ["202510", "202511"], municipios: [[1, [10, 6], [4, 9]]] } as unknown as SnapshotCaged,
  emendas: {
    anos: [2025], anoTipos: 2025, ultimoMes: "202512", tipos: [],
    // 1: R$ 10.000,00 pagos; 2: no arquivo, sem pagamento no ano; 3 não está.
    municipios: [[1, [1_000_000], []], [2, [null], []]],
  } as unknown as SnapshotEmendas,
};

test("indicadoresDe: emendas sem pagamento valem R$ 0; fora do arquivo, sem valor", () => {
  const valores = { "populacao-estimada": 100, "populacao-censo-2022": 100, "pib-municipal": 2_000 };
  const um = indicadoresDe(fontes, { codigo: 1, valores, fiscal: { faixa: "normal", percentual: 40 } });
  assert.deepEqual(um, {
    populacao: 100, pibPorHabitante: 20_000, pessoal: 40, ideb: 5.4,
    emendasPorHabitante: 100, saldoCaged: 3,
  });
  const dois = indicadoresDe(fontes, { codigo: 2, valores, fiscal: { faixa: "implausivel", percentual: 99 } });
  assert.equal(dois.emendasPorHabitante, 0);
  assert.equal(dois.pessoal, null);
  // O Ideb de 2 não está na última edição: sem valor, não o de 2021.
  assert.equal(dois.ideb, null);
  assert.equal(dois.saldoCaged, null);
  const tres = indicadoresDe(fontes, { codigo: 3, valores });
  assert.equal(tres.emendasPorHabitante, null);
  // Sem população estimada não há por habitante, mesmo no arquivo.
  assert.equal(indicadoresDe(fontes, { codigo: 2, valores: {} }).emendasPorHabitante, null);
});

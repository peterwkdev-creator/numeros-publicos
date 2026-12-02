import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error: script .mjs sem tipos
import { frasesDe, medirAmostra } from "../scripts/medir-molde.mjs";

const pagina = (nome: string, corpo: string) =>
  `<html><body><nav>Menu de navegação fora do main</nav><main><h1>${nome} <span>SP</span></h1>${corpo}</main></body></html>`;

test("frasesDe troca número por # e o nome do lugar por @", () => {
  const { frases } = frasesDe(pagina("Descalvado", "<p>Descalvado tem 33.126 habitantes no último censo.</p>"));
  assert.deepEqual(frases, ["@ tem # habitantes no último censo."]);
});

test("frasesDe ignora o que está fora do <main> e frases curtas", () => {
  const { frases } = frasesDe(pagina("Itu", "<p>Fonte: IBGE.</p><p>Uma frase com palavras bastantes aqui.</p>"));
  assert.deepEqual(frases, ["Uma frase com palavras bastantes aqui."]);
});

test("medirAmostra pega a frase de molde plantada nas três páginas", () => {
  // Frase própria: muda depois de trocar o nome por @ e o número por #.
  const propria = (n: string) => `<p>Aqui o rio ${n.toUpperCase()} corre entre serras antigas.</p>`;
  const plantada = "<p>Este parágrafo de método se repete em todas as páginas.</p>";
  const sem = medirAmostra(["Alfa", "Betalândia", "Gama do Sul"].map((n) => pagina(n, propria(n))));
  assert.equal(sem.pior, 0);
  const com = medirAmostra(["Alfa", "Betalândia", "Gama do Sul"].map((n) => pagina(n, propria(n) + plantada)));
  assert.ok(com.pior > 30, `pior = ${com.pior}`);
  assert.equal(com.comuns, 1);
});

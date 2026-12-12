/**
 * Testes do `scripts/juntar-css.mjs`: os CSS de cada página juntados em dois
 * arquivos. O erro aqui é silencioso — uma folha fora de ordem muda a
 * cascata e o build passa —, por isso a ordem, a concatenação e as recusas
 * são testadas sem o `out/`.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

const { folhas, prefixoComum, juntar, novosLinks, reescreverHtml, PASTA } = await import("../scripts/juntar-css.mjs");
const link = (h: string) => `<link rel="stylesheet" href="${PASTA}${h}"/>`;

test("juntar-css: as folhas saem na ordem da página, e link fora de sequência é recusado", () => {
  const html = `<head>${link("a.css")}${link("b.css")}${link("c.css")}<title>x</title></head>`;
  assert.deepEqual(folhas(html), [`${PASTA}a.css`, `${PASTA}b.css`, `${PASTA}c.css`]);
  assert.deepEqual(folhas("<head><title>x</title></head>"), []);
  const furado = `<head>${link("a.css")}<style>p{color:red}</style>${link("b.css")}</head>`;
  assert.throws(() => folhas(furado, "furada.html"), /furada\.html: .* não estão em sequência/);
});

test("juntar-css: o comum é o maior começo igual, e página sem CSS não o zera", () => {
  assert.deepEqual(prefixoComum([["f", "b", "m"], ["f", "b", "e", "x"], []]), ["f", "b"]);
  assert.deepEqual(prefixoComum([["f", "b"], ["f"]]), ["f"]);
  assert.deepEqual(prefixoComum([["a"], ["b"]]), []);
  assert.deepEqual(prefixoComum([[], []]), []);
});

test("juntar-css: o arquivo novo é a concatenação na mesma ordem, com nome pelo conteúdo", () => {
  const textos: Record<string, string> = { a: "p{color:red}", b: "p{color:blue}\n" };
  const ler = (h: string) => textos[h];
  const ab = juntar(["a", "b"], ler);
  assert.equal(ab.texto, "p{color:red}\np{color:blue}\n");
  assert.match(ab.href, new RegExp(`^${PASTA}np-[0-9a-f]{12}\\.css$`));
  const ba = juntar(["b", "a"], ler);
  assert.equal(ba.texto, "p{color:blue}\np{color:red}\n");
  assert.notEqual(ab.href, ba.href);
  assert.equal(juntar(["a", "b"], ler).href, ab.href);
});

test("juntar-css: recusa @import, @charset e @namespace, que só valem no começo do arquivo", () => {
  for (const t of ['@import url("x.css");', '@charset "utf-8";', "@namespace svg url(http://www.w3.org/2000/svg);"]) {
    assert.throws(() => juntar(["a", "b"], (h: string) => (h === "b" ? t : "p{}")), /juntar mudaria a cascata/);
  }
});

test("juntar-css: grupo de uma folha só fica como está", () => {
  const j = (g: string[]) => `J(${g.join("+")})`;
  assert.deepEqual(novosLinks(["f", "b", "m1", "m2"], ["f", "b"], j), ["J(f+b)", "J(m1+m2)"]);
  assert.deepEqual(novosLinks(["f", "b", "m"], ["f", "b"], j), ["J(f+b)", "m"]);
  assert.deepEqual(novosLinks(["f", "m1", "m2"], ["f"], j), ["f", "J(m1+m2)"]);
  assert.deepEqual(novosLinks([], ["f", "b"], j), []);
});

test("juntar-css: o HTML troca só a sequência de links e perde o preload de CSS", () => {
  const preload = `<link rel="preload" href="${PASTA}nf.css" as="style"/>`;
  const fonte = '<link rel="preload" href="/_next/static/media/f.woff2" as="font" crossorigin=""/>';
  const html = `<head>${fonte}${link("a.css")}${link("b.css")}${link("c.css")}${preload}<title>x</title></head>`;
  const novo = reescreverHtml(html, [`${PASTA}np-1.css`, `${PASTA}c.css`]);
  assert.equal(novo, `<head>${fonte}${link("np-1.css")}${link("c.css")}<title>x</title></head>`);
  assert.equal(reescreverHtml("<head></head>", []), "<head></head>");
});

test("juntar-css: /_next/static/* é immutable no _headers da Cloudflare", async () => {
  const fs = await import("node:fs");
  const linhas = fs.readFileSync("../cloudflare/_headers", "utf-8").split(/\r?\n/);
  const i = linhas.indexOf("/_next/static/*");
  assert.ok(i >= 0, "falta a regra /_next/static/* no _headers");
  assert.ok(PASTA.startsWith("/_next/static/"));
  assert.match(linhas[i + 1], /Cache-Control: public, max-age=31536000, immutable/);
});

/**
 * Mede quanto do texto das páginas é molde: frases iguais entre páginas
 * diferentes, depois de trocar os números por `#` e o nome do lugar por `@`.
 *
 *     node scripts/medir-molde.mjs                 # mede o out/ e confere os tetos
 *     node scripts/medir-molde.mjs --out <pasta>   # mede outra pasta (prova)
 *
 * ## Por que existe
 *
 * Desde 18/11/2026 o Google tira do índice as páginas que relê ("rastreada,
 * mas não indexada"), sem defeito técnico. A página do município não é fina
 * (mediana de 4.901 palavras), é de molde: no build de 26/11, 82% das frases
 * do menor município de MG eram iguais às de São Paulo e de Descalvado, e 93%
 * das de Roraima iguais às de SP e MG. Este conferidor fixa a medida e barra
 * a volta do molde (espec `numeros-publicos-valor-proprio.md`, Fase D).
 *
 * ## Como mede
 *
 * Duas amostras fixas, de tamanhos diferentes: 3 municípios e 3 estados. De
 * cada página lê só o `<main>`, sem `<script>`/`<style>`/`<noscript>`
 * (este o navegador com script não mostra); o texto se parte em
 * frases nas bordas de bloco e na pontuação final; frase é o trecho com 4
 * palavras ou mais. Números viram `#`; o nome do lugar (o texto do `<h1>`,
 * sem a sigla da UF) vira `@`. Frase de molde é a que aparece nas 3 páginas
 * da amostra. Reprova se a página com mais molde passar do teto da amostra.
 *
 * Os tetos são a medida arredondada para cima, e só descem. Linha de base de
 * 26/11: 83% e 94%; depois da Fase A (01/12: o "Ler mais" do `<Termo>` pelo
 * script e o texto de método trocado por "Como ler" + /ajuda/): 77% e 93%.
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf("--out");
const OUT = i > 0 ? path.resolve(process.argv[i + 1]) : path.resolve(AQUI, "..", "out");

export const AMOSTRAS = [
  {
    nome: "municípios",
    paginas: ["municipio/sao-paulo-sp", "municipio/descalvado-sp", "municipio/serra-da-saudade-mg"],
    teto: 77,
  },
  { nome: "estados", paginas: ["estado/sp", "estado/mg", "estado/rr"], teto: 93 },
];

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodificar(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return String.fromCodePoint(n);
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

const BLOCO = /<\/?(p|div|li|ul|ol|h[1-6]|tr|td|th|table|section|figure|figcaption|caption|dt|dd|dl|details|summary|br|nav|header|footer|aside|button|label|option)\b[^>]*>/gi;

/** Frases normalizadas (com `#` e `@`) e o total de palavras do `<main>`. */
export function frasesDe(html) {
  const ini = html.search(/<main\b/i);
  const fim = html.lastIndexOf("</main>");
  if (ini < 0 || fim < 0) throw new Error("página sem <main>");
  let main = html.slice(ini, fim);
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(main);
  const nome = h1
    ? decodificar(h1[1].replace(/<span\b[\s\S]*?<\/span>/gi, "").replace(/<[^>]+>/g, "")).trim()
    : "";
  main = main
    .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(BLOCO, "\n")
    .replace(/<[^>]+>/g, "");
  const texto = decodificar(main).replace(/[ \t\r\f\v]+/g, " ");
  const palavras = texto.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;
  const frases = [];
  for (const linha of texto.split("\n")) {
    for (let f of linha.split(/(?<=[.!?])\s+/)) {
      if (nome) f = f.split(nome).join("@");
      f = f.replace(/[+−-]?\d[\d.,]*/g, "#").replace(/\s+/g, " ").trim();
      if (f.split(" ").filter((p) => /\p{L}/u.test(p)).length >= 4) frases.push(f);
    }
  }
  return { frases, palavras };
}

/** Mede uma amostra; devolve uma linha por página e o pior percentual. */
export function medirAmostra(htmls) {
  const lidas = htmls.map(frasesDe);
  const conjuntos = lidas.map((l) => new Set(l.frases));
  const comuns = new Set([...conjuntos[0]].filter((f) => conjuntos.every((c) => c.has(f))));
  const linhas = lidas.map((l) => {
    const molde = l.frases.filter((f) => comuns.has(f));
    const palavrasMolde = molde.reduce((s, f) => s + f.split(" ").length, 0);
    return {
      palavras: l.palavras,
      frases: l.frases.length,
      molde: molde.length,
      pct: (100 * molde.length) / Math.max(1, l.frases.length),
      pctPalavras: (100 * palavrasMolde) / Math.max(1, l.palavras),
    };
  });
  return { linhas, pior: Math.max(...linhas.map((l) => l.pct)), comuns: comuns.size };
}

function principal() {
  let falhou = false;
  for (const a of AMOSTRAS) {
    const arquivos = a.paginas.map((p) => path.join(OUT, p, "index.html"));
    const faltam = arquivos.filter((f) => !existsSync(f));
    if (faltam.length) {
      console.error(`ERRO ${a.nome}: falta no out/: ${faltam.join(", ")}`);
      falhou = true;
      continue;
    }
    const r = medirAmostra(arquivos.map((f) => readFileSync(f, "utf8")));
    console.log(`${a.nome} (${r.comuns} frases distintas em comum; teto ${a.teto}%):`);
    r.linhas.forEach((l, k) =>
      console.log(
        `  ${a.paginas[k].padEnd(32)} ${String(l.palavras).padStart(6)} palavras, ` +
          `${String(l.frases).padStart(4)} frases, ${String(l.molde).padStart(4)} de molde ` +
          `(${l.pct.toFixed(0)}% das frases, ${l.pctPalavras.toFixed(0)}% das palavras)`,
      ),
    );
    if (r.pior > a.teto) {
      console.error(`ERRO ${a.nome}: ${r.pior.toFixed(1)}% de frases de molde > teto de ${a.teto}%`);
      falhou = true;
    }
  }
  process.exit(falhou ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();

/**
 * Junta os CSS de cada página em dois arquivos: o comum a todas e o resto.
 *
 *     node scripts/juntar-css.mjs          # reescreve o out/
 *     node scripts/juntar-css.mjs --seco   # só mede
 *
 * ## Por que existe
 *
 * Medido em 12/12/2026: o município pedia 9 CSS (31.103 B somados, o menor
 * com 842), o estado 10, a capa 7. É o `cssChunking` "graph" de
 * `next.config.mjs` (15/10/2026), que tirou do município as regras do estado
 * ao preço de um arquivo por módulo. Nenhuma opção do Next junta sem trazer
 * regra alheia de volta: com `requestCost` 5.000 o município ia a 8 arquivos
 * e 36 KB, com 10.000 a 7 e 58 KB, e o "loose" dava 3 arquivos e 68 KB em
 * toda página. Importar os módulos pequenos no layout piorava (9 → 11): o
 * "graph" não funde módulos só por andarem juntos.
 *
 * Aqui não há escolha de regra nenhuma: o arquivo novo é a CONCATENAÇÃO, na
 * mesma ordem, dos que a página já carregava. Folhas de estilo em sequência
 * e o texto delas emendado dão a mesma cascata, então o visual não muda por
 * construção (com uma exceção que se recusa: `@import`, `@charset` e
 * `@namespace` só valem no começo do arquivo).
 *
 * ## Dois arquivos, e não um
 *
 * Os primeiros links são iguais em toda página (a fonte e a busca do
 * cabeçalho, do layout). Eles viram o arquivo COMUM, que o navegador guarda
 * e reusa de uma página à outra; o resto de cada página vira o segundo. Um
 * só por página faria quem passa do município ao estado baixar de novo a
 * parte comum.
 *
 * Os arquivos novos ficam em `/_next/static/chunks/`, ao lado dos de origem:
 * o `url(../media/...)` da fonte continua certo, e o `_headers` já os serve
 * como `immutable` (o hash do conteúdo vai no nome). Os de origem ficam no
 * `out/`, como os `.js` do runtime que o `desidratar.mjs` deixa.
 *
 * ## E o preload de CSS sai
 *
 * Toda página trazia `<link rel="preload" ... as="style">` do CSS da página
 * de "não encontrado" (2.235 B), que o Next põe para o roteador do cliente.
 * Sem React no cliente (`desidratar.mjs`), ninguém o usa: era um pedido a
 * mais em cada página.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(AQUI, "..", "out");
const seco = process.argv.includes("--seco");

/** Pasta dos CSS do Next (dentro do `out/`), onde os juntados também ficam. */
export const PASTA = "/_next/static/chunks/";

const LINK = /<link rel="stylesheet" href="(\/_next\/static\/chunks\/[^"]+\.css)"\/>/g;
const PRELOAD = /<link rel="preload" href="\/_next\/static\/chunks\/[^"]+\.css" as="style"\/>/g;
const SO_NO_COMECO = /@(import|charset|namespace)\b/;

/**
 * Os CSS da página, em ordem. Recusa link fora de sequência: algo entre
 * eles (um `<style>`, por exemplo) mudaria de lugar na cascata.
 */
export function folhas(html, nome = "página") {
  const ms = [...html.matchAll(LINK)];
  for (let i = 1; i < ms.length; i++) {
    if (ms[i].index !== ms[i - 1].index + ms[i - 1][0].length) {
      throw new Error(`${nome}: os <link rel="stylesheet"> não estão em sequência`);
    }
  }
  return ms.map((m) => m[1]);
}

/** O maior começo igual de todas as listas (as vazias não contam). */
export function prefixoComum(listas) {
  const cheias = listas.filter((l) => l.length);
  if (!cheias.length) return [];
  let n = Math.min(...cheias.map((l) => l.length));
  for (const l of cheias) {
    let i = 0;
    while (i < n && l[i] === cheias[0][i]) i++;
    n = i;
  }
  return cheias[0].slice(0, n);
}

/**
 * Junta as folhas, na ordem, num arquivo de nome `np-<hash>.css`. `ler(href)`
 * devolve o texto de cada uma. Recusa regra que só vale no começo do arquivo.
 */
export function juntar(hrefs, ler) {
  const partes = hrefs.map((h) => {
    const t = ler(h);
    if (SO_NO_COMECO.test(t)) throw new Error(`${h} tem @import, @charset ou @namespace: juntar mudaria a cascata`);
    return t.endsWith("\n") ? t : `${t}\n`;
  });
  const texto = partes.join("");
  const hash = createHash("sha256").update(texto).digest("hex").slice(0, 12);
  return { href: `${PASTA}np-${hash}.css`, texto };
}

/**
 * Os links novos da página: o comum (se tiver 2 ou mais) e o resto (idem).
 * `juntado(hrefs)` devolve o href do arquivo juntado daquela lista.
 */
export function novosLinks(lista, comum, juntado) {
  const grupos = [lista.slice(0, comum.length), lista.slice(comum.length)];
  return grupos.flatMap((g) => (g.length >= 2 ? [juntado(g)] : g));
}

/** Troca a sequência de links pela nova e tira o preload de CSS. */
export function reescreverHtml(html, hrefs) {
  const ms = [...html.matchAll(LINK)];
  let novo = html;
  if (ms.length) {
    const ini = ms[0].index;
    const fim = ms.at(-1).index + ms.at(-1)[0].length;
    const links = hrefs.map((h) => `<link rel="stylesheet" href="${h}"/>`).join("");
    novo = html.slice(0, ini) + links + html.slice(fim);
  }
  return novo.replace(PRELOAD, "");
}

function htmls(dir, acc = []) {
  for (const nome of readdirSync(dir)) {
    const caminho = path.join(dir, nome);
    if (statSync(caminho).isDirectory()) htmls(caminho, acc);
    else if (nome.endsWith(".html")) acc.push(caminho);
  }
  return acc;
}

function principal() {
  if (!existsSync(OUT)) {
    console.error("out/ não existe — rode `npm run build` antes.");
    return 1;
  }
  const paginas = htmls(OUT).map((arq) => ({ arq, html: readFileSync(arq, "utf-8") }));
  let comum;
  try {
    for (const p of paginas) p.lista = folhas(p.html, path.relative(OUT, p.arq));
    comum = prefixoComum(paginas.map((p) => p.lista));
  } catch (e) {
    console.error(`\nRECUSADO: ${e.message}`);
    return 1;
  }

  const arquivos = new Map();
  const ler = (h) => readFileSync(path.join(OUT, h), "utf-8");
  const juntado = (g) => {
    const chave = g.join(" ");
    if (!arquivos.has(chave)) arquivos.set(chave, juntar(g, ler));
    return arquivos.get(chave).href;
  };

  let antes = 0;
  let depois = 0;
  let mudadas = 0;
  try {
    for (const p of paginas) {
      const hrefs = novosLinks(p.lista, comum, juntado);
      p.novo = reescreverHtml(p.html, hrefs);
      antes += p.lista.length;
      depois += hrefs.length;
      if (p.novo !== p.html) mudadas += 1;
    }
  } catch (e) {
    console.error(`\nRECUSADO: ${e.message}`);
    return 1;
  }

  if (!seco) {
    for (const { href, texto } of arquivos.values()) writeFileSync(path.join(OUT, href), texto, "utf-8");
    for (const p of paginas) if (p.novo !== p.html) writeFileSync(p.arq, p.novo, "utf-8");
  }
  console.log(`${seco ? "[seco] " : ""}CSS juntados: ${arquivos.size} arquivos novos (comum: ${comum.length} folhas); `
    + `${antes} -> ${depois} links em ${paginas.length} páginas (${mudadas} reescritas)`);
  return 0;
}

// Importado pelo teste, não roda; chamado pelo build, roda.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = principal();
}

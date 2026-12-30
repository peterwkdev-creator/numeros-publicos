/**
 * Testes das duas bibliotecas puras do painel.
 *
 * Roda no `node:test`, que vem com o Node, sobre TypeScript que o próprio Node
 * remove — **zero dependência**, como o `stack.md` cobra. O resto do painel se
 * verifica por fora (`npm run auditar` contra o HTML gerado, `conferir-xlsx`
 * abrindo a planilha no LibreOffice); aqui ficam só as funções cujo erro é
 * silencioso e aritmético, que nenhuma das duas pegaria.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { inflateRawSync } from "node:zlib";

import {
  concorda, descricaoDe, escala, escalaComSinal, escalaDaTabela, fracaoDe, INDICADORES_DA_CAPA,
  maiuscula, periodoDe,
  br, dataCurta, dataPorExtenso, inteiroImpresso, projetar,
  COLUNA_DA_CAPA, rotuloCurto, unidadeDaColuna, type Snapshot,
  anteriorDe, fraseVariacaoPib, fraseVariacaoPopulacao, percentualComSinal, variacaoAnterior,
} from "../lib/dados.ts";
import {
  funcoesDoPais, mediana, medianasSaude, medianasSaudeCache, panoramaEstados,
  posicaoNaLista, rankingCache, rankingPessoal,
} from "../lib/nacional.ts";
import {
  compararFuncoes, faixaDaLinha, faixaDe, faixasEmLinha, FAIXA_DA_LETRA, funcoesDe,
  indexarFiscal, saltoSobreAHistoria, type LinhaFiscal,
  funcoesRecentesDe, LETRA_FAIXA, parDeFuncoes,
  contiguos, indiceQuadrimestre, INSTALADO_EM, interrupcoes, naoInstaladosEm, nomePonto, pontoPlausivel, PRESTA_COMO_ESTADO, rotuloPonto,
  nomeQuadrimestre, fraseBimestre, fraseDozeMeses, receitaDe, receitaRecenteDe, rotuloPeriodo, rotuloReceita, ROTULO_FAIXA, saudeDe,
  serieFuncoesDe, serieDePessoal, CODIGO_FAIXA, variacao, slugDe,
  type PontoSerie, type Receita,
} from "../lib/fiscal.ts";
import { posicaoEntre, posicaoNoEstado, rotuloAbaixo } from "../lib/posicao.ts";
import {
  aberturaDe, empatados, escolherFatos, extremidade, fraseDe, fraseEmprego, frasePaisDe, lugarEm,
  MINIMO_ABERTURA, ordenar, rotuloDe, TEMAS, type Emprego, type FatoDoEstado, type Tema,
} from "../lib/abertura.ts";
import { daMesmaRegiao, deEstado, emContracao, medianaDePessoal, type SnapshotRegioes } from "../lib/estado.ts";
import { trilha } from "../lib/jsonld.ts";
import {
  atualizadoEm, caminhosDosFilhos, escaparXml, indiceDeSitemaps, maisRecente,
} from "../lib/sitemap.ts";
import {
  camadasPadrao, cssDasCamadas, dominio, FAIXAS, faixaDoValor, percentuaisPorUf,
} from "../lib/mapa.ts";
import {
  linhasDaUf, medianasCache, medianasDe, medidasDe, PARES_CENSO, rotuloDownload,
  taxasCache, taxasDoPais, medidasDoPais,
} from "../lib/censo.ts";
import {
  EMPRESAS, medianaDaColuna, PARES_TRABALHO, RENDA_CENSO,
} from "../lib/trabalho.ts";
import {
  cagedAnosDe, cagedDe, cagedDeVarios, comSinal, competenciaCurta, contagem, nomeCompetencia,
  POPULACAO_MINIMA_POR_MIL, rankingCaged, totalDoPais, type SnapshotCaged,
  type SnapshotCagedAnos,
} from "../lib/caged.ts";
import {
  emendasDe, emendasDeVarios, mesDeCorte, porHabitante, porHabitanteDaUf, rotuloDoTipo, SEM_PREFEITURA,
  type SnapshotEmendas,
} from "../lib/emendas.ts";
import { xlsx } from "../lib/xlsx.ts";
import { ancoraDe, glossarioAZ, idDoVerbete } from "../lib/glossario.ts";
import { COMO_LER } from "../lib/como-ler.ts";
import {
  cabecalhoMei, dataBr, indiceSimei, linhasMei, milhoes, porMil, simeiDe,
  type SnapshotSimei,
} from "../lib/simei.ts";

// A página do município foi dividida em módulos (item 19 da revisão de
// 11/10/2026). Os testes que leem o TEXTO dela leem o conjunto: o `page.tsx`
// primeiro, depois `apoio.ts`, `contexto.ts`, `json-ld.ts` e os `secao-*.tsx`
// em ordem alfabética. Quem recorta por um marcador precisa saber que o
// `page.tsx` vem na frente (ver o teste do Censo, que lista as seções).
const PASTA_MUNICIPIO = "../app/municipio/[slug]/";
function fonteDoMunicipio(): string {
  const dir = new URL(PASTA_MUNICIPIO, import.meta.url);
  const secoes = fs.readdirSync(dir)
    .filter((n) => /^secao-.*\.tsx$/.test(n)).sort();
  return ["page.tsx", "apoio.ts", "contexto.ts", "json-ld.ts", ...secoes]
    .map((n) => fs.readFileSync(new URL(n, dir), "utf-8")).join("\n");
}

// A página do estado foi dividida do mesmo jeito (item 10 da modernização,
// 16/10/2026): `page.tsx`, `contexto.ts` e os `secao-*.tsx` em ordem alfabética.
const PASTA_ESTADO = "../app/estado/[uf]/";
function fonteDoEstado(): string {
  const dir = new URL(PASTA_ESTADO, import.meta.url);
  const secoes = fs.readdirSync(dir)
    .filter((n) => /^secao-.*\.tsx$/.test(n)).sort();
  return ["page.tsx", "contexto.ts", ...secoes]
    .map((n) => fs.readFileSync(new URL(n, dir), "utf-8")).join("\n");
}

// ------------------------------------------------------------------ posicao

test("posicaoEntre situa o valor entre os comparáveis", () => {
  const p = posicaoEntre(50, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  assert.ok(p);
  assert.equal(p.base, 10);
  assert.equal(p.mediana, 55);
});

test("quem não entregou não conta — e não vira zero", () => {
  // `null` é "não entregou". Tratá-lo como 0 poria o município no fim da fila
  // POR NÃO TER PRESTADO CONTAS, que é o inverso da verdade.
  const valores = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const com = posicaoEntre(50, [...valores, null, null, null]);
  const sem = posicaoEntre(50, valores);
  assert.deepEqual(com?.base, sem?.base);
  assert.deepEqual(com?.mediana, sem?.mediana);
});

test("percentual implausível não empurra os outros um degrau", () => {
  const valores = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const p = posicaoEntre(50, [...valores, 371]);
  assert.equal(p?.base, 10, "371% é erro de preenchimento, não um município caro");
});

test("abaixo de 10 comparáveis não há distribuição, e o certo é dizer isso", () => {
  assert.equal(posicaoEntre(50, [10, 20, 30, 40, 50, 60, 70, 80, 90]), null);
});

test("sem percentual próprio não há posição", () => {
  assert.equal(posicaoEntre(null, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]), null);
});

// --------------------------------------------------------------------- xlsx

/** Descomprime uma entrada do ZIP. Ver `scripts/conferir-xlsx.mjs`. */
function entrada(buf: Buffer, alvo: string): string {
  const fim = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let p = buf.readUInt32LE(fim + 16);
  for (let i = 0; i < buf.readUInt16LE(fim + 10); i += 1) {
    const tn = buf.readUInt16LE(p + 28);
    const nome = buf.toString("utf-8", p + 46, p + 46 + tn);
    if (nome === alvo) {
      const d = buf.readUInt32LE(p + 42);
      const ini = d + 30 + buf.readUInt16LE(d + 26) + buf.readUInt16LE(d + 28);
      return inflateRawSync(
        buf.subarray(ini, ini + buf.readUInt32LE(p + 20)),
      ).toString("utf-8");
    }
    p += 46 + tn + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  throw new Error(`${alvo} não está no pacote`);
}

test("a 27ª coluna é AA, e não AZ nem BA", () => {
  // Errar a base 26 desloca a planilha inteira a partir da 27ª coluna, em
  // silêncio: o arquivo abre, e os números ficam sob os cabeçalhos errados.
  const linha = Array.from({ length: 55 }, (_, i) => `c${i}`);
  const xml = entrada(xlsx([{ nome: "T", linhas: [linha] }]), "xl/worksheets/sheet1.xml");
  for (const [i, esperado] of [[0, "A1"], [25, "Z1"], [26, "AA1"], [27, "AB1"],
                               [51, "AZ1"], [52, "BA1"]] as const) {
    assert.ok(xml.includes(`r="${esperado}"`), `coluna ${i} devia ser ${esperado}`);
  }
});

test("número sai como número; texto, como texto", () => {
  const xml = entrada(
    xlsx([{ nome: "T", linhas: [["cab"], [42, "quarenta e dois"]] }]),
    "xl/worksheets/sheet1.xml",
  );
  assert.ok(xml.includes("<v>42</v>"), "o número virou texto — a soma não fecharia");
  assert.ok(xml.includes('t="inlineStr"'), "o texto perdeu o tipo");
});

test("célula vazia é AUSÊNCIA: não vira zero nem string vazia", () => {
  const xml = entrada(
    xlsx([{ nome: "T", linhas: [["a", "b"], [null, 7]] }]),
    "xl/worksheets/sheet1.xml",
  );
  assert.ok(!xml.includes('r="A2"'), "a ausência ganhou uma célula");
  assert.ok(xml.includes('r="B2"'), "a célula seguinte se perdeu junto");
});

test("o styles.xml existe — sem ele o Excel recusa o arquivo inteiro", () => {
  const buf = xlsx([{ nome: "T", linhas: [["a"]] }]);
  assert.ok(entrada(buf, "xl/styles.xml").includes("styleSheet"));
});

test("dois builds do mesmo dado dão bytes idênticos", () => {
  // A data do ZIP é fixa de propósito: com a data corrente, um `git diff` do
  // artefato deixaria de significar alguma coisa.
  const um = xlsx([{ nome: "T", linhas: [["a", 1]] }]);
  const outro = xlsx([{ nome: "T", linhas: [["a", 1]] }]);
  assert.ok(um.equals(outro));
});

test("caractere de XML no dado não quebra o pacote", () => {
  const xml = entrada(
    xlsx([{ nome: "T", linhas: [["a"], ['Saúde & <Educação> "básica"']] }]),
    "xl/worksheets/sheet1.xml",
  );
  assert.ok(xml.includes("&amp;") && xml.includes("&lt;"));
});

// ---------------------------------------------------------------- descricao

test("a cauda entra quando cabe inteira", () => {
  const d = descricaoDe("Principal.", "Cauda.", 155);
  assert.equal(d, "Principal. Cauda.");
});

test("a cauda é DESCARTADA, não cortada", () => {
  // Ela é idêntica em todas as páginas: é a parte com menos valor de
  // diferenciação, e portanto a que deve ceder primeiro. Cortá-la produzia
  // "do Tesouro Nacional e do…", que parece erro e gasta o pouco que sobrava.
  const principal = "a".repeat(100);
  const d = descricaoDe(principal, "b".repeat(100), 155);
  assert.equal(d, principal);
  assert.ok(!d.includes("…"));
});

test("só o principal excedendo é que se corta — e no espaço, nunca no meio da palavra", () => {
  const d = descricaoDe("palavra ".repeat(30).trim(), "cauda", 40);
  assert.ok(d.endsWith("…"));
  assert.ok(!d.includes(" …"), "sobrou espaço antes das reticências");
  assert.ok(d.length <= 40);
  assert.ok(d.slice(0, -1).split(" ").every((w) => w === "palavra"),
            "cortou no meio de uma palavra");
});

test("principal sem espaço nenhum ainda respeita o limite", () => {
  const d = descricaoDe("x".repeat(200), "cauda", 40);
  assert.ok(d.length <= 40);
});

// -------------------------------------------------------------------- faixas

const LIMITES = { legal: 54, prudencial: 51.3 };

test("quem presta contas como estado NÃO é marcado como faltoso", () => {
  // O Distrito Federal entrega o Anexo 01 na esfera estadual — conferido na
  // fonte, 215 itens. Marcá-lo "sem relatório entregue" é acusar de não
  // prestar contas quem presta, e foi o que o site fez até 04/09/2026.
  const df = 5300108;
  assert.ok(PRESTA_COMO_ESTADO.has(df));
  assert.equal(faixaDe(null, null, LIMITES, false, df), "como-estado");
  // e mesmo se a coleta o marcasse de qualquer outro jeito
  assert.equal(faixaDe(null, null, LIMITES, null, df), "como-estado");
  assert.equal(faixaDe(45, 51.3, LIMITES, true, df), "como-estado");
});

test("um município comum não é afetado pela exceção", () => {
  const comum = 3550308; // São Paulo
  assert.equal(faixaDe(null, null, LIMITES, false, comum), "sem-dado");
  assert.equal(faixaDe(null, null, LIMITES, null, comum), "nao-consultado");
  assert.equal(faixaDe(45, 51.3, LIMITES, true, comum), "abaixo");
  assert.equal(faixaDe(52, 51.3, LIMITES, true, comum), "acima-prudencial");
  assert.equal(faixaDe(60, 51.3, LIMITES, true, comum), "acima-legal");
  assert.equal(faixaDe(371, 51.3, LIMITES, true, comum), "implausivel");
});

test("sem código, o comportamento é o de antes", () => {
  // `codigo` é opcional: quem não o passa não pode receber a faixa nova por
  // acidente, e quem passa não muda de resposta para os demais municípios.
  assert.equal(faixaDe(null, null, LIMITES, false), "sem-dado");
});

test("toda faixa tem rótulo — inclusive a nova", () => {
  // `Record<Faixa, string>` já obriga isso no TypeScript, mas o rótulo vazio
  // passaria: é ele que sai na planilha e no CSV de quem baixa.
  for (const [faixa, rotulo] of Object.entries(ROTULO_FAIXA)) {
    assert.ok(rotulo.length > 3, `faixa ${faixa} sem rótulo utilizável`);
  }
});

// ------------------------------------------------- faixas em linha (busca)

/** O mínimo que `indexarFiscal` lê. */
const fiscalDe = (municipios: unknown[][]) => ({
  limites: LIMITES,
  municipios,
}) as never;

test("a string de faixas casa POSIÇÃO a POSIÇÃO com as linhas", () => {
  // A ordem é o contrato. Se ela escorregar, cada município exibe a situação
  // fiscal do vizinho — e a página continua bem formada, que é o que torna
  // este defeito invisível sem um teste.
  const linhas = [[1], [2], [3], [4]];
  const fiscal = fiscalDe([
    [1, "", "", null, true, 45, 51.3, null, null],   // abaixo
    [2, "", "", null, true, 60, 51.3, null, null],   // acima do legal
    [3, "", "", null, false, null, null, null, null], // não entregou
    [4, "", "", null, true, 52, 51.3, null, null],   // acima do prudencial
  ]);
  assert.equal(faixasEmLinha(linhas, fiscal), "alsp");
});

test("município ausente do snapshot fiscal vira 'não consultado', não 'não entregou'", () => {
  // O primeiro é afirmação sobre nós; o segundo, sobre ele. Trocá-los acusa
  // de não prestar contas quem nunca foi perguntado.
  const faixas = faixasEmLinha([[99]], fiscalDe([]));
  assert.equal(faixas, LETRA_FAIXA["nao-consultado"]);
  assert.notEqual(faixas, LETRA_FAIXA["sem-dado"]);
});

test("o Distrito Federal sai como 'como-estado' também na string", () => {
  assert.equal(
    faixasEmLinha([[5300108]], fiscalDe([
      [5300108, "", "", null, false, null, null, null, null],
    ])),
    LETRA_FAIXA["como-estado"],
  );
});

test("quem ainda não estava instalado NÃO é marcado como faltoso", () => {
  // Boa Esperança do Norte/MT foi instalado em 01/01/2025 (IBGE, conferido em
  // 06/10/2026). Até essa data o site dizia que ele "não entregou o RGF de
  // 2024" -- um relatório que não tinha prefeitura para entregá-lo.
  const ben = 5101837;
  assert.equal(INSTALADO_EM.get(ben), 2025);
  assert.equal(faixaDe(null, null, LIMITES, false, ben, 2024), "nao-instalado");
  assert.equal(faixaDe(null, null, LIMITES, null, ben, 2024), "nao-instalado");
  // A partir do ano da instalação, ele é um município como os outros: se não
  // entregar o de 2025, aí sim é "sem relatório entregue".
  assert.equal(faixaDe(null, null, LIMITES, false, ben, 2025), "sem-dado");
  assert.equal(faixaDe(45, 51.3, LIMITES, true, ben, 2025), "abaixo");
  // Sem exercício não se testa a instalação: nada de adivinhar o ano.
  assert.equal(faixaDe(null, null, LIMITES, false, ben), "sem-dado");
  // E a exceção não alcança um município comum no mesmo exercício.
  assert.equal(faixaDe(null, null, LIMITES, false, 3550308, 2024), "sem-dado");
});

test("a cobertura desconta o não instalado só antes da instalação", () => {
  // A ajuda e o XLSX fazem `consultados - publicaram`; sem este desconto, BEN
  // voltaria a ser contado entre os que não entregaram o de 2024.
  assert.equal(naoInstaladosEm(2024), 1);
  assert.equal(naoInstaladosEm(2025), 0);
});

test("o não instalado sai com a sua letra na string, e só no exercício anterior", () => {
  const linha = [5101837, "", "", null, false, null, null, null, null];
  const comExercicio = (exercicio: number) =>
    ({ limites: LIMITES, exercicio, municipios: [linha] }) as never;
  assert.equal(faixasEmLinha([[5101837]], comExercicio(2024)), LETRA_FAIXA["nao-instalado"]);
  assert.equal(faixasEmLinha([[5101837]], comExercicio(2025)), LETRA_FAIXA["sem-dado"]);
});

test("toda faixa tem uma letra, e toda letra volta à sua faixa", () => {
  // A letra viaja até o navegador e é traduzida de volta lá. Uma faixa nova
  // sem letra viraria `undefined` no filtro — silenciosamente sem resultado.
  const letras = Object.values(LETRA_FAIXA);
  assert.equal(new Set(letras).size, letras.length, "duas faixas com a mesma letra");
  for (const [faixa, letra] of Object.entries(LETRA_FAIXA)) {
    assert.equal(letra.length, 1, `a letra de ${faixa} não tem 1 caractere`);
    assert.equal(FAIXA_DA_LETRA[letra], faixa);
  }
  assert.equal(Object.keys(LETRA_FAIXA).length, Object.keys(ROTULO_FAIXA).length);
});

// ----------------------------------------------------------- panorama nacional

test("a mediana de lista vazia é null, nunca zero", () => {
  assert.equal(mediana([]), null);
  assert.equal(mediana([5]), 5);
  assert.equal(mediana([1, 2, 3, 4]), 2.5);
  assert.equal(mediana([3, 1, 2]), 2, "não ordenou antes de tirar o meio");
});

test("o panorama não conta como faltoso quem presta contas como estado", () => {
  // O DF sai das DUAS contas: nem no denominador nem entre os que faltaram.
  // Contá-lo derrubaria a taxa de entrega de uma unidade inteira para 0%.
  const fiscal = {
    limites: LIMITES,
    municipios: [
      [5300108, "Brasília", "DF", null, false, null, null, null, null],
      [3550308, "São Paulo", "SP", null, true, 40, 51.3, null, null],
      [3509502, "Campinas", "SP", null, false, null, null, null, null],
    ],
  } as never;
  const p = panoramaEstados(fiscal);
  assert.equal(p.find((x) => x.uf === "DF"), undefined,
    "o DF entrou no panorama sem ter relatório municipal para comparar");
  const sp = p.find((x) => x.uf === "SP")!;
  assert.equal(sp.municipios, 2);
  assert.equal(sp.publicaram, 1);
  assert.equal(sp.taxa, 50);
});

test("o implausível não entra na mediana do estado", () => {
  const municipios = Array.from({ length: 12 }, (_, i) => [
    1000 + i, `M${i}`, "XX", null, true, 40 + i, 51.3, null, null,
  ]);
  const semErro = panoramaEstados({ limites: LIMITES, municipios } as never)[0]!;
  const comErro = panoramaEstados({
    limites: LIMITES,
    municipios: [...municipios, [9999, "Erro", "XX", null, true, 371, 51.3, null, null]],
  } as never)[0]!;
  assert.equal(semErro.mediana, comErro.mediana,
    "371% deslocou a mediana do estado — é erro de preenchimento, não gasto");
  assert.equal(comErro.base, semErro.base);
});

test("cartão do estado: abaixo de 10 valores a mediana é null, e com 10 sai", () => {
  // A mesma régua do panorama (`MINIMO_MEDIANA`): o cartão diz "base
  // insuficiente" em vez de uma mediana de 3 municípios.
  assert.equal(medianaDePessoal([40, 41, 42, 43, 44, 45, 46, 47, 48]), null);
  assert.equal(medianaDePessoal([]), null);
  assert.equal(medianaDePessoal([40, 41, 42, 43, 44, 45, 46, 47, 48, 49]), 44.5);
});

test("abaixo de 10 comparáveis o estado não ganha mediana", () => {
  const poucos = Array.from({ length: 9 }, (_, i) => [
    2000 + i, `P${i}`, "YY", null, true, 45, 51.3, null, null,
  ]);
  assert.equal(panoramaEstados({ limites: LIMITES, municipios: poucos } as never)[0]!.mediana,
    null, "9 municípios não descrevem um estado");
});

test("posicaoNaLista conta quem está estritamente abaixo", () => {
  // Empate NÃO conta como "abaixo": dois estados com a mesma taxa não estão um
  // acima do outro, e afirmar que estão inventa uma ordem.
  assert.deepEqual(posicaoNaLista(50, [10, 50, 50, 90]), { abaixo: 1, de: 4 });
  assert.deepEqual(posicaoNaLista(10, [10, 50]), { abaixo: 0, de: 2 });
});

// ------------------------------------------------------- funções no país

test("o país soma valores absolutos, não médias de percentual", () => {
  // Se somasse percentuais, um município de 3 mil habitantes pesaria o mesmo
  // que São Paulo na composição do gasto do Brasil.
  const fiscal = {
    limites: LIMITES,
    municipios: [],
    funcoes: {
      periodo: 6,
      rotulos: ["Educação", "Saúde"],
      exercicios: [{
        exercicio: 2024,
        porMunicipio: {
          // um grande: 900 em Educação, 100 em Saúde
          "1": [1000, [[0, 900], [1, 100]]],
          // um pequeno com a proporção INVERSA: 1 e 9
          "2": [10, [[0, 1], [1, 9]]],
        },
      }],
    },
  } as never;
  const p = funcoesDoPais(fiscal)!;
  assert.equal(p.total, 1010);
  assert.equal(p.municipios, 2);
  // Educação: 901 de 1010 = 89,2%. Pela média das fatias daria 90% e 10%
  // trocados de lugar entre os dois — a proporção do pequeno pesaria igual.
  assert.equal(p.fatias[0]!.nome, "Educação");
  assert.ok(Math.abs(p.fatias[0]!.percentual! - 89.207) < 0.01);
});

test("rótulo faltante não imprime 'undefined' na página", () => {
  const fiscal = {
    limites: LIMITES, municipios: [],
    funcoes: {
      periodo: 6,
      rotulos: ["Educação"],
      exercicios: [{
        exercicio: 2024,
        porMunicipio: { "1": [100, [[0, 60], [7, 40]]] },
      }],
    },
  } as never;
  const p = funcoesDoPais(fiscal)!;
  const orfa = p.fatias.find((f) => f.nome !== "Educação")!;
  assert.equal(orfa.nome, "Função 7");
  assert.ok(!orfa.nome.includes("undefined"));
});

test("sem bloco de funções, o país é null — não um total zerado", () => {
  assert.equal(funcoesDoPais({ limites: LIMITES, municipios: [] } as never), null);
});

// ------------------------------------------------------------- IndexNow

test("a chave do IndexNow no script é EXATAMENTE a do arquivo público", () => {
  // O protocolo compara as duas. Divergindo, toda submissão volta 403 — e o
  // 403 só aparece quando alguém roda o envio, que pode ser semanas depois de
  // a divergência entrar. É o tipo de defeito que não dói onde nasce.
  const script = fs.readFileSync("scripts/indexnow.mjs", "utf-8");
  const noScript = script.match(/^const CHAVE = "([^"]+)";$/m)?.[1];
  assert.ok(noScript, "não achei a constante CHAVE no script");

  const arquivo = `public/${noScript}.txt`;
  assert.ok(fs.existsSync(arquivo),
    `o arquivo público da chave não existe: ${arquivo}`);

  const conteudo = fs.readFileSync(arquivo, "utf-8");
  assert.equal(conteudo, noScript,
    "o conteúdo do arquivo difere da chave — inclusive quebra de linha no fim conta");
  // A regra do protocolo: 8 a 128 caracteres, só letras, números e hífen.
  assert.match(noScript, /^[a-zA-Z0-9-]{8,128}$/);
});

// ---------------------------------------------------- posição no estado

test("posicaoNoEstado situa sem classificar", () => {
  const p = posicaoNoEstado(30, [10, 20, 30, 40, 50]);
  assert.deepEqual(p, { abaixo: 2, acima: 2, de: 5, mediana: 30 });
});

test("quem não tem o valor fica FORA da conta, não no fim", () => {
  // Não saber a população de um município não o torna o menor do estado, e um
  // denominador que inclui desconhecidos descreve outra coisa.
  const com = posicaoNoEstado(30, [10, 20, 30, 40, 50, null, null, undefined]);
  const sem = posicaoNoEstado(30, [10, 20, 30, 40, 50]);
  assert.deepEqual(com, sem);
});

test("abaixo do mínimo não há posição — o Distrito Federal tem um município", () => {
  assert.equal(posicaoNoEstado(30, [30]), null);
  assert.equal(posicaoNoEstado(30, [10, 20, 30, 40]), null);
  assert.ok(posicaoNoEstado(30, [10, 20, 30, 40, 50]));
});

test("sem valor próprio não há posição", () => {
  assert.equal(posicaoNoEstado(null, [10, 20, 30, 40, 50]), null);
  assert.equal(posicaoNoEstado(undefined, [10, 20, 30, 40, 50]), null);
  assert.equal(posicaoNoEstado(NaN, [10, 20, 30, 40, 50]), null);
});

test("empate não conta como estar acima", () => {
  assert.equal(posicaoNoEstado(30, [30, 30, 30, 30, 30])!.abaixo, 0);
});

// ------------------------------------------------------------ concordância

test("um estado com UM município não vira \"1 dos 1 municípios\"", () => {
  // O Distrito Federal tem um município, e a concordância singular mordeu TRÊS
  // vezes em 04/09/2026 — "Os 1 municípios", "0 de 0 que entregaram", "1 dos 1
  // municípios não têm". Cada uma foi remendada onde apareceu; a seguinte
  // apareceu em outro lugar. Este teste é o que impede a quarta.
  assert.equal(fracaoDe(1, 1), "o único município");
  assert.equal(fracaoDe(0, 1), "nenhum município");
  assert.equal(concorda(1, 1, "não tem", "não têm"), "não tem");
});

test("a fração comum sai no plural", () => {
  assert.equal(fracaoDe(388, 399), "388 dos 399 municípios");
  assert.equal(concorda(388, 399, "não tem", "não têm"), "não têm");
});

test("um entre muitos usa \"de\", não \"dos\"", () => {
  assert.equal(fracaoDe(1, 497), "1 de 497 municípios");
  assert.equal(concorda(1, 497, "não tem", "não têm"), "não tem");
});

test("o substantivo é parametrizável e pluraliza junto", () => {
  assert.equal(fracaoDe(3, 27, "estado"), "3 dos 27 estados");
  assert.equal(fracaoDe(1, 1, "estado"), "o único estado");
});

test("a parte inteira é lida do TEXTO, com o arredondamento já aplicado", () => {
  // A regra sozinha, porque ela decide concordância em dois lugares: a escala
  // monetária e a frase do deslocamento na página de ajuda.
  assert.equal(inteiroImpresso(1.9995, 2), 2);   // `br` imprime "2,00"
  assert.equal(inteiroImpresso(1.9, 2), 1);      // "1,90"
  assert.equal(inteiroImpresso(999.7, 0), 1000); // "1.000" — o ponto é milhar
  assert.equal(inteiroImpresso(-2.4, 2), 2);     // o sinal não conta
  assert.equal(inteiroImpresso(0.4), 0);         // "0"
});

test("o plural de `escala` concorda com o número IMPRESSO", () => {
  // Achado em 15/09/2026, **no ar**: as páginas de Ulianópolis/PA e Patos/PB
  // publicavam "R$ 2,00 bilhão". O PIB das duas é R$ 1.999,x milhões — a
  // função decidia o plural por `Math.floor` do número EXATO (1) e imprimia o
  // ARREDONDADO ("2,00"). O texto contradizia a si mesmo.
  //
  // É a mesma família de `fracaoDe`, que existe por três erros de concordância
  // no mesmo dia: quando o número mostrado e o número que decide a palavra são
  // calculados separados, eles divergem na borda.
  assert.equal(escala(1_999_500_000).curto, "R$ 2,00 bilhões");
  assert.equal(escala(1_996_000_000).curto, "R$ 2,00 bilhões");
  assert.equal(escala(1_999_000).curto, "R$ 2,00 milhões");

  // E o caso comum não se mexe.
  assert.equal(escala(1_500_000_000).curto, "R$ 1,50 bilhão");
  assert.equal(escala(1_000_000_000).curto, "R$ 1,00 bilhão");
  assert.equal(escala(2_000_000_000).curto, "R$ 2,00 bilhões");
  assert.equal(escala(2_510_000_000).curto, "R$ 2,51 bilhões");
});

test("arredondar até 1.000 sobe de escala, em vez de imprimir a menor", () => {
  // Mesma causa, outro sintoma: a escala é escolhida ANTES de arredondar, e
  // 999,7 bilhões imprime "1.000". "R$ 1.000 bilhões" é exatamente o número
  // que obriga a conta de cabeça que `escala` existe para evitar — e foi o
  // motivo de o trilhão ter sido acrescentado em 03/09/2026.
  assert.equal(escala(999_700_000_000).curto, "R$ 1,00 trilhão");
  assert.equal(escala(999_700_000).curto, "R$ 1,00 bilhão");
  assert.equal(escala(999_400_000_000).curto, "R$ 999 bilhões");

  // Negativo cai nas mesmas bordas, e o sinal sobrevive.
  assert.equal(escala(-1_999_500_000).curto, "R$ -2,00 bilhões");
});

// ------------------------------------------------------------- enxugar

test("a regra do enxugar é lista do que SAI, nunca do que fica", () => {
  // A primeira versão era "apagar todo .txt menos o robots.txt", e teria
  // apagado a CHAVE DO INDEXNOW — um .txt na raiz cujo sumiço só apareceria
  // semanas depois, como 403 no próximo envio. Lista de exclusão apodrece a
  // cada arquivo novo em `public/`; lista de inclusão erra para o lado seguro.
  const fonte = fs.readFileSync("scripts/enxugar.mjs", "utf-8");

  // `ehPayload` decide o que sai. Ela tem de exigir uma marca do Next, nunca
  // apenas a extensão.
  assert.match(fonte, /__next\./,
    "a regra não menciona o prefixo do Next — está apagando por extensão?");
  assert.match(fonte, /index\.html/,
    "`index.txt` só é payload ao lado de um index.html; a condição sumiu");

  // E o script se recusa a terminar sem a chave preservada.
  assert.match(fonte, /chave do IndexNow NÃO está entre os mantidos/,
    "sumiu a verificação final que protege a chave");
});

// ----------------------------------------------------------------- projetar

/** Um snapshot mínimo com quatro indicadores, na ordem das colunas. */
function snapshotFalso(): Snapshot {
  const ind = (codigo: string) => ({
    codigo, nome: codigo, unidade: "Pessoas", agregado: 1, variavel: 1,
    periodo: "2022", origem: null, coletadoEm: "2026-09-04T00:00:00+00:00",
    totalRegiao: null,
  });
  return {
    geradoEm: "2026-09-04T00:00:00+00:00", fonte: "teste",
    colunas: ["codigo", "nome", "uf", "a", "b", "c", "d"],
    indicadores: [ind("a"), ind("b"), ind("c"), ind("d")],
    ufs: [],
    municipios: [
      [1, "Um", "AA", 10, 20, 30, 40],
      [2, "Dois", "BB", 11, null, 33, 44],
    ],
  };
}

test("projetar recorta as colunas pedidas, na ordem pedida", () => {
  const p = projetar(snapshotFalso(), ["c", "a"]);
  assert.deepEqual(p.indicadores.map((i) => i.codigo), ["c", "a"]);
  assert.deepEqual(p.linhas, [
    [1, "Um", "AA", 30, 10],
    [2, "Dois", "BB", 33, 11],
  ]);
});

test("projetar preserva a ordem das LINHAS, que é contrato com faixasEmLinha", () => {
  // Se a projeção reordenasse, cada município exibiria a situação fiscal do
  // vizinho — e a página continuaria bem formada, que é o que torna esse
  // defeito difícil de ver.
  const s = snapshotFalso();
  const p = projetar(s, ["a"]);
  assert.deepEqual(p.linhas.map((l) => l[0]), s.municipios.map((l) => l[0]));
});

test("projetar preserva a AUSÊNCIA como null, nunca como zero", () => {
  const p = projetar(snapshotFalso(), ["b"]);
  assert.equal(p.linhas[1]![3], null);
});

test("projetar LEVANTA quando o indicador não existe", () => {
  // Omitir em silêncio faria a capa renderizar uma coluna a menos sem dizer por
  // quê: um indicador renomeado no motor Python sumiria da tela sem nada
  // quebrar, que é a classe de defeito mais fácil de nunca descobrir.
  assert.throws(() => projetar(snapshotFalso(), ["a", "inexistente"]),
                /inexistente/);
});

test("os indicadores da capa continuam sendo três", () => {
  // Sentinela: com os dez do Censo 2022 no snapshot, iterar tudo daria 13
  // cartões e 13 colunas numéricas, e mandaria +149 KB comprimidos nas props
  // de toda visita. Se esta lista crescer, que seja por decisão.
  assert.equal(INDICADORES_DA_CAPA.length, 3);
});

// -------------------------------------------------------------------- censo

test("medidasDe calcula o percentual do par, e o absoluto sobrevive", () => {
  // Volta Redonda/RJ, valores reais do Censo 2022.
  const m = medidasDe({
    "esgoto-rede": 94063, "domicilios-total": 97991,
  }).find((x) => x.chave === "esgoto")!;
  assert.equal(m.parte, 94063);
  assert.equal(m.total, 97991);
  assert.ok(Math.abs(m.percentual! - 95.99) < 0.01);
});

test("ausência de dado vira null, NUNCA zero", () => {
  // Um município sem dado de esgoto não tem 0% de esgoto: tem 0 de informação.
  // (O `-` do IBGE, que É zero, já chega aqui como 0 desde 29/09/2026.) Confundir os dois
  // é como um painel passa a mentir sem ninguém notar.
  for (const valores of [
    { "esgoto-rede": null, "domicilios-total": 100 },
    { "esgoto-rede": 50, "domicilios-total": null },
    {},
  ]) {
    const m = medidasDe(valores).find((x) => x.chave === "esgoto")!;
    assert.equal(m.percentual, null);
  }
});

test("denominador zero não vira divisão por zero nem 0%", () => {
  const m = medidasDe({ "esgoto-rede": 0, "domicilios-total": 0 })
    .find((x) => x.chave === "esgoto")!;
  assert.equal(m.percentual, null);
});

test("zero de verdade continua sendo zero", () => {
  // Costa Marques/RO tem 0,0% de esgoto, e isso É um fato, não uma ausência.
  const m = medidasDe({ "esgoto-rede": 0, "domicilios-total": 1500 })
    .find((x) => x.chave === "esgoto")!;
  assert.equal(m.percentual, 0);
  assert.notEqual(m.percentual, null);
});

test("medianasDe ignora quem não tem as duas pontas", () => {
  const colunas = ["codigo", "esgoto-rede", "domicilios-total"];
  const linhas = [
    [1, 50, 100],     // 50%
    [2, 10, 100],     // 10%
    [3, 90, 100],     // 90%
    [4, null, 100],   // sem numerador: fora
    [5, 30, null],    // sem denominador: fora
    [6, 5, 0],        // denominador zero: fora
  ];
  assert.equal(medianasDe(linhas, colunas)["esgoto"], 50);
});

test("mediana de município NÃO é a taxa do país", () => {
  // Dois municípios pequenos sem esgoto e um grande com esgoto: a mediana dos
  // municípios é 0% e a taxa do conjunto é 90%. Os dois são corretos e dizem
  // coisas opostas -- é o caso real do esgoto (26,9% contra 64,7%), e a razão
  // de a página nunca poder chamar um de outro.
  const colunas = ["codigo", "esgoto-rede", "domicilios-total"];
  const linhas = [[1, 0, 10], [2, 0, 10], [3, 900, 1000]];
  assert.equal(medianasDe(linhas, colunas)["esgoto"], 0);
  const totalParte = 0 + 0 + 900;
  const totalTudo = 10 + 10 + 1000;
  assert.ok(Math.abs((totalParte * 100) / totalTudo - 88.2) < 0.1);
});

test("todo par aponta para indicador que existe no snapshot", () => {
  // Sentinela: um indicador renomeado no motor Python faria a página exibir
  // travessão em toda linha, sem nada quebrar -- e sem nada acusar.
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  for (const par of PARES_CENSO) {
    assert.ok(snapshot.colunas.includes(par.numerador),
      `numerador ausente no snapshot: ${par.numerador}`);
    assert.ok(snapshot.colunas.includes(par.denominador),
      `denominador ausente no snapshot: ${par.denominador}`);
  }
});

test("taxa do país NÃO é a mediana dos municípios", () => {
  // O caso real do esgoto, em miniatura: dois municípios pequenos sem rede e um
  // grande com rede. A mediana municipal é 0% e a taxa do país 88%. Confundi-los
  // troca "a maioria dos municípios não tem" por "a maioria das casas tem".
  const colunas = ["codigo", "esgoto-rede", "domicilios-total"];
  const linhas = [[1, 0, 10], [2, 0, 10], [3, 900, 1000]];
  assert.equal(medianasDe(linhas, colunas)["esgoto"], 0);
  assert.ok(Math.abs(taxasDoPais(linhas, colunas)["esgoto"]! - 88.24) < 0.01);
});

test("taxa do país ignora quem tem só uma das pontas", () => {
  // Somar um numerador cujo denominador falta inflaria a taxa em silêncio --
  // e o resultado passaria de 100%, que é plausível o bastante para ninguém
  // olhar duas vezes.
  const colunas = ["codigo", "esgoto-rede", "domicilios-total"];
  const linhas = [[1, 50, 100], [2, 900, null]];
  assert.equal(taxasDoPais(linhas, colunas)["esgoto"], 50);
});

test("a página não crava percentual do Censo em texto", () => {
  // O defeito que este teste impede: a primeira versão da ressalva escreveu
  // "26,9%" à mão -- número medido numa categoria de esgoto que nem era a
  // exibida -- enquanto a tabela ao lado mostrava 32,6%. Nenhum teste pegava,
  // porque continua sendo uma frase bem formada.
  // Antes da divisão o recorte ia de "Como se vive em" até o fim do arquivo:
  // a seção do Censo, a de trabalho, a de vizinhos, a de baixar e o rodapé.
  // A do Censo e o rodapé seguem no `page.tsx`; as outras três são módulos.
  const dir = new URL(PASTA_MUNICIPIO, import.meta.url);
  const pagina = fs.readFileSync(new URL("page.tsx", dir), "utf-8");
  const secao = [
    pagina.slice(pagina.indexOf("Como se vive em")),
    ...["secao-trabalho.tsx", "secao-vizinhos.tsx", "secao-baixar.tsx"]
      .map((n) => fs.readFileSync(new URL(n, dir), "utf-8")),
  ].join("\n");
  assert.ok(secao.includes("Trabalho e renda") || secao.includes("trabalho-e-renda"),
    "o recorte deixou de cobrir a seção de trabalho");
  const cravados = [...secao.matchAll(/<strong>\s*\d+[.,]\d+%/g)].map((m) => m[0]);
  assert.deepEqual(cravados, [],
    `percentual escrito à mão na seção do Censo: ${cravados.join(", ")}`);
});

test("todo indicador do snapshot tem rótulo ÚNICO no download", () => {
  // O defeito que este teste impede, achado em 05/09/2026 lendo o CSV baixado:
  // o nome vem da VARIÁVEL do IBGE, e com classificação quatro indicadores
  // compartilham a mesma. O arquivo saía com quatro linhas "Domicílios
  // particulares permanentes ocupados" -- 97.180, 97.991, 94.063 e 97.672 --
  // e nada dizendo qual era água, total, esgoto ou lixo.
  //
  // Na tela nunca apareceu, porque a página nomeia cada linha. O arquivo viaja
  // SEM a página, e é ele que alguém republica.
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  const rotulos = snapshot.indicadores.map(
    (i: { codigo: string; nome: string }) => rotuloDownload(i.codigo, i.nome));
  const repetidos = rotulos.filter(
    (r: string, i: number) => rotulos.indexOf(r) !== i);
  assert.deepEqual([...new Set(repetidos)], [],
    `rótulo repetido no download: ${[...new Set(repetidos)].join(" | ")}`);
});

test("indicador sem classificação mantém o nome da fonte", () => {
  // Repetir PIB e população na lista de rótulos criaria uma segunda verdade a
  // manter, que divergiria da fonte no dia em que o IBGE renomeasse a variável.
  assert.equal(rotuloDownload("pib-municipal", "Produto Interno Bruto"),
               "Produto Interno Bruto");
});

// --------------------------------------------------------------------- mapa

test("faixaDoValor reparte 0 a 100 em cinco faixas, e a ausência fica fora", () => {
  assert.equal(faixaDoValor(0), 0);
  assert.equal(faixaDoValor(19.9), 0);
  assert.equal(faixaDoValor(20), 1);
  assert.equal(faixaDoValor(99.9), 4);
  assert.equal(faixaDoValor(100), 4, "100% tem de cair na última, não fora dela");
  assert.equal(faixaDoValor(null), null);
  assert.equal(faixaDoValor(NaN), null);
});

test("UF sem uma das pontas fica sem faixa, e não em 0%", () => {
  // Cinza dizendo "sem dado" e azul-claro dizendo "quase nada" são afirmações
  // opostas sobre um estado. Confundi-las é o defeito que este site existe
  // para não cometer.
  const r = percentuaisPorUf(
    [{ sigla: "AA", totais: { n: 5, d: 10 } },
     { sigla: "BB", totais: { n: null, d: 10 } },
     { sigla: "CC", totais: { n: 5, d: 0 } }],
    "n", "d");
  assert.equal(r["AA"], 50);
  assert.equal(r["BB"], null);
  assert.equal(r["CC"], null, "denominador zero não é 0%, é ausência");
});

test("faixaDoValor usa os extremos da camada, não 0 a 100", () => {
  // Com 0-100 fixo, o ensino superior (8% a 33% entre os estados) caía inteiro
  // nas duas primeiras faixas: um mapa de uma cor só.
  assert.equal(faixaDoValor(10, 10, 40), 0);
  assert.equal(faixaDoValor(39.9, 10, 40), 4);
  assert.equal(faixaDoValor(5, 10, 40), 0, "abaixo do mínimo cai na primeira");
  assert.equal(faixaDoValor(50, 10, 40), 4, "acima do máximo cai na última");
  assert.equal(faixaDoValor(20, 40, 40), null, "domínio vazio não inventa faixa");
});

test("dominio arredonda os extremos para fora, e sem valor vale 0 a 100", () => {
  assert.deepEqual(dominio({ A: 8.3, B: 32.9, C: null }, 10), { min: 0, max: 40 });
  assert.deepEqual(dominio({ A: 52310, B: 9100 }, 10000), { min: 0, max: 60000 });
  assert.deepEqual(dominio({ A: 30 }, 10), { min: 30, max: 40 },
    "um valor só ainda dá uma rampa de largura positiva");
  assert.deepEqual(dominio({ A: null }, 10), { min: 0, max: 100 });
});

test("cssDasCamadas cobre toda camada padrão, toda faixa e a ausência", () => {
  // Gerado da mesma lista que desenha o mapa: a divergência entre camadas e
  // regras de cor, que um teste antes vigiava, deixa de poder existir. Este
  // teste cobra que o gerador cubra tudo e recuse chave que vire injeção.
  const ufs = [{ sigla: "AA", totais: {} }];
  const camadas = camadasPadrao(ufs, [{ uf: "AA", municipios: 1, taxa: 50, mediana: 40 }]);
  assert.ok(camadas.length >= 11, `esperava 11 camadas, achei ${camadas.length}`);
  const chaves = camadas.map((c) => c.chave);
  assert.equal(new Set(chaves).size, chaves.length, "chave repetida");
  const css = cssDasCamadas(chaves, { bloco: "b", uf: "u", texto: "t", extremos: "e" });
  for (const k of chaves) {
    for (let i = 0; i < FAIXAS; i++) {
      assert.ok(css.includes(`input[value="${k}"]:checked) .u[data-${k}="${i}"]{fill:var(--mapa-${i})}`),
        `camada "${k}" sem a faixa ${i}`);
    }
    assert.ok(css.includes(`.u[data-${k}="sem"]{fill:url(#mapa-sem-dado)`), `camada "${k}" sem hachura`);
    assert.ok(css.includes(`.t[data-de="${k}"]{display:block}`), `camada "${k}" sem legenda`);
    assert.ok(css.includes(`.e[data-de="${k}"]{display:contents}`), `camada "${k}" sem extremos`);
  }
  assert.throws(() => cssDasCamadas(['x"]{}*{'], { bloco: "b", uf: "u", texto: "t", extremos: "e" }));
});

test("legenda do mapa não traz afirmação fixa sobre os estados", () => {
  // A legenda da entrega dizia "estados vizinhos ficam em extremos opostos",
  // digitado: verdade no dia, e continuaria impressa se o dado mudasse.
  const camadas = camadasPadrao([], []);
  for (const c of camadas) {
    assert.doesNotMatch(c.legenda, /vizinh|extremos opostos|padrão regional/i, c.chave);
  }
});

test("PIB por habitante do mapa usa a população do Censo 2022, em reais", () => {
  const [c] = camadasPadrao(
    [{ sigla: "AA", totais: { "pib-municipal": 1000, "populacao-censo-2022": 20 } }], [])
    .filter((x) => x.chave === "pib-habitante");
  assert.equal(c!.formato, "reais");
  assert.equal(c!.valores["AA"], 50000, "1.000 mil reais / 20 pessoas = R$ 50 mil");
});

test("emContracao cobre as três preposições, e as 27 UFs", () => {
  assert.equal(emContracao("do Rio Grande do Sul"), "no Rio Grande do Sul");
  assert.equal(emContracao("da Bahia"), "na Bahia");
  assert.equal(emContracao("de Alagoas"), "em Alagoas");
  assert.equal(emContracao("do Distrito Federal"), "no Distrito Federal");
  // Entrada fora do formato volta como veio: texto estranho e visível é melhor
  // que preposição inventada, que passa despercebida.
  assert.equal(emContracao("Sergipe"), "Sergipe");
});

test("deEstado: as 27 UFs do snapshot, com a preposição do nome", () => {
  // A tabela é escrita à mão; o snapshot é quem diz quais UFs existem. Uma UF
  // sem linha sairia "de CE", e uma contração fora de de/do/da quebraria a
  // derivação do emContracao ("Como se vive ...") sem que ninguém percebesse.
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  assert.equal(snapshot.ufs.length, 27);
  for (const uf of snapshot.ufs as { sigla: string; nome: string }[]) {
    const de = deEstado(uf.sigla);
    assert.match(de, /^(de|do|da) /, `${uf.sigla}: "${de}"`);
    assert.ok(de.endsWith(` ${uf.nome}`), `${uf.sigla}: "${de}" não termina em ${uf.nome}`);
    assert.notEqual(emContracao(de), de, `contração não derivável: "${de}"`);
  }
  assert.equal(deEstado("CE"), "do Ceará");
  assert.equal(deEstado("ba"), "da Bahia");
  assert.equal(deEstado("SE"), "de Sergipe");
});

test("nenhuma página escreve 'de' colado ao nome do estado", () => {
  // "Outros municípios de Ceará" ficou no ar porque a frase montava a
  // preposição à mão, ao lado de duas tabelas que a resolviam. A preposição
  // antes do nome de UF sai de `deEstado`, e esta varredura cobra isso.
  const raiz = new URL("../app/", import.meta.url);
  const achados: string[] = [];
  const colado = /\b(?:de|em)(?:\{" "\})?\s*(?:\{|\$\{)\s*(?:r\.)?(?:uf|estado)\??\.nome/g;
  for (const nome of fs.readdirSync(raiz, { recursive: true }) as string[]) {
    if (!nome.endsWith(".tsx") && !nome.endsWith(".ts")) continue;
    const texto = fs.readFileSync(new URL(nome.replaceAll("\\", "/"), raiz), "utf-8");
    for (const m of texto.matchAll(colado)) achados.push(`${nome}: ${m[0]}`);
  }
  assert.deepEqual(achados, []);
});

test("os totais do país pareiam as pontas, como taxasDoPais", () => {
  // A capa usa os totais somados por UF; as medianas e taxas vêm dos
  // municípios. Se as duas agregações discordassem, a página mostraria dois
  // números do mesmo fato -- e nenhum teste pegaria, porque cada um está certo
  // no seu caminho.
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  const porUf = medidasDoPais(snapshot.municipios, snapshot.colunas);
  const porMunicipio = taxasDoPais(snapshot.municipios, snapshot.colunas);
  for (const m of porUf) {
    if (m.percentual === null) continue;
    const outro = porMunicipio[m.chave];
    assert.ok(outro !== null && outro !== undefined,
      `${m.chave} sem taxa pelos municípios`);
    assert.ok(Math.abs(m.percentual - outro!) < 0.01,
      `${m.chave}: ${m.percentual.toFixed(3)}% em medidasDoPais contra ` +
      `${outro!.toFixed(3)}% em taxasDoPais`);
  }
});

test("as três páginas comparam contra coisas DIFERENTES, e dizem qual", () => {
  // O risco que o componente compartilhado cria: a coluna de comparação é do
  // chamador, e trocá-la seria erro grave e invisível. No esgoto, a mediana dos
  // municípios é 32,6% e a taxa do país é 64,7% -- as duas corretas, e a página
  // continuaria bem formada com qualquer uma no lugar da outra.
  const ler = (rel: string) =>
    fs.readFileSync(new URL(rel, import.meta.url), "utf-8");
  const muni = fonteDoMunicipio();
  const est = fonteDoEstado();

  const rotuloDe = (src: string) => {
    const i = src.indexOf("<TabelaCenso");
    assert.notEqual(i, -1, "TabelaCenso não é usada nesta página");
    const m = src.slice(i, i + 500).match(/rotulo:\s*"([^"]+)"/);
    assert.ok(m, "TabelaCenso sem rótulo de comparação");
    return m![1];
  };
  const capa = ler("../app/page.tsx");
  const rMuni = rotuloDe(muni);
  const rEst = rotuloDe(est);
  const rCapa = rotuloDe(capa);

  assert.match(rMuni, /[Mm]ediana/,
    `no município a comparação é a mediana dos municípios, achei "${rMuni}"`);
  assert.match(rEst, /Brasil/,
    `no estado a comparação é a taxa do país, achei "${rEst}"`);
  // Na capa a coluna "Aqui" JÁ é o Brasil, então a vizinha tem de ser a
  // mediana -- comparar o país com o país não diria nada.
  assert.match(rCapa, /[Mm]ediana/,
    `na capa a comparação é a mediana dos municípios, achei "${rCapa}"`);
  assert.notEqual(rMuni, rEst, "município e estado não podem comparar com o mesmo");

  // E a coluna do VALOR: "Aqui" serve ao município e ao estado, e mente na capa.
  const valorDe = (src: string) => {
    const i = src.indexOf("<TabelaCenso");
    const m = src.slice(i, i + 500).match(/rotuloValor="([^"]+)"/);
    return m ? m[1] : "Aqui";
  };
  assert.equal(valorDe(muni), "Aqui");
  assert.equal(valorDe(est), "Aqui");
  assert.match(valorDe(capa), /Brasil/,
    `na capa a coluna do valor é o país, achei "${valorDe(capa)}"`);
});

test("a página do município mantém a ressalva que separa mediana de taxa", () => {
  // Enquanto a coluna vizinha for a MEDIANA dos municípios, a página precisa
  // dizer que ela não é a taxa do país -- senão o leitor conclui que 32,6% dos
  // domicílios brasileiros têm esgoto, e são 64,7%.
  const muni = fonteDoMunicipio();
  assert.ok(muni.includes("As medianas ao lado são dos municípios, não a taxa do estado nem a do país"),
    "a ressalva sumiu da página do município");
});

test("a unidade aparece onde informa, e some onde é ruído", () => {
  // "Pessoas" depois de "População" custava 60px por coluna e não dizia nada --
  // e foi o que fez a tabela de estados esconder a última coluna atrás da
  // rolagem. "Mil reais" depois de "PIB" é o oposto: sem ela, erra-se por mil.
  //
  // A primeira versão INFERIA isso comparando as palavras, e estava errada:
  // "população" não contém "pessoa". Declarar é o que funciona.
  assert.equal(unidadeDaColuna("populacao-censo-2022"), "");
  assert.equal(unidadeDaColuna("populacao-estimada"), "");
  assert.equal(unidadeDaColuna("pib-municipal"), "mil reais");
  assert.equal(unidadeDaColuna("indicador-que-nao-existe"), "");
});

test("todo indicador da capa tem rótulo curto", () => {
  // Sentinela: um indicador novo na capa sem rótulo curto cai no nome da
  // variável do IBGE e a tabela volta a transbordar -- sem erro e sem aviso.
  for (const c of INDICADORES_DA_CAPA) {
    assert.ok(COLUNA_DA_CAPA[c], `indicador da capa sem entrada de coluna: ${c}`);
    assert.notEqual(rotuloCurto(c, "NOME LONGO DA VARIÁVEL"), "NOME LONGO DA VARIÁVEL",
      `indicador da capa sem rótulo curto: ${c}`);
  }
});

// ------------------------------------------------------- série de funções

/** Três exercícios, com o município 1 declarando em todos menos 2022. */
function fiscalComSerie(): never {
  return {
    limites: LIMITES,
    municipios: [],
    funcoes: {
      periodo: 6,
      rotulos: ["Educação", "Saúde", "Urbanismo", "Cultura"],
      exercicios: [
        { exercicio: 2024, porMunicipio: { "1": [100, [[0, 50], [1, 30], [3, 20]]] } },
        { exercicio: 2023, porMunicipio: { "1": [200, [[0, 80], [1, 80], [2, 40]]] } },
        { exercicio: 2022, porMunicipio: {} },
      ],
    },
  } as never;
}

test("a série vai do mais ANTIGO para o mais recente", () => {
  // `exercicios` vem do mais recente porque quem quer a foto usa o primeiro.
  // Uma série se lê da esquerda para a direita no tempo, e inverter aqui é o
  // que evita cada componente reordenar por conta.
  const s = serieFuncoesDe(fiscalComSerie(), 1);
  assert.deepEqual(s.map((p) => p.exercicio), [2023, 2024]);
});

test("ano sem entrega vira BURACO, e não um ponto de zero", () => {
  // O município não gastou zero em 2022: ele não declarou. Um ponto de zero
  // desenharia uma queda que ninguém reportou.
  const s = serieFuncoesDe(fiscalComSerie(), 1);
  assert.equal(s.length, 2, "2022 não foi declarado e não pode virar ponto");
  assert.ok(!s.some((p) => p.exercicio === 2022));
});

test("o conjunto de funções é o MESMO em todos os anos", () => {
  // Se cada ano trouxesse as suas maiores, a terceira barra significaria
  // "Urbanismo" num ano e "Cultura" no outro -- e as barras empilhadas
  // pareceriam comparáveis sem ser.
  const s = serieFuncoesDe(fiscalComSerie(), 1, 2);
  const nomes = s.map((p) => p.fatias.map((f) => f.nome));
  assert.deepEqual(nomes[0], nomes[1]);
  assert.deepEqual(nomes[0], ["Educação", "Saúde", "outras 2 funções"]);
});

test("função ausente num ano vale zero, e a soma continua fechando", () => {
  // Urbanismo existe em 2023 e some em 2024. A fatia tem de aparecer com zero
  // -- omiti-la faria a barra daquele ano ter menos segmentos que a vizinha.
  const s = serieFuncoesDe(fiscalComSerie(), 1, 4);
  for (const p of s) {
    assert.equal(p.fatias.length, 4);
    assert.equal(p.fatias.reduce((a, f) => a + f.valor, 0), p.total);
  }
  const em2024 = s.find((p) => p.exercicio === 2024)!;
  assert.equal(em2024.fatias.find((f) => f.nome === "Urbanismo")!.valor, 0);
});

test("a cauda soma tudo o que não está entre as nomeadas", () => {
  const s = serieFuncoesDe(fiscalComSerie(), 1, 1);
  const em2023 = s.find((p) => p.exercicio === 2023)!;
  assert.equal(em2023.fatias[0]!.nome, "Educação");
  assert.equal(em2023.fatias[0]!.valor, 80);
  assert.equal(em2023.fatias[1]!.nome, "outras 3 funções");
  assert.equal(em2023.fatias[1]!.valor, 120);
});

test("município sem nenhuma entrega devolve série vazia", () => {
  assert.deepEqual(serieFuncoesDe(fiscalComSerie(), 999), []);
});

/**
 * Um bloco com três municípios em situações diferentes de entrega.
 *
 * `1` entregou os dois anos mais novos da coleta — o caso comum.
 * `2` parou em 2022, e tem 2022/2021/2020 seguidos.
 * `3` só tem 2022 e 2020: dois pontos com um SALTO no meio.
 */
function fiscalDesencontrado(): never {
  const f = (t: number) => [t, [[0, t * 0.6], [1, t * 0.4]]];
  return {
    limites: LIMITES,
    municipios: [],
    funcoes: {
      periodo: 6,
      rotulos: ["Educação", "Saúde"],
      exercicios: [
        { exercicio: 2024, porMunicipio: { "1": f(240) } },
        { exercicio: 2023, porMunicipio: { "1": f(200) } },
        { exercicio: 2022, porMunicipio: { "2": f(120), "3": f(130) } },
        { exercicio: 2021, porMunicipio: { "2": f(100) } },
        { exercicio: 2020, porMunicipio: { "2": f(90), "3": f(60) } },
      ],
    },
  } as never;
}

test("quem não entregou o ano mais novo mantém a seção, com o ano que tem", () => {
  // O defeito que isto fecha: 568 municípios perdiam a seção inteira -- e até
  // quatro anos dentro dela -- por não terem entrada no exercício da coleta.
  const r = funcoesRecentesDe(fiscalDesencontrado(), 2);
  assert.ok(r, "o município tem 2022, 2021 e 2020: a seção não pode sumir");
  assert.equal(r.exercicio, 2022, "recua até o mais recente QUE ELE TEM");
  assert.equal(r.total, 120);
});

test("o ano volta junto com as fatias, para o rótulo não poder divergir", () => {
  // Se o chamador tivesse de buscar o ano por fora, a página diria 2024 sobre
  // um dado de 2022 -- que é exatamente o que ela dizia antes.
  const s = fiscalDesencontrado();
  assert.equal(funcoesRecentesDe(s, 1)!.exercicio, 2024);
  assert.equal(funcoesRecentesDe(s, 2)!.exercicio, 2022);
});

test("funcoesDe NÃO recua — é o que impede somar 2022 com 2024", () => {
  // `somarFuncoes` no `lib/estado.ts` soma os totais dos municípios de um
  // estado. Se esta função recuasse, ela somaria o orçamento de 2022 de um com
  // o de 2024 do vizinho e chamaria o resultado de "total do estado". Não
  // quebraria nada: daria número. O CSV e o XLSX têm o mesmo problema, num
  // arquivo que viaja sem a explicação da página.
  const s = fiscalDesencontrado();
  assert.equal(funcoesDe(s, 2), null, "sem 2024, o agregado não recebe nada");
  assert.equal(funcoesDe(s, 1)!.exercicio, 2024);
});

test("a comparação exige anos CONSECUTIVOS, e o salto a cancela", () => {
  // A faixa de plausibilidade (0,5-3,0) foi medida de um ano para o outro:
  // mediana 1,193. De 2020 para 2022 a mediana esperada já é ~1,42, e mais
  // longe a régua reprovaria município normal como declaração quebrada.
  const s = fiscalDesencontrado();
  assert.equal(parDeFuncoes(s.funcoes!, 3), null, "2022 e 2020 não são um par");
  assert.equal(compararFuncoes(s, 3), null);
});

test("a comparação acha o par consecutivo mais recente que o município tem", () => {
  const par = parDeFuncoes(fiscalDesencontrado().funcoes!, 2);
  assert.equal(par?.atual.exercicio, 2022);
  assert.equal(par?.anterior.exercicio, 2021, "e não 2020, que é o par antigo");
  const c = compararFuncoes(fiscalDesencontrado(), 2);
  assert.equal(c?.exercicioAtual, 2022);
  assert.equal(c?.exercicioAnterior, 2021);
});

test("o salto cancela a comparação, mas NÃO a série", () => {
  // São gates diferentes: a comparação exige dois anos seguidos, a série exige
  // três pontos quaisquer. Amarrá-los fazia o mais exigente mandar nos dois.
  const s = serieFuncoesDe(fiscalDesencontrado(), 3);
  assert.deepEqual(s.map((p) => p.exercicio), [2020, 2022]);
});

// ─── O cartão de compartilhamento ──────────────────────────────────────────
//
// Achado em 07/09/2026 varrendo o `out/`: as páginas de município tinham
// `og:title` certo e **`twitter:title` genérico** — "Números Públicos", o da
// capa. E nenhuma tinha imagem. Nada disso aparece no site, na auditoria ou no
// HTML lido de passagem: só ao colar o link em algum lugar.
const { cartaoSocial, imagemDoEstado } = await import("../lib/servidor.ts");

test("o cartão diz a MESMA coisa nos dois vocabulários", () => {
  // O X prefere `twitter:` quando existe, e existia — herdado do layout. O
  // resultado era o cartão da CAPA em 5.598 páginas de município e estado:
  // não um cartão faltando, um cartão ERRADO.
  const c = cartaoSocial("São Luís (MA) — dados abertos", "1.037.775 hab", "/municipio/sao-luis-ma/");
  assert.equal(c.twitter.title, c.openGraph.title);
  assert.equal(c.twitter.description, c.openGraph.description);
  assert.match(String(c.openGraph.title), /São Luís/);
});

test("o cartão leva imagem nos dois — era o que sumia ao sobrescrever openGraph", () => {
  // `generateMetadata` devolvendo `openGraph` SUBSTITUI o objeto do layout, e a
  // imagem da convenção de arquivo viajava dentro dele.
  const c = cartaoSocial("t", "d", "/x/");
  const og = c.openGraph.images as { url: string }[];
  assert.equal(og.length, 1);
  assert.match(og[0]!.url, /opengraph-image\.png$/);
  assert.equal((c.twitter.images as string[]).length, 1);
  assert.equal(c.twitter.card, "summary_large_image");
});

test("estado e município levam o cartão do estado, nos dois vocabulários", () => {
  // Item 12 da revisão de 11/10: um PNG por estado em `public/og/`, e não um
  // por página (5.571 arquivos num deploy com teto de 20.000).
  const c = cartaoSocial("Recife (PE)", "d", "/municipio/recife-pe/", imagemDoEstado("PE"));
  const og = c.openGraph.images as { url: string; width: number; height: number }[];
  assert.equal(og[0]!.url, "/og/pe.png");
  assert.equal(og[0]!.width, 1280);
  assert.deepEqual(c.twitter.images, ["/og/pe.png"]);
  const estado = fs.readFileSync("app/estado/[uf]/page.tsx", "utf-8");
  const municipio = fonteDoMunicipio();
  assert.match(estado, /imagemDoEstado\(r\.uf\.sigla\)/);
  assert.match(municipio, /imagemDoEstado\(m\.uf\)/);
});

test("existe um cartão 1280×640 para cada UF do snapshot, para o /brasil, cada série e os rankings", () => {
  // O gerador roda à mão (`scripts/gerar-cartoes.mjs`): estado novo no
  // snapshot sem PNG daria og:image quebrado, sem erro no build.
  const ufs = (JSON.parse(fs.readFileSync("dados/snapshot.json", "utf-8")) as { ufs: { sigla: string }[] }).ufs;
  assert.equal(ufs.length, 27);
  // E um por série do país, desde 16/10/2026, quando cada uma ganhou página.
  const series = (JSON.parse(fs.readFileSync("dados/brasil.json", "utf-8")) as { series: { codigo: string }[] }).series;
  assert.equal(series.length, 15);
  const nomes = [...ufs.map((u) => imagemDoEstado(u.sigla)), "/og/brasil.png",
    ...series.map((s) => `/og/brasil-${s.codigo}.png`),
    "/og/ranking-gasto-com-pessoal.png", "/og/ranking-emprego-com-carteira.png"];
  for (const nome of nomes) {
    const png = fs.readFileSync(`public${nome}`);
    assert.equal(png.subarray(12, 16).toString("latin1"), "IHDR", nome);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1280, 640], nome);
    // Tipo de cor 3, a paleta: em cor cheia o cartão pesa o triplo (16/10/2026).
    assert.equal(png[25], 3, `${nome} não está em paleta`);
  }
  for (const rota of ["app/brasil/page.tsx", "app/ranking/gasto-com-pessoal/page.tsx",
    "app/ranking/emprego-com-carteira/page.tsx"]) {
    const usado = fs.readFileSync(rota, "utf-8").match(/"(\/og\/[a-z-]+\.png)"/)?.[1];
    assert.ok(usado && nomes.includes(usado), rota);
  }
  assert.match(fs.readFileSync("app/brasil/[serie]/page.tsx", "utf-8"),
    /cartaoSocial\(titulo, descricao, caminho, `\/og\/brasil-\$\{s\.codigo\}\.png`\)/);
});

test("a url do cartão é absoluta e termina em barra", () => {
  // `og:url` relativo não resolve na maioria dos leitores de cartão, e a barra
  // final é o que o `trailingSlash: true` publica — divergir aqui produziria um
  // cartão apontando para o 308 em vez da página.
  const c = cartaoSocial("t", "d", "/municipio/bonito-pa/");
  assert.match(String(c.openGraph.url), /^https:\/\/.+\/municipio\/bonito-pa\/$/);
});

// ─── O ranking nacional de gasto com pessoal ───────────────────────────────
//
// Uma lista ordenada é lida como acusação, então as três recusas que o resto
// do site já pratica pesam mais aqui.
function fiscalParaRanking(): never {
  const m = (codigo: number, nome: string, uf: string, publicou: boolean,
             percentual: number | null) =>
    [codigo, nome, uf, 10000, publicou, percentual, 51.3, 0, 0];
  return {
    limites: { prudencial: 51.3, legal: 54.0 },
    municipios: [
      m(1, "Acima Um", "BA", true, 62.0),
      m(2, "Acima Dois", "BA", true, 58.0),
      m(3, "Quebrado", "BA", true, 371.02),   // erro de preenchimento
      m(4, "Prudencial", "BA", true, 52.0),
      m(5, "Tranquilo", "BA", true, 40.0),
      m(6, "Nao Entregou", "BA", false, null),
      m(5300108, "Brasília", "DF", false, null),  // presta contas como estado
    ],
  } as never;
}

/**
 * A identidade dos MESMOS códigos, como o IBGE os escreve.
 *
 * Existe separada de propósito: a divergência real está entre duas FONTES, e
 * um fixture só não conseguiria expressá-la. O código é a ponte; o nome, não.
 */
function ibgeParaRanking(): never {
  return {
    colunas: ["codigo", "nome", "uf"],
    municipios: [
      [1, "Acima Um", "BA"],
      [2, "Acima Dois", "BA"],
      [3, "Quebrado", "BA"],
      [4, "Prudencial", "BA"],
      [5, "Tranquilo", "BA"],
      [6, "Nao Entregou", "BA"],
      [9, "Aaa Empate", "BA"],
      [11, "Limite Proprio", "PA"],
      [5300108, "Brasília", "DF"],
    ],
  } as never;
}

test("declaração implausível NÃO é ranqueada, e também não some", () => {
  // Ranqueá-la publicaria "gastou 371% da receita com pessoal" como fato --
  // acusação a um município real, produzida por formulário preenchido errado.
  // Omiti-la faria a página afirmar que o dado não existe, quando ele existe
  // e está quebrado.
  const r = rankingPessoal(fiscalParaRanking(), ibgeParaRanking());
  assert.deepEqual(r.acimaDoTeto.map((x) => x.nome), ["Acima Um", "Acima Dois"]);
  assert.deepEqual(r.implausiveis.map((x) => x.nome), ["Quebrado"]);
});

test("o denominador é quem ENTREGOU, e o resto vai dito", () => {
  // "2 de 5" faria parecer que 3 estão bem. A verdade é que sobre 1 não se
  // sabe nada -- a mesma distinção que a faixa `nao-consultado` mantém.
  const r = rankingPessoal(fiscalParaRanking(), ibgeParaRanking());
  assert.equal(r.universo, 6, "o DF sai do universo: não é município");
  assert.equal(r.publicaram, 5);
  assert.equal(r.naoEntregaram, 1);
  assert.equal(r.comoEstado, 1);
});

test("quem presta contas como estado sai das DUAS contas", () => {
  // Contá-lo como faltoso é a acusação que a faixa `como-estado` impede.
  const r = rankingPessoal(fiscalParaRanking(), ibgeParaRanking());
  assert.ok(!r.acimaDoTeto.some((x) => x.uf === "DF"));
  assert.ok(!r.implausiveis.some((x) => x.uf === "DF"));
  assert.equal(r.universo + r.comoEstado, 7);
});

test("quem ainda não estava instalado sai do universo, e vai nomeado", () => {
  // Contá-lo entre os que não entregaram é a acusação que `INSTALADO_EM`
  // impede. E ele sai com nome e endereço do IBGE, para a página dizer quem é.
  const base = fiscalParaRanking() as unknown as { municipios: unknown[][] };
  const fiscal = {
    ...base,
    exercicio: 2024,
    municipios: [...base.municipios,
      [5101837, "Boa Esperanca do Norte", "MT", 7000, false, null, 51.3, 0, 0]],
  } as never;
  const ibge = ibgeParaRanking() as unknown as { colunas: string[]; municipios: unknown[][] };
  const identidade = {
    ...ibge,
    municipios: [...ibge.municipios, [5101837, "Boa Esperança do Norte", "MT"]],
  } as never;
  const r = rankingPessoal(fiscal, identidade);
  assert.equal(r.universo, 6, "nem o DF nem o não instalado entram");
  assert.equal(r.naoEntregaram, 1, "só o que não entregou de fato");
  assert.deepEqual(r.naoInstalados, [{
    nome: "Boa Esperança do Norte", uf: "MT",
    slug: "boa-esperanca-do-norte-mt", instaladoEm: 2025,
  }]);
  // No exercício da instalação ele volta a ser um município comum.
  const r2025 = rankingPessoal({ ...(fiscal as object), exercicio: 2025 } as never, identidade);
  assert.equal(r2025.naoInstalados.length, 0);
  assert.equal(r2025.naoEntregaram, 2);
});

test("a faixa prudencial é alerta, e não entra na lista de infração", () => {
  const r = rankingPessoal(fiscalParaRanking(), ibgeParaRanking());
  assert.equal(r.naFaixaPrudencial, 1);
  assert.ok(!r.acimaDoTeto.some((x) => x.nome === "Prudencial"));
});

test("o limite prudencial PRÓPRIO do município manda, e não o global", () => {
  // Achado revisando, em 07/09/2026: 16 municípios declaram limite prudencial
  // proprio (57% ou 59,05%, contra 51,3% global) e em DOIS deles isso muda a
  // faixa. Recomparando com o global, o ranking os contaria em alerta enquanto
  // a página do próprio município diz que estão abaixo -- duas páginas do
  // mesmo site se contradizendo, sem nada quebrar.
  const s = fiscalParaRanking();
  (s as { municipios: unknown[] }).municipios.push(
    // 53% passa do prudencial GLOBAL (51,3) e não do próprio (57).
    [11, "Limite Proprio", "PA", 10000, true, 53.0, 57.0, 0, 0]);
  const r = rankingPessoal(s, ibgeParaRanking());
  assert.equal(r.naFaixaPrudencial, 1, "só o 'Prudencial' de 52% conta");
  assert.ok(!r.acimaDoTeto.some((x) => x.nome === "Limite Proprio"));
});

test("o ENDEREÇO vem do nome do IBGE, e não do nome do SICONFI", () => {
  // O defeito, medido em 10/09/2026: o ranking montava o slug com o nome do
  // SICONFI e as páginas nascem do nome do IBGE. As fontes discordam em 24
  // municípios e o `slugDe` só esconde a discordância quando ela é de acento
  // -- ele tira acento, não troca preposição. Dois links estavam mortos no ar
  // e outros DEZ eram latentes, esperando uma reingestão para entrar na lista.
  const f = fiscalParaRanking();
  (f as { municipios: unknown[] }).municipios.push(
    // O caso real: 2800100, Sergipe. IBGE diz "do", SICONFI diz "de".
    [2800100, "Amparo de São Francisco", "SE", 2200, true, 60.0, 51.3, 0, 0]);
  const ibge = ibgeParaRanking();
  (ibge as { municipios: unknown[] }).municipios.push(
    [2800100, "Amparo do São Francisco", "SE"]);

  const linha = rankingPessoal(f, ibge)
    .acimaDoTeto.find((x) => x.codigo === 2800100)!;
  assert.equal(linha.slug, "amparo-do-sao-francisco-se",
    "o endereço tem de ser o da página que o build realmente gerou");
});

test("o NOME exibido também é o do IBGE — senão o site se contradiz", () => {
  // Metade do defeito era o link; a outra metade era o rótulo. O ranking
  // exibiria "Boa Saúde" enquanto a página do próprio município diz "Januário
  // Cicco" -- duas páginas do mesmo site afirmando coisas diferentes sobre o
  // mesmo código, as duas bem formadas.
  const f = fiscalParaRanking();
  (f as { municipios: unknown[] }).municipios.push(
    [2405306, "Boa Saúde", "RN", 8000, true, 61.0, 51.3, 0, 0]);
  const ibge = ibgeParaRanking();
  (ibge as { municipios: unknown[] }).municipios.push(
    [2405306, "Januário Cicco", "RN"]);

  const linha = rankingPessoal(f, ibge)
    .acimaDoTeto.find((x) => x.codigo === 2405306)!;
  assert.equal(linha.nome, "Januário Cicco");
  assert.equal(linha.slug, "januario-cicco-rn");
});

test("sem identidade no IBGE, a linha vai SEM link em vez de apontar p/ 404", () => {
  // Não acontece hoje (os 5.570 códigos do fiscal têm página), e é justamente
  // por isso que precisa de teste: o ramo nunca exercitado é o que apodrece.
  const f = fiscalParaRanking();
  (f as { municipios: unknown[] }).municipios.push(
    [9999999, "Município Fantasma", "XX", 100, true, 70.0, 51.3, 0, 0]);

  const linha = rankingPessoal(f, ibgeParaRanking())
    .acimaDoTeto.find((x) => x.codigo === 9999999)!;
  assert.equal(linha.slug, null, "sem página, nenhum endereço é honesto");
  assert.equal(linha.nome, "Município Fantasma",
    "o nome do fiscal é o único que existe, e continua aparecendo");
});

test("o cache do ranking distingue as DUAS fontes, não só a fiscal", () => {
  // A chave era só o snapshot fiscal. Com a identidade vinda de fora, guardar
  // por uma fonte só devolveria, a uma identidade nova, o ranking montado com
  // a anterior -- nomes e endereços do build passado, bem formados.
  const f = fiscalParaRanking();
  (f as { municipios: unknown[] }).municipios.push(
    [2800100, "Amparo de São Francisco", "SE", 2200, true, 60.0, 51.3, 0, 0]);

  const antiga = ibgeParaRanking();
  (antiga as { municipios: unknown[] }).municipios.push(
    [2800100, "Amparo de São Francisco", "SE"]);
  const nova = ibgeParaRanking();
  (nova as { municipios: unknown[] }).municipios.push(
    [2800100, "Amparo do São Francisco", "SE"]);

  const a = rankingCache(f, antiga).acimaDoTeto.find((x) => x.codigo === 2800100)!;
  const b = rankingCache(f, nova).acimaDoTeto.find((x) => x.codigo === 2800100)!;
  assert.equal(a.slug, "amparo-de-sao-francisco-se");
  assert.equal(b.slug, "amparo-do-sao-francisco-se",
    "a identidade nova não pode receber o resultado guardado da anterior");
});

test("o empate se desfaz pelo nome, senão dois builds divergem", () => {
  const s = fiscalParaRanking();
  (s as { municipios: unknown[] }).municipios.push(
    [9, "Aaa Empate", "BA", 10000, true, 58.0, 51.3, 0, 0]);
  const r = rankingPessoal(s, ibgeParaRanking());
  assert.deepEqual(r.acimaDoTeto.map((x) => x.nome),
    ["Acima Um", "Aaa Empate", "Acima Dois"]);
});

test("ponto SEM percentual não é plausível — `null >= 0` é true em JS", () => {
  // O tipo diz `number` e o JSON em tempo de execução pode trazer `null`: o
  // TypeScript garante o contrato do código, não o do arquivo. Sem o `typeof`,
  // um ponto nulo passaria e seria desenhado como ZERO -- "não declarou"
  // virando "não gastou", que é a distinção que este projeto inteiro mantém.
  //
  // Hoje o `exportar` filtra `WHERE percentual IS NOT NULL`, então nenhum nulo
  // chega aqui. A guarda protege o dia em que alguém mexer naquele WHERE sem
  // saber que este gráfico depende dele.
  assert.equal(pontoPlausivel([2021, 1, true, null as unknown as number]), false);
  assert.equal(pontoPlausivel([2021, 1, true, undefined as unknown as number]), false);
  assert.equal(pontoPlausivel([2021, 1, true, 0]), true, "zero declarado é dado");
  assert.equal(pontoPlausivel([2021, 1, true, 54.8]), true);
  assert.equal(pontoPlausivel([2021, 1, true, 371.02]), false);
});

// ── O eixo do tempo, e a linha que se interrompe no buraco ──────────────────
//
// Escritos em 09/09/2026, depois que a varredura do RGF levou a série de 6
// pontos para 15 e a conferência de uniformidade reprovou: 286 dos 3.814
// municípios têm pontos não consecutivos, e o maior buraco desenhava 40 meses
// como um passo só.

test("o índice do quadrimestre é contínuo entre exercícios", () => {
  // A virada de ano é onde um índice ingênuo quebra: 2020/3 e 2021/1 são
  // vizinhos no tempo, e a diferença tem de ser 1 como qualquer outro par.
  assert.equal(
    indiceQuadrimestre(2021, 1) - indiceQuadrimestre(2020, 3), 1,
    "2020/3 -> 2021/1 é um passo, não um salto de ano");
  assert.equal(
    indiceQuadrimestre(2024, 3) - indiceQuadrimestre(2020, 1), 14,
    "os 15 pontos da série cobrem 14 passos");
});

test("contíguo é vizinhança NO TEMPO, não na lista", () => {
  const a: PontoSerie = [2020, 1, true, 40];
  assert.equal(contiguos(a, [2020, 2, true, 41]), true);
  assert.equal(contiguos([2020, 3, true, 41], [2021, 1, true, 42]), true);
  // Ipiranga do Norte e companhia: pularam 2020-2022 inteiros.
  assert.equal(contiguos(a, [2023, 2, true, 44]), false);
  // E o caso que o filtro de implausível cria sozinho: o ponto do meio sai da
  // lista, os vizinhos ficam adjacentes NO ARRAY e não no tempo.
  assert.equal(contiguos([2024, 1, true, 44], [2024, 3, true, 46]), false);
});

test("RGF Simplificado: o ano semestral não deve 1º nem 2º quadrimestre", () => {
  // Um ponto por ano, o 2º semestre no lugar do 3º quadrimestre. Até
  // 12/10/2026 cada ano contava como interrupção, e a página diria "não
  // entregou relatório" de quem entregou todos.
  const semestral: PontoSerie[] = [
    [2020, 3, true, 40, true], [2021, 3, true, 41, true],
    [2022, 3, true, 42, true], [2024, 3, true, 43, true],
  ];
  assert.equal(contiguos(semestral[0]!, semestral[1]!), true);
  assert.equal(interrupcoes(semestral), 1, "2023 ficou de fora: esse buraco é real");

  // Quem passou do quadrimestral ao semestral encosta também.
  assert.equal(contiguos([2023, 3, true, 40], [2024, 3, true, 41, true]), true);
  assert.equal(contiguos([2024, 1, true, 40], [2024, 3, true, 41, true]), true);
  // Mas o 3º quadrimestre que faltou no ano anterior continua faltando.
  assert.equal(contiguos([2023, 2, true, 40], [2024, 3, true, 41, true]), false);
  // E sem a marca, o vão é o de sempre: o quadrimestral deve os três.
  assert.equal(contiguos([2023, 3, true, 40], [2024, 3, true, 41]), false);

  assert.equal(rotuloPonto([2024, 3, true, 41, true]), "2º sem. 2024");
  assert.equal(rotuloPonto([2024, 3, true, 41]), "3º quadr. 2024");
  assert.equal(nomePonto([2024, 3, true, 41, true]), "2º semestre de 2024");
  assert.equal(nomePonto([2024, 3, true, 41, false]), "3º quadrimestre de 2024");
});

test("a distância no eixo é proporcional ao TEMPO, não à ordem", () => {
  // Sem isto os dois pares abaixo ocupariam a mesma largura, e o gráfico
  // diria que oito meses e um quadrimestre são a mesma coisa.
  const curto = indiceQuadrimestre(2024, 2) - indiceQuadrimestre(2024, 1);
  const longo = indiceQuadrimestre(2023, 1) - indiceQuadrimestre(2020, 1);
  assert.equal(curto, 1);
  assert.equal(longo, 9);
  assert.notEqual(curto, longo);
});

test("interrupcoes: uma definicao so, para o grafico e para a prosa", () => {
  const contigua: PontoSerie[] = [
    [2024, 1, true, 40], [2024, 2, true, 41], [2024, 3, true, 42],
  ];
  assert.equal(interrupcoes(contigua), 0);

  // Presidente Médici/RO, medido no snapshot de 09/09/2026: entregou os três
  // quadrimestres de 2020 e os três de 2024, e nada entre eles.
  const presidenteMedici: PontoSerie[] = [
    [2020, 1, true, 43], [2020, 2, true, 44], [2020, 3, true, 45],
    [2024, 1, true, 51], [2024, 2, true, 52], [2024, 3, true, 53],
  ];
  assert.equal(interrupcoes(presidenteMedici), 1);

  // O ponto implausível descartado abre buraco tão real quanto o não entregue:
  // sem contá-lo, o traço quebraria num lugar que o texto não menciona.
  const comImplausivel: PontoSerie[] = [
    [2024, 1, true, 40], [2024, 2, true, 371], [2024, 3, true, 42],
  ];
  assert.equal(interrupcoes(comImplausivel), 1);

  // E o contrário do teste acima, para ele não passar por vacuidade.
  assert.equal(interrupcoes([[2024, 1, true, 40]]), 0, "um ponto não interrompe");
  assert.equal(interrupcoes(undefined), 0);
});

// ── A aplicação em saúde (SIOPS): 26 anos, e a ordem que vira contrato ──────

function fiscalComSaude(): never {
  return {
    saude: {
      indicador: "3.2_%R.Próprios_em_Saúde-EC_29",
      rotulo: "Recursos próprios aplicados em saúde",
      fonte: "SIOPS/Ministério da Saúde — TabNet/DATASUS",
      coletadoEm: "2026-09-09T00:00:00+00:00",
      anos: [2000, 2001, 2002, 2003, 2004],
      pisoPorAno: [7, null, null, null, 15],
      porMunicipio: {
        // Com um ano sem valor no meio -- as reticências do TabNet.
        "1100254": [11.5, null, 13.2, 14.0, 16.1],
        "9999999": [null, null, null, null, null],
      },
      cobertura: [{ uf: "RO", municipios: 52, valores: 1352 }],
    },
  } as never;
}

test("saudeDe casa cada valor com o SEU ano — a ordem é contrato", () => {
  // Casada errado, cada município exibe o percentual do ano vizinho e a página
  // continua bem formada. É a mesma classe do array de faixas da capa.
  const r = saudeDe(fiscalComSaude(), 1100254);
  assert.deepEqual(r?.pontos, [[2000, 11.5], [2002, 13.2], [2003, 14.0], [2004, 16.1]]);
});

test("ano sem valor sai da série, e não vira zero", () => {
  // 2001 não está na lista: `null` do TabNet é ausência da fonte. Plotado como
  // zero, diria que o município não aplicou nada em saúde naquele ano.
  const r = saudeDe(fiscalComSaude(), 1100254);
  assert.equal(r?.pontos.some(([ano]) => ano === 2001), false);
  assert.equal(r?.pontos.some(([, v]) => v === 0), false);
});

test("município sem ponto nenhum devolve null, e não série vazia", () => {
  // Brasília (sem série municipal no SIOPS) e Boa Esperança do Norte/MT
  // (município novo demais) são os dois casos reais, e a seção inteira some.
  assert.equal(saudeDe(fiscalComSaude(), 9999999), null);
  assert.equal(saudeDe(fiscalComSaude(), 4242424), null, "código ausente do bloco");
});

test("sem bloco de saúde, saudeDe não explode", () => {
  assert.equal(saudeDe({ saude: null } as never, 1100254), null);
});

test("o piso viaja junto e é null onde não há régua nacional", () => {
  // Entre 2001 e 2003 a EC 29 mandava cada ente fechar a PRÓPRIA diferença.
  // Sem esse null, o painel compararia aqueles anos contra 15%.
  const b = (fiscalComSaude() as unknown as { saude: { pisoPorAno: (number | null)[] } }).saude;
  assert.deepEqual(b.pisoPorAno, [7, null, null, null, 15]);
});

// ── A mediana estadual de saúde: por ANO, e sem contar ausência como zero ────

function fiscalParaMedianaSaude(): never {
  const m = (codigo: number, uf: string) =>
    [codigo, "M" + codigo, uf, 1000, true, 40, 51.3, 0, 0];
  return {
    municipios: [m(1, "MA"), m(2, "MA"), m(3, "MA"), m(9, "SP")],
    saude: {
      indicador: "x", rotulo: "r", fonte: "f", coletadoEm: null,
      anos: [2020, 2021],
      pisoPorAno: [15, 15],
      porMunicipio: {
        "1": [10, 30],
        "2": [20, 40],
        // Sem 2020: entra só na mediana de 2021.
        "3": [null, 50],
        "9": [99, 99],
        // Código que não está em `municipios` -- não pode entrar em UF nenhuma.
        "777": [1, 1],
      },
      cobertura: [],
    },
  } as never;
}

test("a mediana de saúde é por ANO, não da série inteira", () => {
  // Misturar os anos erraria por muito: a mediana nacional subiu de 12,62% em
  // 2000 para 21,42% em 2025, então a régua errada erra por quase dez pontos.
  const r = medianasSaude(fiscalParaMedianaSaude());
  assert.deepEqual(r["MA"], [15, 40], "2020: mediana de [10,20]; 2021: de [30,40,50]");
  assert.deepEqual(r["SP"], [99, 99]);
});

test("município sem valor no ano fica FORA daquela mediana, e não vale zero", () => {
  // Contá-lo como zero puxaria a mediana do estado para baixo e diria que o
  // município aplica mais que os vizinhos por um motivo que não existe.
  const r = medianasSaude(fiscalParaMedianaSaude());
  assert.equal(r["MA"]![0], 15, "sem o 3, a mediana de 2020 é de [10,20]");
  assert.notEqual(r["MA"]![0], 10, "com zero entrando, seria a mediana de [0,10,20]");
});

test("código que não está na lista de municípios não entra em UF nenhuma", () => {
  const r = medianasSaude(fiscalParaMedianaSaude());
  const todos = Object.values(r).flat();
  assert.equal(todos.includes(1), false, "o 777 não pode aparecer em lugar nenhum");
});

test("sem bloco de saúde, a mediana é objeto vazio e não explode", () => {
  assert.deepEqual(medianasSaude({ saude: null, municipios: [] } as never), {});
});

test("o cache devolve o MESMO objeto, pela identidade do snapshot", () => {
  // Sem ele seriam 5.571 varreduras de 143.754 valores para chegar sempre ao
  // mesmo resultado -- a conta que `medianasCache` já pagou para o Censo.
  const f = fiscalParaMedianaSaude();
  assert.equal(medianasSaudeCache(f), medianasSaudeCache(f));
  assert.notEqual(medianasSaudeCache(f), medianasSaudeCache(fiscalParaMedianaSaude()));
});

// ── O índice de sitemaps ────────────────────────────────────────────────────

test("o índice lista o geral, o INSS e um arquivo por UF, nessa ordem", () => {
  // O INSS tem sitemap próprio porque o Search Console reporta cobertura POR
  // sitemap enviado: junto do geral, não daria para saber se o Google indexa
  // as páginas do INSS.
  assert.deepEqual(caminhosDosFilhos(["AC", "MA"]), [
    "/geral/sitemap.xml",
    "/inss/sitemap.xml",
    "/municipio/sitemap/AC.xml",
    "/municipio/sitemap/MA.xml",
  ]);
});

test("o índice é um sitemapindex, e não um urlset", () => {
  // A diferença não é cosmética: um `<urlset>` com 28 URLs de sitemap pediria
  // ao buscador para INDEXAR os arquivos de sitemap como se fossem páginas.
  const xml = indiceDeSitemaps("https://x.br", ["/a.xml"], new Date(0));
  assert.match(xml, /<sitemapindex/);
  assert.doesNotMatch(xml, /<urlset/);
  assert.match(xml, /<loc>https:\/\/x\.br\/a\.xml<\/loc>/);
  assert.match(xml, /<lastmod>1970-01-01T00:00:00\.000Z<\/lastmod>/);
});

test("o XML escapa o que precisa, antes de precisar", () => {
  // Os slugs deste site não têm `&` hoje. No dia em que tiverem, um arquivo
  // não escapado fica inválido INTEIRO -- não só aquela linha.
  assert.equal(escaparXml("a&b<c>d\"e'f"), "a&amp;b&lt;c&gt;d&quot;e&apos;f");
  assert.match(indiceDeSitemaps("https://x.br", ["/a&b.xml"], new Date(0)),
    /a&amp;b\.xml/);
});

test("a data do sitemap é a MAIS RECENTE das duas fontes", () => {
  // Medido em 07/09/2026: o fiscal estava dois dias à frente do snapshot, e o
  // sitemap anunciava que nada mudava desde o dia 5 -- no dia em que as 5.571
  // páginas de município mudaram. Sinal que subestima a mudança é pior que
  // sinal nenhum: ensina o rastreador a voltar mais tarde.
  const s = { geradoEm: "2026-09-05T02:45:41Z" } as never;
  const f = { geradoEm: "2026-09-07T00:03:08Z" } as never;
  assert.equal(atualizadoEm(s, f).toISOString(), "2026-09-07T00:03:08.000Z");
  assert.equal(atualizadoEm(f, s).toISOString(), "2026-09-07T00:03:08.000Z",
    "a ordem dos argumentos não pode mudar a resposta");
});

test("o filho do INSS leva a data dele, e os outros a sua", () => {
  // Com uma data só, o dia em que só o INSS muda anunciaria 28 sitemaps
  // mudados. Exagerar a mudança gasta o rastreamento em páginas iguais.
  const xml = indiceDeSitemaps(
    "https://x.br", ["/geral/sitemap.xml", "/inss/sitemap.xml"],
    new Date("2026-09-07T00:03:08Z"),
    { "/inss/sitemap.xml": new Date("2026-09-26T23:51:21Z") });
  const datas = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  assert.deepEqual(datas, ["2026-09-07T00:03:08.000Z", "2026-09-26T23:51:21.000Z"]);
});

test("o filho leva a data da URL mais nova dele, de qualquer fonte", () => {
  // Até 26/10/2026 o índice datava o geral em 15/10 (snapshot e fiscal),
  // com as eleições de 26/10 dentro dele.
  const d = maisRecente([
    { url: "https://x.br/", lastModified: "2026-10-15T03:00:00Z" },
    { url: "https://x.br/eleicoes-2026/", lastModified: new Date("2026-10-26T21:00:00Z") },
    { url: "https://x.br/ajuda/" },
  ]);
  assert.equal(d?.toISOString(), "2026-10-26T21:00:00.000Z");
  assert.equal(maisRecente([{ url: "https://x.br/" }]), undefined,
    "sem data nenhuma, o índice fica com a regra geral, e não com 1970");
});

test("fonte sem data não zera a data do sitemap", () => {
  const s = { geradoEm: "2026-09-05T02:45:41Z" } as never;
  assert.equal(atualizadoEm(s, { geradoEm: null } as never).toISOString(),
    "2026-09-05T02:45:41.000Z");
});

// ── A trilha em JSON-LD ─────────────────────────────────────────────────────

test("a trilha numera de 1 e leva o item em TODOS os níveis", () => {
  // O último `item` pode ser omitido segundo o Google. Incluí-lo não é ambíguo
  // em lugar nenhum, e um campo a menos por economia é o tipo de decisão que
  // ninguém lembra de revisar depois.
  const t = trilha("https://x.br", [
    { nome: "Números Públicos", caminho: "/" },
    { nome: "Maranhão", caminho: "/estado/ma/" },
    { nome: "Imperatriz", caminho: "/municipio/imperatriz-ma/" },
  ]);
  assert.equal(t["@type"], "BreadcrumbList");
  assert.deepEqual(t.itemListElement.map((i) => i.position), [1, 2, 3]);
  assert.deepEqual(t.itemListElement.map((i) => i.name),
    ["Números Públicos", "Maranhão", "Imperatriz"]);
  assert.equal(t.itemListElement[2]!.item, "https://x.br/municipio/imperatriz-ma/");
  assert.equal(t.itemListElement.every((i) => typeof i.item === "string"), true);
});

test("a trilha de dois níveis não inventa um terceiro", () => {
  // A página de estado e a de ranking têm dois níveis. Uma trilha marcada com
  // mais níveis do que a página exibe é o defeito que a auditoria cobra.
  const t = trilha("https://x.br", [
    { nome: "Números Públicos", caminho: "/" },
    { nome: "Gasto com pessoal", caminho: "/ranking/gasto-com-pessoal/" },
  ]);
  assert.equal(t.itemListElement.length, 2);
});

// -------------------------------------------- de onde vem o dinheiro

/**
 * Um bloco de receita com os dois municípios que a coleta real produziu.
 *
 * `1` é o caso completo: duas componentes que somam e três linhas de detalhe
 * dentro delas. `2` não tem detalhe nenhum — existe para provar que a seção
 * não depende dele.
 */
function fiscalComReceita(): never {
  return {
    limites: LIMITES,
    municipios: [],
    receita: {
      periodo: 6,
      fonte: "SICONFI/Tesouro Nacional — RREO Anexo 01",
      rotulos: ["TRANSFERÊNCIAS CORRENTES",
                "IMPOSTOS, TAXAS E CONTRIBUIÇÕES DE MELHORIA"],
      rotulosDetalhe: ["Transferências da União e de suas Entidades",
                       "Impostos", "Taxas"],
      paiDoDetalhe: [0, 1, 1],
      colunasMunicipio: ["total", "valores", "detalhe"],
      exercicios: [
        {
          exercicio: 2024,
          coletadoEm: "2026-09-22T05:00:00+00:00",
          cobertura: { consultados: 2, publicaram: 2, naoFecham: 0 },
          porMunicipio: {
            "1": [1000, [[0, 900], [1, 100]], [[0, 700], [1, 90], [2, 10]]],
            "2": [500, [[0, 500]], []],
          },
        },
      ],
    },
  } as never;
}

test("a receita separa o que soma do que está dentro", () => {
  // O contrato inteiro desta seção. `detalhe` são linhas contidas nas de
  // `fatias`; concatenar as duas conta o mesmo dinheiro duas vezes.
  const r = receitaDe(fiscalComReceita(), 1)!;
  assert.equal(r.total, 1000);
  assert.equal(r.fatias.reduce((a, f) => a + f.valor, 0), 1000, "as fatias FECHAM");
  assert.equal(r.detalhe.length, 3);
});

test("somar fatias com detalhe estouraria — o contrafactual", () => {
  // Para o teste acima não passar por acaso: é exatamente o `reduce` distraído,
  // e ele tem de dar um número maior que o total declarado.
  const r = receitaDe(fiscalComReceita(), 1)!;
  const tudo = [...r.fatias, ...r.detalhe].reduce((a, f) => a + f.valor, 0);
  assert.ok(tudo > r.total!, `somar tudo daria ${tudo} contra ${r.total}`);
});

test("cada detalhe diz DENTRO DE quem ele está", () => {
  // Sem isso a página apresentaria os 700 da União ao lado dos 900 de
  // transferências como se fossem duas parcelas somáveis.
  const r = receitaDe(fiscalComReceita(), 1)!;
  // `dentroDe` passa pelo mesmo `rotuloReceita` das fatias: se viesse cru, a
  // frase citaria a mesma conta com duas grafias na mesma tela.
  const porNome = new Map(r.detalhe.map((d) => [d.nome, d.dentroDe]));
  assert.equal(porNome.get("Transferências da União e de suas Entidades"),
               "Transferências correntes");
  assert.equal(porNome.get("Impostos"),
               "Impostos, taxas e contribuições de melhoria");
});

test("as duas contas da frase saem pelo NOME, nunca por índice", () => {
  // `rotulos` é ordenado por peso, então a posição muda entre coletas. Um
  // índice cravado exibiria a conta errada com o rótulo certo.
  const r = receitaDe(fiscalComReceita(), 1)!;
  assert.equal(r.transferida, 900);
  assert.equal(r.tributaria, 100);
});

test("a ordem de `rotulos` pode mudar sem trocar os números", () => {
  // O canário da regra acima: invertendo a ordem do bloco, a frase da página
  // tem de continuar dizendo a mesma coisa.
  const s = fiscalComReceita();
  const bloco = (s as { receita: Receita }).receita;
  bloco.rotulos = ["IMPOSTOS, TAXAS E CONTRIBUIÇÕES DE MELHORIA",
                   "TRANSFERÊNCIAS CORRENTES"];
  // Os índices acompanham a troca; é o dado que o exportador produziria.
  bloco.exercicios[0]!.porMunicipio["1"] = [1000, [[1, 900], [0, 100]],
                                            [[0, 700], [1, 90], [2, 10]]];
  const r = receitaDe(s, 1)!;
  assert.equal(r.transferida, 900, "a conta é a mesma com outra ordem");
  assert.equal(r.tributaria, 100);
});

test("município sem detalhe mantém a seção", () => {
  const r = receitaDe(fiscalComReceita(), 2)!;
  assert.ok(r, "a seção não pode depender do detalhe");
  assert.equal(r.detalhe.length, 0);
  assert.equal(r.fatias.length, 1);
});

test("quem não publicou receita não ganha seção de travessões", () => {
  assert.equal(receitaDe(fiscalComReceita(), 99), null);
  assert.equal(receitaDe({ limites: LIMITES, municipios: [] } as never, 1), null,
               "sem o bloco inteiro, também null");
});

/** Como `fiscalComReceita`, mas com dois anos e um município que parou em 2023. */
function receitaDesencontrada(): never {
  const bloco = (fiscalComReceita() as { receita: Receita }).receita;
  bloco.exercicios = [
    {
      exercicio: 2024, coletadoEm: null,
      cobertura: { consultados: 2, publicaram: 1, naoFecham: 0 },
      porMunicipio: { "1": [1000, [[0, 900], [1, 100]], []] },
    },
    {
      exercicio: 2023, coletadoEm: null,
      cobertura: { consultados: 2, publicaram: 2, naoFecham: 0 },
      porMunicipio: { "1": [800, [[0, 700], [1, 100]], []],
                      "2": [400, [[0, 400]], []] },
    },
  ];
  return { limites: LIMITES, municipios: [], receita: bloco } as never;
}

test("receitaDe NÃO recua — é o que impede misturar anos num CSV", () => {
  // A mesma regra de `funcoesDe`, e ela entra ANTES de existir um segundo ano
  // coletado: hoje as duas funções coincidem, então a diferença só apareceria
  // no dia da segunda varredura, calada, numa linha de planilha.
  const s = receitaDesencontrada();
  assert.equal(receitaDe(s, 2), null, "sem 2024, o agregado não recebe nada");
  assert.equal(receitaDe(s, 1)!.exercicio, 2024);
});

test("receitaRecenteDe recua, e devolve o ano junto", () => {
  // O ano volta dentro do resultado para o rótulo da página não poder divergir
  // do dado — foi o defeito que a seção de funções teve.
  const s = receitaDesencontrada();
  assert.equal(receitaRecenteDe(s, 2)!.exercicio, 2023);
  assert.equal(receitaRecenteDe(s, 2)!.total, 400);
  assert.equal(receitaRecenteDe(s, 1)!.exercicio, 2024);
});

test("caixa alta vira caixa de frase, e nome próprio sobrevive", () => {
  // O SICONFI publica as componentes gritando e o detalhe em caixa mista.
  // Minusculizar tudo faria "da União" virar "da união" -- por isso a
  // conversão só toca no que não tem minúscula nenhuma a preservar.
  assert.equal(rotuloReceita("TRANSFERÊNCIAS CORRENTES"), "Transferências correntes");
  assert.equal(rotuloReceita("IMPOSTOS, TAXAS E CONTRIBUIÇÕES DE MELHORIA"),
               "Impostos, taxas e contribuições de melhoria");
  assert.equal(rotuloReceita("Transferências da União e de suas Entidades"),
               "Transferências da União e de suas Entidades",
               "tem minúscula: fica exatamente como veio");
  assert.equal(rotuloReceita("Taxas"), "Taxas");
});

test("os downloads NÃO usam o rótulo de tela", () => {
  // A grafia da fonte é o que permite cruzar o arquivo com o dado original.
  // `receitaDe` transforma só os nomes que devolve; os números e as buscas por
  // conta continuam sobre `rotulos` cru — este teste prova a segunda metade.
  const r = receitaDe(fiscalComReceita(), 1)!;
  assert.equal(r.fatias[0]!.nome, "Transferências correntes", "tela");
  assert.equal(r.transferida, 900, "a busca por conta usa o nome CRU da fonte");
});

test("declaração sem transferência NÃO é composição — o caso de Apiaí", () => {
  // Apiaí/SP declarou R$ 5,06 mi sem transferência nenhuma, e a soma fechava.
  // O site publicou "79,0% de impostos" sobre um município que recebe FPM como
  // todos. Os números abaixo são os dele.
  const s = fiscalComReceita();
  (s as { receita: Receita }).receita.exercicios[0]!.porMunicipio["3502705"] =
    [5062526, [[1, 4001229]], []];
  const r = receitaDe(s, 3502705)!;
  assert.ok(r, "o dado continua disponível: a declaração existe");
  assert.equal(r.plausivel, false);
  assert.equal(r.implausivelPor, "sem-transferencia");
  assert.equal(r.transferida, null);
});

test("transferência zero também é declaração incompleta", () => {
  const s = fiscalComReceita();
  (s as { receita: Receita }).receita.exercicios[0]!.porMunicipio["7"] =
    [100, [[0, 0], [1, 100]], []];
  assert.equal(receitaDe(s, 7)!.plausivel, false);
});

test("transferência acima do total NÃO é composição — o caso de Novo Jardim", () => {
  // Novo Jardim/TO declarou R$ 18,2 mi de receita corrente e R$ 35,5 mi de
  // transferências: os impostos vieram negativos. O site publicou "194,9%
  // veio de transferências". Os números abaixo são os dele.
  const s = fiscalComReceita();
  (s as { receita: Receita }).receita.exercicios[0]!.porMunicipio["1715259"] =
    [18211664.21, [[0, 35491586.78], [1, -17650065.04]], []];
  const r = receitaDe(s, 1715259)!;
  assert.ok(r, "o dado continua disponível: a declaração existe");
  assert.equal(r.plausivel, false);
  assert.equal(r.implausivelPor, "transferencia-acima-do-total");
  assert.equal(r.transferida, 35491586.78, "o valor segue o declarado");
});

test("origem negativa pequena continua plausível — o caso de Itabi", () => {
  // Itabi/SE: outras receitas correntes em -1,1% do total. A página mostra a
  // composição, com o sinal e uma nota; condenar aqui apagaria 16 páginas.
  const s = fiscalComReceita();
  const bloco = (s as { receita: Receita }).receita;
  (bloco.rotulos as string[]).push("OUTRAS RECEITAS CORRENTES");
  bloco.exercicios[0]!.porMunicipio["2803104"] =
    [33122812, [[0, 29009170], [1, 4477389], [2, -363747]], []];
  const r = receitaDe(s, 2803104)!;
  assert.equal(r.plausivel, true);
  assert.equal(r.implausivelPor, null);
  assert.equal(r.fatias.at(-1)!.valor, -363747, "a negativa fica, com sinal");
});

test("o município normal é plausível", () => {
  // O controle: sem ele, os dois testes acima passariam com `plausivel`
  // sempre falso — e a seção sumiria de 3.242 páginas sem nada reprovar.
  assert.equal(receitaDe(fiscalComReceita(), 1)!.plausivel, true);
  assert.equal(receitaDe(fiscalComReceita(), 2)!.plausivel, true,
               "transferência IGUAL ao total é plausível: só acima condena");
});

// ------------------------- percentual sobre RCL que a receita desmente

/**
 * O caso de 22/09/2026, com os números de Aparecida/SP: 92,78% declarados
 * sobre R$ 99 mi de RCL, com R$ 202 mi de receita corrente declarada no RREO
 * do mesmo ano. Estava em 4º no ranking de "acima do limite legal".
 *
 * O `Normal` tem os MESMOS 92,78% sobre uma RCL que bate com a receita: é o
 * controle. Sem ele, os testes abaixo passariam com a regra acusando ninguém
 * — ou tirando todo mundo do ranking.
 */
function fiscalComRclDesmentida(): never {
  const m = (codigo: number, nome: string, pct: number, rcl: number) =>
    [codigo, nome, "SP", 30000, true, pct, 51.3, pct * rcl / 100, rcl];
  const receita = (total: number) => [total, [[0, total]], []];
  return {
    exercicio: 2024,
    periodo: 3,
    limites: { prudencial: 51.3, legal: 54.0 },
    municipios: [
      m(1, "Aparecida", 92.78, 99_072_793),
      m(2, "Normal", 92.78, 200_000_000),
      m(3, "Receita Baixa", 53.67, 155_366_454),
    ],
    receita: {
      periodo: 6, fonte: "", rotulos: ["TRANSFERÊNCIAS CORRENTES"],
      rotulosDetalhe: [], paiDoDetalhe: [], colunasMunicipio: [],
      exercicios: [{
        exercicio: 2024, coletadoEm: null,
        cobertura: { consultados: 3, publicaram: 3, naoFecham: 0 },
        porMunicipio: {
          "1": receita(202_457_165),   // 2,04 vezes a RCL
          "2": receita(205_000_000),   // 1,03 vezes: o normal do país
          "3": receita(63_865_119),    // 0,41: o lado suspeito é o RREO
        },
      }],
    },
  } as never;
}

test("RCL desmentida pela receita vira implausível — o caso de Aparecida", () => {
  const s = fiscalComRclDesmentida();
  const linha = (s as { municipios: LinhaFiscal[] }).municipios[0]!;
  assert.equal(faixaDaLinha(s, linha), "implausivel");
});

test("o mesmo percentual sobre RCL coerente CONTINUA acima do limite", () => {
  // O controle: a regra não pode desarmar a acusação legítima.
  const s = fiscalComRclDesmentida();
  const linha = (s as { municipios: LinhaFiscal[] }).municipios[1]!;
  assert.equal(faixaDaLinha(s, linha), "acima-legal");
});

test("receita BAIXA não põe o pessoal sob suspeita — o lado é outro", () => {
  // Porto Calvo/AL: razão 0,41. Ali quem está errado é o RREO, e o
  // percentual de pessoal (sobre uma RCL coerente) continua valendo.
  const s = fiscalComRclDesmentida();
  const linha = (s as { municipios: LinhaFiscal[] }).municipios[2]!;
  assert.equal(faixaDaLinha(s, linha), "acima-prudencial");
});

test("receita de OUTRO exercício não desmente nada", () => {
  const s = fiscalComRclDesmentida() as { exercicio: number; municipios: LinhaFiscal[] };
  s.exercicio = 2025;
  assert.equal(faixaDaLinha(s as never, s.municipios[0]!), "acima-legal");
});

test("o ranking segue a faixa: Aparecida sai, o Normal fica", () => {
  const ibge = {
    colunas: ["codigo", "nome", "uf"],
    municipios: [[1, "Aparecida", "SP"], [2, "Normal", "SP"], [3, "Receita Baixa", "SP"]],
  } as never;
  const r = rankingPessoal(fiscalComRclDesmentida(), ibge);
  assert.deepEqual(r.acimaDoTeto.map((x) => x.nome), ["Normal"]);
  assert.deepEqual(r.implausiveis.map((x) => x.nome), ["Aparecida"],
    "não some: vai para a lista dos que não descrevem a prefeitura");
});

test("indexarFiscal — que a página e a capa usam — dá a mesma faixa", () => {
  // As duas portas por onde a faixa chega à tela têm de concordar; se uma
  // delas chamasse `faixaDe` direto, Aparecida sairia do ranking e seguiria
  // acusada no selo da própria página.
  const mapa = indexarFiscal(fiscalComRclDesmentida());
  assert.equal(mapa.get(1)!.faixa, "implausivel");
  assert.equal(mapa.get(2)!.faixa, "acima-legal");
});

// ---------------------- a segunda cláusula: razão alta E salto na série

/**
 * Promissão/SP, o 1º lugar que a primeira versão da regra PROMOVEU: razão
 * 1,92 (abaixo de 2,0) e o percentual indo de ~47% para 85,53%. E Pontalinda
 * /SP, o controle: razão 1,43 sem salto nenhum — caso real, fica acusado.
 */
function fiscalComSalto(): never {
  const hist = (v: number) => [[2023, 1, true, v], [2023, 2, true, v],
    [2023, 3, true, v], [2024, 1, true, v], [2024, 2, true, v]];
  const m = (codigo: number, pct: number, rcl: number) =>
    [codigo, "M" + codigo, "SP", 20000, true, pct, 51.3, pct * rcl / 100, rcl];
  const rec = (t: number) => [t, [[0, t]], []];
  return {
    exercicio: 2024, periodo: 3,
    limites: { prudencial: 51.3, legal: 54.0 },
    municipios: [m(1, 85.53, 100), m(2, 52.5, 100), m(3, 85.53, 100)],
    serie: {
      "1": [...hist(47.3), [2024, 3, true, 85.53]],   // salto 1,81
      "2": [...hist(50.3), [2024, 3, true, 52.5]],    // salto 1,04
      "3": [[2024, 3, true, 85.53]],                  // sem história
    },
    receita: {
      periodo: 6, fonte: "", rotulos: ["X"], rotulosDetalhe: [],
      paiDoDetalhe: [], colunasMunicipio: [],
      exercicios: [{ exercicio: 2024, coletadoEm: null,
        cobertura: { consultados: 3, publicaram: 3, naoFecham: 0 },
        porMunicipio: { "1": rec(192), "2": rec(143), "3": rec(192) } }],
    },
  } as never;
}

test("razão entre 1,4 e 2,0 COM salto na série é implausível — Promissão", () => {
  const s = fiscalComSalto();
  const l = (s as { municipios: LinhaFiscal[] }).municipios;
  assert.equal(faixaDaLinha(s, l[0]!), "implausivel");
});

test("razão alta SEM salto continua acusada — Pontalinda, o caso real", () => {
  // O controle desta cláusula: a razão sozinha não separa os grupos.
  const s = fiscalComSalto();
  const l = (s as { municipios: LinhaFiscal[] }).municipios;
  assert.equal(faixaDaLinha(s, l[1]!), "acima-prudencial");
});

test("sem história, não há salto a medir — e isso não reprova", () => {
  // Ausência de régua não é reprovação: com razão abaixo de 2,0 e sem série,
  // só a primeira cláusula poderia marcar, e ela não se aplica.
  const s = fiscalComSalto();
  const l = (s as { municipios: LinhaFiscal[] }).municipios;
  assert.equal(faixaDaLinha(s, l[2]!), "acima-legal");
  assert.equal(saltoSobreAHistoria(s, 3, 85.53), null);
});

test("o salto ignora o próprio período e os pontos implausíveis", () => {
  const s = fiscalComSalto() as { serie: Record<string, unknown[]> };
  s.serie["1"]!.splice(2, 0, [2023, 2, true, 371]);   // um ponto quebrado
  assert.ok(Math.abs(saltoSobreAHistoria(s as never, 1, 85.53)! - 85.53 / 47.3) < 1e-9);
});

// ---------------------- a série obedece à MESMA condenação que o cartão

test("série: o ponto que o cartão condena sai da variação e do gráfico", () => {
  // Achado em 22/09/2026: a página de Aparecida dizia "subiu 43,90 pontos
  // percentuais", calculado sobre o ponto que o cartão acima dela declarava
  // implausível. Com a história em 47,3 e o ponto condenado fora, a variação
  // é zero — e não os 38,23 que a série crua daria.
  const s = fiscalComSalto();
  const faixa = indexarFiscal(s).get(1)!.faixa;
  assert.equal(faixa, "implausivel");
  const { todos, usaveis, condenado } = serieDePessoal(s, 1, faixa);
  assert.equal(todos.length, 6, "a tabela continua exibindo tudo");
  assert.equal(usaveis.length, 5);
  assert.ok(condenado([2024, 3, true, 85.53]));
  assert.equal(variacao(usaveis), 0);
  assert.ok(Math.abs(variacao(todos)! - 38.23) < 1e-9,
    "o controle: a série crua é que produzia a frase falsa");
});

test("série: os pontos ANTERIORES não são condenados pela RCL de agora", () => {
  // A receita que desmente a RCL é a do exercício em destaque; os pontos de
  // antes são justamente os que mostram o salto, e continuam valendo.
  const s = fiscalComSalto();
  const { condenado } = serieDePessoal(s, 1, "implausivel");
  assert.equal(condenado([2024, 2, true, 47.3]), false);
  assert.equal(condenado([2024, 3, true, 371]), true, "e 0–100% continua valendo");
});

test("série: sem condenação na faixa, nenhum ponto plausível sai — Pontalinda", () => {
  const s = fiscalComSalto();
  const faixa = indexarFiscal(s).get(2)!.faixa;
  assert.equal(faixa, "acima-prudencial");
  const { todos, usaveis } = serieDePessoal(s, 2, faixa);
  assert.equal(usaveis.length, todos.length);
  assert.ok(Math.abs(variacao(usaveis)! - (52.5 - 50.3)) < 1e-9);
});

test("CODIGO_FAIXA: um código por faixa, distinto e filtrável", () => {
  // O código vai para o CSV, onde quem lê filtra: sem acento, sem espaço, e
  // duas faixas nunca com o mesmo código — senão o filtro junta o que a
  // página separa.
  const faixas = Object.keys(ROTULO_FAIXA);
  assert.deepEqual(Object.keys(CODIGO_FAIXA).sort(), faixas.sort());
  const codigos = Object.values(CODIGO_FAIXA);
  assert.equal(new Set(codigos).size, codigos.length);
  for (const c of codigos) assert.match(c, /^[a-z_]+$/);
  assert.equal(CODIGO_FAIXA["como-estado"], "presta_contas_como_estado",
    "o mesmo código que `pessoal_publicou` já publica para Brasília");
  assert.equal(CODIGO_FAIXA["nao-instalado"], "nao_instalado_no_periodo",
    "o mesmo código que `pessoal_publicou` publica para quem não estava instalado");
});

// ---------------------- a busca sem React, e quem ainda pode hidratar

test("busca.js: o slug é o MESMO do build nos 5.571 municípios", async () => {
  // A busca calcula o endereço no navegador com uma cópia de `slugDe`. Duas
  // implementações divergem; esta cobrança é o que impede o link morto.
  const busca = await import("../public/busca.js");
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  const iNome = snapshot.colunas.indexOf("nome");
  const iUf = snapshot.colunas.indexOf("uf");
  assert.ok(iNome >= 0 && iUf >= 0, "colunas nome/uf no snapshot");
  let n = 0;
  for (const linha of snapshot.municipios) {
    assert.equal(busca.slugDe(linha[iNome], linha[iUf]), slugDe(linha[iNome], linha[iUf]),
      `slug divergente para ${linha[iNome]}/${linha[iUf]}`);
    n += 1;
  }
  assert.ok(n > 5000, `conferiu ${n} municípios`);
});

test("busca.js: prefixo antes de 'contém', até oito", async () => {
  const { procurar, MAXIMO } = await import("../public/busca.js");
  const indice = [["Conceição do Coité", "BA"], ["São Paulo", "SP"], ["São Luís", "MA"]];
  const nomes = (alvo: string) =>
    procurar(indice, alvo).achados.map((x: string[]) => x[0]);
  assert.deepEqual(nomes("sao"), ["São Paulo", "São Luís"]);
  assert.deepEqual(nomes("coite"), ["Conceição do Coité"]);
  // O total conta os que ficaram fora do corte: prefixo E "contém".
  const muitos = [
    ...Array.from({ length: 20 }, (_, i) => [`Santa ${i}`, "SC"]),
    ["Vila Santa", "PR"],
  ];
  const r = procurar(muitos, "santa");
  assert.equal(r.achados.length, MAXIMO);
  assert.equal(r.total, 21);
  assert.equal(procurar(muitos, "xyz").total, 0);
});

test("busca.js: o anúncio e a dica dizem o total quando a lista corta", async () => {
  // "8 municípios encontrados" quando há 54 fazia supor que o nome procurado
  // não existe. A contagem carrega o total (`ux-padroes.md`).
  const { anuncio, dicaDeCorte, MAXIMO } = await import("../public/busca.js");
  // Desde 05/10 o índice tem estados, e "municípios" deixou de ser verdade.
  assert.equal(anuncio(0, "xyz"),
    "Nenhum município ou estado encontrado para xyz. Tab leva à lista por estado.");
  assert.equal(anuncio(1, "Coité"), "1 resultado para Coité.");
  assert.equal(anuncio(3, "sao"), "3 resultados para sao.");
  assert.equal(anuncio(1234, "a"),
    `1.234 resultados para a; a lista mostra os ${MAXIMO} primeiros. `
    + "Continue digitando para filtrar.");
  assert.equal(dicaDeCorte(MAXIMO), null);
  assert.equal(dicaDeCorte(54), `Mostrando ${MAXIMO} de 54. Continue digitando o nome.`);
});

test("busca.js: apóstrofo, hífen e espaço não separam o nome", async () => {
  // Medido na auditoria de 05/10: "santana do livramento" não achava
  // Sant'Ana do Livramento, e "embu guacu" não achava Embu-Guaçu.
  const { chave, procurar } = await import("../public/busca.js");
  const k = chave("Sant'Ana do Livramento");
  assert.equal(chave("santana do livramento"), k);
  assert.equal(chave("sant ana do livramento"), k);
  assert.equal(chave("SANT’ANA DO LIVRAMENTO"), k);
  const indice = [["Embu-Guaçu", "SP"], ["Sant'Ana do Livramento", "RS"], ["Olho d'Água", "AL"]];
  const nomes = (alvo: string) => procurar(indice, chave(alvo)).achados.map((x: string[]) => x[0]);
  assert.deepEqual(nomes("embu guacu"), ["Embu-Guaçu"]);
  assert.deepEqual(nomes("santana"), ["Sant'Ana do Livramento"]);
  assert.deepEqual(nomes("olho dagua"), ["Olho d'Água"]);
});

test("busca.js: o nome anterior do IBGE acha o município e aparece no rótulo", async () => {
  // 26/11/2026: o IBGE renomeou 2104552 (MA); quem digitava o nome antigo
  // não achava nada. O 4º campo do índice traz o antigo.
  const { chave, procurar, rotulo } = await import("../public/busca.js");
  const indice = [
    ["Maranhão", "MA", 1],
    ["Ribeirãozinho do Maranhão", "MA", 0, "Governador Edison Lobão"],
    ["Governador Archer", "MA"],
  ];
  const nomes = (alvo: string) => procurar(indice, chave(alvo)).achados.map((x: string[]) => x[0]);
  assert.deepEqual(nomes("governador edison lobao"), ["Ribeirãozinho do Maranhão"]);
  assert.deepEqual(nomes("governador"), ["Ribeirãozinho do Maranhão", "Governador Archer"]);
  assert.deepEqual(nomes("ribeiraozinho"), ["Ribeirãozinho do Maranhão"]);
  assert.equal(rotulo(indice[1]), "Ribeirãozinho do Maranhão (antigo Governador Edison Lobão)");
  assert.equal(rotulo(indice[2]), "Governador Archer");
});

test("busca.js: sem resultado, sugere pela distância de edição", async () => {
  const { sugerir, chave, SUGESTOES } = await import("../public/busca.js");
  // Na ordem do índice, que é a da população.
  const indice = [
    ["Fortaleza", "CE"], ["Belém", "PA"], ["Belém", "PB"], ["Betim", "MG"],
    ["Belo Horizonte", "MG"], ["Bezerros", "PE"], ["Fortaleza dos Valos", "RS"],
  ];
  const nomes = (alvo: string) => sugerir(indice, chave(alvo)).map((x: string[]) => `${x[0]}/${x[1]}`);
  // Uma troca de letra, e o nome mais longo que começa igual também serve.
  assert.deepEqual(nomes("fortalesa"), ["Fortaleza/CE", "Fortaleza dos Valos/RS"]);
  // Empate de distância: o mais populoso (o primeiro no índice) na frente.
  assert.deepEqual(nomes("belen"), ["Belém/PA", "Belém/PB"]);
  // E no máximo SUGESTOES, mesmo com mais candidatos à mesma distância.
  const varios = Array.from({ length: 5 }, (_, i) => [`Lagoa ${i}`, "MG"]);
  assert.deepEqual(sugerir(varios, chave("lagia")).map((x: string[]) => x[0]),
    ["Lagoa 0", "Lagoa 1", "Lagoa 2"].slice(0, SUGESTOES));
  // Com menos de quatro letras, palpite seria ruído.
  assert.deepEqual(nomes("bel"), []);
  // Longe demais de tudo: nada, em vez de um palpite qualquer.
  assert.deepEqual(nomes("xyzwq"), []);
});

test("busca.js: o anúncio da sugestão diz que nada casou", async () => {
  const { anuncioSugestao } = await import("../public/busca.js");
  assert.equal(anuncioSugestao("fortalesa", [["Fortaleza", "CE"]]),
    "Nenhum município ou estado encontrado para fortalesa. Você quis dizer: Fortaleza (CE)?");
  assert.equal(anuncioSugestao("cearra", [["Ceará", "CE", 1]]),
    "Nenhum município ou estado encontrado para cearra. Você quis dizer: Ceará (estado)?");
});

test("busca.js: o nome exato vem antes do prefixo", async () => {
  // Medido em 05/10 no índice real: com os estados no fim e sem esta faixa,
  // "parana" digitado inteiro não mostrava o Paraná entre os 8.
  const { procurar, chave, MAXIMO } = await import("../public/busca.js");
  const prefixos = Array.from({ length: MAXIMO + 2 }, (_, i) => [`Paranaguá ${i}`, "PR"]);
  const indice = [...prefixos, ["Paraná", "PR", 1], ["Paranã", "TO"]];
  const r = procurar(indice, chave("parana"));
  assert.deepEqual(r.achados.slice(0, 2), [["Paraná", "PR", 1], ["Paranã", "TO"]]);
  assert.equal(r.achados.length, MAXIMO);
  // O total conta as três faixas, uma vez cada.
  assert.equal(r.total, MAXIMO + 4);
});

test("busca.js: estado vai à página do estado, município ao slug", async () => {
  // O endereço do estado é o de `slugUf`, nas 27 UFs do snapshot; o do
  // município continua sendo o de `slugDe` (o teste dos 5.571 nomes, acima).
  const { destino, onde } = await import("../public/busca.js");
  const { slugUf } = await import("../lib/estado.ts");
  const snap = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  assert.equal(snap.ufs.length, 27);
  for (const u of snap.ufs) {
    assert.equal(destino([u.nome, u.sigla, 1]), `/estado/${slugUf(u.sigla)}/`);
  }
  assert.equal(destino(["Embu-Guaçu", "SP"]), "/municipio/embu-guacu-sp/");
  assert.equal(onde(["Ceará", "CE", 1]), "estado");
  assert.equal(onde(["Fortaleza", "CE"]), "CE");
});

test("busca.js: iniciais do nome, sem as palavras de ligação", async () => {
  const { iniciais } = await import("../public/busca.js");
  assert.equal(iniciais("Belo Horizonte"), "bh");
  assert.equal(iniciais("São José dos Campos"), "sjc");
  assert.equal(iniciais("Ceará-Mirim"), "cm");
  assert.equal(iniciais("Sant'Ana do Livramento"), "sl");
  assert.equal(iniciais("Rio de Janeiro"), "rj");
  // Uma palavra só não tem iniciais: "f" acharia toda cidade com F.
  assert.equal(iniciais("Fortaleza"), "");
});

test("busca.js: sigla do estado como nome exato, iniciais entre prefixo e 'contém'", async () => {
  // Auditoria de 05/10/2026: "bh" não achava nada.
  const { procurar, chave } = await import("../public/busca.js");
  const indice = [
    ["São Paulo", "SP", 1],
    ["São Paulo", "SP"],
    ["Espírito Santo", "ES", 1],
    ["Sapucaia", "PA"],
    ["Belo Horizonte", "MG"],
    ["Boa Hora", "PI"],
    ["Paraná", "PR", 1],
  ];
  const sp = procurar(indice, chave("SP"));
  assert.deepEqual(sp.achados, [["São Paulo", "SP", 1], ["São Paulo", "SP"], ["Espírito Santo", "ES", 1]]);
  assert.equal(sp.total, 3);
  // Prefixo, depois iniciais, depois "contém", mesmo com a ordem do índice
  // (a população) dizendo o contrário: quem digita "ba" quer Bauru primeiro.
  const ba = procurar([["Itaba", "SE"], ["Boa Aventura", "PB"], ["Bauru", "SP"]], chave("ba"));
  assert.deepEqual(ba.achados.map((x) => x[0]), ["Bauru", "Boa Aventura", "Itaba"]);
  assert.deepEqual(procurar(indice, chave("B.H.")).achados, [["Belo Horizonte", "MG"], ["Boa Hora", "PI"]]);
  assert.deepEqual(procurar(indice, chave("pr")).achados, [["Paraná", "PR", 1]]);
});

test("só hidrata quem tem componente de cliente — e a lista é a do código", async () => {
  // Tirar o React de uma página que precisa dele a quebra EM SILÊNCIO. Os
  // arquivos "use client" têm de ser exatamente os que `HIDRATAM` cobre: desde
  // 15/10/2026, nenhum (a tabela da capa filtra por `public/capa.js`). Criou
  // um? Decida em `desidratar.mjs` onde ele hidrata, e atualize esta lista junto.
  const { HIDRATAM } = await import("../scripts/desidratar.mjs");
  const clientes: string[] = [];
  const varrer = (dir: string) => {
    for (const nome of fs.readdirSync(dir)) {
      const p = `${dir}/${nome}`;
      if (fs.statSync(p).isDirectory()) varrer(p);
      else if (/\.tsx?$/.test(nome) && /^\s*["']use client["']/.test(fs.readFileSync(p, "utf-8")))
        clientes.push(p);
    }
  };
  varrer("app");
  varrer("lib");
  assert.deepEqual(clientes.sort(), []);
  assert.deepEqual([...HIDRATAM], []);
});

// ------------------- a tabela da capa sem React (15/10/2026, item 10)

const linhasDaCapa = async () => {
  const { PAGINA_DA_CAPA, primeiraPaginaDaCapa } = await import("../lib/dados.ts");
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  const fiscal = JSON.parse(
    fs.readFileSync(new URL("../dados/fiscal.json", import.meta.url), "utf-8"),
  );
  const capa = projetar(snapshot, INDICADORES_DA_CAPA);
  return { capa, faixas: faixasEmLinha(capa.linhas, fiscal), PAGINA_DA_CAPA, primeiraPaginaDaCapa };
};

test("capa: a primeira tela do build é a que o capa.js desenharia", async () => {
  // Duas implementações da mesma ordem: a do servidor escreve as 50 linhas do
  // HTML, a do navegador redesenha ao chegar o JSON. Divergindo, a lista
  // "pula" no primeiro clique, sem ninguém ter pedido nada.
  const { capa, faixas, PAGINA_DA_CAPA, primeiraPaginaDaCapa } = await linhasDaCapa();
  const lista = await import("../public/capa-lista.js");
  assert.equal(lista.PAGINA, PAGINA_DA_CAPA);
  const servidor = primeiraPaginaDaCapa(capa.linhas, capa.indicadores);
  const cliente = lista.ordenar(lista.expandir({ linhas: capa.linhas, faixas }), 0, true)
    .slice(0, lista.PAGINA);
  assert.equal(servidor.length, PAGINA_DA_CAPA);
  assert.deepEqual(cliente.map((x) => x.codigo), servidor.map((x) => x.codigo));
  // E o número impresso é o mesmo, casa por casa.
  for (const [n, x] of servidor.entries()) {
    capa.indicadores.forEach((ind, i) => {
      assert.equal(lista.br(cliente[n]!.valores[i]), br(x.valores[ind.codigo]),
        `${x.nome}: ${ind.codigo}`);
    });
  }
});

test("capa: ordenar deixa o ausente no fim nas duas direções, e filtrar soma", async () => {
  const { capa, faixas } = await linhasDaCapa();
  const lista = await import("../public/capa-lista.js");
  const todos = lista.expandir({ linhas: capa.linhas, faixas });
  assert.equal(todos.length, capa.linhas.length);
  for (const i of capa.indicadores.keys()) {
    for (const desc of [true, false]) {
      const v = lista.ordenar(todos, i, desc).map((x: { valores: (number | null)[] }) => x.valores[i]);
      const primeiroNulo = v.indexOf(null);
      if (primeiroNulo >= 0) assert.ok(v.slice(primeiroNulo).every((x: unknown) => x == null));
      const cheios = v.filter((x: number | null) => x != null) as number[];
      assert.ok(cheios.every((x, k) => k === 0 || (desc ? cheios[k - 1]! >= x : cheios[k - 1]! <= x)));
    }
  }
  const iPop = capa.indicadores.findIndex((i) => i.codigo === "populacao-censo-2022");
  assert.ok(iPop >= 0);
  const achados = lista.selecionar(todos, {
    uf: "SP", faixa: LETRA_FAIXA.abaixo, porte: [100000, 500000], iPop, termo: "sao",
  });
  assert.ok(achados.length > 0, "há município de SP, médio, abaixo do limite, com São");
  for (const x of achados) {
    assert.equal(x.uf, "SP");
    assert.equal(x.faixa, LETRA_FAIXA.abaixo);
    assert.ok(x.valores[iPop] >= 100000 && x.valores[iPop] < 500000);
    assert.ok(x.chave.includes("sao"));
  }
  // "sant ana" acha Sant'Ana: a chave é a da busca do cabeçalho.
  assert.ok(lista.selecionar(todos, { termo: "sant ana", iPop }).some((x: { nome: string }) => x.nome.includes("Sant'Ana")));
});

test("capa: a tabela nasce estática, e só o script promete filtrar", () => {
  const tabela = fs.readFileSync("app/municipios.tsx", "utf-8");
  for (const peca of ['<div data-controles="" hidden>', 'data-aplicados="" hidden',
    'data-mais="" hidden', 'data-modelo="linha"', 'data-modelo="vazio"',
    'data-modelo="filtro"', "<noscript>", "data-codigo={i.codigo}"]) {
    assert.ok(tabela.includes(peca), `falta ${peca} em app/municipios.tsx`);
  }
  const capa = fs.readFileSync("app/page.tsx", "utf-8");
  assert.ok(capa.includes('<script type="module" src="/capa.js" />'));
  assert.ok(capa.includes('from "./municipios"'), "a tabela é usada pela capa");
  const script = fs.readFileSync("public/capa.js", "utf-8");
  assert.ok(!script.includes(".innerHTML"), "o texto entra por textContent");
  assert.ok(script.includes('fetch("/dados/capa.json")'));
  const rota = fs.readFileSync("app/dados/capa.json/route.ts", "utf-8");
  for (const peca of ['dynamic = "force-static"', "codigos:", "linhas:", "faixas:"]) {
    assert.ok(rota.includes(peca), `falta ${peca} na rota`);
  }
  // O par do `display: flex` que venceria o `hidden` (lição de 15/10).
  assert.ok(fs.readFileSync("app/municipios.module.css", "utf-8").includes(".aplicados[hidden]"));
});

test("desidratar tira payload e runtime, e mantém CSS, JSON-LD e a busca", async () => {
  const { desidratar } = await import("../scripts/desidratar.mjs");
  const html =
    '<head><meta name="next-size-adjust" content=""/>' +
    '<link rel="stylesheet" href="/_next/static/chunks/a.css" data-precedence="next"/>' +
    '<link rel="preload" as="script" fetchPriority="low" href="/_next/static/chunks/x.js"/>' +
    '<script src="/_next/static/chunks/x.js" async=""></script>' +
    '<script type="application/ld+json">{"@type":"Dataset"}</script></head>' +
    '<body><div hidden=""><!--$--><!--/$--></div><p>R$<!-- --> 12<!-- -->,5</p>' +
    '<script type="module" src="/busca.js"></script>' +
    '<script>(self.__next_f=self.__next_f||[]).push([0])</script>' +
    // `\\u003c`: o Next escapa o `<` dentro do payload, então `</script>` não
    // aparece cru ali — e o regex não corta o bloco no meio.
    '<script>self.__next_f.push([1,"a:\\u003c/script>"])</script>' +
    // Next 16.4: a lista de chunks do Turbopack, inline e sem `src`.
    '<script id="_R_">(globalThis["TURBOPACK"] || (globalThis["TURBOPACK"] = []))' +
    '.push({"otherChunks":["static/chunks/y.js"],"runtimeModuleIds":[1]});</script></body>';
  const s = desidratar(html, "teste");
  assert.ok(!s.includes("__next_f"));
  assert.ok(!s.includes("x.js") && !s.includes("TURBOPACK") && !s.includes("y.js"));
  // Um formato de runtime que nenhum regex conhece reprova pela lista do que fica.
  assert.throws(() => desidratar(html.replace("</body>", '<script id="_S_">novo()</script></body>'), "t"),
    /script fora da lista/);
  assert.ok(s.includes("a.css") && s.includes("ld+json") && s.includes("/busca.js"));
  // As marcas do React e os restos do Next saem; o texto fica igual.
  assert.ok(s.includes("<body><p>R$ 12,5</p>"));
  assert.ok(!s.includes("<!--") && !s.includes("data-precedence") && !s.includes("next-size-adjust"));
  assert.throws(() => desidratar(html.replace('<script type="module" src="/busca.js"></script>', ""), "t"),
    /busca ficaria muda/);
});

// ---------------------- o experimento de título (só nas UFs de UFS_TITULO_FISCAL)
//
// Desfeito em 09/10/2026 (a lista está vazia); a máquina segue testada com SP
// passado à mão, para um teste futuro.
const UFS_TESTE: ReadonlySet<string> = new Set(["SP"]);

test("título fiscal: cabe em 60, só nas UFs do experimento, e nunca com implausível", async () => {
  const { tituloDe, tituloFiscalDe, UFS_TITULO_FISCAL, LIMITE_TITULO } =
    await import("../lib/titulo.ts");
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  );
  const fiscal = JSON.parse(
    fs.readFileSync(new URL("../dados/fiscal.json", import.meta.url), "utf-8"),
  );
  const porCodigo = indexarFiscal(fiscal);
  const iCod = snapshot.colunas.indexOf("codigo");
  const iNome = snapshot.colunas.indexOf("nome");
  const iUf = snapshot.colunas.indexOf("uf");
  const vistos = new Set<string>();
  let fiscais = 0;
  for (const l of snapshot.municipios) {
    const f = porCodigo.get(l[iCod]);
    const t = tituloFiscalDe(l[iNome], l[iUf], f?.faixa, f?.percentual, UFS_TESTE);
    assert.ok(t.length <= LIMITE_TITULO || t === `${l[iNome]} (${l[iUf]})`,
      `${t.length} caracteres: ${t}`);
    if (!UFS_TESTE.has(l[iUf])) {
      assert.equal(t, tituloDe(l[iNome], l[iUf]), "fora do experimento, o título de sempre");
    }
    if (!UFS_TITULO_FISCAL.has(l[iUf])) {
      assert.equal(tituloFiscalDe(l[iNome], l[iUf], f?.faixa, f?.percentual),
        tituloDe(l[iNome], l[iUf]), "a página publicada, fora da lista, tem o título de sempre");
    }
    if (f?.faixa === "implausivel") {
      assert.equal(t, tituloDe(l[iNome], l[iUf]), `implausível no título: ${t}`);
    }
    if (t !== tituloDe(l[iNome], l[iUf])) fiscais += 1;
    assert.ok(!vistos.has(t), `título repetido: ${t}`);
    vistos.add(t);
  }
  assert.ok(fiscais > 300, `só ${fiscais} títulos fiscais — o experimento não pegou`);
});

test("abertura fiscal cita o limite do veredito, não outro", async () => {
  const { aberturaFiscalDe } = await import("../lib/titulo.ts");
  const lim = { legal: 54, prudencial: 51.3 };
  assert.match(aberturaFiscalDe("Adolfo", "SP", "acima-prudencial", 52.1, lim, UFS_TESTE)!,
    /acima do limite prudencial de 51,3%$/);
  assert.match(aberturaFiscalDe("Adolfo", "SP", "acima-legal", 60, lim, UFS_TESTE)!,
    /acima do teto legal de 54%$/);
  assert.equal(aberturaFiscalDe("Adolfo", "SP", "implausivel", 99, lim, UFS_TESTE), null);
  assert.equal(aberturaFiscalDe("Imperatriz", "MA", "acima-legal", 60, lim, UFS_TESTE), null);
  // Fora da lista publicada (vazia desde 09/10), nenhuma abertura fiscal.
  assert.equal(aberturaFiscalDe("Adolfo", "SP", "acima-legal", 60, lim), null);
});

test("abertura fiscal escreve o limite próprio com as casas que ele tem", async () => {
  const { aberturaFiscalDe, casasDe } = await import("../lib/titulo.ts");
  // 59,08% contra um prudencial próprio de 59,05%: com uma casa fixa a frase
  // diria "acima do limite prudencial de 59,1%", e o número a desmentiria.
  assert.match(
    aberturaFiscalDe("Adolfo", "SP", "acima-prudencial", 59.08, { legal: 62, prudencial: 59.05 },
      UFS_TESTE)!,
    /acima do limite prudencial de 59,05%$/);
  assert.deepEqual([54, 51.3, 48.6, 59.05, 57].map(casasDe), [0, 1, 1, 2, 0]);
});

test("título fiscal não chama o prudencial de 'alerta' — a LRF tem outro limite com esse nome", async () => {
  const { tituloFiscalDe } = await import("../lib/titulo.ts");
  const t = tituloFiscalDe("Cachoeira Paulista", "SP", "acima-prudencial", 51.4, UFS_TESTE);
  assert.doesNotMatch(t, /alerta/i);
  assert.match(t, /prudencial/);
});

/**
 * A AGPL é a licença do CÓDIGO, e nunca a dos dados.
 *
 * Até 23/09/2026 o site dizia "Dados abertos, sob licença AGPL-3.0" em 5.600
 * páginas e punha a AGPL no `license` de todo `Dataset`. O SICONFI é ODbL, e
 * a ODbL exige que a base derivada siga sob ela. O teste lê o código-fonte
 * SEM os comentários (o comentário que conta o erro cita a frase antiga) e
 * reprova as duas formas que o erro tinha.
 */
test("licença: a AGPL não volta a ser declarada como licença dos dados", async () => {
  const { LICENCA_DADOS, LICENCA_CODIGO, FONTES } = await import("../lib/jsonld.ts");
  assert.equal(LICENCA_DADOS, "https://opendatacommons.org/licenses/odbl/1-0/");
  assert.match(LICENCA_CODIGO, /agpl-3\.0/);

  const semComentario = (texto: string) =>
    texto.split("\n")
      .filter((l) => !/^\s*(\/\/|\/?\*)/.test(l))
      .join(" ");
  const arquivos = ["app", "lib"].flatMap((raiz) =>
    (fs.readdirSync(raiz, { recursive: true }) as string[])
      .filter((a) => /\.(tsx?|mts)$/.test(a))
      .map((a) => `${raiz}/${a.replaceAll("\\", "/")}`));
  assert.ok(arquivos.length > 20, `só ${arquivos.length} arquivos lidos — o caminho mudou?`);

  const achados: string[] = [];
  for (const arquivo of arquivos) {
    const codigo = semComentario(fs.readFileSync(arquivo, "utf-8"));
    if (/license:\s*["']https:\/\/www\.gnu\.org/.test(codigo)) {
      achados.push(`${arquivo}: license do JSON-LD aponta para a AGPL`);
    }
    const frase = codigo.match(/[Dd]ados[^.;]{0,80}AGPL/);
    if (frase) achados.push(`${arquivo}: "${frase[0].replace(/\s+/g, " ")}"`);
  }
  assert.deepEqual(achados, []);

  // E a fonte fiscal carrega a própria licença, e o SIOPS está na lista.
  const siconfi = FONTES.find((f) => f.name.startsWith("SICONFI"));
  assert.equal((siconfi as { license?: string })?.license, LICENCA_DADOS);
  assert.ok(FONTES.some((f) => f.name.startsWith("SIOPS")), "o SIOPS saiu das fontes");
});

/**
 * O ano do número vem do snapshot, e nunca de texto digitado.
 *
 * Até 24/09/2026 o cartão dizia "Estimativa mais recente: 285.146" — a de
 * 2024, com a de 2026 já publicada — e o do PIB não dizia o ano. O registro do
 * Python tinha os anos fixos, e o cron reingeria o mesmo ano toda semana.
 */
test("periodoDe lê o ano do snapshot e recusa indicador que não existe", () => {
  const snap = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"),
  ) as Snapshot;
  const estimada = snap.indicadores.find((i) => i.codigo === "populacao-estimada")!;
  assert.equal(periodoDe(snap, "populacao-estimada"), estimada.periodo);
  assert.match(periodoDe(snap, "pib-municipal") ?? "", /^\d{4}$/);
  assert.throws(() => periodoDe(snap, "nao-existe"), /não está no snapshot/);
});

test("o cartão de população não volta a afirmar 'mais recente' por escrito", () => {
  const pagina = fonteDoMunicipio();
  assert.doesNotMatch(pagina, /Estimativa mais recente/);
  assert.match(pagina, /periodoDe\(snapshot, "populacao-estimada"\)/);
  assert.match(pagina, /periodoDe\(snapshot, "pib-municipal"\)/);
});

// ------------------------------------------------------------------ trabalho

test("o desemprego é desempregados sobre a FORÇA de trabalho", () => {
  // Salvador no Censo 2022: 114.533 de 1.180.828, 9,7%. O denominador não é a
  // população nem os ocupados -- é quem trabalhava ou procurava.
  const m = medidasDe({
    "desocupados-14-mais": 114533, "forca-de-trabalho-14-mais": 1180828,
  }, PARES_TRABALHO).find((x) => x.chave === "desocupacao")!;
  assert.ok(Math.abs(m.percentual! - 9.70) < 0.01);
  assert.equal(m.parte, 114533);
});

test("desemprego ZERO é zero, e ausência continua null", () => {
  // 29 municípios pequenos têm `-` no IBGE, que é zero: ninguém procurava.
  const zero = medidasDe({
    "desocupados-14-mais": 0, "forca-de-trabalho-14-mais": 617,
  }, PARES_TRABALHO).find((x) => x.chave === "desocupacao")!;
  assert.equal(zero.percentual, 0);
  const nada = medidasDe({}, PARES_TRABALHO).find((x) => x.chave === "desocupacao")!;
  assert.equal(nada.percentual, null);
});

test("o cache das medianas separa os pares do Censo dos de trabalho", () => {
  // O defeito que este teste impede: com a chave antiga (só as linhas), a
  // primeira página a pedir as medianas do Censo as guardaria, e a seção de
  // trabalho da MESMA página receberia água e esgoto -- `desocupacao` sairia
  // undefined, e a coluna, um travessão bem formado em 5.571 páginas.
  const colunas = ["codigo", "esgoto-rede", "domicilios-total",
                   "desocupados-14-mais", "forca-de-trabalho-14-mais"];
  const linhas = [[1, 50, 100, 10, 100], [2, 30, 100, 20, 100]];
  const censo = medianasCache(linhas, colunas);
  const trabalho = medianasCache(linhas, colunas, PARES_TRABALHO);
  assert.equal(censo["esgoto"], 40);
  assert.equal(trabalho["desocupacao"], 15);
  assert.equal(trabalho["esgoto"], undefined);
  assert.equal(taxasCache(linhas, colunas, PARES_TRABALHO)["desocupacao"], 15);
  // E pedir de novo devolve o mesmo objeto: continua sendo cache.
  assert.equal(medianasCache(linhas, colunas, PARES_TRABALHO), trabalho);
});

test("linhasDaUf separa por UF e devolve sempre o mesmo array", () => {
  // O array é a chave do cache das medianas: um array novo por página
  // recalcularia a mediana do estado 5.571 vezes, e calado.
  const colunas = ["codigo", "uf", "esgoto-rede", "domicilios-total"];
  const linhas = [[1, "AA", 10, 100], [2, "BB", 90, 100], [3, "AA", 30, 100],
                  [4, "AA", 20, 100]];
  const aa = linhasDaUf(linhas, colunas, "AA");
  assert.deepEqual(aa.map((l) => l[0]), [1, 3, 4]);
  assert.equal(linhasDaUf(linhas, colunas, "AA"), aa);
  assert.equal(medianasCache(aa, colunas)["esgoto"], 20);
  assert.equal(medianasCache(linhas, colunas)["esgoto"], 25);
  assert.deepEqual(linhasDaUf(linhas, colunas, "ZZ"), []);
  assert.deepEqual(linhasDaUf([[1, 10]], ["codigo", "esgoto-rede"], "AA"), []);
});

test("a mediana de uma coluna ignora quem não tem valor", () => {
  const colunas = ["codigo", "salario-medio-empresas"];
  const linhas = [[1, 2000], [2, null], [3, 3000], [4, 2500]];
  assert.equal(medianaDaColuna(linhas, colunas, "salario-medio-empresas"), 2500);
  assert.equal(medianaDaColuna(linhas, colunas, "nao-existe"), null);
});

test("os indicadores de trabalho que a página lê estão NO SNAPSHOT", () => {
  // Um código escrito errado aqui faria a linha sair "sem dado na fonte" em
  // todas as páginas, sem nada acusar. A prova vem do artefato que o motor
  // Python exporta, e não de uma lista escrita deste lado.
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"));
  const codigos = [
    ...PARES_TRABALHO.flatMap((p) => [p.numerador, p.denominador]),
    RENDA_CENSO.codigo,
    ...EMPRESAS.map((e) => e.codigo),
  ];
  for (const c of codigos) {
    assert.ok(snapshot.colunas.includes(c), `${c} não está no snapshot`);
    assert.notEqual(rotuloDownload(c, "NOME-DA-FONTE"), "NOME-DA-FONTE",
                    `${c} sem rótulo próprio no download`);
  }
});

// ------------------------------------------------------------------ caged

const CAGED = (): SnapshotCaged => JSON.parse(
  fs.readFileSync(new URL("../dados/caged.json", import.meta.url), "utf-8"));

test("a soma dos municípios do caged.json É o número oficial dos 12 meses", () => {
  // O `caged-exportar` só grava o arquivo depois de conferir o banco contra o
  // sumário do MTE. Este teste confere o ARQUIVO: se a exportação perdesse ou
  // duplicasse um município no caminho, o total deixaria de bater aqui.
  const c = CAGED();
  assert.deepEqual(totalDoPais(c), c.conferencia.doze);
  // E o último mês é o número do sumário (que é o sem ajuste: os ajustes de
  // um mês só chegam nos meses seguintes).
  let a = c.naoIdentificado[0].at(-1)!;
  let d = c.naoIdentificado[1].at(-1)!;
  for (const l of c.municipios) { a += l[1].at(-1)!; d += l[2].at(-1)!; }
  assert.deepEqual({ saldo: a - d, admissoes: a, desligamentos: d },
                   c.conferencia.mes);
});

test("o caged.json tem os mesmos municípios do snapshot do IBGE", () => {
  const c = CAGED();
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"));
  const ibge = new Set(snapshot.municipios.map((l: number[]) => l[0]));
  const caged = new Set(c.municipios.map((l) => l[0]));
  assert.equal(caged.size, ibge.size);
  for (const x of caged) assert.ok(ibge.has(x), `${x} não está no IBGE`);
  assert.equal(c.competencias.length, 12);
  assert.equal(c.competencias.at(-1), c.competencia);
});

test("cagedDe soma a janela, e município sem movimento é ZERO", () => {
  const c: SnapshotCaged = {
    ...CAGED(),
    competencias: ["202606", "202607"],
    municipios: [[2800308, [3, 1], [2, 4]], [2802106, [0, 0], [0, 0]]],
  };
  const aracaju = cagedDe(c, 2800308)!;
  assert.equal(aracaju.admissoes, 4);
  assert.equal(aracaju.desligamentos, 6);
  assert.equal(aracaju.saldo, -2);
  assert.equal(aracaju.ultimo.saldo, -3);
  const parado = cagedDe(c, 2802106)!;
  assert.equal(parado.saldo, 0);             // zero, e não null
  assert.equal(cagedDe(c, 1), null);
});

const CAGED_ANOS = (): SnapshotCagedAnos => JSON.parse(
  fs.readFileSync(new URL("../dados/caged-anos.json", import.meta.url), "utf-8"));

test("a soma dos municípios do caged-anos.json É o saldo oficial de cada ano", () => {
  // O `caged-anos-exportar` só grava o arquivo depois de conferir cada ano do
  // banco contra a apresentação do MTE. Este teste confere o ARQUIVO: se a
  // exportação perdesse ou duplicasse um município, um ano deixaria de bater.
  const c = CAGED_ANOS();
  assert.ok(c.anos.length >= 2);
  assert.equal(c.ajustesAte, `${c.anos.at(-1)}12`);
  assert.equal(c.naoIdentificado.length, c.anos.length);
  c.anos.forEach((ano, i) => {
    let soma = c.naoIdentificado[i]!;
    for (const l of c.municipios) {
      assert.equal(l[1].length, c.anos.length, `${l[0]} com ${l[1].length} anos`);
      soma += l[1][i]!;
    }
    assert.equal(soma, c.conferencia[String(ano)]!.saldo, `saldo de ${ano}`);
  });
});

test("o caged-anos.json tem os mesmos municípios do snapshot do IBGE", () => {
  const c = CAGED_ANOS();
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"));
  const ibge = new Set(snapshot.municipios.map((l: number[]) => l[0]));
  const anos = new Set(c.municipios.map((l) => l[0]));
  assert.equal(anos.size, ibge.size);
  for (const x of anos) assert.ok(ibge.has(x), `${x} não está no IBGE`);
});

test("cagedAnosDe põe cada saldo no seu ano, e município sem movimento é ZERO", () => {
  const c: SnapshotCagedAnos = {
    ...CAGED_ANOS(),
    anos: [2024, 2025],
    municipios: [[2800308, [-5, 12]], [2802106, [0, 0]]],
  };
  assert.deepEqual(cagedAnosDe(c, 2800308),
                   [{ ano: 2024, saldo: -5 }, { ano: 2025, saldo: 12 }]);
  assert.deepEqual(cagedAnosDe(c, 2802106)!.map((a) => a.saldo), [0, 0]);
  assert.equal(cagedAnosDe(c, 1), null);
});

test("cagedDeVarios: os 27 estados mais o não identificado dão o país", () => {
  // A soma por estado é a que a página do estado mostra. Se um município
  // ficasse fora da sua UF, ou entrasse em duas, o país deixaria de fechar.
  const c = CAGED();
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"));
  const porUf = new Map<string, number[]>();
  for (const l of snapshot.municipios as [number, string, string][]) {
    porUf.set(l[2], [...(porUf.get(l[2]) ?? []), l[0]]);
  }
  assert.equal(porUf.size, 27);
  let a = c.naoIdentificado[0].reduce((s, x) => s + x, 0);
  let d = c.naoIdentificado[1].reduce((s, x) => s + x, 0);
  let municipios = 0;
  for (const codigos of porUf.values()) {
    const uf = cagedDeVarios(c, codigos)!;
    a += uf.admissoes;
    d += uf.desligamentos;
    municipios += uf.comDado;
  }
  assert.deepEqual({ saldo: a - d, admissoes: a, desligamentos: d }, c.conferencia.doze);
  assert.equal(municipios, c.municipios.length);
});

test("cagedDeVarios conta os positivos e ignora o código sem dado", () => {
  const c: SnapshotCaged = {
    ...CAGED(),
    competencias: ["202606", "202607"],
    municipios: [[2800308, [3, 1], [2, 4]], [2802106, [0, 0], [0, 0]],
                 [2800100, [5, 2], [1, 1]]],
  };
  const v = cagedDeVarios(c, [2800308, 2802106, 2800100, 1])!;
  assert.equal(v.comDado, 3);                // o código 1 não entra
  assert.equal(v.positivos, 1);              // zero não é positivo
  assert.equal(v.saldo, -2 + 0 + 5);
  assert.deepEqual(v.ultimo, {
    competencia: "202607", admissoes: 3, desligamentos: 5, saldo: -2,
  });
  assert.equal(cagedDeVarios(c, [1]), null);
});

test("rankingCaged ordena pelo saldo, desempata pelo nome e só põe cidade grande no por mil", () => {
  const c: SnapshotCaged = {
    ...CAGED(),
    competencias: ["202606", "202607"],
    municipios: [[1, [3, 1], [2, 4]], [2, [0, 0], [0, 0]], [3, [5, 2], [1, 1]],
                 [4, [9, 0], [4, 0]], [9, [50, 0], [0, 0]]],
  };
  const identidade = {
    colunas: ["codigo", "nome", "uf", "populacao-estimada"],
    municipios: [[1, "Cedro", "AA", 200_000], [2, "Zebu", "AA", null],
                 [3, "Barra", "BB", 400_000], [4, "Abaré", "BB", 99_999]],
  } as unknown as Snapshot;
  const r = rankingCaged(c, identidade);
  // O código 9 não está no snapshot: sem nome, fica de fora.
  // Barra e Abaré empatam em +5: vence o nome; o zero não é positivo.
  assert.deepEqual(r.ordem.map((x) => [x.nome, x.saldo]),
                   [["Abaré", 5], ["Barra", 5], ["Zebu", 0], ["Cedro", -2]]);
  assert.deepEqual([r.positivos, r.negativos, r.zerados], [2, 1, 1]);
  // Abaré tem 99.999 habitantes e Zebu nenhum: só Barra e Cedro por mil.
  assert.equal(POPULACAO_MINIMA_POR_MIL, 100_000);
  assert.deepEqual(r.porMil.map((x) => [x.nome, x.porMil]),
                   [["Barra", 0.0125], ["Cedro", -0.01]]);
  assert.equal(r.ordem[0]!.admissoes, 9);
  assert.equal(r.ordem[0]!.desligamentos, 4);
});

test("rankingCaged soma o país do arquivo, menos o não identificado", () => {
  // A lista é dos municípios: somada, tem de dar o total do país sem as
  // movimentações sem município. Um município perdido ou contado duas vezes
  // aparece aqui.
  const c = CAGED();
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"));
  const r = rankingCaged(c, snapshot);
  const ni = c.naoIdentificado[0].reduce((s, x) => s + x, 0) -
    c.naoIdentificado[1].reduce((s, x) => s + x, 0);
  assert.equal(r.ordem.length, c.municipios.length);
  assert.equal(r.ordem.reduce((s, x) => s + x.saldo, 0) + ni, c.conferencia.doze.saldo);
  assert.equal(r.positivos + r.negativos + r.zerados, r.ordem.length);
});

test("o saldo leva sinal, e o menos é o tipográfico", () => {
  assert.equal(comSinal(1234), "+1.234");
  assert.equal(comSinal(-56), "−56");
  assert.equal(comSinal(0), "0");
});

test("mês e plural saem do dado", () => {
  assert.equal(nomeCompetencia("202603"), "março de 2026");
  assert.equal(competenciaCurta("202512"), "dez. 2025");
  assert.equal(competenciaCurta("202605"), "maio 2026");
  assert.equal(contagem(1, "admissão", "admissões"), "1 admissão");
  assert.equal(contagem(0, "admissão", "admissões"), "0 admissões");
  assert.equal(contagem(1500, "admissão", "admissões"), "1.500 admissões");
});

test("dataCurta: dia no fuso de Brasília, não o dia do UTC", () => {
  // O Caged foi coletado na noite de 29/09 em Brasília, já 30/09 no UTC; o
  // `slice(0, 10)` de antes publicava o dia seguinte.
  assert.equal(dataCurta("2026-09-30T00:57:43+00:00"), "29/09/2026");
  assert.equal(dataCurta("2026-09-30T15:00:00+00:00"), "30/09/2026");
  // Data sem hora não tem fuso: só reordena, sem passar por `Date`.
  assert.equal(dataCurta("2026-07-31"), "31/07/2026");
  assert.equal(dataCurta(null), "—");
  assert.equal(dataCurta(undefined), "—");
});

test("dataPorExtenso: a data do topo da página, no mesmo fuso", () => {
  assert.equal(dataPorExtenso("2026-09-30T00:57:43+00:00"), "29 de setembro de 2026");
  assert.equal(dataPorExtenso(new Date("2026-09-30T00:57:43Z")), "29 de setembro de 2026");
  // Sem hora: o dia que está escrito, e não o anterior pelo fuso.
  assert.equal(dataPorExtenso("2026-07-01"), "1 de julho de 2026");
  assert.equal(dataPorExtenso(null), "—");
});

// ---------------------------------------------------------------- emendas

/** Pequeno e inventado: cada linha exercita um caso da página. */
const EMENDAS_FICTICIO = (fim = "202609", anoTipos = 2025): SnapshotEmendas => ({
  fonte: "CGU", origem: "https://exemplo", dataArquivo: "2026-10-01T11:23:36",
  sha256: "0", ultimoMes: fim, coletadoEm: null,
  anos: [2024, 2025, 2026], anoTipos,
  tipos: ["Emenda de Bancada", "Emenda Individual - Transferências Especiais",
          "Tipo que a fonte ainda não tinha"],
  municipios: [
    // Pagou em 2025, nada em 2026; um tipo com estorno maior que o pagamento.
    [1, [null, 150000, null], [-5000, 155000, null]],
    // Só antes de 2025: a página diz que não houve pagamento recente.
    [2, [100, null, null], [null, null, null]],
    // Saldo negativo no ano cheio, e zero (não ausência) em 2024.
    [3, [0, -1705634, 250], [null, -1705634, null]],
  ],
});

test("emendasDe: ausência é null, zero é zero, e o estorno passa com o sinal", () => {
  const e = EMENDAS_FICTICIO();
  const um = emendasDe(e, 1)!;
  assert.deepEqual(um.cheio, { ano: 2025, reais: 1500 });
  assert.deepEqual(um.parcial, { ano: 2026, reais: null });
  assert.equal(um.temRecente, true);
  // Do maior para o menor, o negativo por último, e sem o tipo nulo.
  assert.deepEqual(um.tipos.map((x) => [x.nome, x.valor]),
    [["Individual: transferência especial", 1550], ["De bancada estadual", -50]]);
  assert.ok(Math.abs(um.tipos[0]!.percentual! - 103.333) < 0.001);

  const dois = emendasDe(e, 2)!;
  assert.equal(dois.temRecente, false);
  assert.deepEqual(dois.anos[0], { ano: 2024, reais: 1 });
  assert.deepEqual(dois.tipos, []);

  const tres = emendasDe(e, 3)!;
  assert.equal(tres.cheio.reais, -17056.34);
  assert.equal(tres.anos[0]!.reais, 0, "zero é pagamento que se anulou, não ausência");
  assert.equal(tres.parcial!.reais, 2.5);
  // Percentual de um total negativo não quer dizer nada: fica null.
  assert.equal(tres.tipos[0]!.percentual, null);

  assert.equal(emendasDe(e, 99), null);
});

test("emendasDe: arquivo que termina em dezembro não tem ano parcial", () => {
  const um = emendasDe(EMENDAS_FICTICIO("202612", 2026), 1)!;
  assert.equal(um.cheio.ano, 2026);
  assert.equal(um.parcial, null);
});

test("porHabitante e porHabitanteDaUf: sem pagamento ou sem população, fica fora", () => {
  assert.equal(porHabitante(1500, 100), 15);
  assert.equal(porHabitante(-50, 10), -5);           // o estorno passa com o sinal
  assert.equal(porHabitante(null, 100), null);
  assert.equal(porHabitante(1500, null), null);
  assert.equal(porHabitante(1500, 0), null);
  const ind = (codigo: string) => ({
    codigo, nome: codigo, unidade: "Pessoas", agregado: 1, variavel: 1,
    periodo: "2026", origem: null, coletadoEm: null, totalRegiao: null,
  });
  const snap: Snapshot = {
    geradoEm: "2026-10-11T00:00:00+00:00", fonte: "teste",
    colunas: ["codigo", "nome", "uf", "populacao-estimada"],
    indicadores: [ind("populacao-estimada")],
    ufs: [],
    municipios: [
      [1, "Um", "AA", 100],     // 1.500 reais: 15 por habitante
      [2, "Dois", "AA", 50],    // sem pagamento em 2025: fora
      [3, "Três", "BB", null],  // sem população: fora
    ],
  };
  const e = EMENDAS_FICTICIO();
  assert.deepEqual(porHabitanteDaUf(e, snap, "AA"), [15]);
  assert.deepEqual(porHabitanteDaUf(e, snap, "BB"), []);
  assert.deepEqual(porHabitanteDaUf(e, snap, "ZZ"), []);
});

test("emendasDeVarios soma o conjunto, e ausência continua null", () => {
  const e = EMENDAS_FICTICIO();
  const v = emendasDeVarios(e, [1, 2, 3, 99]);
  assert.equal(v.cheio.ano, 2025);
  assert.ok(Math.abs(v.cheio.reais! - (1500 - 17056.34)) < 1e-9);
  assert.equal(v.comPagamento, 2);           // o 2 não pagou em 2025; o 99 não existe
  assert.deepEqual(v.parcial, { ano: 2026, reais: 2.5 });
  const nada = emendasDeVarios(e, [2]);
  assert.equal(nada.cheio.reais, null);      // nenhum pagamento: null, e não zero
  assert.equal(nada.parcial!.reais, null);
  assert.equal(nada.comPagamento, 0);
  assert.equal(emendasDeVarios(EMENDAS_FICTICIO("202612", 2026), [1]).parcial, null);
});

test("mesDeCorte e rotuloDoTipo", () => {
  assert.equal(mesDeCorte("202601"), "janeiro");
  assert.equal(mesDeCorte("202609"), "setembro");
  assert.equal(mesDeCorte("202612"), "dezembro");
  assert.equal(rotuloDoTipo("Emenda de Relator"), "De relator");
  // Tipo novo na fonte sai com o nome da fonte, nunca some.
  assert.equal(rotuloDoTipo("Tipo que a fonte ainda não tinha"),
               "Tipo que a fonte ainda não tinha");
});

test("escalaComSinal: o sinal tipográfico antes do R$, e o resto igual a escala", () => {
  assert.equal(escalaComSinal(-17056.34).curto, `\u2212${escala(17056.34).curto}`);
  assert.equal(escalaComSinal(-17056.34).exato, `\u2212${escala(17056.34).exato}`);
  assert.ok(!escalaComSinal(-17056.34).curto.includes("-"), "hífen não é sinal");
  assert.deepEqual(escalaComSinal(1500), escala(1500));
  assert.deepEqual(escalaComSinal(0), escala(0));
  assert.deepEqual(escalaComSinal(null), escala(null));
});

const EMENDAS = (): SnapshotEmendas => JSON.parse(
  fs.readFileSync(new URL("../dados/emendas.json", import.meta.url), "utf-8"));

test("emendas.json: 5.571 municípios, centavos inteiros, e os tipos somam o ano", () => {
  // O `emendas-exportar` já confere a soma contra o banco. Aqui se confere o
  // ARQUIVO que o build lê: um município perdido ou um tipo que não fecha com
  // o ano apareceria na página como número errado, sem erro nenhum.
  const e = EMENDAS();
  assert.equal(e.municipios.length, 5571);
  assert.equal(new Set(e.municipios.map((l) => l[0])).size, 5571);
  const i = e.anos.indexOf(e.anoTipos);
  assert.ok(i >= 0, "o ano dos tipos está na série");
  for (const [codigo, anos, tipos] of e.municipios) {
    assert.equal(anos.length, e.anos.length, `${codigo}: anos`);
    assert.equal(tipos.length, e.tipos.length, `${codigo}: tipos`);
    for (const v of [...anos, ...tipos]) {
      assert.ok(v === null || Number.isInteger(v), `${codigo}: ${v} não é centavo`);
    }
    const presentes = tipos.filter((v): v is number => v !== null);
    if (presentes.length === 0) {
      assert.equal(anos[i], null, `${codigo}: ano com pagamento e sem tipo`);
    } else {
      assert.equal(presentes.reduce((s, v) => s + v, 0), anos[i], `${codigo}: tipos`);
    }
  }
  // Os dois sem prefeitura: a página diz por que não há pagamento. Se um dia
  // houver, a frase deixa de ser verdade, e este teste é quem avisa.
  for (const codigo of SEM_PREFEITURA.keys()) {
    const em = emendasDe(e, codigo);
    assert.ok(em, `${codigo} está no arquivo`);
    assert.ok(em.anos.every((a) => a.reais === null), `${codigo} passou a ter pagamento`);
  }
});

// As âncoras da ajuda: o "Mais sobre isto" do `<Termo>`, o do verbete e o do
// "Como ler" levam a `/ajuda/#secao`. Seção renomeada ou apagada deixa o link
// bem formado e caindo no topo da página, sem erro em lugar nenhum. A chave do
// `<Termo>` o próprio TypeScript cobra (`ChaveGlossario`); o destino, só isto.
// A /ajuda foi dividida em módulos (item 10 da modernização, 16/10/2026): o
// texto está em `page.tsx`, `contexto.ts` e nos `secao-*.tsx` da pasta.
function fonteDaAjuda(): string {
  const dir = new URL("../app/ajuda/", import.meta.url);
  const secoes = fs.readdirSync(dir)
    .filter((n) => /^secao-.*\.tsx$/.test(n)).sort();
  return ["page.tsx", "contexto.ts", ...secoes]
    .map((n) => fs.readFileSync(new URL(n, dir), "utf-8")).join("\n");
}

function idsDaAjuda(): Set<string> {
  const texto = fonteDaAjuda();
  return new Set([...texto.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
}

test("toda seção citada pelo glossário existe na /ajuda", () => {
  const ids = idsDaAjuda();
  const faltam = glossarioAZ()
    .filter(({ verbete }) => verbete.secao && !ids.has(verbete.secao))
    .map(({ chave, verbete }) => `${chave} -> #${verbete.secao}`);
  assert.deepEqual(faltam, []);
});

test("verbete sem seção leva ao próprio verbete, e a /ajuda o desenha com esse id", () => {
  const texto = fonteDaAjuda();
  assert.match(texto, /id=\{idDoVerbete\(chave\)\}/);
  assert.equal(ancoraDe("nao-instalado"), idDoVerbete("nao-instalado"));
  assert.equal(ancoraDe("mediana"), "mediana");
});

test("todo link do Como ler aponta para uma seção que existe na /ajuda", () => {
  const ids = idsDaAjuda();
  const faltam = Object.entries(COMO_LER).flatMap(([tipo, itens]) =>
    itens.filter((i) => i.ajuda && !ids.has(i.ajuda.ancora))
      .map((i) => `${tipo}: ${i.titulo} -> #${i.ajuda!.ancora}`));
  assert.deepEqual(faltam, []);
});

test("regiões imediatas: todo município do snapshot tem região, sem cruzar a UF", () => {
  // Pega o regioes.json defasado: município novo no IBGE e fora do arquivo
  // cairia em silêncio de volta na janela alfabética.
  const snap = JSON.parse(fs.readFileSync("dados/snapshot.json", "utf-8"));
  const regioes = JSON.parse(fs.readFileSync("dados/regioes.json", "utf-8")) as SnapshotRegioes;
  const col = snap.colunas as string[];
  const [iC, iU] = [col.indexOf("codigo"), col.indexOf("uf")];
  const todos = (snap.municipios as unknown[][]).map((l) => ({ codigo: l[iC] as number, uf: l[iU] as string }));
  const semRegiao = todos.filter((m) =>
    daMesmaRegiao(regioes, todos.filter((x) => x.uf === m.uf), m.codigo) === null);
  assert.deepEqual(semRegiao, []);
  for (const r of regioes.regioes) {
    const ufs = new Set(r.municipios.map((c) => todos.find((m) => m.codigo === c)?.uf));
    assert.deepEqual([...ufs], [r.uf], `região ${r.nome} fora da UF`);
  }
  const df = todos.filter((m) => m.uf === "DF");
  assert.deepEqual(daMesmaRegiao(regioes, df, df[0]!.codigo)?.vizinhos, []);
});

test("período do RGF: nunca 2024/3, que se lê como março de 2024", () => {
  assert.equal(rotuloPeriodo(2024, 3), "3º quadr. 2024");
  assert.equal(nomeQuadrimestre(2024, 3), "3º quadrimestre de 2024");
  assert.doesNotMatch(rotuloPeriodo(2024, 3), /\d{4}\/\d/);
});

test("frase do período: o 6º bimestre é o ano inteiro, e o RGF, 12 meses", () => {
  // 26/10/2026 (auditoria de termos, A5): "No 6º bimestre de 2025" se lia
  // como novembro e dezembro, e o valor é o ano acumulado.
  assert.equal(fraseBimestre(2025, 6), "Em 2025 (o ano inteiro, no relatório do 6º bimestre)");
  assert.equal(fraseBimestre(2025, 3), "De janeiro a junho de 2025 (relatório do 3º bimestre)");
  assert.equal(fraseBimestre(2025, 1), "De janeiro a fevereiro de 2025 (relatório do 1º bimestre)");
  assert.equal(fraseDozeMeses(2025, 3), "Nos 12 meses até dezembro de 2025 (relatório do 3º quadrimestre)");
  assert.equal(fraseDozeMeses(2025, 1), "Nos 12 meses até abril de 2025 (relatório do 1º quadrimestre)");
  assert.equal(fraseDozeMeses(2025, 3, true), "Nos 12 meses até dezembro de 2025 (relatório do 2º semestre)");
});

test("todo download (CSV e XLSX) tem noindex no _headers da Cloudflare", () => {
  // 15/10/2026: dados.csv aparecia entre as "rastreadas, mas não indexadas"
  // do Search Console. A rota de download nova que nascer sem regra volta a
  // ser uma URL rasa a mais para o Google; este teste a pega.
  const regras: { padrao: RegExp; noindex: boolean }[] = [];
  let atual: (typeof regras)[number] | null = null;
  for (const linha of fs.readFileSync("../cloudflare/_headers", "utf-8").split(/\r?\n/)) {
    if (!linha.trim() || linha.startsWith("#")) continue;
    if (!/^\s/.test(linha)) {
      // Regra de host (`https://...pages.dev/*`) fica de fora: não é o domínio.
      // Como o Pages casa o caminho: `:nome` é um segmento, `*` é qualquer coisa.
      const re = linha.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/:[a-z]+/g, "[^/]+").replace(/\*/g, ".*");
      atual = linha.startsWith("/") ? { padrao: new RegExp(`^${re}$`), noindex: false } : null;
      if (atual) regras.push(atual);
    } else if (atual && /^\s+X-Robots-Tag:\s*noindex/i.test(linha)) {
      atual.noindex = true;
    }
  }
  const downloads: string[] = [];
  const varrer = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) varrer(p);
      else if (/^route\.tsx?$/.test(e.name) && /\.(csv|xlsx)$/.test(dir)) downloads.push(dir);
    }
  };
  varrer("app");
  assert.ok(downloads.length >= 5, `só ${downloads.length} rotas de download achadas`);
  for (const d of downloads) {
    const url = d.slice("app".length).replace(/\[[^\]]+\]/g, "exemplo");
    assert.ok(regras.some((r) => r.noindex && r.padrao.test(url)), `${url} sem X-Robots-Tag: noindex`);
  }
  // E nenhuma página: o noindex só pode pegar download.
  for (const pagina of ["/", "/municipio/recife-pe/", "/estado/pe/", "/brasil/", "/ranking/gasto-com-pessoal/"]) {
    assert.ok(!regras.some((r) => r.noindex && r.padrao.test(pagina)), `${pagina} pegou noindex`);
  }
});

test("compartilhar: tudo nasce escondido, nas duas páginas, e o script só mostra o que o navegador faz", () => {
  // Sem script, nenhum botão promete o que não faz (M9 da auditoria de 05/10/2026).
  const componente = fs.readFileSync("app/componentes/compartilhar.tsx", "utf-8");
  assert.match(componente, /data-compartilhar="" hidden>/);
  assert.match(componente, /data-acao="compartilhar" hidden>/);
  assert.match(componente, /data-acao="copiar" hidden>/);
  assert.match(componente, /role="status" aria-atomic="true"/);
  assert.match(componente, /<script type="module" src="\/compartilhar\.js" \/>/);
  const css = fs.readFileSync("app/componentes/compartilhar.module.css", "utf-8");
  assert.match(css, /\.compartilhar\[hidden\],\s*\.compartilhar button\[hidden\] \{\s*display: none;/);
  for (const pagina of ["app/municipio/[slug]/secao-cabecalho.tsx", "app/estado/[uf]/secao-cabecalho.tsx"]) {
    assert.match(fs.readFileSync(pagina, "utf-8"), /<Compartilhar \/>/, pagina);
  }
  const js = fs.readFileSync("public/compartilhar.js", "utf-8");
  assert.match(js, /link\[rel="canonical"\]/);
  assert.match(js, /typeof navigator\.share === "function"/);
  assert.match(js, /if \(!podeCompartilhar && !podeCopiar\) return;/);
  assert.match(js, /grupo\.hidden = false/);
  // Nada sai do navegador por aqui.
  assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest/.test(js));
});

test("a lista de fontes da capa e do rodapé nomeia toda fonte que o site lê", async () => {
  // Até 17/10/2026 a capa tinha a sua lista e esquecia a CGU e o SIOPS, e o
  // rodapé a dele, com o Banco Central, o Ipea e o INPE que a capa esquecia.
  const { FONTES_DA_BASE, FONTES_DO_SITE } = await import("../lib/jsonld.ts");
  const { FONTE_COM_ARTIGO } = await import("../lib/brasil.ts");
  for (const { name } of FONTES_DA_BASE) {
    const chaves = [name.split(" — ")[0], name.match(/\((\w+)\)/)?.[1]];
    assert.ok(chaves.some((c) => c && FONTES_DO_SITE.includes(c)), `${name} falta na lista`);
  }
  for (const fonte of Object.keys(FONTE_COM_ARTIGO)) {
    assert.ok(FONTES_DO_SITE.includes(fonte), `${fonte} (de /brasil/) falta na lista`);
  }
  // Nem o SIMEI nem o TSE estão nas duas listas acima, e os dois faltaram aqui
  // até 30/12/2026.
  for (const fonte of ["Receita Federal (SIMEI)", "Tribunal Superior Eleitoral (TSE)"]) {
    assert.ok(FONTES_DO_SITE.includes(fonte), `${fonte} falta na lista`);
  }
  assert.match(fs.readFileSync("app/layout.tsx", "utf-8"), /órgãos oficiais \(\{FONTES_DO_SITE\}\)/);
});

test("jsonLdHtml escapa o < e nenhuma página volta ao JSON.stringify solto", async () => {
  const { jsonLdHtml } = await import("../lib/jsonld.ts");
  const dado = { name: "a</script><b>" };
  const html = jsonLdHtml(dado);
  assert.ok(!html.includes("<"));
  assert.deepEqual(JSON.parse(html), dado);
  const soltos = (fs.readdirSync("app", { recursive: true }) as string[])
    .filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"))
    .filter((f) => fs.readFileSync(`app/${f}`, "utf-8").includes("__html: JSON.stringify"));
  assert.deepEqual(soltos, []);
});

test("maiuscula abre a frase de fracaoDe, inclusive no DF", () => {
  assert.equal(maiuscula(fracaoDe(1, 1)), "O único município");
  assert.equal(maiuscula(fracaoDe(0, 1)), "Nenhum município");
  assert.equal(maiuscula(""), "");
});

test("a Ajuda conta os que não publicaram com a mesma conta do ranking", () => {
  // Até 17/10/2026 a Ajuda dizia "46 dos 5.570" e o ranking "45 de 5.569".
  const contexto = fs.readFileSync("app/ajuda/contexto.ts", "utf-8");
  assert.match(contexto, /universo: obrigados, naoEntregaram: naoPublicaram \} = rankingCache\(fiscal, snapshot\)/);
});

test("o favicon.ico tem 16, 32 e 48 px, cada um um PNG inteiro", () => {
  const ico = fs.readFileSync("public/favicon.ico");
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
  let fim = 6 + 16 * 3;
  for (const [i, lado] of [16, 32, 48].entries()) {
    const e = 6 + 16 * i;
    assert.equal(ico[e], lado);
    assert.equal(ico[e + 1], lado);
    const tamanho = ico.readUInt32LE(e + 8);
    const inicio = ico.readUInt32LE(e + 12);
    assert.equal(inicio, fim, `o PNG de ${lado} px começa onde o anterior acaba`);
    assert.deepEqual([...ico.subarray(inicio, inicio + 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(ico.readUInt32BE(inicio + 16), lado, "largura no IHDR");
    fim = inicio + tamanho;
  }
  assert.equal(fim, ico.length);
  // Sem `binary`, o git trocaria bytes 0A por 0D 0A no Windows.
  assert.match(fs.readFileSync("../.gitattributes", "utf-8"), /^\*\.ico binary/m);
});

test("o security.txt tem os campos da RFC 9116 e nenhum e-mail", () => {
  const rota = fs.readFileSync("app/.well-known/security.txt/route.ts", "utf-8");
  for (const campo of ["Contact:", "Expires:", "Canonical:", "Preferred-Languages:"]) {
    assert.ok(rota.includes(campo), campo);
  }
  assert.match(rota, /security\/advisories\/new/);
  assert.ok(!/mailto:|@[a-z0-9-]+\.[a-z]/i.test(rota));
});

test("o desidratar apaga de _next/static só o que nenhum HTML nem CSS cita", async () => {
  const { citadosNoHtml, citadosNoCss, orfaos } = await import("../scripts/desidratar.mjs");
  const html = '<link rel="stylesheet" href="/_next/static/chunks/a1.css"/>'
    + '<link rel="preload" as="font" href="/_next/static/media/fonte.p.woff2"/>'
    + '<meta property="og:image" content="/opengraph-image.png?opengraph-image.x9.png"/>';
  const citados = new Set(citadosNoHtml(html));
  // A fonte também chega pelo CSS, por caminho relativo e entre aspas.
  for (const n of citadosNoCss('@font-face{src:url("../media/fonte2.woff2") format("woff2")}')) citados.add(n);
  const todos = [
    "out/_next/static/chunks/a1.css",
    "out/_next/static/chunks/runtime.js",
    "out/_next/static/media/fonte.p.woff2",
    "out/_next/static/media/fonte2.woff2",
    "out/_next/static/media/opengraph-image.x9.png",
    "out/_next/static/abc/_buildManifest.js",
  ];
  assert.deepEqual(orfaos(todos, citados), [
    "out/_next/static/chunks/runtime.js",
    "out/_next/static/media/opengraph-image.x9.png",
    "out/_next/static/abc/_buildManifest.js",
  ]);
});

test("rotuloAbaixo troca 0% e 100% arredondados pela contagem (A8)", () => {
  const valores = Array.from({ length: 1000 }, (_, i) => i / 10);
  assert.equal(rotuloAbaixo(posicaoEntre(0.05, valores)!), "um");
  assert.equal(rotuloAbaixo(posicaoEntre(0.15, valores)!), "2");
  assert.equal(rotuloAbaixo(posicaoEntre(50, valores)!), "50%");
  assert.equal(rotuloAbaixo(posicaoEntre(99.85, valores)!), "999");
});

// ---------------------------------------------------------------- SIMEI (MEI)

const SIMEI = (): SnapshotSimei => JSON.parse(
  fs.readFileSync(new URL("../dados/simei.json", import.meta.url), "utf-8"));

test("simei.json: a soma dos municípios É o total do país em cada data, e nenhum zero inventado", () => {
  // O exportador confere as linhas contra o TOTAL das 27 fatias. Este teste
  // confere o ARQUIVO: município perdido ou duplicado desfaz a soma; e a
  // fonte nunca escreve zero (omite), então um 0 aqui seria ausência virada
  // em número.
  const s = SIMEI();
  assert.equal(s.datas.at(-1), s.posicao);
  assert.equal(s.totais.length, s.datas.length);
  s.datas.forEach((data, i) => {
    let soma = 0;
    for (const [codigo, vs] of s.municipios) {
      assert.equal(vs.length, s.datas.length, `${codigo} com ${vs.length} datas`);
      assert.notEqual(vs[i], 0, `${codigo} em ${data}: zero`);
      soma += vs[i] ?? 0;
    }
    assert.equal(soma, s.totais[i], `total de ${data}`);
  });
  // A posição atual tem os 5.571, e são os do snapshot do IBGE.
  const snapshot = JSON.parse(
    fs.readFileSync(new URL("../dados/snapshot.json", import.meta.url), "utf-8"));
  const ibge = new Set(snapshot.municipios.map((l: number[]) => l[0]));
  assert.equal(s.municipios.length, ibge.size);
  for (const [codigo, vs] of s.municipios) {
    assert.ok(ibge.has(codigo), `${codigo} não está no IBGE`);
    assert.notEqual(vs.at(-1), null, `${codigo} sem a posição atual`);
  }
});

const SIMEI_FALSO = (): SnapshotSimei => ({
  ...SIMEI(),
  datas: ["2009-12-31", "2010-12-31", "2026-10-24"],
  posicao: "2026-10-24",
  totais: [5, 30, 260],
  municipios: [[1, [5, 10, 100]], [2, [null, 20, 150]], [3, [null, null, 10]]],
});

test("simeiDe: a ausência continua null, nunca zero, e código fora do arquivo é null", () => {
  const s = SIMEI_FALSO();
  assert.deepEqual(simeiDe(s, 2), [
    { data: "2009-12-31", valor: null },
    { data: "2010-12-31", valor: 20 },
    { data: "2026-10-24", valor: 150 },
  ]);
  assert.equal(simeiDe(s, 9), null);
  assert.equal(dataBr("2026-10-24"), "24/10/2026");
  assert.equal(milhoes(17_730_861), "17,7 milhões");
});

test("indiceSimei: por mil habitantes, a posição no estado e a taxa do país pela soma", () => {
  const s = SIMEI_FALSO();
  const mun = [
    { codigo: 1, uf: "PB", valores: { "populacao-estimada": 1000 } },   // 100 por mil
    { codigo: 2, uf: "PB", valores: { "populacao-estimada": 1000 } },   // 150 por mil
    { codigo: 3, uf: "AC", valores: { "populacao-estimada": 1000 } },   // 10 por mil
  ];
  const r = indiceSimei(s, mun);
  assert.deepEqual(r.porCodigo.get(2), { porMil: 150, posicao: 1, de: 2 });
  assert.deepEqual(r.porCodigo.get(1), { porMil: 100, posicao: 2, de: 2 });
  assert.deepEqual(r.porCodigo.get(3), { porMil: 10, posicao: 1, de: 1 });
  // (100 + 150 + 10) / 3000 × 1000, e não a média das taxas
  assert.ok(Math.abs(r.taxaPais! - 260 / 3) < 1e-9);
  assert.equal(porMil(5, 0), null);
  assert.equal(porMil(null, 10), null);
});

test("download do MEI: célula vazia onde a fonte omite, e a nota viaja no cabeçalho do CSV", () => {
  const s = SIMEI_FALSO();
  const mun = [{ codigo: 2, nome: "B", uf: "PB" }, { codigo: 7, nome: "Fora", uf: "AC" }];
  assert.deepEqual(linhasMei(s, mun, "csv"),
                   [[2, "B", "PB", null, 20, 150, null], [7, "Fora", "AC", null, null, null, null]]);
  assert.deepEqual(linhasMei(s, mun, "xlsx")[0], [2, "B", "PB", null, 20, 150]);
  const csv = cabecalhoMei(s, "csv");
  assert.equal(csv.length, 3 + s.datas.length + 1);
  assert.equal(csv[3], "mei_simei_2009_12_31");
  assert.match(csv.at(-1)!, /nunca zero/);
  assert.equal(cabecalhoMei(s, "xlsx").at(-1), "MEI em 24/10/2026 (posição atual)");
});

test("`escalaDaTabela`: uma escala para a coluna inteira, pelo maior valor", () => {
  // A tabela da dívida do estado (28/10/2026) repetia "R$ … bilhões" por
  // célula e podia misturar milhões e bilhões na mesma coluna.
  const e = escalaDaTabela([350_000_000, 12_345_000_000, null, -2_000_000_000]);
  assert.equal(e.unidade, "R$ bilhões");
  assert.equal(e.numero(350_000_000), "0,35");
  assert.equal(e.numero(12_345_000_000), "12,35");
  assert.equal(e.numero(123_456_000_000), "123");
  assert.equal(e.numero(-2_000_000_000), "−2,00");
  assert.equal(e.numero(null), "—");
  // Sem sinal no zero arredondado.
  assert.equal(e.numero(-1_000), "0,00");

  // A fronteira pelo ARREDONDADO, como em `escala`: 999,7 bi sai em trilhões.
  assert.equal(escalaDaTabela([999_700_000_000]).unidade, "R$ trilhões");
  assert.equal(escalaDaTabela([999_000_000_000]).unidade, "R$ bilhões");
  // Abaixo de um milhão, reais inteiros.
  const r = escalaDaTabela([28_168.4, null]);
  assert.equal(r.unidade, "R$");
  assert.equal(r.numero(28_168.4), "28.168");
  assert.equal(escalaDaTabela([]).unidade, "R$");
});

// --- A abertura da página de município (`lib/abertura.ts`, 30/10/2026) ---

const fato = (tema: Tema, abaixo: number, acima: number, de: number,
  extra: Partial<FatoDoEstado> = {}): FatoDoEstado =>
  ({ tema, valor: 100, mediana: 50, abaixo, acima, de, periodo: null, ...extra });

test("extremidade: 1 nas duas pontas, 0 no meio", () => {
  assert.equal(extremidade(fato("pib", 20, 0, 21)), 1);
  assert.equal(extremidade(fato("pib", 0, 20, 21)), 1);
  assert.equal(extremidade(fato("pib", 10, 10, 21)), 0);
  assert.equal(extremidade(fato("pib", 0, 0, 1)), 0);
});

test("escolherFatos fica com os dois mais perto de uma ponta, do mais extremo ao menos", () => {
  const meio = fato("populacao", 50, 49, 100);
  const segundo = fato("pib", 98, 1, 100);
  const ultimo = fato("emendas", 0, 99, 100);
  const quinto = fato("pessoal", 4, 95, 100);
  assert.deepEqual(escolherFatos([meio, segundo, ultimo, quinto]).map((f) => f.tema),
    ["emendas", "pib"]);
});

test("empate de extremidade segue a ordem de TEMAS, não a da lista", () => {
  const a = fato("pessoal", 99, 0, 100);
  const b = fato("populacao", 0, 99, 100);
  assert.deepEqual(escolherFatos([a, b], 1).map((f) => f.tema), ["populacao"]);
});

test("abaixo do piso, sem fato, ou com valor não finito, não há frase", () => {
  const pequeno = fato("populacao", 0, MINIMO_ABERTURA - 2, MINIMO_ABERTURA - 1);
  const nan = fato("pib", 0, 99, 100, { valor: Number.NaN });
  assert.deepEqual(escolherFatos([pequeno, nan, null]), []);
  assert.equal(escolherFatos([fato("pib", 0, 9, MINIMO_ABERTURA)]).length, 1);
});

test("o Distrito Federal, sozinho no estado, cai no texto antigo", () => {
  const df = fato("populacao", 0, 0, 1);
  assert.equal(aberturaDe("Brasília", "DF", escolherFatos([df])), null);
});

test("o lugar se conta da ponta mais perto, e o 1º não leva número", () => {
  assert.match(fraseDe(fato("populacao", 852, 0, 853), "MG"), /^é o mais populoso dos 853 municípios de Minas Gerais/);
  assert.match(fraseDe(fato("populacao", 2, 850, 853), "MG"), /^é o 3º menos populoso dos 853/);
  assert.match(fraseDe(fato("pib", 840, 4, 853), "MG"), /^tem o 5º maior PIB por habitante/);
});

test("com empate, o lugar de cima é `acima + 1`, não `de - abaixo`", () => {
  // 3 municípios empatados no topo de 20: os três são "o maior", não "o 3º maior".
  const empatado = fato("emendas", 17, 0, 20);
  assert.match(fraseDe(empatado, "CE"), /^recebeu o maior valor/);
});

test("a abertura começa pelo nome, e a segunda frase pela maiúscula", () => {
  const t = aberturaDe("Arapiraca", "AL", [
    fato("populacao", 100, 1, 102), fato("pib", 3, 98, 102, { periodo: "2023" }),
  ]);
  assert.ok(t);
  assert.match(t, /^Arapiraca é o 2º mais populoso dos 102 municípios de Alagoas/);
  assert.match(t, /\. Tem o 4º menor PIB por habitante dos 102 municípios de Alagoas, R\$ 100 em 2023/);
  assert.ok(t.endsWith(")."));
});

test("a abertura descreve, não julga: sem adjetivo de valor", () => {
  for (const tema of TEMAS) {
    for (const f of [fato(tema, 99, 0, 100), fato(tema, 0, 99, 100)]) {
      const frase = fraseDe(f, "BA") + " " + rotuloDe(f, "BA");
      assert.doesNotMatch(frase, /\b(demais|alto|baixo|rico|pobre|excessiv|bom|ruim|melhor|pior)/i, frase);
    }
  }
});

// --- Revisão da abertura e da meta (01/11/2026) ---

test("rotuloDe: o pedaço curto de cada tema, com o lado e o estado", () => {
  assert.equal(rotuloDe(fato("populacao", 852, 0, 853), "MG"), "o mais populoso de Minas Gerais");
  assert.equal(rotuloDe(fato("populacao", 2, 850, 853), "MG"), "o 3º menos populoso de Minas Gerais");
  assert.equal(rotuloDe(fato("pib", 840, 4, 853, { valor: 54321 }), "MG"),
    "R$ 54.321 de PIB por habitante, o 5º maior de Minas Gerais");
  assert.equal(rotuloDe(fato("emendas", 0, 99, 100, { valor: 12.5 }), "CE"),
    "R$ 12,50 por habitante em emendas, o menor do Ceará");
  assert.equal(rotuloDe(fato("pessoal", 97, 2, 100), "BA"), "o 3º maior da Bahia");
});

// --- Os três temas novos da abertura (06/11/2026, queda do Google de 02/10) ---

test("abertura do MEI: por mil habitantes, a data da posição e a Receita", () => {
  const f = fato("mei", 1, 98, 100, { valor: 42.37, mediana: 55.1, periodo: "24/10/2026" });
  assert.equal(fraseDe(f, "PE"),
    "tem o 2º menor número de microempreendedores individuais (MEI) por mil habitantes dos 100 municípios de Pernambuco, 42,4 em 24/10/2026, segundo a Receita Federal (a mediana é 55,1)");
  assert.equal(rotuloDe(f, "PE"), "42,4 MEI por mil habitantes, o 2º menor de Pernambuco");
});

test("abertura do IDEB: só a rede municipal dos anos iniciais, com a edição", () => {
  const f = fato("ideb", 99, 0, 100, { valor: 7.4, mediana: 5.85, periodo: "2023" });
  assert.equal(fraseDe(f, "CE"),
    "teve o maior IDEB dos anos iniciais na rede municipal entre os 100 municípios do Ceará com nota em 2023, 7,4, segundo o INEP (a mediana é 5,9)");
  // Na meta o rótulo vai junto do "IDEB x,x": o número já está lá.
  assert.equal(rotuloDe(f, "CE"), "o maior do Ceará");
});

test("abertura da saúde: o percentual aplicado, com o mínimo de 15% ao lado", () => {
  const f = fato("saude", 97, 2, 100, { valor: 38.123, mediana: 22.5, periodo: "2024" });
  assert.equal(fraseDe(f, "BA"),
    "aplicou em saúde o 3º maior percentual da receita de impostos e transferências entre os 100 municípios da Bahia com dado em 2024: 38,12% (a mediana é 22,50%; o mínimo constitucional, 15%)");
  assert.equal(rotuloDe(f, "BA"), "38,12% aplicados em saúde, o 3º maior da Bahia");
});

test("tema novo entra na escolha como os outros, e perde o empate pela ordem de TEMAS", () => {
  const meio = fato("populacao", 50, 49, 100);
  const saude = fato("saude", 99, 0, 100);
  const mei = fato("mei", 0, 99, 100);
  const ideb = fato("ideb", 3, 96, 100);
  assert.deepEqual(escolherFatos([meio, saude, mei, ideb]).map((f) => f.tema), ["mei", "saude"]);
  // Tão extremo quanto a população, o MEI fica atrás dela.
  assert.deepEqual(escolherFatos([mei, fato("populacao", 99, 0, 100)], 1).map((f) => f.tema), ["populacao"]);
});

test("ninguém com nota na última edição: sem posição, sem frase do IDEB", () => {
  // O contexto passa à posição o valor de CADA município na última edição;
  // edição sem nota nenhuma no estado (ou sem a do próprio) não vira fato.
  assert.equal(posicaoNoEstado(null, [null, null, null, null, null, null]), null);
  assert.equal(posicaoNoEstado(5.1, [null, null, null, null, null, 5.1]), null);
  assert.equal(posicaoNoEstado(null, [4, 5, 6, 7, 8, 9]), null);
  assert.deepEqual(escolherFatos([null, fato("pib", 0, 99, 100)]).map((f) => f.tema), ["pib"]);
});

const itensMeta = {
  abre: "Abaeté (MG): ",
  itens: ["22.675 habitantes", "R$ 107,49 por habitante em emendas, o 138º menor de Minas Gerais",
    "41,99% da receita em pessoal", "32,4% do gasto em saúde", "IDEB 6,1"],
};

test("meta em itens: cabe tudo, a cauda entra", () => {
  const d = descricaoDe({ abre: "X (AL): ", itens: ["1 habitante", "IDEB 5"] }, "Fonte.", 155);
  assert.equal(d, "X (AL): 1 habitante, IDEB 5. Fonte.");
});

test("meta em itens: não cabe, sai o último item INTEIRO, sem reticências", () => {
  const d = descricaoDe(itensMeta, "Dados oficiais do IBGE, do Tesouro Nacional e do INEP.", 155);
  assert.equal(d, "Abaeté (MG): 22.675 habitantes, R$ 107,49 por habitante em emendas, o 138º menor de Minas Gerais, 41,99% da receita em pessoal, 32,4% do gasto em saúde.");
  assert.ok(d.length <= 155);
});

test("meta em itens: nunca termina no meio de um item, em limite nenhum", () => {
  const todos = itensMeta.itens;
  for (let limite = 40; limite <= 200; limite++) {
    const d = descricaoDe(itensMeta, "Cauda.", limite);
    assert.ok(d.length <= limite, `limite ${limite}: ${d.length}`);
    if (d.endsWith("…")) {
      // Só o corte antigo, quando nem o 1º item cabe.
      assert.ok(`${itensMeta.abre}${todos[0]}.`.length > limite, `limite ${limite}: ${d}`);
      continue;
    }
    const corpo = d.replace(/ Cauda\.$/, "");
    assert.ok(corpo.startsWith(itensMeta.abre) && corpo.endsWith("."), d);
    const usados = corpo.slice(itensMeta.abre.length, -1);
    const n = todos.findIndex((_, i) => todos.slice(0, i + 1).join(", ") === usados);
    assert.ok(n >= 0, `limite ${limite}: lista que não é prefixo de itens inteiros: ${d}`);
  }
});

test("meta em itens: sem item que caiba, a frase sozinha; sem ela, o corte antigo", () => {
  const abertura = "Adolfo gastou com pessoal acima do limite prudencial";
  assert.equal(descricaoDe({ abre: `${abertura}. `, itens: ["x".repeat(200)], semItens: `${abertura}.` }, "C.", 155),
    `${abertura}.`);
  const d = descricaoDe({ abre: "Lugar (AL): ", itens: ["palavra ".repeat(30).trim()] }, "C.", 40);
  assert.ok(d.endsWith("…") && d.length <= 40);
});

test("empate: 'empatado com outro município' só quando há valor igual", () => {
  // Pessoal: 2º maior de 100, com mais 1 no mesmo valor (97 abaixo + 1 acima + ele + 1 igual).
  const p = fato("pessoal", 97, 1, 100, { valor: 54.3, mediana: 48, periodo: "2025" });
  assert.equal(empatados(p), 1);
  assert.equal(fraseDe(p, "BA"),
    "teve o 2º maior gasto com pessoal, em proporção da receita corrente líquida, entre os 100 municípios da Bahia que entregaram o relatório fiscal de 2025, empatado com outro município: 54,30% (a mediana é 48,00%)");
  const tres = fato("populacao", 0, 96, 100);
  assert.equal(empatados(tres), 3);
  assert.match(fraseDe(tres, "MG"), /^é o menos populoso dos 100 municípios de Minas Gerais, empatado com outros 3 municípios, com /);
  assert.equal(empatados(fato("pessoal", 97, 2, 100)), 0);
  assert.doesNotMatch(fraseDe(fato("pessoal", 97, 2, 100), "BA"), /empatad/);
});

test("pessoal: o período é o ano do relatório, não o quadrimestre", () => {
  const f = fraseDe(fato("pessoal", 0, 99, 100, { periodo: "2025" }), "PI");
  assert.match(f, /que entregaram o relatório fiscal de 2025: /);
  assert.doesNotMatch(f, /quadrimestre|semestre/);
});

test("emendas e PIB citam a fonte na frase", () => {
  const e = fraseDe(fato("emendas", 0, 99, 100, { valor: 513.29, mediana: 892.73, periodo: "2025" }), "AC");
  assert.equal(e, "recebeu o menor valor em emendas parlamentares por habitante entre os 100 municípios do Acre com pagamento em 2025, R$ 513,29, segundo o Portal da Transparência (a mediana é R$ 892,73)");
  const emp = fraseDe(fato("emendas", 0, 98, 100, { periodo: "2025" }), "AC");
  assert.match(emp, /com pagamento em 2025, empatado com outro município, R\$ /);
  assert.match(fraseDe(fato("pib", 99, 0, 100, { periodo: "2023" }), "AC"), /, R\$ 100 em 2023, segundo o IBGE \(a mediana/);
});

test("o contexto do município guarda o último: a mesma chamada devolve o mesmo objeto", async () => {
  const { carregar } = await import(new URL("../app/municipio/[slug]/apoio.ts", import.meta.url).href);
  const { montarContexto } = await import(new URL("../app/municipio/[slug]/contexto.ts", import.meta.url).href);
  const dados = await carregar();
  const [a, b] = dados.municipios;
  const ca = montarContexto(dados, a);
  assert.equal(montarContexto(dados, a), ca, "a 2ª chamada recalculou");
  const cb = montarContexto(dados, b);
  assert.notEqual(cb, ca);
  assert.equal(cb.m.codigo, b.codigo, "devolveu o contexto de outro município");
  // Guarda só o último: voltar ao primeiro recalcula, com o mesmo resultado.
  const de_novo = montarContexto(dados, a);
  assert.notEqual(de_novo, ca);
  assert.equal(de_novo.abertura, ca.abertura);
  // Outro snapshot (mesmo conteúdo, outro objeto) não reaproveita.
  assert.notEqual(montarContexto({ ...dados, snapshot: { ...dados.snapshot } }, a), de_novo);
});

// --- A abertura com o país e o emprego (Fase B, item 2, 28/12/2026) ---

test("lugarEm conta abaixo e acima por busca binária, com empate", () => {
  const l = ordenar([5, 1, 3, 3, 3, 9, 7, 2, 8, 6, null, Number.NaN, undefined]);
  assert.deepEqual(l, [1, 2, 3, 3, 3, 5, 6, 7, 8, 9]);
  assert.deepEqual(lugarEm(3, l), { abaixo: 2, acima: 5, de: 10 });
  assert.deepEqual(lugarEm(9, l), { abaixo: 9, acima: 0, de: 10 });
  assert.deepEqual(lugarEm(1, l), { abaixo: 0, acima: 9, de: 10 });
  // Igual à contagem direta de `posicaoNoEstado`.
  const p = posicaoNoEstado(3, l)!;
  assert.deepEqual(lugarEm(3, l), { abaixo: p.abaixo, acima: p.acima, de: p.de });
  assert.equal(lugarEm(3, l.slice(0, MINIMO_ABERTURA - 1)), null);
  assert.equal(lugarEm(Number.NaN, l), null);
  // Valor fora da lista: sem lugar, em vez de um empate que suporia o município nela.
  assert.equal(lugarEm(4, l), null);
  assert.deepEqual(ordenar([-1, 50, 101], (v) => v >= 0 && v <= 100), [50]);
});

test("frasePaisDe: o lado do país, que pode ser outro que o do estado, e o milhar no ordinal", () => {
  // O mais populoso do estado, no meio de baixo do país.
  const f = fato("populacao", 852, 0, 853, { pais: { abaixo: 2570, acima: 3000, de: 5571 } });
  assert.equal(frasePaisDe(f), "No país, é o 2.571º menos populoso dos 5.571 municípios");
  assert.equal(frasePaisDe(fato("pib", 0, 99, 100, { pais: { abaixo: 5569, acima: 0, de: 5570 } })),
    "No país, tem o maior PIB por habitante dos 5.570 municípios");
  assert.equal(frasePaisDe(fato("pessoal", 0, 99, 100, { pais: { abaixo: 10, acima: 4000, de: 5013 } })),
    "No país, teve o 11º menor gasto com pessoal entre os 5.013 municípios que entregaram o relatório, empatado com outros 1.002 municípios");
  assert.equal(frasePaisDe(fato("pib", 0, 99, 100)), null);
  assert.equal(frasePaisDe(fato("pib", 0, 99, 100, { pais: { abaixo: 0, acima: 5, de: 6 } })), null);
});

test("frasePaisDe: uma frase por tema, sem adjetivo de valor", () => {
  const vistas = new Set<string>();
  for (const tema of TEMAS) {
    for (const pais of [{ abaixo: 99, acima: 0, de: 100 }, { abaixo: 0, acima: 99, de: 100 }]) {
      const frase = frasePaisDe(fato(tema, 50, 49, 100, { pais }))!;
      assert.match(frase, /^No país, /);
      assert.doesNotMatch(frase, /\b(demais|alto|baixo|rico|pobre|excessiv|bom|ruim|melhor|pior)/i, frase);
      vistas.add(frase.replace(/\d[\d.]*º? ?/g, ""));
    }
  }
  assert.equal(vistas.size, TEMAS.length * 2);
});

const emprego = (extra: Partial<Emprego> = {}): Emprego =>
  ({ admissoes: 1234, desligamentos: 1100, saldo: 134, ate: "outubro de 2026", noEstado: null, ...extra });

test("fraseEmprego muda de forma pelo sinal, o maior número primeiro", () => {
  assert.equal(fraseEmprego(emprego(), "AL"),
    "Nos 12 meses até outubro de 2026, teve mais admissões que desligamentos com carteira assinada, segundo o Novo Caged: 1.234 admissões contra 1.100 desligamentos, saldo de +134");
  assert.equal(fraseEmprego(emprego({ admissoes: 90, desligamentos: 101, saldo: -11 }), "AL"),
    "Nos 12 meses até outubro de 2026, teve mais desligamentos que admissões com carteira assinada, segundo o Novo Caged: 101 desligamentos contra 90 admissões, saldo de \u221211");
  assert.equal(fraseEmprego(emprego({ admissoes: 12, desligamentos: 12, saldo: 0 }), "AL"),
    "Nos 12 meses até outubro de 2026, teve tantas admissões quanto desligamentos com carteira assinada, segundo o Novo Caged: 12 de cada");
  assert.equal(fraseEmprego(emprego({ admissoes: 0, desligamentos: 0, saldo: 0 }), "AL"),
    "Nos 12 meses até outubro de 2026, não teve admissão nem desligamento com carteira assinada, segundo o Novo Caged");
  assert.match(fraseEmprego(emprego({ admissoes: 1, desligamentos: 0, saldo: 1 }), "AL"),
    /: 1 admissão contra 0 desligamentos, saldo de \+1$/);
});

test("fraseEmprego leva a posição no estado pelo saldo por mil, com o piso", () => {
  assert.match(fraseEmprego(emprego({ noEstado: { abaixo: 98, acima: 3, de: 102 } }), "AL"),
    /, saldo de \+134; por mil habitantes, é o 4º maior saldo dos 102 municípios de Alagoas com 100 mil habitantes ou mais$/);
  assert.match(fraseEmprego(emprego({ noEstado: { abaixo: 0, acima: 101, de: 102 } }), "AL"),
    /; por mil habitantes, é o menor saldo dos 102 municípios de Alagoas com 100 mil habitantes ou mais$/);
  // Empate: o mesmo aviso das outras frases.
  assert.match(fraseEmprego(emprego({ noEstado: { abaixo: 90, acima: 3, de: 102 } }), "AL"),
    /é o 4º maior saldo dos 102 municípios de Alagoas com 100 mil habitantes ou mais, empatado com outros 8 municípios$/);
  // Sem admissão nem desligamento, não há saldo a pôr em fila.
  assert.doesNotMatch(fraseEmprego(emprego({ admissoes: 0, desligamentos: 0, saldo: 0,
    noEstado: { abaixo: 40, acima: 20, de: 102 } }), "AL"), /por mil/);
  assert.doesNotMatch(fraseEmprego(emprego({ noEstado: { abaixo: 0, acima: 5, de: 6 } }), "AL"), /por mil/);
});

test("a abertura põe o país depois de cada fato e o emprego no fim", () => {
  const t = aberturaDe("Arapiraca", "AL", [
    fato("populacao", 100, 1, 102, { pais: { abaixo: 5400, acima: 170, de: 5571 } }),
    fato("pib", 3, 98, 102, { periodo: "2023" }),
  ], emprego())!;
  assert.match(t, /^Arapiraca é o 2º mais populoso dos 102 municípios de Alagoas, [^.]*\)\. No país, é o 171º mais populoso dos 5\.571 municípios\. Tem o 4º menor PIB/);
  assert.match(t, /\)\. Nos 12 meses até outubro de 2026, teve mais admissões/);
  assert.ok(t.endsWith("saldo de +134."));
  // Sem fato, nem o emprego salva a abertura: o DF volta ao texto antigo.
  assert.equal(aberturaDe("Brasília", "DF", [], emprego()), null);
});

test("no contexto, a abertura traz o país e o emprego com o número da seção do Caged", async () => {
  const { carregar } = await import(new URL("../app/municipio/[slug]/apoio.ts", import.meta.url).href);
  const { montarContexto } = await import(new URL("../app/municipio/[slug]/contexto.ts", import.meta.url).href);
  const dados = await carregar();
  const m = dados.municipios.find((x: { nome: string; uf: string }) => x.nome === "Campinas" && x.uf === "SP")!;
  const c = montarContexto(dados, m);
  assert.ok(c.abertura);
  assert.match(c.abertura, /No país, /);
  assert.ok(c.fatos.every((f: FatoDoEstado) => f.pais && f.pais.de > f.de), "a lista do país é maior que a do estado");
  assert.ok(c.cagedM);
  assert.ok(c.abertura.includes(`saldo de ${comSinal(c.cagedM.saldo)}`));
});

// Fase B, item 3: a variação do cartão contra o período anterior da fonte.
test("variacaoAnterior: número e %; sem uma ponta ou com anterior zero, nada", () => {
  assert.deepEqual(variacaoAnterior(110, 100), { diferenca: 10, percentual: 10 });
  assert.deepEqual(variacaoAnterior(90, 100), { diferenca: -10, percentual: -10 });
  assert.equal(variacaoAnterior(null, 100), null);
  assert.equal(variacaoAnterior(100, undefined), null);
  assert.equal(variacaoAnterior(100, 0), null);
});

test("percentualComSinal: uma casa, menos tipográfico, e diferença minúscula não vira +0,0%", () => {
  assert.equal(percentualComSinal(0.93), "+0,9%");
  assert.equal(percentualComSinal(-3.14), "\u22123,1%");
  assert.equal(percentualComSinal(0), "0,0%");
  assert.equal(percentualComSinal(0.004), "variação inferior a 0,1%");
  assert.equal(percentualComSinal(-0.04), "variação inferior a 0,1%");
  // A fronteira: 0,05 arredonda para 0,1 (meio para longe do zero, o do Intl).
  assert.equal(percentualComSinal(0.05), "+0,1%");
  assert.equal(percentualComSinal(0.0499), "variação inferior a 0,1%");
});

test("fraseVariacaoPopulacao: sinal, plural e igualdade", () => {
  assert.equal(
    fraseVariacaoPopulacao({ ano: "2025", diferenca: 213, percentual: 0.93 }),
    "+213 pessoas em relação à estimativa de 2025 (+0,9%)");
  assert.equal(
    fraseVariacaoPopulacao({ ano: "2025", diferenca: -1, percentual: -0.01 }),
    "\u22121 pessoa em relação à estimativa de 2025 (variação inferior a 0,1%)");
  assert.equal(
    fraseVariacaoPopulacao({ ano: "2025", diferenca: -1024, percentual: -3.1 }),
    "\u22121.024 pessoas em relação à estimativa de 2025 (\u22123,1%)");
  assert.equal(fraseVariacaoPopulacao({ ano: "2025", diferenca: 0, percentual: 0 }), "Igual à estimativa de 2025");
});

test("fraseVariacaoPib: diferença em MIL reais vira reais, e diz que a inflação não saiu", () => {
  // 19.400 mil reais = R$ 19,4 milhões.
  assert.equal(
    fraseVariacaoPib({ ano: "2022", diferenca: 19400, percentual: 2.2 }),
    `+${escala(19_400_000).curto} em relação a 2022 (+2,2%), sem descontar a inflação`);
  assert.equal(
    fraseVariacaoPib({ ano: "2022", diferenca: -500, percentual: -1.5 }),
    `\u2212${escala(500_000).curto} em relação a 2022 (\u22121,5%), sem descontar a inflação`);
});

test("anteriorDe: lê a chave anteriores pelo código IBGE; ausente ou nulo, null", () => {
  const snap = {
    anteriores: {
      "pib-municipal": { periodo: "2022", origem: null, coletadoEm: null, valores: { "1100015": 900, "1100023": null } },
    },
  } as unknown as Snapshot;
  assert.deepEqual(anteriorDe(snap, "pib-municipal", 1100015), { periodo: "2022", valor: 900 });
  assert.equal(anteriorDe(snap, "pib-municipal", 1100023), null);
  assert.equal(anteriorDe(snap, "pib-municipal", 9999999), null);
  assert.equal(anteriorDe(snap, "populacao-estimada", 1100015), null);
  assert.equal(anteriorDe({} as Snapshot, "pib-municipal", 1100015), null);
});

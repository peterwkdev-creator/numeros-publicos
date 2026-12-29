/**
 * A abertura da página de município: as duas frases logo abaixo do H1.
 *
 * ## Por que isto existe
 *
 * Até 30/10/2026 o primeiro parágrafo era o mesmo nas 5.571 páginas ("Código
 * IBGE {n}. Os números abaixo vêm de fontes oficiais..."), e é o primeiro
 * texto que o buscador lê. O Search Console daquele dia: 651 indexadas, 3.966
 * detectadas sem rastrear, 1.064 rastreadas sem indexar
 * (`especs/numeros-publicos-visibilidade.md`, Fase 1).
 *
 * ## Como o fato se escolhe
 *
 * Entre os fatos já calculados para a página (posição no estado em população,
 * PIB por habitante, emendas por habitante, gasto com pessoal e, desde
 * 06/11/2026, MEI por mil habitantes, IDEB dos anos iniciais e aplicação em
 * saúde), entram os DOIS em que o município fica mais perto de uma das pontas
 * do estado. Os três últimos vieram da queda do Google de 02/10: com quatro
 * temas, metade das páginas abria pelas mesmas duas frases-molde
 * (`progress/numeros-publicos.md`, "Medição 4" e seguintes). Trocar
 * só o número numa frase fixa continuaria molde; aqui muda o próprio fato, e
 * o lado (maior ou menor). Empate de extremidade fica na ordem de `TEMAS`.
 *
 * Neutro: posição, número e mediana, sem adjetivo. "O 3º maior gasto com
 * pessoal" descreve; "gasta demais" julgaria (memória "site neutro").
 *
 * ## O país e o emprego (Fase B, 28/12/2026)
 *
 * Cada fato escolhido ganha a posição no país logo depois (`frasePaisDe`),
 * com o lado do país, que pode ser outro que o do estado. O emprego com
 * carteira (`fraseEmprego`) entra sempre, à parte da escolha: o saldo por mil
 * habitantes de cidade pequena é ruído (`POPULACAO_MINIMA_POR_MIL` em
 * `lib/caged.ts`) e ganharia a disputa de extremidade quase sempre. Pelo
 * mesmo motivo, a posição no estado pelo saldo por mil só sai para quem tem
 * esse porte, contada entre os do estado com esse porte (como o ranking).
 */

import { comSinal, contagem, POPULACAO_MINIMA_POR_MIL } from "./caged";
import { br } from "./dados";
import { deEstado } from "./estado";

export type Tema = "populacao" | "pib" | "emendas" | "pessoal" | "mei" | "ideb" | "saude";

/** A ordem do desempate: quando dois fatos são igualmente extremos. */
export const TEMAS: readonly Tema[] = ["populacao", "pib", "emendas", "pessoal", "mei", "ideb", "saude"];

/** Abaixo disto, "o 3º de 8" descreve vizinhos, não um estado (o mesmo piso de `posicaoEntre`). */
export const MINIMO_ABERTURA = 10;

export type FatoDoEstado = {
  tema: Tema;
  valor: number;
  mediana: number;
  /** Quantos municípios do estado têm valor MENOR. */
  abaixo: number;
  /** Quantos têm valor MAIOR. Com empate, `abaixo + acima < de - 1`. */
  acima: number;
  /** Quantos entraram na comparação. */
  de: number;
  /** O período do dado: o ano ("2023"; no pessoal, o exercício do relatório fiscal;
   *  no MEI, a data da posição, "24/10/2026"; no IDEB, a edição). */
  periodo: string | null;
  /** O mesmo valor entre os municípios do país, com os filtros da lista do estado. */
  pais?: Lugar | null;
};

/** Uma posição numa lista: quantos ficam abaixo, acima, e quantos entraram. */
export type Lugar = { abaixo: number; acima: number; de: number };

/** O primeiro índice de `ordenados` (crescente) em que `passa` vale. */
function primeiroQue(ordenados: readonly number[], passa: (v: number) => boolean): number {
  let lo = 0;
  let hi = ordenados.length;
  while (lo < hi) {
    const meio = (lo + hi) >> 1;
    if (passa(ordenados[meio]!)) hi = meio;
    else lo = meio + 1;
  }
  return lo;
}

/**
 * Onde `valor` cai numa lista em ordem crescente, por busca binária: a
 * página não pode varrer os 5.571 municípios para cada tema (seriam 31
 * milhões de comparações por build). `null` abaixo do piso da abertura e
 * quando o valor não está na lista (o empate suporia o município nela).
 */
export function lugarEm(valor: number, ordenados: readonly number[]): Lugar | null {
  if (!Number.isFinite(valor) || ordenados.length < MINIMO_ABERTURA) return null;
  const abaixo = primeiroQue(ordenados, (v) => v >= valor);
  const ate = primeiroQue(ordenados, (v) => v > valor);
  if (ate === abaixo) return null;
  return { abaixo, acima: ordenados.length - ate, de: ordenados.length };
}

/** Os valores finitos (e aceitos), em ordem crescente, para `lugarEm`. */
export function ordenar(
  valores: Iterable<number | null | undefined>,
  aceita: (v: number) => boolean = () => true,
): number[] {
  const r: number[] = [];
  for (const v of valores) {
    if (typeof v === "number" && Number.isFinite(v) && aceita(v)) r.push(v);
  }
  return r.sort((a, b) => a - b);
}

/** 1 nas pontas (o maior ou o menor do estado), 0 no meio. */
export function extremidade(f: FatoDoEstado): number {
  const meio = (f.de - 1) / 2;
  if (meio <= 0) return 0;
  return Math.max(0, 1 - Math.min(f.acima, f.abaixo) / meio);
}

/** Do lado de cima ou de baixo, e em que lugar a partir dessa ponta. */
function lugar(f: Lugar): { topo: boolean; ordem: number } {
  const topo = f.acima <= f.abaixo;
  return { topo, ordem: (topo ? f.acima : f.abaixo) + 1 };
}

/** "o 3º maior", "o maior"; `mais`/`menos` para "populoso". */
function ordinal(ordem: number, palavra: string): string {
  return ordem === 1 ? `o ${palavra}` : `o ${br(ordem)}º ${palavra}`;
}

/**
 * Quantos OUTROS municípios têm exatamente o mesmo valor. O lugar é o de
 * competição (`acima + 1`): com 411 empates no pessoal e 55 na população
 * (01/11/2026), "o 3º maior" sozinho esconderia que outro também é o 3º.
 */
export function empatados(f: Lugar): number {
  return Math.max(0, f.de - 1 - f.abaixo - f.acima);
}

/** ", empatado com outro município": concorda com o lugar ("o 3º maior gasto", "o mais populoso"), sempre masculino. */
function empate(f: Lugar): string {
  const n = empatados(f);
  if (n === 0) return "";
  return n === 1 ? ", empatado com outro município" : `, empatado com outros ${br(n)} municípios`;
}

/** A frase sem sujeito, começando pelo verbo: "é o 3º mais populoso dos...". */
export function fraseDe(f: FatoDoEstado, uf: string): string {
  const { topo, ordem } = lugar(f);
  const doUf = deEstado(uf);
  const maior = topo ? "maior" : "menor";
  const em = f.periodo ? ` em ${f.periodo}` : "";
  const emp = empate(f);
  switch (f.tema) {
    case "populacao":
      return `é ${ordinal(ordem, topo ? "mais populoso" : "menos populoso")} dos ${br(f.de)} municípios ${doUf}${emp}, com ${br(f.valor)} habitantes no Censo 2022 (a mediana do estado é ${br(f.mediana)})`;
    case "pib":
      return `tem ${ordinal(ordem, maior)} PIB por habitante dos ${br(f.de)} municípios ${doUf}${emp}, R$ ${br(f.valor)}${em}, segundo o IBGE (a mediana é R$ ${br(f.mediana)})`;
    case "emendas":
      return `recebeu ${ordinal(ordem, maior)} valor em emendas parlamentares por habitante entre os ${br(f.de)} municípios ${doUf} com pagamento${em}${emp}, R$ ${br(f.valor, 2)}, segundo o Portal da Transparência (a mediana é R$ ${br(f.mediana, 2)})`;
    case "pessoal":
      // O período é só o ano: o conjunto mistura o RGF do 3º quadrimestre e o
      // Simplificado do 2º semestre, e "do 3º quadrimestre" errava para estes.
      return `teve ${ordinal(ordem, maior)} gasto com pessoal, em proporção da receita corrente líquida, entre os ${br(f.de)} municípios ${doUf} que entregaram o relatório fiscal${f.periodo ? ` de ${f.periodo}` : ""}${emp}: ${br(f.valor, 2)}% (a mediana é ${br(f.mediana, 2)}%)`;
    case "mei":
      return `tem ${ordinal(ordem, maior)} número de microempreendedores individuais (MEI) por mil habitantes dos ${br(f.de)} municípios ${doUf}${emp}, ${br(f.valor, 1)}${em}, segundo a Receita Federal (a mediana é ${br(f.mediana, 1)})`;
    case "ideb":
      // Só a rede municipal dos anos iniciais: a que a seção mostra e a que a
      // prefeitura administra. "Nota" e não "desempenho": o número, sem juízo.
      return `teve ${ordinal(ordem, maior)} IDEB dos anos iniciais na rede municipal entre os ${br(f.de)} municípios ${doUf} com nota${em}${emp}, ${br(f.valor, 1)}, segundo o INEP (a mediana é ${br(f.mediana, 1)})`;
    case "saude":
      return `aplicou em saúde ${ordinal(ordem, maior)} percentual da receita de impostos e transferências entre os ${br(f.de)} municípios ${doUf} com dado${em}${emp}: ${br(f.valor, 2)}% (a mediana é ${br(f.mediana, 2)}%; o mínimo constitucional, 15%)`;
  }
}

/** O pedaço curto para a meta description: "o 3º mais populoso de Minas Gerais". */
export function rotuloDe(f: FatoDoEstado, uf: string): string {
  const { topo, ordem } = lugar(f);
  const doUf = deEstado(uf);
  const maior = topo ? "maior" : "menor";
  switch (f.tema) {
    case "populacao":
      return `${ordinal(ordem, topo ? "mais populoso" : "menos populoso")} ${doUf}`;
    case "pib":
      return `R$ ${br(f.valor)} de PIB por habitante, ${ordinal(ordem, maior)} ${doUf}`;
    case "emendas":
      return `R$ ${br(f.valor, 2)} por habitante em emendas, ${ordinal(ordem, maior)} ${doUf}`;
    case "pessoal":
    case "ideb":
      return `${ordinal(ordem, maior)} ${doUf}`;
    case "mei":
      return `${br(f.valor, 1)} MEI por mil habitantes, ${ordinal(ordem, maior)} ${doUf}`;
    case "saude":
      return `${br(f.valor, 2)}% aplicados em saúde, ${ordinal(ordem, maior)} ${doUf}`;
  }
}

/** Os fatos que valem uma frase, do mais extremo para o menos; no máximo `quantos`. */
export function escolherFatos(
  fatos: readonly (FatoDoEstado | null)[],
  quantos = 2,
): FatoDoEstado[] {
  return fatos
    .filter((f): f is FatoDoEstado =>
      f !== null && f.de >= MINIMO_ABERTURA && Number.isFinite(f.valor))
    .map((f) => ({ f, e: extremidade(f), i: TEMAS.indexOf(f.tema) }))
    .sort((a, b) => b.e - a.e || a.i - b.i)
    .slice(0, quantos)
    .map((x) => x.f);
}

/**
 * A posição no país do mesmo fato, frase curta e completa ("No país, é o 120º
 * mais populoso dos 5.571 municípios"), sem o ponto final. O lado é o do
 * país: um município pode estar perto do topo do estado e no meio do país.
 * `null` sem a lista do país ou abaixo do piso. Uma frase genérica para todos
 * os temas ("o mesmo número é o Nº...") seria molde; por isso uma por tema.
 */
export function frasePaisDe(f: FatoDoEstado): string | null {
  const p = f.pais;
  if (!p || p.de < MINIMO_ABERTURA) return null;
  const { topo, ordem } = lugar(p);
  const o = ordinal(ordem, topo ? "maior" : "menor");
  const de = br(p.de);
  const emp = empate(p);
  switch (f.tema) {
    case "populacao":
      return `No país, é ${ordinal(ordem, topo ? "mais populoso" : "menos populoso")} dos ${de} municípios${emp}`;
    case "pib":
      return `No país, tem ${o} PIB por habitante dos ${de} municípios${emp}`;
    case "emendas":
      return `No país, recebeu ${o} valor por habitante entre os ${de} municípios com pagamento no mesmo ano${emp}`;
    case "pessoal":
      return `No país, teve ${o} gasto com pessoal entre os ${de} municípios que entregaram o relatório${emp}`;
    case "mei":
      return `No país, tem ${o} número de MEI por mil habitantes dos ${de} municípios${emp}`;
    case "ideb":
      return `No país, teve ${o} IDEB dos anos iniciais na rede municipal entre os ${de} municípios com nota${emp}`;
    case "saude":
      return `No país, aplicou ${o} percentual entre os ${de} municípios com dado no mesmo ano${emp}`;
  }
}

/** Os 12 meses do Novo Caged de um município, para `fraseEmprego`. */
export type Emprego = {
  admissoes: number;
  desligamentos: number;
  saldo: number;
  /** A última competência, por extenso: "outubro de 2026". */
  ate: string;
  /** O saldo por mil habitantes (população estimada, a conta do ranking) entre os do estado. */
  noEstado: Lugar | null;
};

/**
 * O emprego com carteira, sem sujeito e sem ponto final. A frase muda de
 * forma pelo sinal do saldo, e o maior dos dois números vem primeiro.
 * Município sem movimento nenhum diz isso: zero no Caged é fato da fonte.
 */
export function fraseEmprego(e: Emprego, uf: string): string {
  const ad = contagem(e.admissoes, "admissão", "admissões");
  const de = contagem(e.desligamentos, "desligamento", "desligamentos");
  const nos = `Nos 12 meses até ${e.ate}`;
  const fonte = "com carteira assinada, segundo o Novo Caged";
  let frase: string;
  if (e.admissoes === 0 && e.desligamentos === 0) {
    frase = `${nos}, não teve admissão nem desligamento ${fonte}`;
  } else if (e.saldo > 0) {
    frase = `${nos}, teve mais admissões que desligamentos ${fonte}: ${ad} contra ${de}, saldo de ${comSinal(e.saldo)}`;
  } else if (e.saldo < 0) {
    frase = `${nos}, teve mais desligamentos que admissões ${fonte}: ${de} contra ${ad}, saldo de ${comSinal(e.saldo)}`;
  } else {
    frase = `${nos}, teve tantas admissões quanto desligamentos ${fonte}: ${br(e.admissoes)} de cada`;
  }
  const p = e.noEstado;
  // Sem movimento não há saldo a comparar.
  if (!p || p.de < MINIMO_ABERTURA || (e.admissoes === 0 && e.desligamentos === 0)) return frase;
  const { topo, ordem } = lugar(p);
  return `${frase}; por mil habitantes, é ${ordinal(ordem, topo ? "maior" : "menor")} saldo dos ${br(p.de)} municípios ${deEstado(uf)} com ${br(POPULACAO_MINIMA_POR_MIL / 1000)} mil habitantes ou mais${empate(p)}`;
}

/**
 * As frases da abertura, já com o sujeito: "Arapiraca é o 2º mais populoso...
 * No país, é o 120º... Tem o 5º menor PIB... No país, tem o... Nos 12 meses
 * até...". `null` quando nenhum fato passa do piso (o Distrito Federal,
 * sozinho no estado): a página volta ao parágrafo de procedência.
 */
export function aberturaDe(
  nome: string,
  uf: string,
  escolhidos: readonly FatoDoEstado[],
  emprego: Emprego | null = null,
): string | null {
  if (!escolhidos.length) return null;
  const frases: string[] = [];
  escolhidos.forEach((f, i) => {
    const frase = fraseDe(f, uf);
    frases.push(i === 0
      ? `${nome} ${frase}.`
      : `${frase[0]!.toUpperCase()}${frase.slice(1)}.`);
    const pais = frasePaisDe(f);
    if (pais) frases.push(`${pais}.`);
  });
  if (emprego) frases.push(`${fraseEmprego(emprego, uf)}.`);
  return frases.join(" ");
}

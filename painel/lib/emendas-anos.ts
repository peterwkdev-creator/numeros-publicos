/**
 * A geometria do gráfico de emendas por ano (`EmendasAnosSvg`) e o número da
 * tabela ao lado dele, fora do TSX para o teste de unidade alcançar: o
 * `node --test` do painel lê `.ts`, não `.tsx` (Fase B item 5, 30/12/2026).
 *
 * O que cada decisão evita está no comentário do componente; aqui ficam as
 * contas que o revisor de 30/12 achou erradas nas bordas:
 *
 * - **tudo zero**: o zero ia para o topo do desenho; vai para a base;
 * - **estorno pequeno contra teto grande**: a barra saía com 0,04 px, ou
 *   seja, invisível; valor diferente de zero tem altura mínima;
 * - **a tracejada do Banco do Brasil riscava o número da barra maior** quando
 *   ela é de 2024, 2025 ou 2026, o caso comum: a linha se interrompe ali;
 * - **ano antigo pequeno numa tabela em milhões** saía "0,00", ao lado da
 *   frase "não é o mesmo que zero": sai "< 0,01".
 */

import type { AnoEmendas } from "./emendas";

export const L = 320;
export const A = 150;
export const M = { topo: 36, base: 26, esq: 4, dir: 4 } as const;
/** A folga abaixo da barra negativa. */
const FOLGA_NEGATIVA = 6;
/** Altura mínima, em px, da barra de valor diferente de zero. */
export const ALTURA_MINIMA = 1.5;
/** Onde começa a tracejada (abaixo do título do gráfico). */
export const TOPO_DIVISA = 13;
/** Corpo do número da barra maior e a largura média de um caractere nele. */
const CORPO_NUMERO = 8;
const LARGURA_CARACTERE = CORPO_NUMERO * 0.55;

export type Barra = {
  ano: number;
  /** Centro da coluna do ano. */
  cx: number;
  /** null: ano sem pagamento (sem barra, com "—"). */
  y: number | null;
  altura: number;
};

export type GeometriaEmendasAnos = {
  /** O y da linha do zero. */
  zero: number;
  largura: number;
  barras: Barra[];
  /** O índice da barra que leva o número escrito, ou −1. */
  maior: number;
  /** O número escrito, onde e ancorado como. */
  numero: { x: number; y: number; ancora: "start" | "middle" | "end" } | null;
  /** x da tracejada entre 2024 e 2025, ou null. */
  divisa: number | null;
  /** Os trechos [y1, y2] da tracejada, já sem o pedaço sob o número. */
  trechosDivisa: [number, number][];
};

/**
 * As coordenadas do gráfico, ou null quando não há o que desenhar (menos de
 * dois anos, ou nenhum com pagamento). `ultimoAnoViaBB` é o
 * `ULTIMO_ANO_VIA_BB` de `lib/emendas.ts`, passado para o teste poder variar.
 */
export function geometriaEmendasAnos(
  anos: readonly AnoEmendas[],
  ultimoAnoViaBB: number,
  rotuloDoNumero: (reais: number) => string,
): GeometriaEmendasAnos | null {
  const valores = anos.map((a) => a.reais).filter((v): v is number => v !== null);
  if (anos.length < 2 || valores.length === 0) return null;

  const baixo = Math.min(0, ...valores);
  const alto = Math.max(0, ...valores);
  const vao = alto - baixo || 1;
  const zeroBase = A - M.base - (baixo < 0 ? FOLGA_NEGATIVA : 0);
  // Tudo zero: sem escala para fazer, o zero fica na base, onde o leitor o espera.
  const tudoZero = alto === 0 && baixo === 0;
  const y = (v: number) =>
    tudoZero ? zeroBase : M.topo + ((alto - v) / vao) * (zeroBase - M.topo);
  const zero = y(0);

  const passo = (L - M.esq - M.dir) / anos.length;
  const largura = passo * 0.65;
  const centro = (i: number) => M.esq + passo * (i + 0.5);

  const barras: Barra[] = anos.map((a, i) => {
    if (a.reais === null) return { ano: a.ano, cx: centro(i), y: null, altura: 0 };
    const medida = Math.abs(y(a.reais) - zero);
    const altura = a.reais === 0 ? 0 : Math.max(medida, ALTURA_MINIMA);
    return {
      ano: a.ano,
      cx: centro(i),
      y: a.reais > 0 ? zero - altura : zero,
      altura,
    };
  });

  // A barra mais alta leva o número escrito; perto da borda, ancorado para dentro.
  let maior = -1;
  anos.forEach((a, i) => {
    if (a.reais !== null && a.reais > 0 && (maior < 0 || a.reais > anos[maior]!.reais!)) maior = i;
  });
  const ancora = (i: number) =>
    i < 2 ? "start" as const : i > anos.length - 3 ? "end" as const : "middle" as const;
  const xTexto = (i: number) =>
    i < 2 ? centro(i) - largura / 2 : i > anos.length - 3 ? centro(i) + largura / 2 : centro(i);
  const numero = maior >= 0
    ? { x: xTexto(maior), y: barras[maior]!.y! - 3, ancora: ancora(maior) }
    : null;

  // A divisa entre o último ano com parte do dinheiro no Banco do Brasil e o seguinte.
  const iBB = anos.findIndex((a) => a.ano === ultimoAnoViaBB);
  const divisa = iBB >= 0 && iBB < anos.length - 1 ? M.esq + passo * (iBB + 1) : null;

  let trechosDivisa: [number, number][] = [];
  if (divisa !== null) {
    trechosDivisa = [[TOPO_DIVISA, A - M.base]];
    if (numero !== null) {
      // A caixa do número, estimada pela largura média do caractere.
      const w = rotuloDoNumero(anos[maior]!.reais!).length * LARGURA_CARACTERE;
      const x0 = numero.ancora === "start" ? numero.x
        : numero.ancora === "end" ? numero.x - w : numero.x - w / 2;
      if (x0 - 2 < divisa && divisa < x0 + w + 2) {
        const cima = numero.y - CORPO_NUMERO - 2;
        const baixoDoNumero = numero.y + 2;
        trechosDivisa = [
          ...(cima > TOPO_DIVISA ? [[TOPO_DIVISA, cima] as [number, number]] : []),
          [baixoDoNumero, A - M.base],
        ];
      }
    }
  }

  return { zero, largura, barras, maior, numero, divisa, trechosDivisa };
}

/**
 * O número da célula da tabela por ano, na escala da tabela inteira. Valor
 * que não é zero mas arredonda para zero na escala sai "< 0,01" (ou "< 1",
 * sem casas), com o sinal se negativo: "0,00" ao lado de "não é o mesmo que
 * zero" diria que houve um zero que não houve.
 */
export function numeroDaSerie(
  impresso: string,
  reais: number | null | undefined,
): string {
  if (reais === null || reais === undefined || reais === 0) return impresso;
  if (/[1-9]/.test(impresso)) return impresso;
  const piso = impresso.replace(/^−/, "").replace(/0$/, "1");
  return `${reais < 0 ? "−" : ""}< ${piso}`;
}

/**
 * "A subida" do ano seguinte ao do Banco do Brasil só onde ele subiu de
 * fato: os dois anos com pagamento e o seguinte maior. Em 30/12/2026, 683
 * municípios tinham 2025 ≤ 2024 e 354 um dos dois sem pagamento. Uma conta
 * só para o texto da seção e o `aria-label` do gráfico (revisor 4, 30/12).
 */
export function subiuDepoisDoBB(anos: AnoEmendas[], ultimoViaBB: number): boolean {
  const doAno = (ano: number) => anos.find((a) => a.ano === ano)?.reais ?? null;
  const antes = doAno(ultimoViaBB);
  const depois = doAno(ultimoViaBB + 1);
  return antes !== null && depois !== null && depois > antes;
}

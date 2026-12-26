import { cagedDe, type SnapshotCaged } from "./caged";
import { mediana } from "./censo";
import { milReaisParaReais } from "./dados";
import { emendasDe, porHabitante, type SnapshotEmendas } from "./emendas";
import type { SnapshotIdeb } from "./ideb";
import { posicaoNoEstado } from "./posicao";

/**
 * O município contra os vizinhos da região imediata (Fase B da espec
 * `numeros-publicos-valor-proprio.md`, item 1, aprovado em 17/12/2026).
 *
 * As contas são as MESMAS da página: `contexto.ts` passou a chamar
 * `pibPorHabitanteDe`, `pessoalComparavel` e `idebNaUltimaEdicao` daqui, para
 * que o número de um vizinho na tabela seja o número da página dele.
 */

type Valores = Record<string, number | null | undefined>;

/** PIB por habitante em reais: o PIB (em MIL reais no IBGE) sobre a população do Censo 2022. */
export function pibPorHabitanteDe(valores: Valores): number | null {
  const pib = milReaisParaReais(valores["pib-municipal"] ?? null);
  const pop = valores["populacao-censo-2022"] ?? null;
  return pib !== null && pop ? pib / pop : null;
}

/**
 * O gasto com pessoal que entra em comparação: o implausível fica de fora
 * (ver o comentário de `posicao` em `contexto.ts`).
 */
export function pessoalComparavel(
  f: { faixa?: string | null; percentual?: number | null } | null | undefined,
): number | null | undefined {
  return f?.faixa === "implausivel" ? null : f?.percentual;
}

/** O IDEB do município na última edição do arquivo, ou `null` se ele não está nela. */
export function idebNaUltimaEdicao(ideb: SnapshotIdeb, codigo: number): number | null {
  const ultima = ideb.edicoes.length - 1;
  return ideb.serie[String(codigo)]?.find(([i]) => i === ultima)?.[1] ?? null;
}

export const COLUNAS_REGIAO = [
  "populacao", "pibPorHabitante", "pessoal", "ideb", "emendasPorHabitante", "saldoCaged",
] as const;
export type ColunaRegiao = (typeof COLUNAS_REGIAO)[number];
export type IndicadoresRegiao = Record<ColunaRegiao, number | null>;

/** Os seis números de um município, das mesmas fontes e com as mesmas contas da página dele. */
export function indicadoresDe(
  fontes: { ideb: SnapshotIdeb; caged: SnapshotCaged; emendas: SnapshotEmendas },
  m: {
    codigo: number;
    valores: Valores;
    fiscal?: { faixa?: string | null; percentual?: number | null } | null;
  },
): IndicadoresRegiao {
  const pessoal = pessoalComparavel(m.fiscal);
  // Quem está no arquivo de emendas sem pagamento no ano recebeu R$ 0: é o
  // que a seção de emendas da página diz ("nenhum pagamento"). "—" fica só
  // para quem não está no arquivo (revisão de 26/12/2026).
  const em = emendasDe(fontes.emendas, m.codigo);
  return {
    populacao: m.valores["populacao-censo-2022"] ?? null,
    pibPorHabitante: pibPorHabitanteDe(m.valores),
    pessoal: typeof pessoal === "number" ? pessoal : null,
    ideb: idebNaUltimaEdicao(fontes.ideb, m.codigo),
    // Pela população estimada, como `emendasPh` na página.
    emendasPorHabitante: em
      ? porHabitante(em.cheio.reais ?? 0, m.valores["populacao-estimada"] ?? null)
      : null,
    saldoCaged: cagedDe(fontes.caged, m.codigo)?.saldo ?? null,
  };
}

/** O lugar contado do MAIOR valor: `acima + 1`, para o empate não pular ninguém. */
export type LugarNaRegiao = { lugar: number; de: number };

export type TabelaRegiao<T> = {
  /** Os municípios da região, este incluído, do mais ao menos populoso. */
  linhas: (T & { indicadores: IndicadoresRegiao; atual: boolean })[];
  /** Só as colunas em que algum município da região tem o valor. */
  colunas: ColunaRegiao[];
  mediana: Record<ColunaRegiao, number | null>;
  /** O lugar deste município em cada coluna; `null` sem o valor ou com menos de 2 na conta. */
  lugar: Record<ColunaRegiao, LugarNaRegiao | null>;
};

/**
 * Monta a tabela da região: ordena pela população (quem não a tem vai para o
 * fim, na ordem recebida), marca o município da página e calcula a mediana e
 * o lugar dele em cada coluna. A mediana inclui o próprio município.
 */
export function tabelaDaRegiao<T extends { codigo: number }>(
  membros: (T & { indicadores: IndicadoresRegiao })[],
  codigo: number,
): TabelaRegiao<T> {
  const linhas = membros
    .map((x) => ({ ...x, atual: x.codigo === codigo }))
    .sort((a, b) => (b.indicadores.populacao ?? -Infinity) - (a.indicadores.populacao ?? -Infinity));
  const atual = linhas.find((x) => x.atual);
  const colunas = COLUNAS_REGIAO.filter((c) => linhas.some((x) => x.indicadores[c] !== null));
  const med = {} as Record<ColunaRegiao, number | null>;
  const lugar = {} as Record<ColunaRegiao, LugarNaRegiao | null>;
  for (const c of COLUNAS_REGIAO) {
    const valores = linhas.map((x) => x.indicadores[c]);
    med[c] = mediana(valores.filter((v): v is number => v !== null));
    const p = posicaoNoEstado(atual?.indicadores[c], valores, 2);
    lugar[c] = p ? { lugar: p.acima + 1, de: p.de } : null;
  }
  return { linhas, colunas, mediana: med, lugar };
}

/** "1º", "12º". */
export function ordinal(n: number): string {
  return `${n}º`;
}

const NOME_NA_FRASE: Record<Exclude<ColunaRegiao, "populacao">, string> = {
  pibPorHabitante: "em PIB por habitante",
  pessoal: "em gasto com pessoal",
  ideb: "no Ideb",
  emendasPorHabitante: "em emendas por habitante",
  saldoCaged: "no saldo do Caged",
};

/** "a, b e c". */
function emLista(itens: string[]): string {
  return itens.length <= 1 ? (itens[0] ?? "")
    : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * A posição na região, em frases só de fatos: o lugar contado do maior valor,
 * sem adjetivo. Devolve `[]` quando não há posição a dizer.
 *
 *     "Campinas é o mais populoso dos 20 municípios da região imediata de
 *      Campinas e o 5º em PIB por habitante."
 *     "Do maior para o menor valor, fica em 4º em gasto com pessoal, ..."
 */
export function frasesDaRegiao(
  nome: string, regiao: string, total: number, lugar: TabelaRegiao<unknown>["lugar"],
): string[] {
  const frases: string[] = [];
  const pop = lugar.populacao;
  const pib = lugar.pibPorHabitante;
  const daRegiao = `dos ${total.toLocaleString("pt-BR")} municípios da região imediata de ${regiao}`;
  // Quando a conta não pega a região inteira, a frase diz entre quantos.
  const entre = (l: LugarNaRegiao) =>
    l.de !== total ? ` (entre ${l.de.toLocaleString("pt-BR")} com o dado)` : "";
  const pibNaFrase = pib ? `o ${ordinal(pib.lugar)} em PIB por habitante${entre(pib)}` : null;
  // Sem população do Censo também não há PIB por habitante (a mesma
  // população entra na conta): sem `pop`, nenhuma das duas sai.
  if (pop) {
    const lugarPop = pop.lugar === 1 ? "o mais populoso" : `o ${ordinal(pop.lugar)} mais populoso`;
    frases.push(`${nome} é ${lugarPop} ${daRegiao}${entre(pop)}${pibNaFrase ? ` e ${pibNaFrase}` : ""}.`);
  }
  const resto = (["pessoal", "ideb", "emendasPorHabitante", "saldoCaged"] as const)
    .flatMap((c) => {
      const l = lugar[c];
      return l ? [`${ordinal(l.lugar)} ${NOME_NA_FRASE[c]}${entre(l)}`] : [];
    });
  if (resto.length) {
    frases.push(`Do maior para o menor valor, fica em ${emLista(resto)}.`);
  }
  return frases;
}

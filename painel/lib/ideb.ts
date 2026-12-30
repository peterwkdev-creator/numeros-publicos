/**
 * O IDEB por município, e a junção com o gasto em educação. **Módulo puro.**
 *
 * `dados/ideb.json` e `dados/ideb-finais.json` são produzidos pelo motor do
 * `sys-educacao-inep` (`python -m educacao exportar`) e copiados para cá,
 * versionados — a mesma costura explícita do snapshot fiscal.
 *
 * ## Por que este dado existe aqui e não num site próprio
 *
 * A página já diz que Imperatriz destina 38,1% do orçamento à educação. O INEP
 * publica o resultado que esse gasto produziu. Os dois usam o código IBGE, e
 * ninguém os cruza. **O valor está na junção**, não em nenhuma das pontas.
 *
 * ## O que este módulo se recusa a fazer
 *
 * **Não relaciona gasto e nota.** Exibir os dois lado a lado é justaposição;
 * afirmar que um explica o outro é pesquisa que ninguém aqui fez. Não há
 * função de correlação neste arquivo, e isso é deliberado.
 *
 * **Não mistura as duas etapas.** Anos iniciais e anos finais têm provas e
 * escalas próprias, e as medianas dos dois conjuntos ficam a mais de um ponto
 * de distância. Somar ou plotar as duas no mesmo eixo repetiria o erro do
 * Tesouro Selic: números de significados diferentes na mesma coluna.
 *
 * As medianas são **calculadas** (`medianaGeral`) e não escritas no texto —
 * escritas, elas viraram falsas no dia em que o universo deixou de ser o
 * Nordeste, sem que nada acusasse.
 */

export type PontoIdeb = [
  /** Índice em `edicoes`, não o ano — o array de anos sai uma vez só. */
  indice: number,
  observado: number,
  /** A meta que o INEP fixou. `null` em 2005, 2023 e 2025 — ver `edicoesSemMeta`. */
  projecao: number | null,
];

export type SnapshotIdeb = {
  geradoEm: string;
  coletadoEm: string | null;
  fonte: string;
  /** `anos_iniciais` (1º ao 5º) ou `anos_finais` (6º ao 9º). */
  etapa: string;
  /** A rede lida. Sempre `Municipal` — ver o motor. */
  rede: string;
  edicoes: number[];
  /**
   * As edições em que o INEP **não publicou meta**.
   *
   * 2005 é a linha de base (as metas começam em 2007) e o primeiro ciclo do
   * IDEB encerrou em 2021 — a Portaria MEC 26/2024 criou grupo técnico para
   * definir as novas. Exibir meta para 2023 ou 2025 inventaria um alvo que não existe,
   * e exibir travessão sem explicar pareceria defeito do painel.
   */
  edicoesSemMeta: number[];
  colunasSerie: string[];
  /** `{ "2105302": ["Imperatriz", "MA"] }` */
  municipios: Record<string, [nome: string, uf: string]>;
  serie: Record<string, PontoIdeb[]>;
  /**
   * As partes do IDEB na última edição da série de cada município:
   * `[índice da edição, português, matemática, rendimento]` (notas da Prova
   * Saeb e indicador de rendimento, de 0 a 1). Ausente se faltar uma delas.
   */
  notas: Record<string, [indice: number, portugues: number, matematica: number, rendimento: number]>;
  /** Ressalvas da fonte por edição: `{ "2300150": [[5, "**"]] }`. */
  ressalvas: Record<string, [indice: number, marca: string][]>;
  /** O que cada marca significa, nas palavras do INEP. */
  legenda: Record<string, string>;
  cobertura: { municipios: number; observacoes: number; comRessalva: number };
};

export const ROTULO_ETAPA: Record<string, string> = {
  anos_iniciais: "anos iniciais (1º ao 5º ano)",
  anos_finais: "anos finais (6º ao 9º ano)",
};

export type EdicaoIdeb = {
  edicao: number;
  observado: number;
  projecao: number | null;
  /** `null` quando não há meta naquela edição — não é "não atingiu". */
  bateuMeta: boolean | null;
  /** A ressalva da fonte, já em português, quando houver. */
  ressalva: string | null;
};

export type Trajetoria = {
  etapa: string;
  rotuloEtapa: string;
  pontos: EdicaoIdeb[];
  primeiro: EdicaoIdeb;
  ultimo: EdicaoIdeb;
  /** Variação do primeiro ao último ponto, em pontos do índice. */
  variacao: number;
};

/**
 * A trajetória de um município numa etapa. `null` quando não há nenhum ponto.
 *
 * Um único ponto **não** é descartado: "o IDEB de 2023 foi 5,5" é informação
 * completa. O que não existe com um ponto é tendência, e quem apresenta é que
 * precisa checar `pontos.length` antes de falar em subida ou queda.
 */
export function trajetoriaDe(
  s: SnapshotIdeb,
  codigo: number,
): Trajetoria | null {
  const bruta = s.serie[String(codigo)];
  if (!bruta || bruta.length === 0) return null;

  const marcas = new Map(
    (s.ressalvas[String(codigo)] ?? []).map(([i, m]) => [i, m]),
  );

  const pontos: EdicaoIdeb[] = bruta.map(([i, observado, projecao]) => {
    const marca = marcas.get(i);
    return {
      edicao: s.edicoes[i] ?? 0,
      observado,
      projecao,
      // `null` e não `false`: sem meta, "não bateu" seria uma afirmação sobre
      // um alvo que não existe.
      bateuMeta: projecao === null ? null : observado >= projecao,
      ressalva: marca ? s.legenda[marca] ?? null : null,
    };
  });

  const primeiro = pontos[0];
  const ultimo = pontos[pontos.length - 1];
  if (!primeiro || !ultimo) return null;

  return {
    etapa: s.etapa,
    rotuloEtapa: ROTULO_ETAPA[s.etapa] ?? s.etapa,
    pontos,
    primeiro,
    ultimo,
    variacao: ultimo.observado - primeiro.observado,
  };
}

/**
 * O período da linha de fonte do gráfico: "edições de 2005 a 2025", ou
 * "edição de 2025" quando há uma só (até 18/10/2026 saía "edições de 2025 a
 * 2025" nos anos finais de quem só tem a edição mais recente).
 */
export function periodoEdicoes(t: Trajetoria): string {
  if (t.primeiro.edicao === t.ultimo.edicao) return `edição de ${t.ultimo.edicao}`;
  return `edições de ${t.primeiro.edicao} a ${t.ultimo.edicao}`;
}

/** Quantas edições da trajetória bateram a meta, entre as que tinham meta. */
export function contarMetas(t: Trajetoria): { bateu: number; comMeta: number } {
  const comMeta = t.pontos.filter((p) => p.bateuMeta !== null);
  return {
    bateu: comMeta.filter((p) => p.bateuMeta).length,
    comMeta: comMeta.length,
  };
}

/**
 * A mediana do IDEB de **todos** os municípios do snapshot, na edição mais
 * recente. Serve para situar um município no país.
 *
 * **Calculada, e não escrita à mão.** Até 03/09/2026 a página dizia "no
 * Nordeste a mediana de 2023 é 5,2 nos anos iniciais e 3,7 nos finais" com os
 * dois números no texto. Eram corretos para o Nordeste e viraram falsos no
 * instante em que o universo passou a ser o país — o tipo de afirmação que
 * nenhum teste pega, porque continua sendo uma frase bem formada.
 */
export function medianaGeral(
  s: SnapshotIdeb,
): { mediana: number; edicao: number; base: number } | null {
  return medianaUltimaEdicao(
    s,
    Object.keys(s.serie).map((c) => Number(c)),
  );
}

/**
 * A mediana do IDEB de um conjunto de municípios, na edição mais recente.
 *
 * Mediana e não média: o IDEB é um índice limitado entre 0 e 10, e um punhado
 * de municípios pequenos com nota extrema desloca a média sem descrever o
 * conjunto. `null` quando ninguém tem valor — média de nada não é zero.
 */
export function medianaUltimaEdicao(
  s: SnapshotIdeb,
  codigos: number[],
): { mediana: number; edicao: number; base: number } | null {
  const ultimoIndice = s.edicoes.length - 1;
  const valores: number[] = [];
  for (const codigo of codigos) {
    const pontos = s.serie[String(codigo)];
    const ponto = pontos?.find(([i]) => i === ultimoIndice);
    if (ponto) valores.push(ponto[1]);
  }
  if (valores.length === 0) return null;
  valores.sort((a, b) => a - b);
  const meio = Math.floor(valores.length / 2);
  const mediana =
    valores.length % 2 === 0
      ? ((valores[meio - 1] ?? 0) + (valores[meio] ?? 0)) / 2
      : valores[meio] ?? 0;
  return {
    mediana,
    edicao: s.edicoes[ultimoIndice] ?? 0,
    base: valores.length,
  };
}

export type ParteIdeb = { portugues: number; matematica: number; rendimento: number };

export type NotasIdeb = ParteIdeb & {
  edicao: number;
  /**
   * As medianas da UF na mesma edição, cada uma por si. `null` quando a
   * edição não é a última do snapshot (o arquivo só guarda a última edição
   * de cada município: a mediana de uma edição anterior sairia só dos que
   * pararam nela) ou quando a UF tem menos de `minimo` municípios com nota.
   */
  uf: (ParteIdeb & { base: number }) | null;
};

function medianaDe(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(v.length / 2);
  return v.length % 2 === 0 ? ((v[meio - 1] ?? 0) + (v[meio] ?? 0)) / 2 : v[meio] ?? 0;
}

const medianasNotasCache = new WeakMap<SnapshotIdeb, Map<string, ParteIdeb & { base: number }>>();

/** As medianas das três partes por UF, na última edição, uma vez por snapshot. */
function medianasNotasPorUf(s: SnapshotIdeb): Map<string, ParteIdeb & { base: number }> {
  const pronto = medianasNotasCache.get(s);
  if (pronto) return pronto;
  const ultimoIndice = s.edicoes.length - 1;
  const porUf = new Map<string, ParteIdeb[]>();
  for (const [codigo, [i, portugues, matematica, rendimento]] of Object.entries(s.notas ?? {})) {
    const uf = s.municipios[codigo]?.[1];
    if (i !== ultimoIndice || !uf) continue;
    const lista = porUf.get(uf) ?? [];
    lista.push({ portugues, matematica, rendimento });
    porUf.set(uf, lista);
  }
  const medianas = new Map<string, ParteIdeb & { base: number }>();
  for (const [uf, lista] of porUf) {
    medianas.set(uf, {
      portugues: medianaDe(lista.map((x) => x.portugues)),
      matematica: medianaDe(lista.map((x) => x.matematica)),
      rendimento: medianaDe(lista.map((x) => x.rendimento)),
      base: lista.length,
    });
  }
  medianasNotasCache.set(s, medianas);
  return medianas;
}

/**
 * As notas de português e de matemática e o rendimento da edição mais
 * recente do município, com as medianas da UF. `null` sem notas no snapshot.
 */
export function notasDe(s: SnapshotIdeb, codigo: number, minimo: number): NotasIdeb | null {
  const bruta = s.notas?.[String(codigo)];
  const uf = s.municipios[String(codigo)]?.[1];
  if (!bruta || !uf) return null;
  const [i, portugues, matematica, rendimento] = bruta;
  const daUf = i === s.edicoes.length - 1 ? medianasNotasPorUf(s).get(uf) ?? null : null;
  return {
    edicao: s.edicoes[i] ?? 0,
    portugues,
    matematica,
    rendimento,
    uf: daUf && daUf.base >= minimo ? daUf : null,
  };
}

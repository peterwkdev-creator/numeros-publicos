/**
 * Tipos e formatação — **puro, sem I/O**.
 *
 * Este módulo é importado tanto pelo Server Component quanto pelo Client
 * Component, então **não pode tocar em `node:fs` nem `node:path`**. A primeira
 * versão misturava a leitura do arquivo aqui, e o build quebrou com
 * `UnhandledSchemeError: Reading from "node:path" is not handled by plugins` —
 * o webpack tentando levar o módulo de sistema de arquivos para o navegador.
 *
 * A leitura do snapshot mora em `lib/servidor.ts`, que só o servidor importa.
 */

export type Indicador = {
  codigo: string;
  nome: string;
  unidade: string;
  agregado: number;
  variavel: number;
  periodo: string | null;
  origem: string | null;
  coletadoEm: string | null;
  totalRegiao: number | null;
};

export type UF = {
  sigla: string;
  nome: string;
  /** "Nordeste", "Sudeste"... Entrou com a expansão nacional: 27 UFs numa
   *  lista plana obrigam o leitor a varrer a tabela inteira. */
  regiao: string;
  municipios: number;
  totais: Record<string, number | null>;
};

/** Município no formato compacto do snapshot: `[codigo, nome, uf, ...valores]`. */
export type LinhaMunicipio = [number, string, string, ...(number | null)[]];

export type Snapshot = {
  geradoEm: string;
  fonte: string;
  colunas: string[];
  indicadores: Indicador[];
  ufs: UF[];
  municipios: LinhaMunicipio[];
  /** O período ANTERIOR ao vigente de alguns indicadores (hoje só a
   *  estimativa da população e o PIB), o que a própria fonte publica antes
   *  do vigente. Fica fora de `colunas` para não engordar cada linha de
   *  município das 5.571; a chave é o código IBGE em texto. Opcional: snapshot
   *  sem ela (ou indicador sem anterior) só não mostra a variação. */
  anteriores?: Record<string, Anterior>;
};

export type Anterior = {
  periodo: string;
  origem: string | null;
  coletadoEm: string | null;
  valores: Record<string, number | null>;
};

/** O valor do período anterior de um indicador para um município, com o ano. */
export function anteriorDe(
  snapshot: Snapshot,
  codigo: string,
  ibge: number,
): { periodo: string; valor: number } | null {
  const a = snapshot.anteriores?.[codigo];
  const valor = a?.valores[String(ibge)];
  if (!a || valor === null || valor === undefined) return null;
  return { periodo: a.periodo, valor };
}

/**
 * Quanto um número mudou do período anterior ao atual, em número e em %.
 *
 * Sem um dos dois, ou com o anterior zero (a % não existe), devolve `null`, e
 * a frase não sai: variação inventada é pior que variação ausente.
 */
export function variacaoAnterior(
  atual: number | null | undefined,
  anterior: number | null | undefined,
): { diferenca: number; percentual: number } | null {
  if (atual === null || atual === undefined) return null;
  if (anterior === null || anterior === undefined || anterior === 0) return null;
  const diferenca = atual - anterior;
  return { diferenca, percentual: (diferenca / Math.abs(anterior)) * 100 };
}

/** `texto` com "+" ou "−" conforme `v`; zero fica sem sinal. O menos é o
 *  tipográfico, o mesmo do `escalaComSinal` e do `comSinal` do Caged. */
function prefixarSinal(v: number, texto: string): string {
  return v > 0 ? `+${texto}` : v < 0 ? `\u2212${texto}` : texto;
}

/**
 * A % da variação com sinal e uma casa. Abaixo de 0,05% a uma casa daria
 * "+0,0%" para uma diferença que existe: sai "variação inferior a 0,1%",
 * sem sinal (o sinal já está no número ao lado). Não "menos de 0,1%": ao
 * lado de "−1 pessoa", lido em voz alta, soaria como um segundo número
 * negativo (revisor, 29/12/2026).
 */
export function percentualComSinal(p: number): string {
  const texto = br(Math.abs(p), 1);
  if (texto === "0,0") return p === 0 ? "0,0%" : "variação inferior a 0,1%";
  return prefixarSinal(p, `${texto}%`);
}

/** A variação de um cartão, com o ano da outra ponta. */
export type VariacaoComAno = { ano: string; diferenca: number; percentual: number };

/**
 * A frase da variação da estimativa da população, no cartão.
 * Mudou aqui, muda o `conferir-numeros.py`, que lê a mesma frase.
 */
export function fraseVariacaoPopulacao(v: VariacaoComAno): string {
  if (v.diferenca === 0) return `Igual à estimativa de ${v.ano}`;
  const n = Math.abs(v.diferenca);
  const pessoas = n === 1 ? "pessoa" : "pessoas";
  return `${prefixarSinal(v.diferenca, br(n, 0))} ${pessoas} em relação à estimativa de ${v.ano} (${percentualComSinal(v.percentual)})`;
}

/**
 * A frase da variação do PIB, no cartão. A diferença chega em MIL reais, como
 * o agregado do IBGE; os dois anos estão a preços correntes, e a frase diz que
 * a inflação não foi descontada: sem isso, "+8%" parece crescimento real.
 */
export function fraseVariacaoPib(v: VariacaoComAno): string {
  if (v.diferenca === 0) return `Igual a ${v.ano}`;
  const reais = escala(milReaisParaReais(Math.abs(v.diferenca))).curto;
  return `${prefixarSinal(v.diferenca, reais)} em relação a ${v.ano} (${percentualComSinal(v.percentual)}), sem descontar a inflação`;
}

export type Municipio = {
  codigo: number;
  nome: string;
  uf: string;
  valores: Record<string, number | null>;
};

/**
 * Expande as linhas compactas para objetos.
 *
 * O snapshot guarda listas para não repetir o nome de cada campo 5.571 vezes —
 * o arquivo que o visitante baixa seria três vezes maior sem informação nova.
 * A expansão acontece **no build**, então o custo é zero para quem visita.
 */
export function expandir(snapshot: Snapshot): Municipio[] {
  return expandirLinhas(snapshot.municipios, snapshot.indicadores.map((i) => i.codigo));
}

/**
 * A mesma expansão, a partir das linhas cruas.
 *
 * Existe para que o **componente de cliente** receba os arrays compactos e
 * expanda no navegador, em vez de receber os objetos já expandidos.
 *
 * A diferença é medida, não estética: o payload da capa tinha **269 KB** com
 * objetos expandidos, porque cada município repetia `codigo`, `nome`, `uf` e as
 * três chaves de indicador — 1.794 vezes. E como toda página do site linkava
 * para a capa, o Next pré-buscava esses 269 KB em **todas** elas.
 *
 * Com 5.570 municípios (o Brasil inteiro) seriam ~840 KB. É a diferença entre
 * a expansão nacional ser possível e não ser.
 */
export function expandirLinhas(
  linhas: LinhaMunicipio[],
  codigos: string[],
): Municipio[] {
  return linhas.map(([codigo, nome, uf, ...valores]) => ({
    codigo,
    nome,
    uf,
    valores: Object.fromEntries(
      codigos.map((c, i) => [c, valores[i] ?? null]),
    ) as Record<string, number | null>,
  }));
}

/**
 * Os indicadores que a CAPA mostra — cartões e tabela.
 *
 * ## Por que a capa escolhe, em vez de mostrar o que houver
 *
 * A primeira versão iterava `snapshot.indicadores` inteiro nos dois lugares, e
 * isso funcionou enquanto eram três. Em 04/09/2026 entraram dez indicadores do
 * Censo 2022 e a conta virou outra:
 *
 * - **13 cartões** no topo da capa, onde cabiam três.
 * - **13 colunas numéricas** na tabela, ilegíveis num telefone.
 * - E o custo medido: as linhas iam nas **props** do componente de cliente,
 *   serializadas no HTML da capa. Passar de 3 para 13 valores em 5.571 linhas
 *   seriam **+149 KB comprimidos em toda visita**. Desde 15/10/2026 elas vão
 *   em `/dados/capa.json`, buscado só por quem mexe na tabela, mas o arquivo
 *   cresce do mesmo jeito.
 *
 * O arquivo `dados/snapshot.json` **não** é o problema: ele é lido do disco no
 * build e nunca servido (não está em `public/`).
 *
 * ## A ordem é a ordem das colunas
 *
 * E também decide a ordenação inicial da tabela, que usa o primeiro indicador.
 * Mexer aqui muda o que o visitante vê primeiro.
 */
export const INDICADORES_DA_CAPA = [
  "pib-municipal",
  "populacao-censo-2022",
  "populacao-estimada",
] as const;

/** Quantas linhas a tabela da capa mostra de cada vez. */
export const PAGINA_DA_CAPA = 50;

/**
 * A primeira tela da tabela da capa, que o build escreve no HTML: pelo
 * primeiro indicador, do maior ao menor, ausente no fim, empate na ordem do
 * snapshot. `ordenar` em `public/capa-lista.js` desenha as telas seguintes, e
 * um teste compara as duas: divergindo, a lista "pularia" no primeiro clique.
 */
export function primeiraPaginaDaCapa(
  linhas: LinhaMunicipio[],
  indicadores: readonly Indicador[],
): Municipio[] {
  const codigo = indicadores[0]?.codigo ?? "";
  return expandirLinhas(linhas, indicadores.map((i) => i.codigo))
    .sort((a, b) => {
      const va = a.valores[codigo];
      const vb = b.valores[codigo];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      return vb - va;
    })
    .slice(0, PAGINA_DA_CAPA);
}

/**
 * Como cada indicador da capa se apresenta num cabeçalho de coluna.
 *
 * ## Por que rótulo curto
 *
 * O nome vem da variável do IBGE, e "Produto Interno Bruto a preços correntes"
 * como cabeçalho ocupa ~450px. Medido em 06/09/2026: a tabela de estados tinha
 * **1.610px de conteúdo numa caixa de 1.150** — a última coluna ficava
 * escondida atrás de uma rolagem que muita gente não descobre. O nome completo
 * não se perde: vai no `title` da coluna.
 *
 * ## Por que a unidade é DECLARADA, e não inferida
 *
 * "Pessoas" depois de "População" não acrescenta nada e custava 60px por
 * coluna; "mil reais" depois de "PIB" é essencial, porque sem ela se erra por
 * mil. A primeira versão tentou inferir isso comparando as palavras — e estava
 * simplesmente errada: "população" **não contém** "pessoa", e a regra devolvia
 * o oposto do pretendido. O teste pegou na primeira execução.
 *
 * A relação entre rótulo e unidade é semântica, e regra esperta que infere
 * errado é pior que tabela explícita: ela falha em silêncio e com confiança.
 */
export const COLUNA_DA_CAPA: Record<
  string, { rotulo: string; unidade?: string }
> = {
  "pib-municipal": { rotulo: "PIB", unidade: "mil reais" },
  "populacao-censo-2022": { rotulo: "População" },
  "populacao-estimada": { rotulo: "População estimada" },
};

/**
 * O período (ano) de um indicador, lido do snapshot — nunca escrito na página.
 *
 * Até 24/09/2026 o cartão de população dizia *"Estimativa mais recente:
 * 285.146"*, que era a de **2024**, com a de 2026 já publicada pelo IBGE; e o
 * do PIB não dizia de que ano era. "Mais recente" digitado é afirmação que
 * envelhece sem nada acusar. Com o ano ao lado, o leitor julga sozinho, e a
 * frase fica verdadeira no dia em que o dado mudar.
 *
 * **Levanta se o indicador não existe**, pela mesma razão de `projetar`: um
 * código renomeado não pode virar um ano em branco em 5.571 páginas.
 */
export function periodoDe(snapshot: Snapshot, codigo: string): string | null {
  const ind = snapshot.indicadores.find((x) => x.codigo === codigo);
  if (!ind) {
    throw new Error(`indicador "${codigo}" não está no snapshot`);
  }
  return ind.periodo;
}

/** O rótulo curto, ou o nome da fonte quando não houver um. */
export function rotuloCurto(codigo: string, nome: string): string {
  return COLUNA_DA_CAPA[codigo]?.rotulo ?? nome;
}

/** A unidade a mostrar no cabeçalho, ou vazio quando ela não informa. */
export function unidadeDaColuna(codigo: string): string {
  return COLUNA_DA_CAPA[codigo]?.unidade ?? "";
}

/**
 * Recorta o snapshot nos indicadores pedidos, preservando a ordem das linhas.
 *
 * **Levanta se um código não existir**, em vez de omitir a coluna. Omitir em
 * silêncio faria a capa renderizar a menos sem dizer por quê — e um indicador
 * renomeado no motor Python sumiria da tela sem nada quebrar, que é a classe de
 * defeito mais fácil de não descobrir.
 *
 * A ordem das linhas é preservada porque ela é **contrato** com
 * `faixasEmLinha`: casada errado, cada município exibiria a situação fiscal do
 * vizinho e a página continuaria bem formada.
 */
export function projetar(
  snapshot: Snapshot,
  codigos: readonly string[],
): { linhas: LinhaMunicipio[]; indicadores: Indicador[] } {
  const indices: number[] = [];
  const indicadores: Indicador[] = [];

  for (const codigo of codigos) {
    const i = snapshot.indicadores.findIndex((x) => x.codigo === codigo);
    if (i < 0) {
      throw new Error(
        `indicador "${codigo}" não está no snapshot (tem: ` +
        `${snapshot.indicadores.map((x) => x.codigo).join(", ")}). ` +
        "Rodar `python -m numeros_publicos exportar` depois de ingeri-lo.",
      );
    }
    indices.push(i);
    indicadores.push(snapshot.indicadores[i]!);
  }

  const linhas = snapshot.municipios.map(
    ([codigo, nome, uf, ...valores]) =>
      [codigo, nome, uf,
       ...indices.map((i) => valores[i] ?? null)] as LinhaMunicipio,
  );
  return { linhas, indicadores };
}

/** Número no formato brasileiro. `null` vira travessão, nunca zero. */
export function br(valor: number | null | undefined, casas = 0): string {
  if (valor === null || valor === undefined) return "—";
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

/**
 * A parte inteira do número **como `br` o imprime**, arredondamento incluído.
 *
 * ## Por que isto existe
 *
 * Achado em 15/09/2026, **no ar**: as páginas de Ulianópolis/PA e Patos/PB
 * publicavam *"R$ 2,00 bilhão"*. O PIB das duas é R$ 1.999,x milhões — e
 * `escala` decidia a palavra com `Math.floor` do valor **exato** (que dá 1)
 * enquanto `br` imprimia o **arredondado** ("2,00"). A frase contradizia o
 * número ao lado dela.
 *
 * É a mesma família de `fracaoDe`, que existe por três erros de concordância
 * num dia só: **quando o número mostrado e o número que escolhe a palavra são
 * calculados separados, eles divergem na borda** — e a borda não aparece em
 * amostra, porque é um valor em mil.
 *
 * A parte inteira sai do TEXTO, e não de um segundo arredondamento: é o único
 * jeito de ela ser, por construção, a que o leitor vê. `toFixed` e
 * `Intl.NumberFormat` resolvem o empate por algoritmos diferentes, então
 * "arredondar de novo, igual" é justamente a suposição que cria o problema.
 */
export function inteiroImpresso(valor: number, casas = 0): number {
  return Math.abs(Number(br(valor, casas).split(",")[0]!.replace(/\./g, "")));
}

/** Data ISO em formato legível, com fuso de São Paulo. */
export function dataLegivel(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });
}

/**
 * `"2026-09-30T00:57:43+00:00"` → `"29/09/2026"`: a data de coleta no meio de
 * uma frase. ISO fica para o CSV e o XLSX, onde quem lê é programa.
 *
 * **No fuso de São Paulo, e não pelo `slice(0, 10)`** que as páginas usavam:
 * a coleta roda de madrugada em UTC, e o recorte publicava o dia seguinte ao
 * do Brasil (o Caged de 29/09 saía "2026-09-30"). Data sem hora é dia civil e
 * passa direto, sem fuso que a desloque.
 */
export function dataCurta(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (dia) return `${dia[3]}/${dia[2]}/${dia[1]}`;
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

/**
 * `"2026-09-30T00:57:43+00:00"` → `"29 de setembro de 2026"`: a data que abre
 * a página, logo abaixo do título. Por extenso porque ali ela é frase, não
 * célula; no mesmo fuso de `dataCurta`, pela mesma razão.
 */
export function dataPorExtenso(quando: string | Date | null | undefined): string {
  if (!quando) return "—";
  const iso = typeof quando === "string" ? quando : quando.toISOString();
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const data = dia ? new Date(`${iso}T12:00:00-03:00`) : new Date(iso);
  return data.toLocaleDateString("pt-BR", {
    dateStyle: "long", timeZone: "America/Sao_Paulo",
  });
}

/**
 * Um valor em reais na grandeza em que uma pessoa fala dele.
 *
 * Existe porque o painel estava publicando **"R$ 62.981.326 mil"** para o PIB
 * de Salvador. É fiel à unidade que o IBGE usa (*Mil Reais*) e hostil a quem
 * lê: são oito dígitos que ainda precisam ser multiplicados por mil de cabeça.
 * Ninguém faz essa conta — os olhos escorregam e o número não é lido.
 *
 * Devolve o texto curto **e o exato**, porque escalar é para ler, não para
 * esconder: o valor cheio vai no `title` e no CSV, e continua conferível.
 *
 * O plural segue o uso jornalístico brasileiro, que concorda com a parte
 * inteira: `R$ 1,5 bilhão`, `R$ 2,3 bilhões`.
 */
export function escala(reais: number | null | undefined): {
  curto: string;
  exato: string;
} {
  if (reais === null || reais === undefined) return { curto: "—", exato: "—" };
  const exato = `R$ ${br(reais, 2)}`;
  const abs = Math.abs(reais);

  // **Só milhão para cima.** Abaixo disso a escala PIORA a leitura: "R$ 28.168"
  // é imediato e "R$ 28,17 mil" obriga a desfazer a conta. Escalar existe para
  // encurtar dígito demais, não para encurtar por encurtar.
  //
  // O trilhão entrou com a expansão nacional, em 03/09/2026. No Nordeste o
  // maior valor era o PIB da Bahia, R$ 352 bilhões, e o caso nunca aparecia;
  // no país, São Paulo publicava **"R$ 2.720 bilhões"** e o total do Brasil,
  // "R$ 9.012 bilhões". Tecnicamente certo, e exatamente o que esta função
  // existe para impedir: um número que o leitor tem de converter de cabeça.
  const ESCALAS: readonly (readonly [number, string, string])[] = [
    [1e12, "trilhão", "trilhões"],
    [1e9, "bilhão", "bilhões"],
    [1e6, "milhão", "milhões"],
  ];

  // O texto de uma escala, e a parte inteira **que ele de fato imprime** —
  // ver `inteiroImpresso`, que é onde esta regra está explicada.
  const escrever = (divisor: number) => {
    const n = reais / divisor;
    const casas = Math.abs(n) >= 100 ? 0 : 2;
    return { texto: br(n, casas), inteiro: inteiroImpresso(n, casas) };
  };

  let i = ESCALAS.findIndex(([divisor]) => abs >= divisor);
  if (i < 0) return { curto: `R$ ${br(reais, 0)}`, exato };

  // A escala é escolhida pelo valor exato, mas quem cruza a fronteira é o
  // ARREDONDADO: 999,7 bilhões imprime "1.000", e "R$ 1.000 bilhões" é
  // exatamente o número de cabeça que o trilhão foi acrescentado para evitar.
  if (i > 0 && escrever(ESCALAS[i]![0]).inteiro >= 1000) i -= 1;

  const [divisor, singular, plural] = ESCALAS[i]!;
  const { texto, inteiro } = escrever(divisor);
  return { curto: `R$ ${texto} ${inteiro >= 2 ? plural : singular}`, exato };
}

/**
 * `escala` para valor que pode ser negativo: `−R$ 17.056`, com o sinal
 * tipográfico (U+2212) **antes** do R$. `escala` sozinha imprime `R$ -17.056`,
 * com o hífen colado ao número. Existe para o estorno (emendas, 09/10/2026) e
 * para a fatia negativa da composição, que são raros e verdadeiros.
 */
export function escalaComSinal(reais: number | null | undefined): {
  curto: string;
  exato: string;
} {
  if (reais === null || reais === undefined || reais >= 0) return escala(reais);
  const e = escala(-reais);
  return { curto: `−${e.curto}`, exato: `−${e.exato}` };
}

/**
 * Uma escala só para a tabela inteira, com a unidade no cabeçalho: a coluna
 * fica de números puros, alinhados, e comparáveis de olho. Por célula,
 * `escala` repetia "R$ … bilhões" em cada uma (a tabela da dívida do estado
 * chegava a 1.199 px numa coluna de 705, 28/10/2026) e podia misturar milhões
 * e bilhões na mesma coluna, que é justamente a conta de cabeça que ela
 * existe para evitar.
 *
 * A escala sai do maior valor absoluto, com a mesma regra de fronteira de
 * `escala` (o arredondado que chega a 1.000 sobe de escala). Abaixo de um
 * milhão não escala: `unidade` é "R$". Casas como em `escala`: 0 se o número
 * impresso passa de 100, senão 2. Negativo com o sinal tipográfico (U+2212).
 */
export function escalaDaTabela(valores: readonly (number | null | undefined)[]): {
  unidade: string;
  numero: (reais: number | null | undefined) => string;
} {
  const ESCALAS: readonly (readonly [number, string])[] = [
    [1e12, "trilhões"],
    [1e9, "bilhões"],
    [1e6, "milhões"],
  ];
  const casasDe = (n: number) => (Math.abs(n) >= 100 ? 0 : 2);
  const maior = Math.max(
    0,
    ...valores.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).map(Math.abs),
  );

  let i = ESCALAS.findIndex(([divisor]) => maior >= divisor);
  if (i > 0) {
    const n = maior / ESCALAS[i]![0];
    if (inteiroImpresso(n, casasDe(n)) >= 1000) i -= 1;
  }
  const [divisor, nome] = i < 0 ? [1, ""] : ESCALAS[i]!;

  return {
    unidade: nome ? `R$ ${nome}` : "R$",
    numero: (reais) => {
      if (reais === null || reais === undefined || !Number.isFinite(reais)) return "—";
      const n = Math.abs(reais) / divisor;
      const texto = br(n, divisor === 1 ? 0 : casasDe(n));
      return reais < 0 && /[1-9]/.test(texto) ? `−${texto}` : texto;
    },
  };
}

/**
 * O valor de um indicador na forma em que uma pessoa o lê, **decidindo pela
 * unidade que a própria fonte declara**.
 *
 * A capa publicava o PIB nacional como **"9.012.142.031"** com "Mil Reais" ao
 * lado — dez dígitos que ainda precisam ser multiplicados por mil de cabeça.
 * É exatamente o defeito que `escala()` foi criada para corrigir nas páginas de
 * município, e que a capa nunca recebeu: ali eram oito dígitos, e passou.
 *
 * A decisão sai de `unidade`, e não de uma lista de códigos de indicador. Um
 * indicador novo em reais é escalado sozinho; um em pessoas continua contado.
 * Amarrar isto ao código do indicador exigiria lembrar de mexer aqui a cada
 * indicador novo — e ninguém lembra.
 */
export function valorDoIndicador(
  valor: number | null | undefined,
  unidade: string,
): { curto: string; exato: string; unidadeVisivel: string } {
  if (/mil\s*reais/i.test(unidade)) {
    const e = escala(milReaisParaReais(valor));
    return { ...e, unidadeVisivel: "" };
  }
  return { curto: br(valor), exato: br(valor), unidadeVisivel: unidade };
}

/**
 * O PIB do IBGE vem em **Mil Reais**, não em reais.
 *
 * A unidade está no snapshot e é fácil de ignorar — e ignorá-la erra o valor
 * por um fator de mil, em silêncio, num número que ninguém confere de cabeça.
 * Esta função existe para que a conversão tenha um único lugar e um nome.
 */
export function milReaisParaReais(v: number | null | undefined): number | null {
  return v === null || v === undefined ? null : v * 1000;
}

/**
 * Monta a descrição dentro do limite útil, **descartando a cauda em vez de
 * cortá-la**.
 *
 * ~155 caracteres é onde o Google trunca o trecho no resultado de busca. A
 * primeira versão disto cortava no meio da palavra e terminava com reticências
 * — "do Tesouro Nacional e do…" —, o que parece erro e desperdiça o pouco
 * espaço que sobrava.
 *
 * Aqui a frase de procedência é **opcional**: entra se couber inteira, e some
 * se não couber. Ela é a parte com menos valor de diferenciação (é idêntica em
 * todas as páginas) e a que, portanto, deve ceder primeiro.
 *
 * Mora aqui, e não na página, porque a de estado precisa dela pelo mesmo
 * motivo — e enquanto esteve numa só, a outra cortava no meio da palavra.
 */
export function descricaoDe(principal: string | ItensDaDescricao, cauda: string, limite = 155): string {
  const texto = typeof principal === "string"
    ? principal : juntarItens(principal, principal.itens.length);
  const inteira = `${texto} ${cauda}`;
  if (inteira.length <= limite) return inteira;
  if (texto.length <= limite) return texto;
  // Em itens, solta-se o ÚLTIMO item inteiro até caber. Até 01/11/2026 o
  // principal se cortava no espaço, e 2.417 das 5.571 metas terminavam no
  // meio de um item ("…32,4% do gasto em…", ",…").
  if (typeof principal !== "string") {
    for (let n = principal.itens.length - 1; n >= 1; n--) {
      const t = juntarItens(principal, n);
      if (t.length <= limite) return t;
    }
    if (principal.semItens !== undefined && principal.semItens.length <= limite) {
      return principal.semItens;
    }
  }
  // Nem o primeiro item cabe: o corte antigo, no espaço.
  const corte = texto.lastIndexOf(" ", limite - 1);
  return `${texto.slice(0, corte > 0 ? corte : limite - 1)}…`;
}

/** O principal da descrição em itens: `abre` + itens separados por vírgula + ".". */
export type ItensDaDescricao = {
  /** O que vem antes do 1º item, com o espaço: "Arapiraca (AL): ". */
  abre: string;
  itens: readonly string[];
  /** O texto quando nenhum item cabe (uma frase completa sem lista); sem ele, o corte antigo. */
  semItens?: string;
};

function juntarItens(p: ItensDaDescricao, n: number): string {
  if (n === 0 && p.semItens !== undefined) return p.semItens;
  return `${p.abre}${p.itens.slice(0, n).join(", ")}.`;
}

/**
 * "3 dos 497 municípios", "o único município" — a fração por extenso.
 *
 * ## Por que isto existe
 *
 * A concordância singular já mordeu **três vezes** em 04/09/2026, sempre no
 * Distrito Federal, que tem **um** município: "Os 1 municípios", "0 de 0 que
 * entregaram", "1 dos 1 municípios não têm". Cada uma foi remendada onde
 * apareceu, e a seguinte apareceu em outro lugar.
 *
 * Um estado com um município é caso de borda em toda frase que conta
 * municípios — e há exatamente um estado assim. Escrever a regra uma vez custa
 * menos que descobri-la a cada frase nova.
 *
 * @param quantos  o numerador
 * @param total    o denominador
 * @param nome     o substantivo no singular ("município")
 */
export function fracaoDe(
  quantos: number,
  total: number,
  nome = "município",
): string {
  if (total === 1) {
    // Com um só, "1 de 1" é ruído: ou é ele, ou não é.
    return quantos === 1 ? `o único ${nome}` : `nenhum ${nome}`;
  }
  return `${br(quantos)} ${quantos === 1 ? "de" : "dos"} ${br(total)} ${nome}s`;
}

/**
 * `fracaoDe` no começo de frase ou de item de lista. Com número ela já começa
 * certa ("12 dos 184"); com um município só ela devolve "o único município", e
 * até 17/10/2026 a página do Distrito Federal tinha item de lista em minúscula.
 */
export function maiuscula(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** O verbo que acompanha `fracaoDe`: singular quando ela devolve singular. */
export function concorda(
  quantos: number,
  total: number,
  singular: string,
  plural: string,
): string {
  return total === 1 || quantos === 1 ? singular : plural;
}

/**
 * As peças de JSON-LD que descrevem os conjuntos de dados. **Módulo puro.**
 *
 * ## Por que isto merece um módulo, e não uma constante colada em cada página
 *
 * O `schema.org/Dataset` não é enfeite aqui: é o formato que alimenta o
 * **Google Dataset Search**, um índice separado da busca comum, feito para
 * dados de governo e de pesquisa — exatamente o que este site publica. Dos
 * campos recomendados pela documentação do Google, uma auditoria de 03/09/2026
 * encontrou **cinco ausentes e aplicáveis**: `temporalCoverage`,
 * `variableMeasured`, `identifier`, `keywords` e `includedInDataCatalog`.
 *
 * Nenhum deles é obrigatório, e é por isso que passam despercebidos: a página
 * valida sem eles. O que eles decidem é se o conjunto aparece **descrito** num
 * índice de dados ou apenas como mais uma página de texto.
 *
 * ## A cobertura temporal é CALCULADA
 *
 * Escrever "2024" à mão seria repetir o erro que a expansão nacional já cobrou
 * duas vezes hoje: número correto na hora em que foi digitado e falso na coleta
 * seguinte, sem nada acusar.
 */

import type { SnapshotFiscal } from "./fiscal";
import type { SnapshotIdeb } from "./ideb";
import type { Snapshot } from "./dados";

/** O `@id` do catálogo, declarado uma vez na capa e referenciado pelo resto. */
export function idCatalogo(site: string): string {
  return `${site}/#catalogo`;
}

/** O nome do catálogo e do site. Uma constante para não divergirem. */
export const NOME_CATALOGO = "Números Públicos";

/**
 * A licença dos DADOS — que não é a do código.
 *
 * Até 23/09/2026 o site declarava os dados "sob licença AGPL-3.0", no rodapé,
 * na ajuda, na planilha e no `license` de todo `Dataset`. A AGPL é licença de
 * **programa**, e os dados têm dono: o Tesouro publica o SICONFI (gasto com
 * pessoal, funções, receita) sob a **ODbL 1.0**, conferido na API do Tesouro
 * Transparente (`license_id: odc-odbl` em `api-rgf-entes` e `api-rreo-entes`).
 * A ODbL é *share-alike*: a base adaptada que se publica tem de seguir sob
 * ODbL, com atribuição. É o que este site faz com as planilhas, e é o que
 * passa a declarar. IBGE e INEP entram pela regra geral do Decreto 8.777/2016
 * (livre utilização, citando a fonte), compatível com isso; o SIOPS vem sob
 * CC BY-ND 3.0 e é republicado como a fonte o publica. O texto por extenso
 * está na ajuda, em `#licenca`.
 */
export const LICENCA_DADOS = "https://opendatacommons.org/licenses/odbl/1-0/";

/**
 * A licença de uma série de `/brasil/`. O PRODES do INPE vem sob CC BY-SA 4.0
 * (conferido em 16/10/2026 em terrabrasilis.dpi.inpe.br, "Citações e licença
 * de uso"), que também é *share-alike* e não se troca pela ODbL: a série do
 * desmatamento declara a dela. As outras entram na ODbL da base (o Banco
 * Central publica o SGS sob ODbL; IBGE, Ipea e SIM pela regra geral). Até
 * 16/10 as 15 declaravam ODbL.
 */
export const LICENCA_BY_SA = "https://creativecommons.org/licenses/by-sa/4.0/";
export function licencaDaSerie(s: { fonte: string }): string {
  return s.fonte === "INPE" ? LICENCA_BY_SA : LICENCA_DADOS;
}

/** A licença do CÓDIGO do site e do motor de ingestão. */
export const LICENCA_CODIGO = "https://www.gnu.org/licenses/agpl-3.0.html";

/**
 * Referência a um nó declarado em OUTRA página — com identidade própria.
 *
 * ## Por que `@id` sozinho não basta fora da capa
 *
 * O `@id` resolve **dentro do grafo onde o nó está declarado**. Na capa isso é
 * verdade: `DataCatalog`, `WebSite` e `Dataset` moram no mesmo `@graph`. Nas
 * 5.598 páginas de estado e de município, o `includedInDataCatalog` apontava
 * para um nó que **não existe naquela página** — e o Google analisa cada página
 * isoladamente, então via um nó sem `name` e sem `url`.
 *
 * Foi exatamente o que ele reportou em 05/09/2026, no e-mail do Search Console:
 * *"É preciso especificar name ou url (em includedInDataCatalog)"*.
 *
 * ## O que custa e o que compra
 *
 * Repetir `name` e `url` custa ~90 bytes por página e mantém o `@id`, que é o
 * que liga as pontas para quem resolve o grafo entre páginas. Não é duplicação
 * de dado: é uma referência que se explica sozinha, que é o que qualquer
 * consumidor de uma página só precisa.
 *
 * Vale para toda referência entre páginas, não só o catálogo — a página de
 * ajuda tinha o mesmo padrão em `about` e `isPartOf`.
 */
export function referencia(
  id: string, tipo: string, nome: string, url: string,
): { "@id": string; "@type": string; name: string; url: string } {
  return { "@id": id, "@type": tipo, name: nome, url };
}

/** O catálogo, referenciável de qualquer página. */
export function catalogoDe(site: string) {
  return referencia(idCatalogo(site), "DataCatalog", NOME_CATALOGO, `${site}/`);
}

/**
 * O conjunto de dados do site inteiro, referenciável de qualquer página.
 *
 * **Leva `description`, e não por capricho.** Um nó `Dataset` com `name` e sem
 * `description` é "erro crítico" para o Google — mais grave que a referência
 * crua que ele substitui. A auditoria pegou isso no mesmo dia em que a correção
 * foi escrita, reprovando a página de ajuda: dar identidade a uma referência
 * de `Dataset` obriga a completá-la.
 *
 * A descrição é estática e **sem contagem**. A da capa embute "5.571
 * municípios" porque é calculada ali; repeti-la aqui à mão seria o erro que
 * esta base já pagou três vezes — número certo no dia em que foi digitado e
 * falso na coleta seguinte, sem nada acusar.
 */
export function conjuntoDoSite(site: string) {
  return {
    ...referencia(`${site}/#dados`, "Dataset",
                  "Dados abertos dos municípios brasileiros", `${site}/`),
    description:
      "População, PIB, despesa com pessoal, despesa liquidada por função " +
      "orçamentária e IDEB dos municípios brasileiros, a partir das APIs " +
      "públicas do IBGE, do SICONFI/Tesouro Nacional e do INEP.",
  };
}

/** O site, referenciável de qualquer página. */
export function siteDe(site: string) {
  return referencia(`${site}/#site`, "WebSite", NOME_CATALOGO, `${site}/`);
}

/**
 * O intervalo coberto pelos dados, em ISO 8601 (`"2005/2024"`).
 *
 * Sai do próprio dado: a edição mais antiga do IDEB de um lado, o exercício
 * fiscal mais recente do outro. Um período aberto (`"2005/.."`) seria mais
 * bonito e menos verdadeiro — a série tem fim, e ele é conhecido.
 */
export function coberturaTemporal(
  snapshot: Snapshot,
  fiscal: SnapshotFiscal,
  ideb: SnapshotIdeb,
): string {
  const anos: number[] = [fiscal.exercicio];
  // TODOS os exercícios da série, e não só os dois primeiros: a cobertura
  // temporal do conjunto é o intervalo que ele de fato abrange.
  for (const e of fiscal.funcoes?.exercicios ?? []) anos.push(e.exercicio);
  anos.push(...ideb.edicoes);
  for (const i of snapshot.indicadores) {
    const ano = Number(i.periodo);
    if (Number.isFinite(ano)) anos.push(ano);
  }
  const min = Math.min(...anos);
  const max = Math.max(...anos);
  return min === max ? `${min}` : `${min}/${max}`;
}

/** O que os conjuntos medem, nas palavras que uma pessoa usaria. */
export const VARIAVEIS = [
  "População residente (Censo do IBGE)",
  "Produto Interno Bruto municipal a preços correntes",
  "Despesa com pessoal sobre a receita corrente líquida ajustada",
  "Despesa liquidada por função orçamentária",
  "IDEB da rede municipal",
  "Taxa de desemprego e rendimento do trabalho (Censo 2022)",
  "Empresas, pessoal ocupado e salário médio (Cadastro Central de Empresas)",
];

/**
 * O que só a base por município mede: a página do município e a base completa
 * (`municipios.csv` e `.xlsx`) trazem o Novo Caged e as emendas; a de estado,
 * não. Separado de `VARIAVEIS` em 09/10/2026 pelo mesmo motivo de
 * `FONTES_DA_BASE`.
 */
export const VARIAVEIS_DA_BASE = [
  ...VARIAVEIS,
  "Admissões, desligamentos e saldo do emprego com carteira (Novo Caged)",
  "Emendas parlamentares pagas à prefeitura",
];

/**
 * O identificador do município, como `PropertyValue`.
 *
 * O Google recomenda DOI ou identificador compacto; nenhum dos dois existe
 * para um município. O código do IBGE é o identificador real, universal no
 * Brasil, e `PropertyValue` com `propertyID` é a forma de dizer **de qual
 * esquema** ele vem — sem isso seria um número solto.
 */
export function identificadorIbge(codigo: number) {
  return {
    "@type": "PropertyValue",
    propertyID: "https://www.ibge.gov.br/",
    name: "Código IBGE do município",
    value: String(codigo),
  };
}

/** Palavras-chave. Poucas e específicas: lista longa dilui em vez de somar. */
export function palavrasChave(extra: string[] = []): string[] {
  return [
    "dados abertos",
    "municípios",
    "finanças públicas",
    "educação",
    "Brasil",
    ...extra,
  ];
}

/**
 * As fontes de que este site deriva, para `isBasedOn`.
 *
 * ## Por que `CreativeWork` e não `Dataset`
 *
 * Achado em 04/09/2026, pela **inspeção do Search Console** — e não pelo meu
 * validador, que só conferia presença de campo e dava tudo certo.
 *
 * Tipadas como `Dataset`, estas entradas viram **conjuntos de dados próprios
 * na página**, e o Google as valida como tais: *"O campo `description` não foi
 * encontrado — 1 erro crítico"*, uma vez por fonte. A página de Imperatriz
 * declarava três datasets, dois deles stubs inválidos.
 *
 * `Dataset` é subtipo de `CreativeWork`. Citar a fonte como `CreativeWork` diz
 * **"o dado veio daqui"** sem alegar que este site publica aquele conjunto —
 * que é a verdade, e é o que tira os stubs da validação sem inventar
 * `description` para um dataset de terceiro.
 *
 * **A lição:** meu validador afirmava o que eu tinha pensado em conferir. O
 * Search Console afirma o que o Google de fato exige. Quando os dois discordam,
 * quem manda é quem lê.
 */
export const FONTES = [
  {
    "@type": "CreativeWork",
    name: "IBGE — Agregados",
    url: "https://servicodados.ibge.gov.br",
  },
  {
    "@type": "CreativeWork",
    name: "SICONFI — Tesouro Nacional",
    url: "https://apidatalake.tesouro.gov.br",
    license: LICENCA_DADOS,
  },
  {
    "@type": "CreativeWork",
    name: "INEP — IDEB",
    url: "https://www.gov.br/inep/pt-br/areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb",
  },
  {
    // Faltava até 23/09/2026, e as páginas de município mostram a aplicação
    // em saúde desde 09/09. A licença é a que o Portal de Dados Abertos do SUS
    // declara para o conjunto SIOPS.
    "@type": "CreativeWork",
    name: "SIOPS — Ministério da Saúde",
    url: "https://dadosabertos.saude.gov.br/dataset/siops",
    license: "https://creativecommons.org/licenses/by-nd/3.0/",
  },
] as const;

/**
 * As fontes da base por município: as de `FONTES` mais o Ministério do
 * Trabalho (Novo Caged, nas páginas desde 29/09/2026) e a CGU (emendas, desde
 * 09/10/2026), que faltavam até 09/10. Só na página do município e na capa,
 * cujo conjunto é a base completa: a página de estado não mostra nenhum dos
 * dois, e `isBasedOn` diz de onde vem o que o conjunto TEM.
 *
 * Sem `license`: nenhuma das duas páginas declara uma (a da CGU conferida em
 * 09/10/2026; só "Termos de Uso"). Afirmar a licença sem a ler seria inventar
 * metadado, o erro que `FONTES` já evita com o IBGE e o INEP.
 */
export const FONTES_DA_BASE = [
  ...FONTES,
  {
    "@type": "CreativeWork",
    name: "Novo Caged — Ministério do Trabalho e Emprego",
    url: "https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/acoes-e-programas/programas-projetos-acoes-obras-e-atividades/estatisticas-trabalho/novo-caged",
  },
  {
    "@type": "CreativeWork",
    name: "Emendas parlamentares — Portal da Transparência (CGU)",
    url: "https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares",
  },
] as const;

/**
 * O JSON-LD pronto para ir dentro de `<script type="application/ld+json">`.
 *
 * `JSON.stringify` não escapa `<`, e um `</script>` dentro de um nome fecharia
 * a tag e deixaria o resto virar HTML. Nenhum dado de hoje tem `<` (o nome
 * vem do IBGE, da CGU, do INSS), mas o nome de uma emenda ou de uma série nova
 * pode ter, e o escape custa nada. `<` é o mesmo `<` para quem lê o JSON.
 * Antes de 17/10/2026 eram 18 `JSON.stringify` soltos em 10 arquivos.
 */
export function jsonLdHtml(dado: unknown): string {
  return JSON.stringify(dado).replace(/</g, "\\u003c");
}

/**
 * As fontes oficiais de que o site lê, por extenso, para a faixa da capa. Só
 * os nomes: cada página diz a tabela e o endereço de cada número.
 *
 * Fica aqui, ao lado de `FONTES_DA_BASE`, porque até 17/10/2026 a capa tinha a
 * sua própria lista e ela esqueceu a CGU e o SIOPS, que o JSON-LD já citava.
 * O rodapé de toda página também tinha a sua, com o Banco Central, o Ipea e o
 * INPE que a da capa esquecia: as duas usam esta desde então. Um teste cobra
 * que cada fonte de `FONTES_DA_BASE` e de `FONTE_COM_ARTIGO` (as séries de
 * `/brasil/`) apareça aqui. O INSS não está em nenhuma das duas: ele está nas
 * páginas de estado e em `/inss/`. A Receita Federal (SIMEI, os MEI) e o TSE
 * (Eleições 2026) também não, e faltaram aqui até 30/12/2026: o teste os
 * cobra pelo nome.
 */
export const FONTES_DO_SITE =
  "IBGE, Tesouro Nacional (SICONFI), Ministério da Saúde (SIOPS), INEP, " +
  "Ministério do Trabalho (Novo Caged), INSS, Receita Federal (SIMEI), " +
  "Banco Central, Ipea, INPE, Tribunal Superior Eleitoral (TSE) e " +
  "Portal da Transparência (CGU)";

/**
 * A trilha de navegação como `BreadcrumbList`.
 *
 * **Descreve o que a página JÁ MOSTRA**, e essa é a condição para existir: o
 * `<nav aria-label="Você está em">` está nas quatro páginas desde 07/09/2026, e
 * esta marcação apenas o torna legível para o buscador. Marcar trilha que a
 * página não exibe seria inventar sinal — e a auditoria cobra a igualdade entre
 * as duas, nome a nome.
 *
 * O efeito é pequeno e **não será mensurável** com os 4 cliques que o site tem:
 * a linha da URL no resultado vira trilha em vez do endereço cru. Está aqui
 * porque é barato e verdadeiro, não porque move o ponteiro.
 *
 * O `item` vai em TODOS os níveis, inclusive o último. A documentação do Google
 * permite omiti-lo no último; incluí-lo não é ambíguo em lugar nenhum, e um
 * campo a menos por economia é o tipo de decisão que ninguém lembra de revisar.
 */
export function trilha(
  site: string,
  passos: { nome: string; caminho: string }[],
) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: passos.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.nome,
      item: `${site}${p.caminho}`,
    })),
  };
}

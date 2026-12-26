import Link from "next/link";
import type { ReactNode } from "react";
import { comSinal, nomeCompetencia } from "../../../lib/caged";
import { br } from "../../../lib/dados";
import { deEstado, slugUf } from "../../../lib/estado";
import { frasesDaRegiao, type ColunaRegiao } from "../../../lib/regiao";
import Termo from "../../componentes/termo";
import type { Contexto } from "./contexto";

/**
 * Os outros municípios da região imediata (ou do estado).
 * Extraído de `page.tsx` em 15/10/2026 (item 19 da revisão de 11/10/2026).
 *
 * Desde 17/12/2026 (Fase B da espec `numeros-publicos-valor-proprio.md`), com
 * região a seção é uma tabela do município contra os vizinhos e a mediana,
 * mais a posição em frase só de fatos; o parágrafo que explicava a região
 * imediata, igual nas 5.571 páginas, virou uma linha e o glossário
 * (`regiao-imediata`). Sem região, a lista de antes.
 */
export default function SecaoVizinhos({ c }: { c: Contexto }) {
  const { snapshot, m, uf, regiao, pelaRegiao, vizinhos, tabelaRegiao, estilos } = c;
  if (!(vizinhos.length > 0)) return null;
  // `pelaRegiao` já garante `regiao` e `tabelaRegiao`; o `!` é só para o
  // TypeScript, que não propaga o estreitamento por um booleano desestruturado.
  return (
    <section className={estilos.texto} id="outros-municipios">
      <h2>
        {pelaRegiao
          ? `Na região imediata de ${regiao!.nome}`
          : `Outros municípios ${deEstado(m.uf)}`}
      </h2>
      {pelaRegiao ? <TabelaDaRegiao c={c} t={tabelaRegiao!} /> : (
        <ul className={estilos.vizinhos}>
          {vizinhos.map((v) => (
            <li key={v.codigo}>
              {/* Sem pré-busca automática. Medido em 03/09/2026: numa
                  página curta, os doze vizinhos cabem na primeira tela e o
                  Next pré-buscava quatro deles — 186 KB antes de qualquer
                  clique. `prefetch={false}` no App Router não desliga a
                  pré-busca ao passar o mouse; desliga só a especulativa.
                  Quem demonstra intenção continua ganhando o adiantamento. */}
              <Link href={`/municipio/${v.slug}/`} prefetch={false}>
                {v.nome}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p>
        <Link href={`/estado/${slugUf(m.uf)}/`} prefetch={false}>
          Ver os {br(uf?.municipios ?? 0)} municípios {deEstado(m.uf)}
        </Link>{" "}
        ·{" "}
        <Link href="/" prefetch={false}>
          os {br(snapshot.municipios.length)} do país
        </Link>
      </p>
    </section>
  );
}

type Tabela = NonNullable<Contexto["tabelaRegiao"]>;

function TabelaDaRegiao({ c, t }: { c: Contexto; t: Tabela }) {
  const { m, regiao, fiscal, ideb, emendas, caged, anoPib, estilos } = c;
  const total = t.linhas.length;
  const frases = frasesDaRegiao(m.nome, regiao!.nome, total, t.lugar);
  // O cabeçalho diz o período de cada número; o formato é o das outras seções.
  const COLUNAS: Record<ColunaRegiao, { titulo: ReactNode; valor: (v: number) => string }> = {
    populacao: { titulo: "População (Censo 2022)", valor: (v) => br(v, 0) },
    pibPorHabitante: {
      titulo: <>PIB por habitante{anoPib ? ` (${anoPib})` : ""}</>,
      valor: (v) => `R$ ${br(v, 0)}`,
    },
    pessoal: {
      titulo: <>Pessoal, % da <Termo chave="rcl">RCL</Termo> ({fiscal.exercicio})</>,
      valor: (v) => `${br(v, 2)}%`,
    },
    ideb: {
      titulo: `Ideb, anos iniciais (${ideb.edicoes[ideb.edicoes.length - 1]})`,
      valor: (v) => br(v, 1),
    },
    emendasPorHabitante: {
      titulo: `Emendas por habitante (${emendas.anoTipos})`,
      // Pago, mas abaixo de meio centavo por habitante: "R$ 0,00" diria
      // "nenhum pagamento" (a ressalva abaixo), o que seria falso.
      valor: (v) => (v > 0 && v < 0.005 ? "menos de R$ 0,01" : `R$ ${br(v, 2)}`),
    },
    saldoCaged: {
      titulo: `Saldo do Caged, 12 meses até ${nomeCompetencia(caged.competencia)}`,
      valor: (v) => comSinal(v),
    },
  };
  const celula = (col: ColunaRegiao, v: number | null) => (
    <td key={col} className={`${estilos.num} tabular`}>
      {v === null ? "—" : COLUNAS[col].valor(v)}
    </td>
  );
  return (
    <>
      {frases.length > 0 && <p>{frases.join(" ")}</p>}
      <div className={`${estilos.rolagem} rola-x`}>
        <table className={estilos.serie}>
          <caption className={estilos.legenda}>
            Os {br(total)} municípios da região imediata de {regiao!.nome}, do
            mais ao menos populoso, e a mediana da região.
          </caption>
          <thead>
            <tr>
              <th scope="col">Município</th>
              {t.colunas.map((col) => (
                <th key={col} scope="col" className={estilos.num}>{COLUNAS[col].titulo}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.linhas.map((x) => (
              <tr key={x.codigo} aria-current={x.atual ? "true" : undefined}>
                <th scope="row">
                  {x.atual ? <strong>{x.nome}</strong> : (
                    // Sem pré-busca automática: ver a lista, sem região (03/09/2026).
                    <Link href={`/municipio/${x.slug}/`} prefetch={false}>{x.nome}</Link>
                  )}
                </th>
                {t.colunas.map((col) => celula(col, x.indicadores[col]))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Mediana da região</th>
              {t.colunas.map((col) => celula(col, t.mediana[col]))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={estilos.ressalva}>
        Como ler: “—” é valor que a fonte não tem para o município
        {t.colunas.includes("pessoal")
          ? ", ou, no gasto com pessoal, percentual implausível deixado de fora"
          : ""}
        ; não é zero, e fica fora da mediana e da posição.
        {t.colunas.includes("emendasPorHabitante")
          ? " Emendas em R$ 0,00: nenhum pagamento no ano."
          : ""}{" "}
        A posição conta do maior valor para o menor. <Termo chave="regiao-imediata">Região imediata</Termo>:
        IBGE, Regiões Geográficas Imediatas (2017).{" "}
        <Link href="/ajuda/#travessao">Por que aparece “—”?</Link>
      </p>
    </>
  );
}

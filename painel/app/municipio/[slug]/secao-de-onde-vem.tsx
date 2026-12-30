import { br, escala, escalaComSinal, escalaDaTabela, percentualComSinal } from "../../../lib/dados";
import type { ComparacaoReceita, LinhaComparacaoReceita } from "../../../lib/fiscal";
import ComposicaoBarras from "../../componentes/composicao-barras";
import Termo from "../../componentes/termo";
import type { Contexto } from "./contexto";

/**
 * A composição da receita corrente (RREO).
 * Extraído de `page.tsx` em 15/10/2026 (item 19 da revisão de 11/10/2026): o HTML é o mesmo, byte a byte.
 *
 * A pergunta que vem ANTES da de cima, e que o site não respondia.
 * Fica DEPOIS na página de propósito: quem chega aqui veio buscar o
 * gasto, e "de onde vem" é a explicação que faz aquele número mudar de
 * sentido -- o município mediano do país custeia 7% do que gasta.
 */
export default function SecaoDeOndeVem({ c }: { c: Contexto }) {
  const { fiscal, m, receita, receitaComparada: comparada, estilos } = c;
  if (!(receita && receita.total !== null && receita.total > 0)) return null;
  return (
    <section className={estilos.texto} id="de-onde-vem">
      <h2>De onde vem o dinheiro que {m.nome} gasta</h2>
      {/* Declaração incompleta NÃO vira composição. Apiaí/SP estava no ar
          dizendo "79,0% de impostos" com transferência zero -- e nenhum
          município recebe zero, o FPM é constitucional. A soma fechava:
          a régua da fonte compara a declaração consigo mesma. Aqui vale a
          regra do pessoal implausível: mostrar como declarado, dizer por
          que não descreve o município, e não desenhar a fatia. */}
      {receita.plausivel ? (
        <>
        <p>
          No {receita.periodo}º bimestre de {receita.exercicio},{" "}
          {m.nome} arrecadou{" "}
          <strong>{escala(receita.total).curto}</strong> de{" "}
          <Termo chave="receita-corrente">receita corrente</Termo>.
          {" "}
          <strong>{br(((receita.transferida ?? 0) / receita.total) * 100, 1)}%</strong>{" "}
          veio de <strong><Termo chave="transferencias">transferências</Termo></strong> — dinheiro que a União,
          o estado e os fundos repassam
          {receita.tributaria !== null && (
            <>
              , e{" "}
              <strong>{br((receita.tributaria / receita.total) * 100, 1)}%</strong>{" "}
              de <strong>impostos, taxas e contribuição de melhoria</strong>
              {" "}cobrados de quem mora e trabalha no município
            </>
          )}
          . É a outra metade da seção acima: ali está para onde o dinheiro
          vai, aqui de onde ele veio.
        </p>
        <div className={`${estilos.rolagem} rola-x`}>
          <ComposicaoBarras
            fatias={receita.fatias}
            total={receita.total}
            municipio={m.nome}
            legenda="Composição da receita corrente"
            cabecalho="Origem"
            cabecalhoPercentual="% da receita"
            nomeDaCauda={["origem", "origens"]}
          />
        </div>
        {receita.fatias.some((x) => x.valor < 0) && (
          <p className={estilos.ressalva}>
            Com valor negativo entre as origens:{" "}
            {receita.fatias.filter((x) => x.valor < 0).map((x) => x.nome).join(", ")}
            . É o que {m.nome} declarou ao SICONFI no período; o painel não
            o corrige.
          </p>
        )}
        {receita.detalhe.length > 0 && (
          <>
            <h3 className={estilos.subtitulo}>Dentro dessas origens</h3>
            {/* Lista, e não linhas da tabela acima: estes valores estão
                CONTIDOS nas componentes de lá. Numa tabela só, quem somasse
                a coluna encontraria mais dinheiro do que o município
                arrecadou -- e o número continuaria bem formado. */}
            <ul className={estilos.lista}>
              {receita.detalhe.map((d) => (
                <li key={d.nome}>
                  <strong title={escala(d.valor).exato}>
                    {escala(d.valor).curto}
                  </strong>{" "}
                  de {d.nome}
                  {d.dentroDe && <>, dentro de {d.dentroDe}</>}
                  {d.percentual !== null && (
                    <> ({br(d.percentual, 1)}% da receita corrente)</>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        <p className={estilos.ressalva}>
          Como ler: receita <strong>corrente</strong> realizada até o
          bimestre, sem a de capital; os itens de{" "}
          <em>dentro dessas origens</em> já estão nelas e não se somam por
          fora (<a href="/ajuda/#receita">por quê</a>). Fonte:{" "}
          {fiscal.receita?.fonte}.
        </p>
        {comparada && <ReceitaComparada c={c} comparada={comparada} />}
        </>
      ) : (
        <>
          <p>
            No {receita.periodo}º bimestre de {receita.exercicio},{" "}
            {m.nome} declarou{" "}
            <strong>{escala(receita.total).curto}</strong> de receita
            corrente
            {receita.implausivelPor === "transferencia-acima-do-total" ? (
              <>
                {" "}— menos do que os{" "}
                <strong>{escala(receita.transferida).curto}</strong> que
                declarou só em transferências, porque a declaração traz{" "}
                {receita.fatias.filter((x) => x.valor < 0).map((x, i) => (
                  <span key={x.nome}>
                    {i > 0 && " e "}
                    <strong>
                      {x.nome.toLocaleLowerCase("pt-BR")} em{" "}
                      {escalaComSinal(x.valor).curto}
                    </strong>
                  </span>
                ))}
                . Uma origem negativa desse tamanho não descreve de onde vem
                o dinheiro de {m.nome}: descreve um relatório com erro de
                lançamento.
              </>
            ) : (
              <>
                {" "}— <strong>sem nenhuma transferência corrente</strong>.
                Nenhum município brasileiro recebe zero: o Fundo de
                Participação dos Municípios é repasse obrigatório pela
                Constituição (art. 159). Isso não descreve de onde vem o
                dinheiro de {m.nome}: descreve um relatório enviado
                incompleto.
              </>
            )}
          </p>
          <p className={estilos.ressalva}>
            O valor acima é{" "}
            <strong>o que o município enviou ao SICONFI</strong>. Este painel
            não o corrige — corrigir seria inventar um número —, mas também
            não desenha a composição dele como se fosse a receita real. A
            declaração, como foi enviada, está no download desta página.
            Fonte: {fiscal.receita?.fonte}.
          </p>
        </>
      )}
    </section>
  );
}

/** Diferença com sinal: `+` à frente do positivo, o `−` tipográfico do negativo. */
function comSinal(texto: string, v: number | null): string {
  return v !== null && v > 0 && /[1-9]/.test(texto) ? `+${texto}` : texto;
}

/**
 * A receita do ano contra a do anterior, origem por origem (Fase B item 6,
 * espec `numeros-publicos-valor-proprio.md`). A frase nomeia só a maior alta
 * e a maior queda em reais; o resto está na tabela. Sem adjetivo: subir ou
 * cair não é bom nem ruim por si.
 */
function ReceitaComparada({
  c,
  comparada,
}: {
  c: Contexto;
  comparada: ComparacaoReceita;
}) {
  const { m, estilos } = c;
  const { anoAnterior, anoAtual, periodo, total, linhas } = comparada;
  const comDiferenca = linhas.filter(
    (l): l is LinhaComparacaoReceita & { diferenca: number } => l.diferenca !== null,
  );
  // Abaixo de meio centavo a diferença imprime "R$ 0,00": não elege alta nem
  // queda (revisor, 30/12/2026).
  const alta = comDiferenca
    .filter((l) => l.diferenca >= 0.005)
    .sort((a, b) => b.diferenca - a.diferenca)[0];
  const queda = comDiferenca
    .filter((l) => l.diferenca <= -0.005)
    .sort((a, b) => a.diferenca - b.diferenca)[0];
  // Uma origem declarada num ano só não tem diferença, mas pesa no total:
  // "nenhuma caiu" sem a ressalva desmentiria um total em queda.
  const todasNosDoisAnos = comDiferenca.length === linhas.length;
  const tabela = escalaDaTabela(
    [total, ...linhas].flatMap((l) => [l.anterior, l.atual, l.diferenca]),
  );
  const minuscula = (nome: string) => nome.toLocaleLowerCase("pt-BR");
  const variacao = (p: number | null) => (p === null ? "—" : percentualComSinal(p));
  // Na célula, a frase "variação inferior a 0,1%" não cabe: o sinal já está
  // na coluna da diferença.
  const variacaoNaTabela = (p: number | null) => {
    if (p === null) return "—";
    const texto = percentualComSinal(p);
    return texto.startsWith("variação") ? "< 0,1%" : texto;
  };
  // Diferença pequena pode arredondar os dois anos para o mesmo "curto".
  const curtoIgual = escala(total.anterior).curto === escala(total.atual).curto;
  const valorDaFrase = (v: number | null) =>
    curtoIgual ? escala(v).exato : escala(v).curto;
  return (
    <>
      <h3 className={estilos.subtitulo}>
        Receita corrente: {anoAtual} contra {anoAnterior}
      </h3>
      <p>
        Até o {periodo}º bimestre, a receita corrente de {m.nome}{" "}
        {total.diferenca === 0 ? (
          <>
            ficou igual de {anoAnterior} para {anoAtual}:{" "}
            <strong>{escala(total.atual).curto}</strong>
          </>
        ) : (
          <>
            passou de <strong>{valorDaFrase(total.anterior)}</strong> em{" "}
            {anoAnterior} para <strong>{valorDaFrase(total.atual)}</strong> em{" "}
            {anoAtual} ({variacao(total.percentual)}, sem descontar a inflação)
          </>
        )}
        .
        {alta && (
          <>
            {" "}A maior alta em reais foi em {minuscula(alta.nome)} (
            <strong>{comSinal(escalaComSinal(alta.diferenca).curto, alta.diferenca)}</strong>
            ){queda ? ";" : "."}
          </>
        )}
        {queda && (
          <>
            {alta ? " a maior queda, em " : " A maior queda em reais foi em "}
            {minuscula(queda.nome)} (
            <strong>{escalaComSinal(queda.diferenca).curto}</strong>).
          </>
        )}
        {!queda && comDiferenca.length > 0 && (
          todasNosDoisAnos
            ? <> Nenhuma origem caiu.</>
            : <> Entre as origens declaradas nos dois anos, nenhuma caiu.</>
        )}
      </p>
      <div className={`${estilos.rolagem} rola-x`}>
        <table className={estilos.serie}>
          <caption className={estilos.legenda}>
            Receita corrente de {m.nome} por origem, até o {periodo}º bimestre
            de {anoAnterior} e de {anoAtual}, em {tabela.unidade}
          </caption>
          <thead>
            <tr>
              <th scope="col">Origem</th>
              <th scope="col" className={estilos.num}>{anoAnterior}</th>
              <th scope="col" className={estilos.num}>{anoAtual}</th>
              <th scope="col" className={estilos.num}>Diferença</th>
              <th scope="col" className={estilos.num}>Variação</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome}>
                <th scope="row">{l.nome}</th>
                <td className={`${estilos.num} tabular`}>{tabela.numero(l.anterior)}</td>
                <td className={`${estilos.num} tabular`}>{tabela.numero(l.atual)}</td>
                <td className={`${estilos.num} tabular`}>
                  {comSinal(tabela.numero(l.diferenca), l.diferenca)}
                </td>
                <td className={`${estilos.num} tabular`}>{variacaoNaTabela(l.percentual)}</td>
              </tr>
            ))}
          </tbody>
          {/* O total no rodapé, e não como mais uma linha: quem somasse a
              coluna contaria a receita duas vezes (revisor, 30/12/2026). */}
          <tfoot>
            <tr>
              <th scope="row"><strong>Total (receita corrente)</strong></th>
              <td className={`${estilos.num} tabular`}><strong>{tabela.numero(total.anterior)}</strong></td>
              <td className={`${estilos.num} tabular`}><strong>{tabela.numero(total.atual)}</strong></td>
              <td className={`${estilos.num} tabular`}>
                <strong>{comSinal(tabela.numero(total.diferenca), total.diferenca)}</strong>
              </td>
              <td className={`${estilos.num} tabular`}><strong>{variacaoNaTabela(total.percentual)}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={estilos.ressalva}>
        Os dois anos até o mesmo bimestre e em valores da época, sem descontar
        a inflação. Variação em % só quando o ano anterior é positivo; “—”
        onde a origem não aparece na declaração daquele ano.
      </p>
    </>
  );
}

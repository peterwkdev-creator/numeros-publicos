import { escalaComSinal } from "../../lib/dados";
import { ULTIMO_ANO_VIA_BB, type AnoEmendas } from "../../lib/emendas";
import { A, L, M, geometriaEmendasAnos, subiuDepoisDoBB } from "../../lib/emendas-anos";

/**
 * As emendas parlamentares pagas ao município, por ano, em barras, em SVG
 * embutido. Irmão do `CagedAnosSvg` e do `SimeiAnosSvg`: sem biblioteca, sem
 * JavaScript, uma cor só (Fase B item 5, recorte escolhido pelo Peter em
 * 30/12/2026: "total pago por ano").
 *
 * ## O que o gráfico tem de dizer sozinho
 *
 * - **Até 2024, parte do dinheiro não tem município.** Ia ao Banco do Brasil
 *   (a espec das emendas, armadilha 2), e, onde 2025 sobe, o salto é em boa
 *   parte mudança de registro. Uma linha tracejada separa os dois períodos, com a
 *   frase escrita sobre o primeiro: sem ela, a barra de 2025 leria como
 *   "o dinheiro triplicou".
 * - **Ano sem pagamento não é zero.** Fica sem barra e com "—" escrito, como
 *   na tabela; zero é a soma de pagamentos que se anulam.
 * - **O ano corrente é parcial**: a mesma cor, mais clara, com o mês de corte
 *   escrito embaixo.
 * - **Estorno passa com o sinal**: o eixo inclui o zero e a barra negativa
 *   desce dele, como no saldo do Caged.
 * - **Doze números não cabem escritos** a 320 de largura: só o da barra mais
 *   alta; todos estão no `aria-label` e na tabela logo abaixo.
 *
 * As coordenadas vêm de `geometriaEmendasAnos` (`lib/emendas-anos.ts`), onde
 * o teste de unidade as alcança.
 */

export default function EmendasAnosSvg({
  anos,
  anoParcial,
  mesParcial,
  municipio,
}: {
  /** Do mais velho ao mais novo; `reais` null = nenhum pagamento no ano. */
  anos: AnoEmendas[];
  /** O ano corrente, incompleto, ou null. */
  anoParcial: number | null;
  /** O mês de corte do ano parcial, por extenso ("novembro"). */
  mesParcial: string;
  municipio: string;
}) {
  const curto = (v: number) => escalaComSinal(v).curto;
  const g = geometriaEmendasAnos(anos, ULTIMO_ANO_VIA_BB, curto);
  if (g === null) return null;
  const { zero, largura, barras, maior, numero, divisa, trechosDivisa } = g;
  // A mesma decisão e a mesma frase do texto da seção (`secao-emendas.tsx`).
  const subiu = subiuDepoisDoBB(anos, ULTIMO_ANO_VIA_BB);

  const rotulo =
    `Emendas parlamentares pagas à prefeitura e aos fundos municipais de ${municipio}, por ano: ` +
    anos.map((a) =>
      `${a.ano}${a.ano === anoParcial ? ` até ${mesParcial}` : ""}, ` +
      (a.reais === null ? "nenhum pagamento" : escalaComSinal(a.reais).curto),
    ).join("; ") +
    `. Valores da época, sem correção pela inflação.` +
    (divisa !== null
      ? ` Até ${ULTIMO_ANO_VIA_BB}, parte do dinheiro de emendas era paga ao Banco do Brasil, sem o município de destino` +
        (subiu
          ? `: a subida de ${ULTIMO_ANO_VIA_BB + 1} é, em boa parte, mudança no jeito de registrar, e não só mais dinheiro.`
          : `: os anos até ${ULTIMO_ANO_VIA_BB} e os seguintes não se comparam um a um.`)
      : "") +
    ` Os mesmos valores estão na tabela abaixo.`;

  return (
    <svg
      className="grafico-svg"
      viewBox={`0 0 ${L} ${A}`}
      role="img"
      aria-label={rotulo}
      style={{ width: "100%", height: "auto", display: "block" }}
    >
      <text x={M.esq} y={9} fontSize="8" fill="var(--tinta-fraca)">
        pago no ano, em valores da época
      </text>
      {divisa !== null && (
        <>
          {trechosDivisa.map(([y1, y2]) => (
            <line
              key={y1} x1={divisa} x2={divisa} y1={y1} y2={y2}
              stroke="var(--borda-forte)" strokeWidth="1" strokeDasharray="2 2"
            />
          ))}
          <text
            x={divisa - 3} y={20} textAnchor="end"
            fontSize="6.5" fill="var(--tinta-fraca)"
          >
            até {ULTIMO_ANO_VIA_BB}, parte paga ao Banco do Brasil, sem município
          </text>
        </>
      )}
      {anos.map((a, i) => {
        const b = barras[i]!;
        if (b.y === null || a.reais === null) {
          return (
            <text
              key={a.ano} x={b.cx} y={zero - 3} textAnchor="middle"
              fontSize="8" fill="var(--tinta-fraca)"
            >
              —
            </text>
          );
        }
        return (
          <g key={a.ano}>
            {b.altura > 0 && (
              <rect
                x={b.cx - largura / 2} y={b.y}
                width={largura} height={b.altura}
                fill="var(--acento)"
                opacity={a.ano === anoParcial ? 0.5 : undefined}
              />
            )}
            {i === maior && numero !== null && (
              <text
                x={numero.x} y={numero.y} textAnchor={numero.ancora}
                fontSize="8" fill="var(--tinta)"
              >
                {curto(a.reais)}
              </text>
            )}
          </g>
        );
      })}
      {/* Os anos de dois em dois, contados do último (o parcial sempre escrito). */}
      {anos.map((a, i) =>
        (anos.length - 1 - i) % 2 === 0 ? (
          <text
            key={`a${a.ano}`} x={barras[i]!.cx} y={A - M.base + 10}
            textAnchor="middle" fontSize="8"
            fill={a.ano === anoParcial ? "var(--tinta)" : "var(--tinta-fraca)"}
          >
            {a.ano}
          </text>
        ) : null,
      )}
      {anoParcial !== null && anos[anos.length - 1]?.ano === anoParcial && (
        <text
          x={L - M.dir} y={A - M.base + 20} textAnchor="end"
          fontSize="7" fill="var(--tinta-fraca)"
        >
          até {mesParcial}
        </text>
      )}
      <line
        x1={M.esq} x2={L - M.dir} y1={zero} y2={zero}
        stroke="var(--borda-forte)" strokeWidth="1"
      />
    </svg>
  );
}

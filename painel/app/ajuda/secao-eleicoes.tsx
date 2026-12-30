import { CAMINHO, CAMINHO_DADOS, dataDoTurno, TITULO } from "../../lib/eleicoes";
import type { Contexto } from "./contexto";

/**
 * As eleições de 2026: de onde vem o resultado e como ler o percentual.
 * Criada em 30/12/2026 para o "Ler mais" dos verbetes `comparecimento` e
 * `votos-validos`, que caía no próprio verbete. Só o que a página de
 * eleições e a seção do município já afirmam; nenhum número à mão (as datas
 * dos turnos vêm de `lib/eleicoes.ts`).
 */
export default function SecaoEleicoes({ ctx }: { ctx: Contexto }) {
  const { estilos } = ctx;
  return (
    <section className={estilos.bloco} id="eleicoes">
      <h2>Eleições 2026: o resultado do TSE</h2>
      <p>
        A página <a href={CAMINHO}>{TITULO}</a> e a seção de eleições de cada
        município mostram o <strong>resultado oficial do Tribunal Superior
        Eleitoral (TSE)</strong>: presidente no 1º turno ({dataDoTurno("1")}) e
        no 2º ({dataDoTurno("2")}), e governador.
      </p>
      <ul className={estilos.lista}>
        <li>
          <strong>O percentual é o que o TSE publica</strong> para cada
          candidato: os votos dele sobre a soma dos votos de todos os
          candidatos, em duas casas decimais. Brancos e nulos ficam de fora.
          O voto em candidato com registro anulado entra nessa soma, mas ele
          não ganha percentual: aparece como “anulado”, sem barra. Por isso,
          onde há candidato anulado, os percentuais somam menos de 100%.
        </li>
        <li>
          <strong>Comparecimento e abstenção</strong> somam o eleitorado
          inteiro: quem foi votar e quem não foi.
        </li>
        <li>
          <strong>As cores só identificam partidos</strong>: vermelho é o PT
          e azul é o PL em todos os cargos; os outros partidos têm cor própria
          ou cinza. No mapa de deputados,
          “Empate” marca o estado onde os partidos que mais elegeram
          ficaram com o mesmo número de cadeiras.
        </li>
        <li>
          <strong>Município sem código correspondente no TSE</strong>, como o
          instalado depois da eleição, ganha uma nota no lugar do resultado,
          nunca um zero.
        </li>
        <li>
          <strong>Na página do município, os números vêm gravados</strong>
          e, ao abrir, o navegador pede os mesmos arquivos ao TSE; se todos responderem,
          completos, a página troca os números e diz a hora. Se um só falhar,
          nada se troca: fica o resultado gravado, com a data da coleta.
        </li>
      </ul>
      <p>
        Os arquivos estão em <a href={CAMINHO_DADOS}>{TITULO}: todos os dados</a>.
      </p>
    </section>
  );
}

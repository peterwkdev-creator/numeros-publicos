import type { Contexto } from "./contexto";

/**
 * Média, mediana e pontos percentuais.
 * Extraído de `page.tsx` em 16/10/2026 (item 10 da modernização): o HTML é o mesmo, byte a byte.
 */
export default function SecaoMediana({ ctx }: { ctx: Contexto }) {
  const { estilos } = ctx;
  // Os números do exemplo são de brinquedo, escolhidos para a conta ser
  // feita de cabeça; nenhum vem do dado.
  return (
    <section className={estilos.bloco} id="mediana">
      <h2>Média, mediana e pontos percentuais</h2>
      <p>
        A <strong>média</strong> é a soma dividida pela quantidade. A{" "}
        <strong>mediana</strong> é o valor do meio, depois de pôr todos em
        ordem: metade fica abaixo dela, metade acima.
      </p>
      <p>
        Cinco municípios com 20, 30, 40, 45 e 90: a mediana é 40 (o do
        meio) e a média é 45 (225 dividido por 5). Se o último fosse 900 e
        não 90, a média iria a 207, e a mediana continuaria 40. Um valor
        extremo puxa a média; a mediana não se mexe.
      </p>
      <p>
        Por isso, para dizer se um número é alto ou baixo, o site o compara
        com a <strong>mediana dos municípios do mesmo estado</strong>, e não
        com a média: num estado, poucas cidades grandes puxariam a média
        para longe de quase todas as outras.
      </p>
      {/* Desde 01/12/2026 (Fase A de `especs/numeros-publicos-valor-proprio.md`)
          a explicação da posição no estado mora aqui, e a página do
          município traz só a linha curta com o link. */}
      <p id="posicao-no-estado">
        <strong>A posição no estado.</strong> O teto legal responde se o
        gasto com pessoal está dentro da lei. Não responde se o município é
        um caso isolado ou se boa parte do estado está no mesmo lugar — e as
        duas situações pedem leituras opostas do mesmo número. Por isso a
        página o situa entre os municípios do mesmo estado.
      </p>
      <p>
        Entram na comparação apenas os que <strong>entregaram</strong> o
        relatório e cujo percentual está entre 0 e 100%. Quem não entregou
        não tem número — tratá-lo como zero o poria no fim da fila por não
        ter prestado contas, que é o inverso da verdade. E um percentual
        acima de 100% é erro de preenchimento: contado, empurraria todos os
        outros um degrau. Na população e no PIB vale o mesmo: municípios sem
        o valor na fonte <strong>ficam fora da conta</strong>, não no fim
        dela — não saber a população de um município não o torna o menor do
        estado. E a posição <em>situa</em>, não classifica: população e PIB
        não são mérito, e o site não os apresenta como se fossem.
      </p>
      <p>
        <strong>Mediana dos municípios não é a taxa do estado nem a do
        país.</strong> No Censo, o esgoto mostra por quê: metade dos
        municípios do país fica abaixo de um percentual bem menor que a
        parcela dos domicílios brasileiros ligados à rede, porque as cidades
        grandes concentram população e rede. Os dois números estão certos;
        trocá-los de nome não estaria.
      </p>
      <p>
        <strong>Pontos percentuais</strong> são a diferença entre dois
        percentuais. Passar de 20% para 25% é subir 5 pontos percentuais —
        e é também um aumento de 25% sobre o valor de partida. As duas
        frases estão certas, e dizem coisas diferentes; o site usa a
        primeira.
      </p>
    </section>
  );
}

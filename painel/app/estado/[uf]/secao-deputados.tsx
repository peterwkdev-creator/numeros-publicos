import { br } from "../../../lib/dados";
import { CAMINHO, CAMINHO_DADOS, dataDoTurno, geradoCurto } from "../../../lib/eleicoes";
import { comCadeira, nomeEstadual, type Bancada, type Cargos2026 } from "../../../lib/eleicoes-cargos";
import type { Contexto } from "./contexto";

/**
 * Os deputados eleitos em 2026 pelo estado (12/12/2026): as tabelas de cada
 * UF saíram de `/eleicoes-2026/dados/` (54 `<details>`, 42% do HTML daquela
 * página) e vieram para cá, onde a busca pelo estado chega. Mesmo dado
 * (`dados/eleicoes-2026-cargos.json`, do TSE); só as classes que a página do
 * estado já tem, para não somar uma folha de estilo.
 */
function TabelaBancada({ b, cargo, id, de, estilos }: {
  b: Bancada; cargo: string; id: string; de: string; estilos: Contexto["estilos"];
}) {
  const lista = comCadeira(b);
  const eleitos = [...b.eleitos].sort((x, y) => y.votos - x.votos);
  return (
    <>
      <h3 id={id}>{cargo}: {br(b.vagas)} {b.vagas === 1 ? "cadeira" : "cadeiras"}</h3>
      <div className={`${estilos.rolagem} rola-x`}>
        <table className={estilos.lista}>
          <caption className="so-leitor">
            {cargo}, eleição de 2026 {de}: cadeiras e votos por partido.
          </caption>
          <thead>
            <tr>
              <th scope="col">Partido</th>
              <th scope="col" className={estilos.num}>Cadeiras</th>
              <th scope="col" className={estilos.num}>Votos</th>
              <th scope="col" className={estilos.num}>% dos válidos</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.partido}>
                <th scope="row">{p.partido}</th>
                <td className={estilos.num}>{br(p.eleitos)}</td>
                <td className={estilos.num}>{br(p.votos)}</td>
                <td className={estilos.num}>{br(p.pct, 2)}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className={estilos.num}>{br(lista.reduce((s, p) => s + p.eleitos, 0))} de {br(b.vagas)}</td>
              <td className={estilos.num}>{br(b.validos)} válidos</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {eleitos.length > 0 && (
        <details>
          <summary>Os {br(eleitos.length)} eleitos, do mais para o menos votado</summary>
          <ol>
            {eleitos.map((x, i) => (
              // Um nó de texto só, sem os separadores do React.
              <li key={i}>{`${x.nome} (${x.partido}), ${br(x.votos)} votos`}</li>
            ))}
          </ol>
        </details>
      )}
      <p className={estilos.ressalva}>
        Só os partidos que elegeram alguém. Arquivo do TSE gerado em {geradoCurto(b.gerado)}
        {b.final ? "" : " (ainda não final)"}.
      </p>
    </>
  );
}

export default function SecaoDeputados({ c, cargos }: { c: Contexto; cargos: Cargos2026 | null }) {
  const { r, de, estilos } = c;
  const uf = r.uf.sigla.toLowerCase();
  const fed = cargos?.depFederal[uf];
  const est = cargos?.depEstadual[uf];
  if (!fed && !est) return null;
  return (
    <section className={estilos.texto} id="deputados">
      <h2>Deputados eleitos {de} em 2026</h2>
      <p>
        As cadeiras que {r.uf.nome} elegeu em {dataDoTurno("1")}, por
        partido, com os votos de cada um e os eleitos ao abrir. O mapa de cada
        cargo e o país somado estão na <a href={CAMINHO}>página das eleições</a>;
        presidente, governador e senador por estado, nos{" "}
        <a href={CAMINHO_DADOS}>dados das eleições</a>.
      </p>
      {fed && <TabelaBancada estilos={estilos} b={fed} cargo="Deputado federal" id="deputado-federal" de={de} />}
      {est && <TabelaBancada estilos={estilos} b={est} cargo={nomeEstadual(uf, est)} id="deputado-estadual" de={de} />}
    </section>
  );
}

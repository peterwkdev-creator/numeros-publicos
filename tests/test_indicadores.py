"""Indicadores, contra respostas reais do IBGE.

O critério de aceite desta etapa é objetivo e verificável por qualquer um:
**Acari/RN tem 10.597 habitantes no Censo 2022**, e é isso que tem de estar no
banco. Um observatório que erra o número não tem o que discutir sobre desenho.
"""

from __future__ import annotations

import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout, redirect_stderr
from pathlib import Path

from unittest.mock import patch

from numeros_publicos.armazem import Armazem
from numeros_publicos.cli import (
    INDICADORES,
    conferir,
    construir_parser,
    ingerir_indicador,
)
from numeros_publicos.ibge import (
    ErroIBGE,
    Serie,
    url_serie,
    url_serie_regiao,
    Municipio,
    Observacao,
    Resposta,
    _numero,
    metadados_da_serie,
    serie,
)

FIXTURES = Path(__file__).parent / "fixtures"
CENSO_RN = (FIXTURES / "censo2022_pop_rn.json").read_text(encoding="utf-8")
PIB_SE = (FIXTURES / "pib2021_se.json").read_text(encoding="utf-8")
SERGIPE = (FIXTURES / "municipios_se.json").read_text(encoding="utf-8")

ACARI = 2400109   # código IBGE de Acari/RN

#: A resposta de `/agregados/5938/periodos` reduzida ao que o código lê. O
#: fixture do PIB é de 2021, então 2021 é o "mais recente" dos testes.
PERIODOS_PIB = Resposta(200, json.dumps([{"id": "2019"}, {"id": "2020"},
                                         {"id": "2021"}]))
#: O PIB traz também o período anterior que a fonte publica (29/12/2026):
#: o mesmo fixture com o ano trocado faz as vezes de 2020.
PIB_SE_2020 = PIB_SE.replace('"2021"', '"2020"')


def transporte(*respostas):
    pendentes = list(respostas)
    return lambda url: pendentes.pop(0)


class TestValorAusente(unittest.TestCase):
    """O IBGE usa marcadores de texto para "não há número". Guardar `None`
    preserva a distinção entre **zero** e **não sabemos** — confundir os dois é
    como um painel passa a mentir sem ninguém notar."""

    def test_marcadores_viram_none(self):
        for marcador in ("...", "..", "X", "x", "", "   "):
            with self.subTest(marcador=marcador):
                self.assertIsNone(_numero(marcador))

    def test_o_traco_e_o_ZERO_do_ibge_e_nao_ausencia(self):
        """Até 29/09/2026 o `-` virava `None`, e 33 páginas diziam "sem dado
        na fonte" sobre água e esgoto onde o IBGE publica zero. Nos sinais
        convencionais dele, `-` é *"zero não resultante de arredondamento"*."""
        self.assertEqual(_numero("-"), 0.0)
        self.assertEqual(_numero(" - "), 0.0)

    def test_numero_de_verdade_sobrevive(self):
        self.assertEqual(_numero("10597"), 10597.0)
        self.assertEqual(_numero("37967"), 37967.0)

    def test_decimal_com_virgula(self):
        self.assertEqual(_numero("1.234,5".replace(".", "")), 1234.5)

    def test_marcador_desconhecido_nao_derruba_a_ingestao(self):
        # Um marcador novo do IBGE não pode custar a coleta inteira.
        self.assertIsNone(_numero("¤"))


class TestSerie(unittest.TestCase):
    def test_le_a_estrutura_aninhada_e_acha_acari(self):
        obs = list(serie(transporte(Resposta(200, CENSO_RN)),
                         4714, "2022", 93, ufs=[24], dormir=lambda _: None))
        self.assertEqual(len(obs), 167)

        acari = next(o for o in obs if o.municipio == ACARI)
        self.assertEqual(acari.valor, 10597.0)     # o critério de aceite
        self.assertEqual(acari.periodo, "2022")
        self.assertIn("agregados/4714", acari.origem)

    def test_a_origem_fica_em_cada_observacao(self):
        # Procedência é campo, não comentário: sem ela o número não serve.
        obs = list(serie(transporte(Resposta(200, PIB_SE)),
                         5938, "2021", 37, ufs=[28], dormir=lambda _: None))
        self.assertEqual(len(obs), 75)
        self.assertTrue(all("variaveis/37" in o.origem for o in obs))

    def test_uma_requisicao_por_uf_com_pausa_entre_elas(self):
        esperas = []
        obs = list(serie(transporte(Resposta(200, CENSO_RN), Resposta(200, PIB_SE)),
                         4714, "2022", 93, ufs=[24, 28], pausa=2.0,
                         dormir=esperas.append))
        self.assertEqual(len(obs), 167 + 75)
        self.assertEqual(esperas, [2.0])

    def test_resposta_sem_resultados_falha_dizendo_o_que_faltou(self):
        with self.assertRaises(ErroIBGE) as ctx:
            list(serie(transporte(Resposta(200, '[{"id":"93"}]')),
                       4714, "2022", 93, ufs=[24], dormir=lambda _: None))
        self.assertIn("resultados", str(ctx.exception))

    def test_metadados_vem_da_propria_resposta(self):
        nome, unidade = metadados_da_serie(json.loads(CENSO_RN))
        self.assertEqual(nome, "População residente")
        self.assertEqual(unidade, "Pessoas")

        nome, unidade = metadados_da_serie(json.loads(PIB_SE))
        self.assertEqual(unidade, "Mil Reais")


class TestArmazemObservacoes(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.banco = str(Path(self.tmp.name) / "obs.db")
        self.db = Armazem(self.banco)
        self.db.gravar_municipios(
            [Municipio.de_json(b) for b in json.loads(SERGIPE)])
        self.db.registrar_indicador("pib-municipal", "PIB", "Mil Reais",
                                    5938, 37)
        self.obs = list(serie(transporte(Resposta(200, PIB_SE)),
                              5938, "2021", 37, ufs=[28], dormir=lambda _: None))

    def tearDown(self) -> None:
        self.db.fechar()
        self.tmp.cleanup()

    def test_primeira_gravacao_conta_todas_como_novas(self):
        self.assertEqual(self.db.gravar_observacoes("pib-municipal", self.obs),
                         (75, 0))

    def test_regravar_o_mesmo_valor_nao_cria_nada(self):
        self.db.gravar_observacoes("pib-municipal", self.obs)
        self.assertEqual(self.db.gravar_observacoes("pib-municipal", self.obs),
                         (0, 75))

    def test_regravar_um_valor_AUSENTE_tambem_nao_cria_nada(self):
        """O buraco da idempotência, achado em 04/09/2026 na coleta do Censo.

        `INSERT OR IGNORE` depende de colisão de chave primária, e a chave tem
        o **valor** dentro (de propósito: valor revisado entra ao lado do
        antigo). Mas no SQLite **NULL nunca colide com NULL** — então toda
        reingestão de um valor AUSENTE criava mais uma linha, sem limite.

        O teste irmão acima afirmava idempotência e passava há semanas: o
        fixture de PIB não tem uma única ausência. **Teste que só exercita o
        caso que funciona não é cobertura, é conforto.**

        Custou 8 linhas duplicadas em `agua-rede-geral` — e são exatamente os 8
        municípios sem dado, ou seja, o defeito mora nas linhas que dizem "não
        sabemos", que é a distinção que este projeto existe para manter.
        """
        ausentes = [Observacao(o.municipio, o.periodo, None, o.origem)
                    for o in self.obs]
        self.assertEqual(self.db.gravar_observacoes("pib-municipal", ausentes),
                         (75, 0))
        self.assertEqual(self.db.gravar_observacoes("pib-municipal", ausentes),
                         (0, 75))
        linhas = self.db.con.execute(
            "SELECT COUNT(*) FROM observacao WHERE valor IS NULL").fetchone()[0]
        self.assertEqual(linhas, 75, "ausência duplicou ao ser reingerida")

    def test_revisao_do_ibge_entra_ao_lado_e_nao_apaga(self):
        # O IBGE revisa PIB retroativamente. O valor anterior é história, não
        # lixo — e o painel mostra o mais recente sem perder o rastro.
        self.db.gravar_observacoes("pib-municipal", self.obs)
        alvo = self.obs[0]
        revisado = Observacao(alvo.municipio, alvo.periodo,
                              (alvo.valor or 0) + 1000, alvo.origem)
        novas, _ = self.db.gravar_observacoes("pib-municipal", [revisado])

        self.assertEqual(novas, 1)
        linhas = list(self.db.con.execute(
            "SELECT valor FROM observacao WHERE municipio = ? AND indicador = ?",
            (alvo.municipio, "pib-municipal")))
        self.assertEqual(len(linhas), 2)          # as duas convivem

    def test_observacao_de_municipio_desconhecido_e_recusada(self):
        # Melhor falhar que gravar um número sem lugar no mapa.
        orfa = Observacao(9999999, "2021", 1.0, "https://exemplo")
        with self.assertRaises(ValueError) as ctx:
            self.db.gravar_observacoes("pib-municipal", [orfa])
        self.assertIn("desconhecido", str(ctx.exception))

    def test_media_por_uf_ignora_valor_ausente(self):
        # Média sobre valor ausente seria média inventada.
        self.db.gravar_observacoes("pib-municipal", self.obs)
        self.db.gravar_observacoes(
            "pib-municipal",
            [Observacao(2800100, "2099", None, "https://exemplo")])
        linha = self.db.resumo_indicador("pib-municipal")[0]
        self.assertEqual(linha["municipios"], 76)   # linhas gravadas
        self.assertEqual(linha["com_valor"], 75)    # só as que têm número

    def test_resumo_de_um_periodo_nao_soma_o_anterior(self):
        # A ingestão grava o período anterior também (`Serie.anterior`): a
        # tabela do `ingerir-indicador` é do vigente, sem contar os dois.
        self.db.gravar_observacoes("pib-municipal", self.obs)
        self.db.gravar_observacoes("pib-municipal", [
            Observacao(o.municipio, "2023", 1.0, o.origem) for o in self.obs])
        linha = self.db.resumo_indicador("pib-municipal", "2023")[0]
        self.assertEqual(linha["municipios"], 75)
        self.assertEqual(linha["soma"], 75.0)
        self.assertEqual(
            self.db.resumo_indicador("pib-municipal")[0]["municipios"], 150)


class TestIngestaoDeIndicadorPontaAPonta(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.banco = str(Path(self.tmp.name) / "obs.db")
        with Armazem(self.banco) as db:
            db.gravar_municipios(
                [Municipio.de_json(b) for b in json.loads(SERGIPE)])

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _rodar(self, *respostas):
        pendentes = list(respostas)
        self.urls: list[str] = []
        def transporte_(u):
            self.urls.append(u)
            return pendentes.pop(0)
        args = construir_parser().parse_args(
            ["--banco", self.banco, "ingerir-indicador", "pib-municipal",
             "--uf", "28", "--pausa", "0"])
        saida, erros = io.StringIO(), io.StringIO()
        with redirect_stdout(saida), redirect_stderr(erros):
            codigo = ingerir_indicador(args, transporte=transporte_,
                                       dormir=lambda _: None)
        return codigo, saida.getvalue() + erros.getvalue()

    def test_ingestao_completa_e_o_indicador_fica_rotulado_pela_fonte(self):
        # Quatro respostas: os períodos (o PIB é `MAIS_RECENTE`), os
        # metadados, a série do vigente e a do anterior.
        codigo, saida = self._rodar(PERIODOS_PIB, Resposta(200, PIB_SE),
                                    Resposta(200, PIB_SE),
                                    Resposta(200, PIB_SE_2020))
        self.assertEqual(codigo, 0)
        self.assertIn("150 lidas", saida)
        self.assertIn("150 novas", saida)

        with Armazem(self.banco) as db:
            ind = db.indicadores()[0]
            self.assertEqual(ind["unidade"], "Mil Reais")   # veio da resposta
            obs = db.observacoes("pib-municipal", limite=200)
            self.assertEqual(len(obs), 150)
            self.assertEqual({o["periodo"] for o in obs}, {"2020", "2021"})

    def test_o_periodo_pedido_e_o_mais_recente_que_a_fonte_publica(self):
        # A resposta lista 2023 ANTES de 2021 de propósito: a escolha é pelo
        # número, não pela ordem.
        codigo, saida = self._rodar(
            Resposta(200, json.dumps([{"id": "2019"}, {"id": "2023"}, {"id": "2021"}])),
            Resposta(200, PIB_SE), Resposta(200, PIB_SE), Resposta(200, PIB_SE))
        self.assertEqual(codigo, 0)
        self.assertTrue(self.urls[0].endswith("/agregados/5938/periodos"))
        self.assertIn("/periodos/2023/", self.urls[1])
        self.assertIn("/periodos/2023/", self.urls[2])
        # O anterior é o período anterior que a FONTE publica (2021), e não
        # o ano de calendário anterior (2022, que ela não tem).
        self.assertIn("/periodos/2021/", self.urls[3])
        self.assertIn("período 2023, 2021", saida)

    def test_periodo_anunciado_e_ainda_vazio_nao_e_gravado(self):
        # Todo valor ausente: gravar trocaria o número de todas as páginas por
        # travessão, porque o snapshot usa o período mais novo do banco.
        vazio = json.loads(PIB_SE)
        for resultado in vazio[0]["resultados"]:
            for item in resultado["series"]:
                item["serie"] = {k: "..." for k in item["serie"]}
        codigo, saida = self._rodar(PERIODOS_PIB, Resposta(200, PIB_SE),
                                    Resposta(200, json.dumps(vazio)))
        self.assertEqual(codigo, 1)
        self.assertIn("sem nenhum valor", saida)
        with Armazem(self.banco) as db:
            self.assertEqual(db.observacoes("pib-municipal"), [])

    def test_periodo_ANTERIOR_vazio_nao_grava_nem_o_vigente(self):
        # Os dois se conferem antes de gravar: anterior todo ausente daria
        # variação falsa, e o vigente não fica gravado pela metade da coleta.
        vazio = json.loads(PIB_SE_2020)
        for resultado in vazio[0]["resultados"]:
            for item in resultado["series"]:
                item["serie"] = {k: "..." for k in item["serie"]}
        codigo, saida = self._rodar(PERIODOS_PIB, Resposta(200, PIB_SE),
                                    Resposta(200, PIB_SE),
                                    Resposta(200, json.dumps(vazio)))
        self.assertEqual(codigo, 1)
        self.assertIn("período 2020", saida)
        self.assertIn("sem nenhum valor", saida)
        with Armazem(self.banco) as db:
            self.assertEqual(db.observacoes("pib-municipal"), [])

    def test_fonte_com_um_periodo_so_ingere_so_ele(self):
        codigo, saida = self._rodar(
            Resposta(200, json.dumps([{"id": "2021"}])),
            Resposta(200, PIB_SE), Resposta(200, PIB_SE))
        self.assertEqual(codigo, 0)
        self.assertEqual(len(self.urls), 3)
        self.assertIn("75 novas", saida)

    def test_so_a_estimativa_e_o_pib_trazem_o_anterior(self):
        # O 9509 (empresas) também é `MAIS_RECENTE`, mas a página não mostra
        # variação dele: não paga a requisição a mais.
        com = {c for c, s in INDICADORES.items() if s.anterior}
        self.assertEqual(com, {"populacao-estimada", "pib-municipal"})

    def test_rodar_de_novo_e_idempotente(self):
        self._rodar(PERIODOS_PIB, Resposta(200, PIB_SE), Resposta(200, PIB_SE),
                    Resposta(200, PIB_SE_2020))
        codigo, saida = self._rodar(PERIODOS_PIB, Resposta(200, PIB_SE),
                                    Resposta(200, PIB_SE),
                                    Resposta(200, PIB_SE_2020))
        self.assertEqual(codigo, 0)
        self.assertIn("0 novas", saida)
        self.assertIn("150 já conhecidas", saida)

    def test_falha_da_api_registra_a_coleta_e_nao_grava_pela_metade(self):
        codigo, saida = self._rodar(*[Resposta(500, "boom")] * 4)
        self.assertEqual(codigo, 1)
        with Armazem(self.banco) as db:
            self.assertEqual(db.observacoes("pib-municipal"), [])
            self.assertIn("500", db.coletas()[0]["erro"])


if __name__ == "__main__":
    unittest.main()


class TestConferenciaContraAFonte(unittest.TestCase):
    """A prova de integridade: a soma dos municípios tem de bater com o total
    que o próprio IBGE publica no nível da região.

    Verificar um município (Acari = 10.597) prova que o parse está certo.
    **Só a soma prova que a ingestão está completa** — pega município faltando,
    duplicado ou mal somado numa comparação só, contra a própria fonte.
    """

    def test_le_o_total_da_resposta_regional(self):
        from numeros_publicos.ibge import total_da_regiao, url_serie_regiao
        regional = json.dumps([{
            "id": "93", "variavel": "População residente", "unidade": "Pessoas",
            "resultados": [{"series": [{
                "localidade": {"id": "2", "nome": "Nordeste"},
                "serie": {"2022": "54658515"}}]}],
        }])
        self.assertEqual(total_da_regiao(json.loads(regional)), 54658515.0)
        self.assertIn("N2[2]", url_serie_regiao(4714, "2022", 93))

    def test_regional_sem_serie_falha_com_mensagem(self):
        from numeros_publicos.ibge import total_da_regiao
        with self.assertRaises(ErroIBGE):
            total_da_regiao([{"resultados": []}])

    def test_marcador_de_ausente_no_total_regional_vira_none(self):
        from numeros_publicos.ibge import total_da_regiao
        regional = [{"resultados": [{"series": [{"serie": {"2022": "..."}}]}]}]
        self.assertIsNone(total_da_regiao(regional))


class TestFormatoBrasileiro(unittest.TestCase):
    """O primeiro `.replace(",", ".")` produzia `30.663.6` — dois separadores de
    milhar e nenhum decimal. Saiu na primeira execução real."""

    def test_milhar_com_ponto_e_decimal_com_virgula(self):
        from numeros_publicos.cli import br
        self.assertEqual(br(30663.6, 1), "30.663,6")
        self.assertEqual(br(54658515), "54.658.515")
        self.assertEqual(br(10597), "10.597")

    def test_numero_pequeno_sem_separador(self):
        from numeros_publicos.cli import br
        self.assertEqual(br(75), "75")
        self.assertEqual(br(9.5, 1), "9,5")

    def test_ausente_nao_vira_zero(self):
        from numeros_publicos.cli import br
        self.assertEqual(br(None), "—")


class TestToleranciaDaConferencia(unittest.TestCase):
    """Igualdade exata é o teste errado para agregado arredondado.

    A primeira execução real mostrou: o PIB fechou com **diferença de 5 em
    1.243.103.280**. O IBGE publica o PIB municipal em Mil Reais já arredondado
    e calcula o total regional antes de arredondar. Isso é aritmética, não erro
    de ingestão — e a diferença relativa separa os dois casos com folga de
    várias ordens de grandeza.
    """

    def test_a_tolerancia_aceita_o_caso_real_do_pib(self):
        from numeros_publicos.cli import TOLERANCIA_RELATIVA
        diferenca, total = 5, 1_243_103_280
        self.assertLess(diferenca / total, TOLERANCIA_RELATIVA)

    def test_e_recusa_um_municipio_faltando(self):
        # Um município médio do Nordeste tem PIB na casa das centenas de
        # milhares (em mil reais). Some um e a diferença relativa explode.
        from numeros_publicos.cli import TOLERANCIA_RELATIVA
        total = 1_243_103_280
        for pib_de_um_municipio in (100_000, 10_000, 2_000):
            with self.subTest(municipio=pib_de_um_municipio):
                self.assertGreater(pib_de_um_municipio / total,
                                   TOLERANCIA_RELATIVA)

    def test_a_folga_entre_os_dois_casos_e_de_ordens_de_grandeza(self):
        # Não é um limiar apertado que "quase pega" os dois: o menor município
        # plausível ainda é centenas de vezes maior que o arredondamento.
        arredondamento = 5 / 1_243_103_280
        municipio_pequeno = 2_000 / 1_243_103_280
        self.assertGreater(municipio_pequeno / arredondamento, 100)


class TestClassificacao(unittest.TestCase):
    """O quarto campo da `Serie` — o recorte dentro do agregado.

    Entrou em 04/09/2026, para o Censo 2022. Boa parte daqueles agregados
    publica **várias categorias cruzadas na mesma resposta**: em `10061`,
    "Superior completo" convive com "Total" e com os outros três níveis de
    instrução. Sem dizer qual se quer, vêm todas — e somá-las conta a mesma
    população quatro vezes, num número que parece plausível e é falso.
    """

    def test_indicador_sem_classificacao_gera_a_url_de_sempre(self):
        # O campo é opcional, e os três indicadores antigos não podem ganhar
        # parâmetro nenhum por causa dele: a URL vai gravada em `origem`, e
        # mudá-la reescreveria a procedência já publicada de 5.570 municípios.
        self.assertNotIn("classificacao", url_serie(4714, "2022", 93, 16))
        self.assertNotIn("classificacao", url_serie_regiao(4714, "2022", 93))

    def test_a_classificacao_entra_crua_na_url(self):
        u = url_serie(10061, "2022", 2667, 16, "1568[99713]|58[95253]")
        self.assertIn("&classificacao=1568[99713]|58[95253]", u)
        # Crua, não percent-encoded: medido que o IBGE responde igual às duas
        # formas, e `%5B%7C%5D` no campo `origem` não é procedência que alguém
        # consiga conferir abrindo no navegador.
        self.assertNotIn("%5B", u)

    def test_conferir_pede_o_total_regional_COM_o_mesmo_recorte(self):
        """O canário desta frente — e reprova no código anterior.

        `conferir` é a única verificação de completude que o sistema tem: soma
        os municípios e compara com o total que o IBGE publica. Se a soma vier
        de "Superior completo" e o total regional vier de **todos** os níveis
        juntos, o indicador nasce divergindo em centenas de por cento.

        O estrago não é o alarme falso: é o alarme falso **ensinar a ignorar o
        verificador**, e aí ele para de proteger o PIB e a população também.
        """
        vistas = []

        def espiao(url):
            vistas.append(url)
            return Resposta(200, json.dumps([{
                "id": "2667", "variavel": "Pessoas", "unidade": "Pessoas",
                "resultados": [{"series": [{
                    "localidade": {"id": "1", "nome": "Brasil"},
                    "serie": {"2022": "1000"}}]}]}]))

        with tempfile.TemporaryDirectory() as tmp:
            banco = str(Path(tmp) / "conferir.db")
            with Armazem(banco) as db:
                db.registrar_indicador("recorte-de-teste", "Pessoas",
                                       "Pessoas", 10061, 2667)
            args = construir_parser().parse_args(["--banco", banco, "conferir"])
            with patch.dict(INDICADORES,
                            {"recorte-de-teste": Serie(10061, "2022", 2667,
                                                       "1568[99713]")}):
                with redirect_stdout(io.StringIO()):
                    conferir(args, transporte=espiao)

        self.assertEqual(len(vistas), 1, "conferir devia consultar uma vez")
        self.assertIn("classificacao=1568[99713]", vistas[0])

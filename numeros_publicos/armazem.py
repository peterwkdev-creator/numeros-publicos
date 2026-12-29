"""Persistência em SQLite.

Duas regras que valem para todo o esquema:

* **Procedência é coluna, não comentário.** Toda observação guarda quando foi
  coletada e de qual endpoint veio. Número sem origem rastreável não serve num
  observatório -- é o que separa isto de um scraper.
* **Revisão não sobrescreve.** O IBGE revisa PIB retroativamente; uma coleta
  nova com valor diferente vira **outra linha**, não uma sobrescrita silenciosa.
"""

from __future__ import annotations

import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

from .ibge import Municipio, Observacao

ESQUEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS municipio (
    codigo      INTEGER PRIMARY KEY,          -- código IBGE, chave natural
    nome        TEXT    NOT NULL,
    uf_sigla    TEXT    NOT NULL,
    uf_nome     TEXT    NOT NULL,
    regiao      TEXT    NOT NULL,
    visto_em    TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_municipio_uf ON municipio (uf_sigla);

CREATE TABLE IF NOT EXISTS indicador (
    codigo      TEXT PRIMARY KEY,             -- ex.: "populacao-censo-2022"
    nome        TEXT NOT NULL,
    unidade     TEXT NOT NULL,
    agregado    INTEGER NOT NULL,             -- o agregado do IBGE
    variavel    INTEGER NOT NULL,
    descricao   TEXT
);

-- A chave inclui `coletado_em` de propósito: quando o IBGE revisa um valor, a
-- coleta nova entra ao lado da antiga em vez de apagá-la. O histórico da FONTE
-- é tão informativo quanto o histórico do dado.
CREATE TABLE IF NOT EXISTS observacao (
    municipio    INTEGER NOT NULL REFERENCES municipio(codigo),
    indicador    TEXT    NOT NULL REFERENCES indicador(codigo),
    periodo      TEXT    NOT NULL,
    valor        REAL,
    coletado_em  TEXT    NOT NULL,
    origem       TEXT    NOT NULL,            -- o endpoint exato
    PRIMARY KEY (municipio, indicador, periodo, valor)
);
CREATE INDEX IF NOT EXISTS idx_observacao_ind ON observacao (indicador, periodo);

-- O buraco da idempotência, achado em 04/09/2026 coletando o Censo 2022.
--
-- `INSERT OR IGNORE` depende de colisão da chave primária, e a chave tem o
-- `valor` dentro -- de propósito, para que um número revisado pelo IBGE entre
-- ao lado do antigo. Mas no SQLite **NULL nunca colide com NULL**: toda
-- reingestão de um valor AUSENTE criava mais uma linha, sem limite. E o
-- defeito mora justamente nas linhas que dizem "não sabemos", que é a
-- distinção que este projeto existe para manter.
--
-- O índice parcial resolve sem desfazer o desenho: **no máximo uma linha de
-- ausência** por município/indicador/período, e quantas linhas de valor forem
-- precisas para o histórico da fonte.
--
-- A limpeza vem ANTES do índice, e não é opcional: criar índice único sobre
-- dado já duplicado falha, e quem já coletou tem as duplicatas no disco. Fica
-- no esquema (que roda a cada abertura) em vez de num passo à parte, porque
-- migração que depende de alguém lembrar é migração que um dia não acontece.
-- Em banco limpo apaga zero linhas.
DELETE FROM observacao WHERE valor IS NULL AND rowid NOT IN (
    SELECT MIN(rowid) FROM observacao WHERE valor IS NULL
     GROUP BY municipio, indicador, periodo
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_observacao_ausente
    ON observacao (municipio, indicador, periodo) WHERE valor IS NULL;

CREATE TABLE IF NOT EXISTS coleta (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    rodou_em    TEXT    NOT NULL,
    alvo        TEXT    NOT NULL,             -- "municipios", ou o indicador
    lidos       INTEGER NOT NULL,
    novos       INTEGER NOT NULL,
    inalterados INTEGER NOT NULL,
    erro        TEXT
);
"""


def agora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class Armazem:
    def __init__(self, caminho: str | Path = "observatorio.db") -> None:
        self.caminho = str(caminho)
        self.con = sqlite3.connect(self.caminho)
        self.con.row_factory = sqlite3.Row
        self.con.executescript(ESQUEMA)
        self.con.commit()

    def __enter__(self) -> "Armazem":
        return self

    def __exit__(self, *_) -> None:
        self.fechar()

    def fechar(self) -> None:
        self.con.close()

    # ------------------------------------------------------------------ municípios

    def gravar_municipios(self, municipios: Iterable[Municipio]) -> tuple[int, int]:
        """Grava e devolve `(novos, inalterados)`.

        Idempotente por construção: a chave é o código IBGE. Rodar de novo
        atualiza nome e UF (município **muda de nome**, e isso é dado, não
        erro) sem criar linha nova.
        """
        visto = agora()
        novos = inalterados = 0
        with closing(self.con.cursor()) as cur:
            for m in municipios:
                atual = cur.execute(
                    "SELECT nome, uf_sigla FROM municipio WHERE codigo = ?",
                    (m.codigo,),
                ).fetchone()
                if atual is None:
                    cur.execute(
                        "INSERT INTO municipio (codigo, nome, uf_sigla, uf_nome,"
                        " regiao, visto_em) VALUES (?, ?, ?, ?, ?, ?)",
                        (m.codigo, m.nome, m.uf_sigla, m.uf_nome, m.regiao, visto),
                    )
                    novos += 1
                else:
                    if atual["nome"] != m.nome or atual["uf_sigla"] != m.uf_sigla:
                        cur.execute(
                            "UPDATE municipio SET nome = ?, uf_sigla = ?,"
                            " uf_nome = ?, regiao = ?, visto_em = ?"
                            " WHERE codigo = ?",
                            (m.nome, m.uf_sigla, m.uf_nome, m.regiao, visto,
                             m.codigo),
                        )
                    inalterados += 1
        self.con.commit()
        return novos, inalterados

    def municipios(self, uf: str | None = None) -> list[sqlite3.Row]:
        sql = "SELECT * FROM municipio"
        args: list = []
        if uf:
            sql += " WHERE uf_sigla = ?"
            args.append(uf.upper())
        sql += " ORDER BY uf_sigla, nome"
        return list(self.con.execute(sql, args))

    def contagem_por_uf(self) -> dict[str, int]:
        return {
            l["uf_sigla"]: l["quantos"]
            for l in self.con.execute(
                "SELECT uf_sigla, COUNT(*) AS quantos FROM municipio"
                " GROUP BY uf_sigla ORDER BY uf_sigla"
            )
        }

    # ------------------------------------------------------------------ indicadores

    def registrar_indicador(self, codigo: str, nome: str, unidade: str,
                            agregado: int, variavel: int,
                            descricao: str | None = None) -> None:
        """Idempotente: mesmo código, mesma linha. Nome e unidade vêm da própria
        resposta do IBGE, não digitados à mão — assim não divergem da fonte."""
        self.con.execute(
            "INSERT INTO indicador (codigo, nome, unidade, agregado, variavel,"
            " descricao) VALUES (?, ?, ?, ?, ?, ?)"
            " ON CONFLICT(codigo) DO UPDATE SET nome = excluded.nome,"
            " unidade = excluded.unidade, agregado = excluded.agregado,"
            " variavel = excluded.variavel, descricao = excluded.descricao",
            (codigo, nome, unidade, agregado, variavel, descricao),
        )
        self.con.commit()

    def indicadores(self) -> list[sqlite3.Row]:
        return list(self.con.execute("SELECT * FROM indicador ORDER BY codigo"))

    def gravar_observacoes(self, indicador: str,
                           observacoes: Iterable[Observacao]) -> tuple[int, int]:
        """Grava e devolve `(novas, inalteradas)`.

        A chave inclui o **valor**: um número revisado pelo IBGE entra ao lado do
        anterior, com `coletado_em` próprio, em vez de apagá-lo. Reingerir o
        mesmo valor não cria nada — é o que torna a operação idempotente.

        **A ausência precisa de um índice à parte para isso valer.** `INSERT OR
        IGNORE` depende de colisão de chave, e NULL não colide com NULL: sem o
        `idx_observacao_ausente`, reingerir um valor ausente duplicava a linha
        toda vez. Ver o comentário no `ESQUEMA`.

        Município desconhecido é **recusado**, não gravado: a chave estrangeira
        existe para que uma observação órfã não vire um número sem lugar no mapa.
        """
        visto = agora()
        novas = inalteradas = 0
        with closing(self.con.cursor()) as cur:
            conhecidos = {l["codigo"] for l in
                          cur.execute("SELECT codigo FROM municipio")}
            for o in observacoes:
                if o.municipio not in conhecidos:
                    raise ValueError(
                        f"observação de município desconhecido ({o.municipio}); "
                        "rodar `ingerir-municipios` antes")
                cur.execute(
                    "INSERT OR IGNORE INTO observacao (municipio, indicador,"
                    " periodo, valor, coletado_em, origem)"
                    " VALUES (?, ?, ?, ?, ?, ?)",
                    (o.municipio, indicador, o.periodo, o.valor, visto, o.origem),
                )
                if cur.rowcount:
                    novas += 1
                else:
                    inalteradas += 1
        self.con.commit()
        return novas, inalteradas

    def observacoes(self, indicador: str, uf: str | None = None,
                    limite: int = 50) -> list[sqlite3.Row]:
        """A observação MAIS RECENTE de cada município para o indicador."""
        sql = """
            SELECT m.nome, m.uf_sigla, o.periodo, o.valor, o.coletado_em, o.origem
              FROM observacao o
              JOIN municipio m ON m.codigo = o.municipio
             WHERE o.indicador = ?
               AND o.coletado_em = (SELECT MAX(o2.coletado_em) FROM observacao o2
                                     WHERE o2.municipio = o.municipio
                                       AND o2.indicador = o.indicador
                                       AND o2.periodo = o.periodo)
        """
        args: list = [indicador]
        if uf:
            sql += " AND m.uf_sigla = ?"
            args.append(uf.upper())
        sql += " ORDER BY o.valor IS NULL, o.valor DESC LIMIT ?"
        args.append(limite)
        return list(self.con.execute(sql, args))

    def resumo_indicador(self, indicador: str,
                         periodo: str | None = None) -> list[sqlite3.Row]:
        """Por UF: quantos municípios, soma e média. `NULL` não entra na conta —
        média sobre valor ausente seria média inventada.

        Com `periodo`, só ele: a ingestão grava também o período anterior
        (`Serie.anterior`), e somar os dois dobraria a contagem da tabela.
        `municipios` conta LINHAS: uma revisão do IBGE no mesmo período soma
        mais uma (só a impressão do `ingerir-indicador`; nada publicado)."""
        sql = ("SELECT m.uf_sigla, COUNT(*) AS municipios,"
               "       COUNT(o.valor) AS com_valor,"
               "       SUM(o.valor) AS soma, AVG(o.valor) AS media"
               "  FROM observacao o JOIN municipio m ON m.codigo = o.municipio"
               " WHERE o.indicador = ?")
        args: list = [indicador]
        if periodo is not None:
            sql += " AND o.periodo = ?"
            args.append(periodo)
        sql += " GROUP BY m.uf_sigla ORDER BY m.uf_sigla"
        return list(self.con.execute(sql, args))

    def periodo_vigente(self, indicador: str) -> str | None:
        """O período MAIS NOVO gravado para o indicador, comparado como
        número (`"2026"` > `"2024"`), ou `None` se não há observação.

        É o período que o site publica e o que o `conferir` confere: os dois
        têm de olhar o mesmo, senão a conferência aprova um número e o site
        mostra outro.
        """
        linha = self.con.execute(
            "SELECT periodo FROM observacao WHERE indicador = ?"
            " ORDER BY CAST(periodo AS INTEGER) DESC, periodo DESC LIMIT 1",
            (indicador,)).fetchone()
        return linha["periodo"] if linha else None

    def periodo_anterior(self, indicador: str,
                         vigente: str | None) -> str | None:
        """O período gravado logo ANTES do vigente, pela mesma comparação
        numérica, ou `None` se o indicador tem um período só.

        É a outra ponta da variação que o cartão mostra (PIB 2022 → 2023,
        estimativa 2025 → 2026, Fase B item 3 de 29/12/2026). Não é "o ano
        anterior": é o período anterior que o IBGE publicou, e a ingestão o
        traz (`Serie.anterior`) para o checkout limpo do CI tê-lo também.

        A mesma consulta está em `periodo_antes`, no `.claude/conferir-numeros.py`
        da raiz (de propósito, sem importar daqui): mudou aqui, muda lá.
        """
        if vigente is None:
            return None
        linha = self.con.execute(
            "SELECT periodo FROM observacao WHERE indicador = ?"
            "   AND CAST(periodo AS INTEGER) < CAST(? AS INTEGER)"
            " ORDER BY CAST(periodo AS INTEGER) DESC, periodo DESC LIMIT 1",
            (indicador, vigente)).fetchone()
        return linha["periodo"] if linha else None

    def valores_vigentes(self, indicador: str,
                         periodo: str | None) -> dict[int, float | None]:
        """`município → valor` de um período, da coleta mais recente de cada um.

        É a leitura que o site publica: uma revisão do IBGE convive no banco
        com o valor anterior, e só a última vale. Mora aqui para que o
        `snapshot` e o `conferir` das médias leiam o MESMO número.
        """
        return {l["municipio"]: l["valor"] for l in self.con.execute(
            "SELECT o.municipio, o.valor FROM observacao o"
            " WHERE o.indicador = ? AND o.periodo = ?"
            "   AND o.coletado_em = (SELECT MAX(o2.coletado_em)"
            "                          FROM observacao o2"
            "                         WHERE o2.municipio = o.municipio"
            "                           AND o2.indicador = o.indicador"
            "                           AND o2.periodo = o.periodo)",
            (indicador, periodo))}

    # ------------------------------------------------------------------ snapshot

    def snapshot(self, nao_somaveis: frozenset[str] = frozenset(),
                 com_anterior: frozenset[str] = frozenset()) -> dict:
        """O estado atual, no formato que o painel consome.

        **Formato compacto de propósito**: municípios como lista de listas, e não
        lista de objetos. São 1.794 linhas × 3 indicadores — repetir o nome de
        cada campo em cada linha triplicaria o arquivo que o visitante baixa,
        sem acrescentar informação nenhuma.

        Cada indicador carrega `origem` e o período: **o painel não pode exibir
        um número sem poder dizer de onde ele veio.**

        `nao_somaveis` são os indicadores que são MÉDIA (salário médio, renda
        média): saem com `totalRegiao` e os totais por UF em `None`. Quem sabe
        quais são é o registro, em `cli.py`, e é ele que passa a lista.
        """
        # ## Um período por indicador, e TUDO dele sai desse período
        #
        # Até 24/09/2026 cada indicador tinha um período só no banco, e três
        # consultas daqui dependiam disso sem dizer: o valor de cada município
        # vinha da coleta mais recente **de qualquer período**, e os totais
        # por UF somavam **todas** as observações. No dia em que a estimativa
        # de 2026 entrasse ao lado da de 2024, a coluna misturaria anos (quem
        # faltasse em 2026 ficaria com o de 2024, calado) e o total de cada
        # estado dobraria. O período vigente é o MAIS NOVO, comparado como
        # número; dentro dele, a coleta mais recente de cada município (uma
        # revisão do IBGE convive com o valor anterior, e só a última vale).
        valores: dict[int, dict[str, float | None]] = {}
        indicadores = []
        for ind in self.indicadores():
            codigo = ind["codigo"]
            periodo = self.periodo_vigente(codigo)
            # Uma consulta por indicador, com pivô em Python: 5.571 municípios
            # em consultas separadas seria N+1 sobre um banco que cabe na memória.
            soma = 0.0
            algum = False
            for municipio, valor in self.valores_vigentes(codigo, periodo).items():
                valores.setdefault(municipio, {})[codigo] = valor
                if valor is not None:
                    soma += valor
                    algum = True
            # Média não se soma: a soma de 5.570 salários médios é um número
            # bem formado e sem sentido, e o total da UF logo abaixo seria
            # outro. `None` é o que a página já entende como "não há total".
            if codigo in nao_somaveis:
                algum = False
            procedencia = self.con.execute(
                "SELECT origem, MAX(coletado_em) AS coletado_em"
                "  FROM observacao WHERE indicador = ? AND periodo = ?",
                (codigo, periodo)).fetchone()
            indicadores.append({
                "codigo": codigo,
                "nome": ind["nome"],
                "unidade": ind["unidade"],
                "agregado": ind["agregado"],
                "variavel": ind["variavel"],
                "periodo": periodo,
                "origem": procedencia["origem"] if procedencia else None,
                "coletadoEm": procedencia["coletado_em"] if procedencia else None,
                "totalRegiao": soma if algum else None,
            })

        codigos = [i["codigo"] for i in indicadores]

        # ## O período anterior, para a variação do cartão (29/12/2026)
        #
        # Fora de `colunas` de propósito: quem lê `colunas` (a capa, o
        # Explorar, os totais da UF) continua vendo um período por
        # indicador, e o anterior nunca entra num total nem numa ordenação.
        # Sai só o indicador que tem dois períodos no banco; o valor de cada
        # município vem da coleta mais recente DAQUELE período, como o
        # vigente. Chave pelo código do IBGE em texto (JSON não tem chave
        # inteira); quem falta no período anterior fica fora, e a página não
        # mostra variação para ele.
        # `com_anterior` é o registro (`Serie.anterior`): só o que a ingestão
        # traz também num checkout limpo. Um período velho que o banco local
        # guarde por acaso de outro indicador sairia aqui e sumiria na
        # próxima publicação do CI (a trava a recusaria). Vazio = nenhum: o
        # padrão não publica nada que o CI não refaça.
        anteriores = {}
        for ind in indicadores:
            if ind["codigo"] not in com_anterior:
                continue
            periodo = self.periodo_anterior(ind["codigo"], ind["periodo"])
            if periodo is None:
                continue
            procedencia = self.con.execute(
                "SELECT origem, MAX(coletado_em) AS coletado_em"
                "  FROM observacao WHERE indicador = ? AND periodo = ?",
                (ind["codigo"], periodo)).fetchone()
            anteriores[ind["codigo"]] = {
                "periodo": periodo,
                "origem": procedencia["origem"],
                "coletadoEm": procedencia["coletado_em"],
                "valores": {str(m): v for m, v in sorted(
                    self.valores_vigentes(ind["codigo"], periodo).items())
                    if v is not None},
            }

        todos = self.municipios()
        municipios = [
            [m["codigo"], m["nome"], m["uf_sigla"],
             *[valores.get(m["codigo"], {}).get(c) for c in codigos]]
            for m in todos
        ]

        ufs = {}
        for m in todos:
            # `regiao` entra no snapshot desde a expansão nacional: com 27
            # UFs numa lista plana, o leitor procura "Ceará" varrendo a tabela
            # inteira. Agrupada por região, ele vai direto — e o dado já estava
            # no banco, só não chegava ao painel.
            ufs.setdefault(m["uf_sigla"], {"sigla": m["uf_sigla"],
                                           "nome": m["uf_nome"],
                                           "regiao": m["regiao"],
                                           "municipios": 0})
            ufs[m["uf_sigla"]]["municipios"] += 1
        # O total da UF sai dos MESMOS valores que as linhas mostram -- um por
        # município, do período vigente --, e não de um SUM sobre a tabela, que
        # contaria duas vezes o município com dois períodos ou uma revisão.
        # `None` quando nenhum município da UF tem valor: soma de ausências não
        # é zero.
        for sigla, uf in ufs.items():
            daqui = [m["codigo"] for m in todos if m["uf_sigla"] == sigla]
            uf["totais"] = {}
            for c in codigos:
                if c in nao_somaveis:
                    uf["totais"][c] = None
                    continue
                presentes = [v for v in (valores.get(cod, {}).get(c) for cod in daqui)
                             if v is not None]
                uf["totais"][c] = sum(presentes) if presentes else None

        return {
            "geradoEm": agora(),
            "fonte": "IBGE — APIs públicas de Localidades e Agregados",
            "colunas": ["codigo", "nome", "uf", *codigos],
            "indicadores": indicadores,
            "ufs": sorted(ufs.values(), key=lambda u: u["sigla"]),
            "municipios": municipios,
            "anteriores": anteriores,
        }

    # ------------------------------------------------------------------ coletas

    def anotar_coleta(self, alvo: str, lidos: int, novos: int,
                      inalterados: int, erro: str | None = None) -> None:
        """Uma linha por execução -- inclusive as que falharam.

        É o que permite perceber a ingestão degradando **antes** de alguém
        notar pelo painel: uma UF que some, um agregado que muda de código.
        """
        self.con.execute(
            "INSERT INTO coleta (rodou_em, alvo, lidos, novos, inalterados, erro)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (agora(), alvo, lidos, novos, inalterados, erro),
        )
        self.con.commit()

    def coletas(self, limite: int = 20) -> list[sqlite3.Row]:
        return list(self.con.execute(
            "SELECT * FROM coleta ORDER BY id DESC LIMIT ?", (limite,)))

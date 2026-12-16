import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { explicar, analisarTexto, fmt } from "../src/explicador.ts";
import { PLANO_DEMO, relatorioDemo, resumoTexto } from "../src/demo.ts";
import { graficoSVG } from "../src/grafico.ts";

test("demo é idêntica ao exemplo e determinística", () => {
  assert.equal(PLANO_DEMO, readFileSync(new URL("../exemplo/plano.txt", import.meta.url), "utf8"));
  assert.equal(resumoTexto(relatorioDemo()), resumoTexto(relatorioDemo()));
  assert.equal(graficoSVG(), graficoSVG());
});

test("parser de texto monta a árvore com relações, índice e tempos", () => {
  const { raiz, planejamento, execucao } = analisarTexto(PLANO_DEMO);
  assert.equal(raiz.tipo, "Sort");
  assert.equal(planejamento, 0.42);
  assert.equal(execucao, 431.02);
  const join = raiz.filhos[0];
  assert.equal(join.tipo, "Hash Join");
  assert.equal(join.filhos[0].tipo, "Seq Scan");
  assert.equal(join.filhos[0].relacao, "pedidos");
  assert.equal(join.filhos[0].detalhes["Filter"], "(status = 'pago'::text)");
  const indice = join.filhos[1].filhos[0];
  assert.equal(indice.tipo, "Index Scan");
  assert.equal(indice.indice, "clientes_pkey");
  assert.equal(indice.relacao, "clientes");
});

test("demo: gargalo, veredito e alertas esperados", () => {
  const r = relatorioDemo();
  assert.equal(r.totalNos, 5);
  assert.equal(r.custoTotal, 19961.13);
  assert.equal(r.gargalo, "Seq Scan em pedidos");
  assert.match(r.veredito, /alerta\(s\) grave\(s\)/);
  const titulos = r.alertas.map((a) => a.titulo);
  assert.ok(titulos.includes("leitura da tabela inteira em tabela grande"));
  assert.ok(titulos.includes("ordenação vazou para o disco"));
  assert.ok(titulos.includes("estimativa muito errada"));
  assert.ok(titulos.includes("filtro descarta mais do que entrega"));
  // tradução em ordem de execução: folhas primeiro, Sort por último
  assert.equal(r.passos[0].no, "Seq Scan em pedidos");
  assert.equal(r.passos[r.passos.length - 1].no, "Sort");
  assert.match(r.passos[0].traducao, /lê a tabela pedidos inteira/);
});

test("JSON (FORMAT JSON) produz o mesmo relatório essencial", () => {
  const json = readFileSync(new URL("../exemplo/plano.json", import.meta.url), "utf8");
  const r = explicar(json);
  assert.equal(r.formato, "json");
  assert.equal(r.totalNos, 5);
  assert.equal(r.gargalo, "Seq Scan em pedidos");
  assert.equal(r.tempoExecucaoMs, 431.02);
  assert.ok(r.alertas.some((a) => a.titulo === "ordenação vazou para o disco"));
});

test("plano saudável com índice não gera alerta", () => {
  const r = explicar(
    "Index Scan using idx_email on clientes  (cost=0.29..8.31 rows=1 width=64) (actual time=0.021..0.023 rows=1 loops=1)\n" +
    "  Index Cond: (email = 'a@b.com'::text)\nPlanning Time: 0.1 ms\nExecution Time: 0.05 ms",
  );
  assert.equal(r.alertas.length, 0);
  assert.match(r.veredito, /saudável/);
  assert.match(r.passos[0].traducao, /procura direto no índice idx_email/);
});

test("nested loop, aggregate e limit são traduzidos", () => {
  const r = explicar([
    "Limit  (cost=10.00..10.05 rows=5 width=8)",
    "  ->  HashAggregate  (cost=10.00..10.04 rows=5 width=8)",
    "        Group Key: cidade",
    "        ->  Nested Loop  (cost=0.00..9.00 rows=100 width=8)",
    "              ->  Seq Scan on lojas  (cost=0.00..4.00 rows=10 width=8)",
    "              ->  Index Scan using idx_loja on vendas  (cost=0.29..0.50 rows=10 width=8)",
  ].join("\n"));
  assert.equal(r.totalNos, 5);
  const texto = r.passos.map((p) => p.traducao).join(" ");
  assert.match(texto, /laço dentro de laço/);
  assert.match(texto, /agrupa as linhas numa tabela hash por cidade/);
  assert.match(texto, /corta o resultado nas primeiras 5 linhas/);
});

test("plano inválido ou vazio lança erro claro", () => {
  assert.throws(() => explicar("   "), /plano vazio/);
  assert.throws(() => explicar("SELECT * FROM pedidos"), /nenhum nó/);
  assert.throws(() => explicar('{"foo": 1}'), /Node Type/);
});

test("fmt formata em pt-BR sem ICU", () => {
  assert.equal(fmt(48210), "48.210");
  assert.equal(fmt(19961.13, 2), "19.961,13");
  assert.equal(fmt(0.5, 1), "0,5");
});

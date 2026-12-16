import { explicar, fmt, type Relatorio } from "./explicador.ts";

// Idêntico a exemplo/plano.txt (conferido em teste). Data de referência fixa: 2026-12-16.
export const PLANO_DEMO = `Sort  (cost=19840.60..19961.13 rows=1250 width=64) (actual time=412.305..430.118 rows=48210 loops=1)
  Sort Key: p.criado_em DESC
  Sort Method: external merge  Disk: 8192kB
  ->  Hash Join  (cost=17480.25..19790.10 rows=1250 width=64) (actual time=96.120..388.540 rows=48210 loops=1)
        Hash Cond: (p.cliente_id = c.id)
        ->  Seq Scan on pedidos p  (cost=0.00..15230.00 rows=48210 width=48) (actual time=0.041..210.775 rows=48210 loops=1)
              Filter: (status = 'pago'::text)
              Rows Removed by Filter: 92140
        ->  Hash  (cost=210.00..210.00 rows=8000 width=24) (actual time=18.204..18.205 rows=8000 loops=1)
              Buckets: 16384  Batches: 1  Memory Usage: 512kB
              ->  Index Scan using clientes_pkey on clientes c  (cost=0.29..210.00 rows=8000 width=24) (actual time=0.018..9.640 rows=8000 loops=1)
Planning Time: 0.420 ms
Execution Time: 431.020 ms
`;

export function relatorioDemo(): Relatorio {
  return explicar(PLANO_DEMO);
}

const SINAL = { alto: "[ALTO] ", medio: "[MÉDIO]", info: "[info] " } as const;

export function resumoTexto(r: Relatorio): string {
  const linhas = [
    `Veredito: ${r.veredito}.`,
    `Custo total estimado: ${fmt(r.custoTotal, 2)} · ${r.totalNos} nós · linhas: estimadas ${fmt(r.linhasEstimadas)}` +
      (r.linhasReais !== undefined ? `, reais ${fmt(r.linhasReais)}` : "") +
      (r.tempoExecucaoMs !== undefined ? ` · execução ${fmt(r.tempoExecucaoMs, 2)} ms` : ""),
    "",
    "Tradução simultânea (ordem em que o banco trabalha):",
  ];
  for (const p of r.passos) {
    linhas.push(`  ${p.ordem}. ${p.no} — ${p.traducao} [custo próprio ${fmt(p.custoProprio, 2)} · ${fmt(p.participacao, 1)}%]`);
  }
  linhas.push("", `Notas do intérprete (${r.alertas.length} alerta(s)):`);
  if (r.alertas.length === 0) linhas.push("  nenhum alerta — plano saudável.");
  for (const a of r.alertas) {
    linhas.push(`  ${SINAL[a.nivel]} ${a.titulo} (${a.no})`);
    linhas.push(`         ${a.detalhe}`);
    linhas.push(`         → ${a.sugestao}`);
  }
  return linhas.join("\n") + "\n";
}

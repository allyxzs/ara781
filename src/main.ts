import { readFileSync } from "node:fs";
import { explicar } from "./explicador.ts";
import { relatorioDemo, resumoTexto } from "./demo.ts";
import { graficoSVG } from "./grafico.ts";
import { servir, PORTA } from "./servidor.ts";

export const VERSAO = "1.0.0";

const USO = `ARA 781 — Query Explainer (cabine de interpretação simultânea)
Planos de consulta traduzidos para humanos. Nada sai da máquina.

Uso:
  ara781 demo                       tradução determinística do plano de exemplo
  ara781 explicar <plano.txt>       EXPLAIN / EXPLAIN ANALYZE em texto
  ara781 explicar <plano.json>      EXPLAIN (FORMAT JSON)
  ara781 explicar <arquivo> --json  relatório em JSON
  ara781 grafico                    SVG do custo por nó da demo (stdout)
  ara781 serve                      cabine web em http://127.0.0.1:${PORTA}
  ara781 --version | --help
`;

const [comando, ...resto] = process.argv.slice(2);
switch (comando) {
  case undefined:
  case "--help":
  case "-h":
    process.stdout.write(USO);
    break;
  case "--version":
  case "-v":
    console.log("ara781", VERSAO);
    break;
  case "demo":
    process.stdout.write(resumoTexto(relatorioDemo()));
    break;
  case "grafico":
    process.stdout.write(graficoSVG());
    break;
  case "serve":
    servir();
    break;
  case "explicar": {
    const arquivo = resto.find((a) => !a.startsWith("--"));
    if (!arquivo) { console.error("informe o arquivo com o plano (texto ou JSON)"); process.exit(1); }
    try {
      const rel = explicar(readFileSync(arquivo, "utf8"));
      if (resto.includes("--json")) console.log(JSON.stringify(rel, null, 2));
      else process.stdout.write(resumoTexto(rel));
    } catch (e) {
      console.error("não consegui interpretar:", e instanceof Error ? e.message : e);
      process.exit(1);
    }
    break;
  }
  default:
    console.error("comando desconhecido:", comando);
    process.stdout.write(USO);
    process.exit(1);
}

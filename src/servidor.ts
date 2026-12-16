import { createServer, type Server } from "node:http";
import { explicar } from "./explicador.ts";
import { relatorioDemo } from "./demo.ts";
import { paginaHTML } from "./pagina.ts";

export const PORTA = 7810;

function json(res: import("node:http").ServerResponse, valor: unknown, status = 200): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(valor, null, 2));
}

export function criarServidor(): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(paginaHTML());
    } else if (url.pathname === "/api/health") {
      json(res, { ok: true, agente: "ara781", versao: "1.0.0", porta: PORTA });
    } else if (url.pathname === "/api/demo") {
      json(res, relatorioDemo());
    } else if (url.pathname === "/api/explicar" && req.method === "POST") {
      let corpo = "";
      req.on("data", (c) => { corpo += c; if (corpo.length > 2_000_000) req.destroy(); });
      req.on("end", () => {
        try {
          const { plano } = JSON.parse(corpo) as { plano: string };
          json(res, explicar(String(plano ?? "")));
        } catch (e) {
          json(res, { erro: e instanceof Error ? e.message : 'JSON inválido: {"plano": "..."}' }, 400);
        }
      });
    } else {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("não encontrado");
    }
  });
}

export function servir(): void {
  criarServidor().listen(PORTA, "127.0.0.1", () =>
    console.log(`ARA 781 Query Explainer em http://127.0.0.1:${PORTA} (só localhost)`));
}

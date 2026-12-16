import { test } from "node:test";
import assert from "node:assert/strict";
import { criarServidor } from "../src/servidor.ts";
import { PLANO_DEMO } from "../src/demo.ts";

test("health, demo, explicar e página da cabine", async () => {
  const srv = criarServidor();
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
  const porta = (srv.address() as { port: number }).port;
  try {
    const health = await (await fetch(`http://127.0.0.1:${porta}/api/health`)).json() as any;
    assert.deepEqual(
      { ok: health.ok, agente: health.agente, porta: health.porta },
      { ok: true, agente: "ara781", porta: 7810 },
    );
    const demo = await (await fetch(`http://127.0.0.1:${porta}/api/demo`)).json() as any;
    assert.equal(demo.totalNos, 5);
    assert.equal(demo.gargalo, "Seq Scan em pedidos");
    const explicado = await (await fetch(`http://127.0.0.1:${porta}/api/explicar`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plano: PLANO_DEMO }),
    })).json() as any;
    assert.ok(explicado.alertas.length >= 4);
    const invalido = await fetch(`http://127.0.0.1:${porta}/api/explicar`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plano: "nada aqui" }),
    });
    assert.equal(invalido.status, 400);
    const pagina = await (await fetch(`http://127.0.0.1:${porta}/`)).text();
    assert.match(pagina, /CABINE 781/);
    assert.match(pagina, /Query Explainer/);
    assert.match(pagina, /NOTAS DO INTÉRPRETE/);
  } finally {
    srv.close();
  }
});

import { PLANO_DEMO } from "./demo.ts";

// Cabine de interpretação simultânea: vidro, fones, microfone, placas de
// idioma e a legenda traduzindo o plano. Layout/material próprios.
export function paginaHTML(): string {
  const planoEscapado = PLANO_DEMO.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 781 — Query Explainer · cabine de interpretação</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; font-family: Georgia, "Times New Roman", serif;
         background:#141a18; color:#f3ead8; }
  header { display:flex; align-items:center; gap:18px; padding:16px 26px 10px; }
  .placa { background:#1f7a5c; color:#fff; font-family:ui-monospace,monospace;
           font-weight:bold; letter-spacing:2px; padding:8px 14px; border:3px solid #d8cfae;
           box-shadow:3px 3px 0 #000; }
  .placa small { display:block; letter-spacing:4px; font-size:10px; font-weight:normal; }
  h1 { font-size:26px; margin:0; font-weight:normal; }
  h1 em { color:#e8b34b; }
  .onair { margin-left:auto; font-family:ui-monospace,monospace; font-weight:bold;
           letter-spacing:3px; color:#5a2018; background:#2a1512; border:2px solid #5a2018;
           padding:8px 16px; border-radius:6px; transition:all .3s; }
  .onair.ligado { color:#fff; background:#c0392b; border-color:#ff8a75;
                  box-shadow:0 0 22px #c0392baa; }
  main { display:grid; grid-template-columns: 1fr 300px 1.15fr; gap:0;
         margin:8px 22px; border:6px solid #4a3826; background:#202825;
         box-shadow: inset 0 0 0 2px #6d543a, 8px 8px 0 #00000055; }
  section { padding:16px 18px; min-width:0; }
  .rotulo { font-family:ui-monospace,monospace; font-size:11px; letter-spacing:3px;
            color:#a8bfb6; margin-bottom:10px; }
  .rotulo b { background:#d8cfae; color:#222; padding:2px 8px; letter-spacing:1px; }
  /* vidro da cabine */
  .cabine { border-left:3px solid #7fa3a8; border-right:3px solid #7fa3a8;
            background:
              repeating-linear-gradient(115deg, #ffffff10 0 26px, transparent 26px 90px),
              #26332f;
            text-align:center; }
  .cabine svg { max-width:100%; height:auto; }
  .mesa { background:#4a3826; border-top:4px solid #6d543a; margin:6px -18px -16px;
          padding:12px 14px 16px; }
  .canais { display:flex; gap:8px; justify-content:center; margin-bottom:12px; }
  .canais button { font-family:ui-monospace,monospace; font-size:12px; cursor:pointer;
    background:#1d2422; color:#a8bfb6; border:2px solid #6d543a; border-radius:50%;
    width:52px; height:52px; }
  .canais button.ativo { background:#e8b34b; color:#222; border-color:#d8cfae; font-weight:bold; }
  .volume { font-family:ui-monospace,monospace; font-size:11px; letter-spacing:2px; color:#d8cfae; }
  .volume input { width:150px; accent-color:#e8b34b; vertical-align:middle; }
  textarea { width:100%; height:340px; resize:vertical; background:#101613; color:#bfe3c8;
    border:2px inset #3d4a45; padding:12px; font-family:ui-monospace,monospace;
    font-size:12px; line-height:1.5; }
  .acoes { display:flex; gap:10px; margin-top:12px; }
  .acoes button { font-family:ui-monospace,monospace; cursor:pointer; padding:11px 18px;
    border:2px solid #d8cfae; box-shadow:3px 3px 0 #000; font-weight:bold; }
  #interpretar { background:#c0392b; color:#fff; flex:1; }
  #demo { background:#1f7a5c; color:#fff; }
  .acoes button:active { transform:translate(2px,2px); box-shadow:1px 1px 0 #000; }
  /* legenda + bloco de notas do intérprete */
  .legenda { background:#0d0f0e; border:2px solid #3d4a45; padding:14px 16px;
             min-height:190px; font-size:16px; line-height:1.55; }
  .legenda .passo { margin:0 0 12px; opacity:0; transform:translateY(4px);
                    transition:opacity .35s, transform .35s; }
  .legenda .passo.visivel { opacity:1; transform:none; }
  .legenda .no { font-family:ui-monospace,monospace; color:#e8b34b; font-size:.82em; }
  .legenda .custo { font-family:ui-monospace,monospace; color:#7fa3a8; font-size:.78em; }
  .veredito { font-style:italic; color:#f3ead8; border-bottom:1px dashed #3d4a45;
              padding-bottom:10px; margin-bottom:12px; }
  .notas { margin-top:16px; background:#f6efdb; color:#33302a; padding:14px 18px 10px;
           background-image: repeating-linear-gradient(#f6efdb 0 27px, #c9d4e8 27px 28px);
           line-height:28px; box-shadow:4px 4px 0 #00000066; transform:rotate(-.4deg); }
  .notas h2 { font-size:15px; margin:0; font-family:ui-monospace,monospace; letter-spacing:2px; }
  .notas p { margin:0; font-size:14.5px; }
  .notas .alto { color:#b3261e; font-weight:bold; }
  .notas .medio { color:#9a5b00; font-weight:bold; }
  footer { padding:10px 26px 22px; font-family:ui-monospace,monospace; font-size:12px; color:#8fa8a0; }
  @media (max-width: 980px) { main { grid-template-columns:1fr; }
    .cabine { border:none; border-top:3px solid #7fa3a8; border-bottom:3px solid #7fa3a8; } }
</style>
</head>
<body>
<header>
  <div class="placa">CABINE 781<small>INTERPRETAÇÃO</small></div>
  <h1>Query Explainer — o plano do banco, <em>traduzido ao vivo</em></h1>
  <div class="onair" id="onair">● NO AR</div>
</header>
<main>
  <section>
    <div class="rotulo">ORADOR · <b>SQL / EXPLAIN</b></div>
    <textarea id="plano" spellcheck="false">${planoEscapado}</textarea>
    <div class="acoes">
      <button id="interpretar">🎙 Interpretar agora</button>
      <button id="demo">Plano de exemplo</button>
    </div>
  </section>

  <section class="cabine">
    <div class="rotulo">INTÉRPRETE · <b>PT-BR</b></div>
    <svg viewBox="0 0 260 250" role="img" aria-label="intérprete de fones falando ao microfone">
      <ellipse cx="130" cy="118" rx="52" ry="58" fill="#e8c39a"/>
      <path d="M78 108 a52 58 0 0 1 104 0 l0 -14 a52 44 0 0 0 -104 0 z" fill="#4a3826"/>
      <circle cx="110" cy="116" r="5" fill="#222"/><circle cx="150" cy="116" r="5" fill="#222"/>
      <path d="M114 148 q16 12 32 0" stroke="#8a5a3a" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M70 118 a60 66 0 0 1 120 0" stroke="#222" stroke-width="11" fill="none"/>
      <rect x="52" y="106" width="30" height="52" rx="13" fill="#222"/>
      <rect x="178" y="106" width="30" height="52" rx="13" fill="#222"/>
      <rect x="58" y="114" width="18" height="36" rx="8" fill="#c0392b"/>
      <rect x="184" y="114" width="18" height="36" rx="8" fill="#c0392b"/>
      <path d="M196 152 q6 44 -34 52" stroke="#222" stroke-width="6" fill="none"/>
      <circle cx="158" cy="206" r="10" fill="#222"/>
      <path d="M62 250 q10 -52 68 -52 q58 0 68 52 z" fill="#1f7a5c"/>
      <rect x="112" y="222" width="36" height="16" fill="#d8cfae"/>
      <text x="130" y="234" text-anchor="middle" font-family="monospace" font-size="10" fill="#222">781</text>
    </svg>
    <div class="mesa">
      <div class="canais" id="canais">
        <button data-canal="traducao" title="só a tradução">CH 1</button>
        <button data-canal="tudo" class="ativo" title="tradução e notas">CH 2</button>
        <button data-canal="notas" title="só as notas">CH 3</button>
      </div>
      <label class="volume">VOLUME DA LEGENDA
        <input type="range" id="volume" min="13" max="22" value="16">
      </label>
    </div>
  </section>

  <section>
    <div class="rotulo">PLATEIA OUVE · <b>PORTUGUÊS CLARO</b></div>
    <div class="legenda" id="legenda">
      <p class="veredito">A cabine está pronta. Cole um EXPLAIN (texto ou JSON) e aperte “Interpretar agora”.</p>
    </div>
    <div class="notas" id="notas">
      <h2>✎ NOTAS DO INTÉRPRETE</h2>
      <p>seq scan? estimativa errada? sort em disco? — anoto aqui.</p>
    </div>
  </section>
</main>
<footer>ARA 781 · só em 127.0.0.1:7810 · seu plano não sai desta máquina · API: GET /api/health · GET /api/demo · POST /api/explicar {"plano":"…"}</footer>
<script>
const $ = (id) => document.getElementById(id);
let canal = "tudo";
document.querySelectorAll("#canais button").forEach((b) => b.onclick = () => {
  document.querySelectorAll("#canais button").forEach((x) => x.classList.remove("ativo"));
  b.classList.add("ativo"); canal = b.dataset.canal; aplicarCanal();
});
$("volume").oninput = (e) => $("legenda").style.fontSize = e.target.value + "px";
function aplicarCanal() {
  $("legenda").style.display = canal === "notas" ? "none" : "";
  $("notas").style.display = canal === "traducao" ? "none" : "";
}
const esc = (s) => s.replace(/&/g,"&amp;").replace(/</g,"&lt;");
async function interpretar() {
  $("onair").classList.add("ligado");
  const resp = await fetch("/api/explicar", { method:"POST",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({ plano: $("plano").value }) });
  const r = await resp.json();
  if (!resp.ok) {
    $("legenda").innerHTML = '<p class="veredito">Não entendi o orador: ' + esc(r.erro || "plano inválido") + "</p>";
    $("onair").classList.remove("ligado"); return;
  }
  $("legenda").innerHTML = '<p class="veredito">' + esc(r.veredito) + ".</p>" +
    r.passos.map((p) => '<p class="passo"><span class="no">' + p.ordem + ". " + esc(p.no) +
      '</span> — ' + esc(p.traducao) + ' <span class="custo">[custo ' +
      p.custoProprio.toLocaleString("pt-BR") + " · " + p.participacao + "%]</span></p>").join("");
  document.querySelectorAll(".legenda .passo").forEach((el, i) =>
    setTimeout(() => el.classList.add("visivel"), 220 * i));
  $("notas").innerHTML = "<h2>✎ NOTAS DO INTÉRPRETE (" + r.alertas.length + ")</h2>" +
    (r.alertas.length ? r.alertas.map((a) =>
      '<p><span class="' + a.nivel + '">' + (a.nivel === "alto" ? "⚠ grave" : "• atenção") +
      "</span> <b>" + esc(a.titulo) + "</b> (" + esc(a.no) + ")<br>" + esc(a.detalhe) +
      "<br>→ " + esc(a.sugestao) + "</p>").join("")
      : "<p>nenhum alerta — plano saudável, pode aplaudir.</p>");
  aplicarCanal();
  setTimeout(() => $("onair").classList.remove("ligado"), 220 * r.passos.length + 600);
}
const planoExemplo = $("plano").value;
$("interpretar").onclick = interpretar;
$("demo").onclick = () => { $("plano").value = planoExemplo; interpretar(); };
interpretar();
</script>
</body>
</html>
`;
}

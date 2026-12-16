import { relatorioDemo } from "./demo.ts";
import { fmt } from "./explicador.ts";

// Gráfico determinístico: custo próprio de cada nó da demo, como os
// medidores de nível da mesa de som da cabine.
export function graficoSVG(): string {
  const r = relatorioDemo();
  const passos = [...r.passos].sort((a, b) => b.custoProprio - a.custoProprio);
  const max = Math.max(...passos.map((p) => p.custoProprio), 1);
  const cores = ["#c0392b", "#d97706", "#1f7a5c", "#2563eb", "#6d4c2f", "#555f6b"];
  const altura = 120 + passos.length * 44;
  const partes = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${altura}" viewBox="0 0 760 ${altura}">`,
    `<rect width="760" height="${altura}" fill="#1d2422"/>`,
    `<rect x="14" y="14" width="732" height="${altura - 28}" fill="none" stroke="#8fa8a0" stroke-width="2"/>`,
    `<text x="36" y="50" font-family="monospace" font-size="19" fill="#f3ead8">ARA 781 — custo próprio por nó (demo)</text>`,
    `<text x="36" y="74" font-family="monospace" font-size="13" fill="#a8bfb6">custo total ${fmt(r.custoTotal, 2)} · gargalo: ${r.gargalo} · ${r.alertas.length} alertas</text>`,
  ];
  passos.forEach((p, i) => {
    const y = 100 + i * 44;
    const largura = Math.max(3, Math.round((p.custoProprio / max) * 360));
    partes.push(`<text x="36" y="${y + 16}" font-family="monospace" font-size="13" fill="#f3ead8">${p.no}</text>`);
    partes.push(`<rect x="300" y="${y}" width="360" height="20" fill="#2c3835"/>`);
    partes.push(`<rect x="300" y="${y}" width="${largura}" height="20" fill="${cores[i % cores.length]}"/>`);
    partes.push(`<text x="672" y="${y + 16}" font-family="monospace" font-size="13" fill="#f3ead8">${fmt(p.participacao, 1)}%</text>`);
  });
  partes.push("</svg>", "");
  return partes.join("\n");
}

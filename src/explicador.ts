// ARA 781 — Query Explainer: interpreta planos EXPLAIN (texto ou JSON,
// formato PostgreSQL) e traduz cada nó para português claro, com alertas
// de seq scan em tabela grande, estimativa errada, sort em disco etc.
// Só biblioteca padrão, zero dependências, nada sai da máquina.

export interface No {
  tipo: string;
  relacao?: string;
  indice?: string;
  custoInicial: number;
  custoTotal: number;
  linhasEstimadas: number;
  linhasReais?: number;
  tempoRealMs?: number;
  loops?: number;
  detalhes: Record<string, string>;
  filhos: No[];
}

export interface Alerta {
  nivel: "alto" | "medio" | "info";
  no: string;
  titulo: string;
  detalhe: string;
  sugestao: string;
}

export interface Passo {
  ordem: number;
  no: string;
  traducao: string;
  custoProprio: number;
  participacao: number; // % do custo total da raiz
}

export interface Relatorio {
  formato: "texto" | "json";
  custoTotal: number;
  linhasEstimadas: number;
  linhasReais?: number;
  tempoPlanejamentoMs?: number;
  tempoExecucaoMs?: number;
  totalNos: number;
  gargalo: string;
  veredito: string;
  passos: Passo[];
  alertas: Alerta[];
  arvore: No;
}

/** Formata número no padrão pt-BR (1.234,56) sem depender de ICU. */
export function fmt(n: number, casas = 0): string {
  const [inteiro, decimal] = Math.abs(n).toFixed(casas).split(".");
  const agrupado = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (n < 0 ? "-" : "") + agrupado + (decimal ? "," + decimal : "");
}

function rotulo(no: No): string {
  return no.relacao ? `${no.tipo} em ${no.relacao}` : no.tipo;
}

/** Custo do próprio nó: total menos o que os filhos já cobram. */
export function custoProprio(no: No): number {
  const filhos = no.filhos.reduce((s, f) => s + f.custoTotal, 0);
  return Math.max(0, Math.round((no.custoTotal - filhos) * 100) / 100);
}

function achatar(no: No, saida: No[] = []): No[] {
  saida.push(no);
  for (const f of no.filhos) achatar(f, saida);
  return saida;
}

// ---------------------------------------------------------------- parser texto

const RE_NO = /\(cost=([\d.]+)\.\.([\d.]+) rows=(\d+) width=(\d+)\)(?:\s+\(actual time=([\d.]+)\.\.([\d.]+) rows=(\d+) loops=(\d+)\))?/;
const RE_TEMPO = /^(Planning|Execution) Time:\s*([\d.]+)\s*ms/;

export function analisarTexto(texto: string): { raiz: No; planejamento?: number; execucao?: number } {
  let raiz: No | undefined;
  let planejamento: number | undefined;
  let execucao: number | undefined;
  const pilha: { indent: number; no: No }[] = [];
  let ultimo: No | undefined;

  for (const linhaBruta of texto.split(/\r?\n/)) {
    const linha = linhaBruta.replace(/\s+$/, "");
    if (!linha.trim()) continue;
    const tempo = linha.trim().match(RE_TEMPO);
    if (tempo) {
      if (tempo[1] === "Planning") planejamento = Number(tempo[2]);
      else execucao = Number(tempo[2]);
      continue;
    }
    const m = linha.match(RE_NO);
    if (m) {
      const indent = linha.length - linha.trimStart().length;
      const cabeca = linha.slice(0, m.index).replace(/->/g, "").trim();
      const rel = cabeca.match(/\bon\s+([A-Za-z_][\w.]*)/);
      const idx = cabeca.match(/\busing\s+(\S+)/);
      const tipo = cabeca
        .replace(/\s+using\s+\S+/, "")
        // "Seq Scan on pedidos p" → tipo "Seq Scan", relação "pedidos" (alias fora)
        .replace(/\s+on\s+[A-Za-z_][\w.]*(?:\s+[A-Za-z_]\w*)?\s*$/, "")
        .trim();
      const no: No = {
        tipo,
        relacao: rel?.[1],
        indice: idx?.[1],
        custoInicial: Number(m[1]),
        custoTotal: Number(m[2]),
        linhasEstimadas: Number(m[3]),
        linhasReais: m[7] !== undefined ? Number(m[7]) : undefined,
        tempoRealMs: m[6] !== undefined ? Number(m[6]) : undefined,
        loops: m[8] !== undefined ? Number(m[8]) : undefined,
        detalhes: {},
        filhos: [],
      };
      while (pilha.length && pilha[pilha.length - 1].indent >= indent) pilha.pop();
      if (pilha.length) pilha[pilha.length - 1].no.filhos.push(no);
      else if (!raiz) raiz = no;
      else throw new Error("plano com mais de uma raiz — cole um único EXPLAIN");
      pilha.push({ indent, no });
      ultimo = no;
      continue;
    }
    // linha de detalhe: "Filter: ...", "Sort Key: ...", "Rows Removed by Filter: 123"
    const det = linha.trim().match(/^([A-Z][A-Za-z ]+(?:by [A-Za-z ]+)?):\s*(.+)$/);
    if (det && ultimo && !/^(QUERY PLAN|Planning|Execution)/.test(det[1])) {
      ultimo.detalhes[det[1].trim()] = det[2].trim();
    }
  }
  if (!raiz) throw new Error("nenhum nó de plano encontrado — cole a saída de EXPLAIN ou EXPLAIN ANALYZE");
  return { raiz, planejamento, execucao };
}

// ----------------------------------------------------------------- parser JSON

interface NoJSON {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  "Startup Cost"?: number;
  "Total Cost"?: number;
  "Plan Rows"?: number;
  "Actual Rows"?: number;
  "Actual Total Time"?: number;
  "Actual Loops"?: number;
  Filter?: string;
  "Index Cond"?: string;
  "Hash Cond"?: string;
  "Merge Cond"?: string;
  "Join Filter"?: string;
  "Sort Key"?: string[];
  "Sort Method"?: string;
  "Group Key"?: string[];
  "Rows Removed by Filter"?: number;
  Plans?: NoJSON[];
  [k: string]: unknown;
}

function converterJSON(j: NoJSON): No {
  const detalhes: Record<string, string> = {};
  if (j.Filter) detalhes["Filter"] = String(j.Filter);
  if (j["Index Cond"]) detalhes["Index Cond"] = String(j["Index Cond"]);
  if (j["Hash Cond"]) detalhes["Hash Cond"] = String(j["Hash Cond"]);
  if (j["Merge Cond"]) detalhes["Merge Cond"] = String(j["Merge Cond"]);
  if (j["Join Filter"]) detalhes["Join Filter"] = String(j["Join Filter"]);
  if (j["Sort Key"]) detalhes["Sort Key"] = j["Sort Key"].join(", ");
  if (j["Sort Method"]) detalhes["Sort Method"] = String(j["Sort Method"]);
  if (j["Group Key"]) detalhes["Group Key"] = j["Group Key"].join(", ");
  if (j["Rows Removed by Filter"] !== undefined)
    detalhes["Rows Removed by Filter"] = String(j["Rows Removed by Filter"]);
  return {
    tipo: j["Node Type"],
    relacao: j["Relation Name"],
    indice: j["Index Name"],
    custoInicial: j["Startup Cost"] ?? 0,
    custoTotal: j["Total Cost"] ?? 0,
    linhasEstimadas: j["Plan Rows"] ?? 0,
    linhasReais: j["Actual Rows"],
    tempoRealMs: j["Actual Total Time"],
    loops: j["Actual Loops"],
    detalhes,
    filhos: (j.Plans ?? []).map(converterJSON),
  };
}

export function analisarJSON(texto: string): { raiz: No; planejamento?: number; execucao?: number } {
  const dados = JSON.parse(texto) as unknown;
  const doc = (Array.isArray(dados) ? dados[0] : dados) as Record<string, unknown>;
  const plano = (doc?.Plan ?? doc) as NoJSON;
  if (!plano || typeof plano["Node Type"] !== "string")
    throw new Error('JSON sem "Plan"/"Node Type" — use EXPLAIN (FORMAT JSON)');
  return {
    raiz: converterJSON(plano),
    planejamento: doc?.["Planning Time"] as number | undefined,
    execucao: doc?.["Execution Time"] as number | undefined,
  };
}

// ------------------------------------------------------------------ tradução

const TRADUCOES: Record<string, (no: No) => string> = {
  "Seq Scan": (no) =>
    `lê a tabela ${no.relacao ?? "?"} inteira, linha por linha, sem usar índice` +
    (no.detalhes["Filter"] ? `, ficando só com quem passa no filtro ${no.detalhes["Filter"]}` : ""),
  "Parallel Seq Scan": (no) =>
    `lê a tabela ${no.relacao ?? "?"} inteira em paralelo, sem usar índice`,
  "Index Scan": (no) =>
    `procura direto no índice ${no.indice ?? "(sem nome)"} e busca as linhas de ${no.relacao ?? "?"} na ordem dele` +
    (no.detalhes["Index Cond"] ? `, pela condição ${no.detalhes["Index Cond"]}` : ""),
  "Index Only Scan": (no) =>
    `responde só pelo índice ${no.indice ?? "(sem nome)"}, sem nem abrir a tabela ${no.relacao ?? "?"}`,
  "Bitmap Index Scan": (no) =>
    `marca no índice ${no.indice ?? "(sem nome)"} quais páginas de ${no.relacao ?? "?"} têm linhas que interessam`,
  "Bitmap Heap Scan": (no) =>
    `visita em ${no.relacao ?? "?"} só as páginas marcadas pelo índice` +
    (no.detalhes["Recheck Cond"] ? `, conferindo ${no.detalhes["Recheck Cond"]}` : ""),
  "Nested Loop": () =>
    `para cada linha de um lado, procura o par do outro lado (laço dentro de laço)`,
  "Hash Join": (no) =>
    `monta uma tabela hash de um lado e encaixa o outro lado nela` +
    (no.detalhes["Hash Cond"] ? `, pela chave ${no.detalhes["Hash Cond"]}` : ""),
  "Merge Join": (no) =>
    `junta os dois lados já ordenados, avançando como um zíper` +
    (no.detalhes["Merge Cond"] ? `, pela chave ${no.detalhes["Merge Cond"]}` : ""),
  Hash: () => `guarda as linhas recebidas numa tabela hash em memória para a junção`,
  Sort: (no) =>
    `ordena as linhas` + (no.detalhes["Sort Key"] ? ` por ${no.detalhes["Sort Key"]}` : "") +
    (no.detalhes["Sort Method"] ? ` (método: ${no.detalhes["Sort Method"]})` : ""),
  "Incremental Sort": (no) =>
    `ordena aproveitando a ordem parcial que já veio` +
    (no.detalhes["Sort Key"] ? ` por ${no.detalhes["Sort Key"]}` : ""),
  Limit: (no) => `corta o resultado nas primeiras ${fmt(no.linhasEstimadas)} linhas e para por aí`,
  Aggregate: () => `resume as linhas num total (contagem, soma, média…)`,
  HashAggregate: (no) =>
    `agrupa as linhas numa tabela hash` +
    (no.detalhes["Group Key"] ? ` por ${no.detalhes["Group Key"]}` : "") + ` e resume cada grupo`,
  GroupAggregate: (no) =>
    `agrupa as linhas já ordenadas` +
    (no.detalhes["Group Key"] ? ` por ${no.detalhes["Group Key"]}` : "") + ` e resume cada grupo`,
  Unique: () => `descarta linhas repetidas vizinhas (o DISTINCT da consulta)`,
  Append: () => `empilha os resultados dos ramos, um depois do outro`,
  Materialize: () => `guarda o resultado em memória para reler sem refazer o trabalho`,
  Memoize: () => `lembra respostas já vistas e reaproveita em vez de procurar de novo`,
  "Subquery Scan": () => `lê o resultado da subconsulta como se fosse uma tabela`,
  Gather: () => `reúne o que os trabalhadores paralelos produziram`,
  Result: () => `entrega um valor calculado, sem ler tabela nenhuma`,
  "Function Scan": () => `lê as linhas que uma função devolveu`,
  "CTE Scan": () => `lê o resultado guardado da CTE (o WITH da consulta)`,
  WindowAgg: () => `calcula as funções de janela (row_number, rank…) sobre as linhas`,
};

function traduzir(no: No): string {
  const base = TRADUCOES[no.tipo]?.(no) ?? `executa a etapa "${no.tipo}" do plano`;
  const linhas = no.linhasReais !== undefined
    ? `entrega ${fmt(no.linhasReais)} linhas (estimativa: ${fmt(no.linhasEstimadas)})`
    : `espera entregar ${fmt(no.linhasEstimadas)} linhas`;
  const tempo = no.tempoRealMs !== undefined ? ` em ${fmt(no.tempoRealMs, 1)} ms` : "";
  const loops = no.loops !== undefined && no.loops > 1 ? `, repetido ${fmt(no.loops)} vezes` : "";
  return `${base}; ${linhas}${tempo}${loops}.`;
}

// ------------------------------------------------------------------- alertas

function coletarAlertas(raiz: No): Alerta[] {
  const alertas: Alerta[] = [];
  for (const no of achatar(raiz)) {
    const linhas = no.linhasReais ?? no.linhasEstimadas;
    if ((no.tipo === "Seq Scan" || no.tipo === "Parallel Seq Scan") && linhas >= 10_000) {
      alertas.push({
        nivel: linhas >= 100_000 ? "alto" : "medio",
        no: rotulo(no),
        titulo: "leitura da tabela inteira em tabela grande",
        detalhe: `${rotulo(no)} entrega ${fmt(linhas)} linhas lendo tudo, sem índice` +
          (no.detalhes["Filter"] ? ` (filtro: ${no.detalhes["Filter"]})` : "") + ".",
        sugestao: no.detalhes["Filter"]
          ? `crie um índice nas colunas do filtro (${no.detalhes["Filter"]}) e rode ANALYZE; se a consulta devolve boa parte da tabela, o seq scan pode ser o caminho certo mesmo.`
          : "se a consulta devolve só uma fração da tabela, um índice na coluna do WHERE muda o plano; se devolve quase tudo, o seq scan está certo.",
      });
    }
    if (no.linhasReais !== undefined && no.linhasEstimadas > 0) {
      const razao = no.linhasReais / no.linhasEstimadas;
      if ((razao >= 10 || razao <= 0.1) && Math.max(no.linhasReais, no.linhasEstimadas) >= 100) {
        alertas.push({
          nivel: razao >= 100 || razao <= 0.01 ? "alto" : "medio",
          no: rotulo(no),
          titulo: "estimativa muito errada",
          detalhe: `${rotulo(no)}: o planejador esperava ${fmt(no.linhasEstimadas)} linhas e vieram ${fmt(no.linhasReais)} (${fmt(Math.max(razao, 1 / razao), 1)}× de diferença) — plano escolhido com número errado pode ser o plano errado.`,
          sugestao: "rode ANALYZE na tabela; se continuar errando, estatísticas estendidas (CREATE STATISTICS) ou aumentar default_statistics_target ajudam.",
        });
      }
    }
    if ((no.tipo === "Sort" || no.tipo === "Incremental Sort")) {
      const metodo = no.detalhes["Sort Method"] ?? "";
      if (/external|disk/i.test(metodo)) {
        alertas.push({
          nivel: "alto",
          no: rotulo(no),
          titulo: "ordenação vazou para o disco",
          detalhe: `o Sort não coube na memória (${metodo}) ordenando ${fmt(linhas)} linhas.`,
          sugestao: "um índice na ordem do ORDER BY evita ordenar; ou aumente work_mem só para esta sessão.",
        });
      } else if (linhas >= 50_000) {
        alertas.push({
          nivel: "medio",
          no: rotulo(no),
          titulo: "ordenação grande em memória",
          detalhe: `o Sort ordena ${fmt(linhas)} linhas${metodo ? ` (${metodo})` : ""}.`,
          sugestao: "se há LIMIT, confira se um índice na ordem do ORDER BY entrega as primeiras linhas sem ordenar tudo.",
        });
      }
    }
    const removidas = Number(no.detalhes["Rows Removed by Filter"]);
    if (Number.isFinite(removidas) && removidas > 0 && removidas >= Math.max(linhas, 1) && removidas >= 1_000) {
      alertas.push({
        nivel: "medio",
        no: rotulo(no),
        titulo: "filtro descarta mais do que entrega",
        detalhe: `${rotulo(no)} descartou ${fmt(removidas)} linhas no filtro para entregar ${fmt(linhas)}.`,
        sugestao: "índice nas colunas do filtro faz o banco ir direto às linhas que ficam, sem ler as descartadas.",
      });
    }
    if (no.tipo === "Nested Loop" && (no.loops ?? 1) * linhas >= 100_000) {
      alertas.push({
        nivel: "medio",
        no: rotulo(no),
        titulo: "laço aninhado com muitas voltas",
        detalhe: `o Nested Loop processa ${fmt(linhas)} linhas; cada volta procura o par do outro lado.`,
        sugestao: "com muitas linhas, Hash Join costuma ganhar; confira se há índice na chave de junção do lado interno.",
      });
    }
    const lotes = no.detalhes["Batches"] ?? no.detalhes["Buckets"];
    if (no.tipo === "Hash" && lotes && /Batches:\s*([2-9]|\d{2,})/.test(no.detalhes["Batches"] ?? "")) {
      alertas.push({
        nivel: "medio",
        no: rotulo(no),
        titulo: "hash não coube na memória",
        detalhe: `a tabela hash foi dividida em lotes (${no.detalhes["Batches"]}), com idas ao disco.`,
        sugestao: "aumente work_mem para a sessão ou reduza as linhas que entram na junção (filtro antes do JOIN).",
      });
    }
  }
  const ordem = { alto: 0, medio: 1, info: 2 } as const;
  return alertas.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}

// ------------------------------------------------------------------ relatório

export function explicar(texto: string): Relatorio {
  const limpo = texto.trim();
  if (!limpo) throw new Error("plano vazio — cole a saída de EXPLAIN ou EXPLAIN (FORMAT JSON)");
  const formato = limpo.startsWith("[") || limpo.startsWith("{") ? "json" : "texto";
  const { raiz, planejamento, execucao } =
    formato === "json" ? analisarJSON(limpo) : analisarTexto(limpo);

  const nos = achatar(raiz);
  // ordem de execução: filhos antes do pai (pós-ordem)
  const ordemExecucao: No[] = [];
  (function posOrdem(no: No) { no.filhos.forEach(posOrdem); ordemExecucao.push(no); })(raiz);

  const passos: Passo[] = ordemExecucao.map((no, i) => ({
    ordem: i + 1,
    no: rotulo(no),
    traducao: traduzir(no),
    custoProprio: custoProprio(no),
    participacao: raiz.custoTotal > 0
      ? Math.round((custoProprio(no) / raiz.custoTotal) * 1000) / 10
      : 0,
  }));

  const gargaloNo = [...nos].sort((a, b) => custoProprio(b) - custoProprio(a))[0];
  const alertas = coletarAlertas(raiz);
  const altos = alertas.filter((a) => a.nivel === "alto").length;
  const veredito = altos > 0
    ? `plano com ${altos} alerta(s) grave(s) — o gargalo é ${rotulo(gargaloNo)} (${fmt(raiz.custoTotal > 0 ? (custoProprio(gargaloNo) / raiz.custoTotal) * 100 : 0)}% do custo)`
    : alertas.length > 0
      ? `plano razoável, com ${alertas.length} ponto(s) de atenção — gargalo: ${rotulo(gargaloNo)}`
      : `plano saudável: nenhum alerta; gargalo natural em ${rotulo(gargaloNo)}`;

  return {
    formato,
    custoTotal: raiz.custoTotal,
    linhasEstimadas: raiz.linhasEstimadas,
    linhasReais: raiz.linhasReais,
    tempoPlanejamentoMs: planejamento,
    tempoExecucaoMs: execucao,
    totalNos: nos.length,
    gargalo: rotulo(gargaloNo),
    veredito,
    passos,
    alertas,
    arvore: raiz,
  };
}

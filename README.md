# ARA 781 — Query Explainer

![demo](assets/demo.gif)

<img src="assets/logo.svg" width="96" alt="logo ARA 781">

**Planos de consulta para humanos: a cabine de interpretação simultânea que traduz o EXPLAIN do banco para português claro, ao vivo.**

Você cola a saída de `EXPLAIN` ou `EXPLAIN ANALYZE` (texto ou `FORMAT JSON`, formato PostgreSQL) e o intérprete da cabine traduz cada nó — Seq Scan, Index Scan, Nested Loop, Hash Join, Sort, Limit, agregações e mais — **na ordem em que o banco realmente trabalha**, com custo próprio, participação no custo total, linhas estimadas × reais e tempo. Nas notas do intérprete, os alertas que importam: **leitura da tabela inteira em tabela grande**, **estimativa muito errada** (10× ou mais), **ordenação que vazou para o disco**, filtro que descarta mais do que entrega, nested loop pesado e hash sem memória — cada um com a sugestão prática (índice, `ANALYZE`, `work_mem`…). Determinístico, só biblioteca padrão do Node, zero dependências, nada sai da máquina.

![print da cabine de interpretação](assets/print.png)

## Exemplo real (demo)

`./bin/ara781 demo` interpreta `exemplo/plano.txt` — pedidos pagos juntados com clientes e ordenados por data. O planejador esperava 1.250 linhas; vieram 48.210:

```text
Veredito: plano com 1 alerta(s) grave(s) — o gargalo é Seq Scan em pedidos (76% do custo).
Custo total estimado: 19.961,13 · 5 nós · linhas: estimadas 1.250, reais 48.210 · execução 431,02 ms

Tradução simultânea (ordem em que o banco trabalha):
  1. Seq Scan em pedidos — lê a tabela pedidos inteira, linha por linha, sem usar índice, ficando só com quem passa no filtro (status = 'pago'::text); entrega 48.210 linhas (estimativa: 48.210) em 210,8 ms. [custo próprio 15.230,00 · 76,3%]
  2. Index Scan em clientes — procura direto no índice clientes_pkey e busca as linhas de clientes na ordem dele; entrega 8.000 linhas (estimativa: 8.000) em 9,6 ms. [custo próprio 210,00 · 1,1%]
  3. Hash — guarda as linhas recebidas numa tabela hash em memória para a junção; entrega 8.000 linhas (estimativa: 8.000) em 18,2 ms. [custo próprio 0,00 · 0,0%]
  4. Hash Join — monta uma tabela hash de um lado e encaixa o outro lado nela, pela chave (p.cliente_id = c.id); entrega 48.210 linhas (estimativa: 1.250) em 388,5 ms. [custo próprio 4.350,10 · 21,8%]
  5. Sort — ordena as linhas por p.criado_em DESC (método: external merge  Disk: 8192kB); entrega 48.210 linhas (estimativa: 1.250) em 430,1 ms. [custo próprio 171,03 · 0,9%]

Notas do intérprete (5 alerta(s)):
  [ALTO]  ordenação vazou para o disco (Sort)
         o Sort não coube na memória (external merge  Disk: 8192kB) ordenando 48.210 linhas.
         → um índice na ordem do ORDER BY evita ordenar; ou aumente work_mem só para esta sessão.
  [MÉDIO] estimativa muito errada (Sort)
         Sort: o planejador esperava 1.250 linhas e vieram 48.210 (38,6× de diferença) — plano escolhido com número errado pode ser o plano errado.
         → rode ANALYZE na tabela; se continuar errando, estatísticas estendidas (CREATE STATISTICS) ou aumentar default_statistics_target ajudam.
  [MÉDIO] estimativa muito errada (Hash Join)
         Hash Join: o planejador esperava 1.250 linhas e vieram 48.210 (38,6× de diferença) — plano escolhido com número errado pode ser o plano errado.
         → rode ANALYZE na tabela; se continuar errando, estatísticas estendidas (CREATE STATISTICS) ou aumentar default_statistics_target ajudam.
  [MÉDIO] leitura da tabela inteira em tabela grande (Seq Scan em pedidos)
         Seq Scan em pedidos entrega 48.210 linhas lendo tudo, sem índice (filtro: (status = 'pago'::text)).
         → crie um índice nas colunas do filtro ((status = 'pago'::text)) e rode ANALYZE; se a consulta devolve boa parte da tabela, o seq scan pode ser o caminho certo mesmo.
  [MÉDIO] filtro descarta mais do que entrega (Seq Scan em pedidos)
         Seq Scan em pedidos descartou 92.140 linhas no filtro para entregar 48.210.
         → índice nas colunas do filtro faz o banco ir direto às linhas que ficam, sem ler as descartadas.
```

![gráfico de custo próprio por nó](assets/grafico.svg)

## Como rodar (CLI)

Requer Node 22+ (type stripping nativo; zero dependências, sem build).

```bash
./bin/ara781 demo                        # tradução determinística do exemplo
./bin/ara781 explicar exemplo/plano.txt  # EXPLAIN / EXPLAIN ANALYZE em texto
./bin/ara781 explicar exemplo/plano.json # EXPLAIN (FORMAT JSON)
./bin/ara781 explicar meu-plano.txt --json
./bin/ara781 grafico                     # SVG do custo por nó da demo
./bin/ara781 serve                       # cabine web em http://127.0.0.1:7810
./bin/ara781 --version
```

Para gerar o plano no seu banco:

```sql
EXPLAIN ANALYZE SELECT ...;            -- texto
EXPLAIN (ANALYZE, FORMAT JSON) SELECT ...;  -- JSON
```

## Cabine web

`./bin/ara781 serve` abre a cabine em `http://127.0.0.1:7810`: o orador (seu plano) à esquerda, o intérprete de fones atrás do vidro no meio — com placas **SQL → PT-BR**, sinal **NO AR**, canais **CH1** (só tradução), **CH2** (tudo) e **CH3** (só notas) e o **volume da legenda** — e à direita a legenda traduzindo passo a passo, com o bloco de notas pautado do intérprete listando os alertas.

## API JSON

| Rota | O que devolve |
|---|---|
| `GET /api/health` | `{"ok":true,"agente":"ara781","porta":7810}` |
| `GET /api/demo` | relatório completo do plano de exemplo |
| `POST /api/explicar` | corpo `{"plano":"<EXPLAIN texto ou JSON>"}` → veredito, passos traduzidos, alertas e árvore de nós |

## Testes

```bash
make test    # node --test tests/*.test.ts (9 testes)
make check   # testes + grafico.svg idêntico byte a byte + demo + exemplos texto/JSON
```

Os testes cobrem o parser de texto (relações, alias, índice, filtros, tempos), o parser JSON, os alertas da demo, plano saudável sem alerta, tradução de Nested Loop/HashAggregate/Limit, erros de plano inválido e o servidor (health/demo/POST/página).

## Privacidade

100% local e privado: o servidor escuta só em `127.0.0.1:7810`, sem rede externa, sem CDN, sem telemetria. Seu plano — que pode revelar nomes de tabelas e valores de filtro — nunca sai desta máquina.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).

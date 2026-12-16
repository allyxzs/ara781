# Changelog

## 1.0.0 — 2026-12-16

- Parser de EXPLAIN em texto e JSON (PostgreSQL): nós, custos, linhas estimadas × reais, filtros, chaves e tempos.
- Tradução simultânea em pt-BR, na ordem de execução, com custo próprio e participação de cada nó.
- Alertas: seq scan em tabela grande, estimativa muito errada, sort em disco, filtro que descarta quase tudo, nested loop pesado e hash sem memória.
- Cabine de interpretação em 127.0.0.1:7810 (canais CH1–CH3, volume da legenda, notas do intérprete), CLI e API JSON.

.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara781 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara781 demo

grafico:
	./bin/ara781 grafico > assets/grafico.svg

serve:
	./bin/ara781 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara781 grafico > /tmp/ara781-grafico-check.svg
	diff assets/grafico.svg /tmp/ara781-grafico-check.svg
	./bin/ara781 demo > /dev/null
	./bin/ara781 explicar exemplo/plano.txt > /dev/null
	./bin/ara781 explicar exemplo/plano.json > /dev/null

clean:
	rm -rf node_modules dist

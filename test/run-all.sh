#!/bin/bash
# Roda a suíte completa. Requer um servidor local em $AH_PORT (padrão 8000):
#   python3 -m http.server 8000 &
cd "$(dirname "$0")/.."
PORT=${AH_PORT:-8000}
fail=0
line(){ echo "── $1"; }

if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/after-hours.html"; then
  echo "⚠ nenhum servidor em http://127.0.0.1:$PORT — suba um com: python3 -m http.server $PORT &"
fi

# 1. dados, assets e módulos
line "endings.js";  node test/endings.js 2>&1 | grep -E "❌|alcançáveis|ok$" || fail=1
line "modules.js";  node test/modules.js 2>&1 | grep -E "❌|ok$" || fail=1
line "assets.js";   node test/assets.js  2>&1 | grep -E "❌|ok$" || fail=1
line "dev-modules.js"; node test/dev-modules.js 2>&1 | grep -E "❌|erros JS|versão modular ok" || fail=1

# 2. jogo completo, build único (o que o jogador abre)
for s in care perfect good random bad collect; do
  line "playthrough $s"
  node test/playthrough.js $s 3 2>&1 | grep -E "ending visível|eventos de madrugada|erros JS" || fail=1
done

# 3. fluxos especiais
for t in session bonus ngplus compat v3 v32; do
  line "$t.js"
  node test/$t.js 2>&1 | grep -E "❌|erros JS|todos os testes|ok$" || fail=1
done

echo "== fim =="
exit $fail

#!/bin/bash
# What the checks and the packer need, in a cloud session. Run once: bash cloud/setup.sh
# Nothing of it is committed.
cd "$(dirname "$0")/.." || exit 1
grep -qx node_modules .git/info/exclude 2>/dev/null || echo node_modules >> "$(git rev-parse --git-path info/exclude)"
npm install --no-save --no-package-lock --no-audit --no-fund esbuild@0.28.1 acorn@8 acorn-walk@8 playwright@1.62.1 || exit 1
echo
if npx playwright install --with-deps webkit; then echo "WebKit (Safari's engine): ready"
else echo "WebKit: NOT available. Needs cdn.playwright.dev in the environment's network access. Use CHROME=1 meanwhile."; fi
if [ -x "${CHROME_PATH:-/usr/bin/google-chrome}" ]; then echo "Chrome: ready (CHROME=1)"
else npx playwright install --with-deps chromium && echo "Chromium: ready (CHROME=1)"; fi
for host in brochure-engine.tamamoooo.workers.dev shopping-connector.tamamoooo.workers.dev tamamoooo-dev.github.io cdn.d4donline.com; do
  code=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "https://$host/")
  echo "$host answers $code$([ "$code" = 000 ] && echo '  <- blocked: network access')"
done

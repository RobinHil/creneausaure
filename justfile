set shell := ["bash", "-euo", "pipefail", "-c"]

# Liste les recettes
default:
    @just --list

# Installe les dépendances et les hooks git
setup:
    bun install --frozen-lockfile
    bunx playwright install chromium
    lefthook install
    @command -v actionlint >/dev/null || echo "actionlint absent, requis par just check: go install github.com/rhysd/actionlint/cmd/actionlint@v1.7.12" >&2

# Serveur de développement
dev:
    bun run dev

# Porte qualité complète, identique en CI; les e2e visent toujours la démonstration (D024)
check:
    bun run format:check
    bun run lint
    actionlint
    bun run typecheck
    bun run test
    bun run build:demo
    bun run e2e
    bun run size

# Formate et corrige automatiquement
fix:
    bun run format
    bun run lint --fix

# Tests unitaires
test:
    bun run test

# Tests de bout en bout sur la page compilée avec la démonstration
e2e:
    bun run build:demo
    bun run e2e

# Mesure l'affichage après déchiffrement en 4G, processeur ralenti 4x (hors check)
perf:
    bun run build:demo
    bun run perf

# Régénère les captures de la boîte d'installation (public/screenshot-*.png), démonstration en clair
screenshots:
    bun run build:demo
    bun run screenshots

# Compile dist/index.html
build:
    bun run build

# Supprime les artefacts de build et de test
clean:
    rm -rf dist node_modules/.tmp node_modules/.vite playwright-report test-results

# Régénère favicon, icônes et image OG depuis assets/brand/logo.svg
brand:
    #!/usr/bin/env bash
    set -euo pipefail
    src=assets/brand/logo.svg
    out=public
    fond='#fff6e5'
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    mkdir -p "$out"
    # Le SVG source porte un manifeste C2PA de plusieurs Ko, inutile pour le web.
    sed -E 's#<metadata>.*</metadata>##; s# xmlns:c2pa="[^"]*"##' "$src" > "$out/favicon.svg"
    for s in 16 32 48; do rsvg-convert -w "$s" -h "$s" "$src" -o "$tmp/$s.png"; done
    magick "$tmp/16.png" "$tmp/32.png" "$tmp/48.png" "$out/favicon.ico"
    # icone <taille> <taille du logo> <fichier>: logo centré sur le fond crème
    icone() {
        rsvg-convert -w "$2" -h "$2" "$src" -o "$tmp/logo.png"
        magick -size "$1x$1" "xc:$fond" "$tmp/logo.png" -gravity center -composite -strip -depth 8 "$3"
    }
    icone 180 144 "$out/apple-touch-icon.png"
    icone 192 160 "$out/icon-192.png"
    icone 512 428 "$out/icon-512.png"
    icone 512 340 "$out/icon-maskable-512.png"
    rsvg-convert -w 420 -h 420 "$src" -o "$tmp/logo.png"
    magick -size 1200x630 "xc:$fond" "$tmp/logo.png" -gravity center -composite -strip -depth 8 "$out/og-image.png"

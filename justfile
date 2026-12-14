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

# Mesure l'affichage après déchiffrement en 4G et la fluidité des animations, processeur ralenti 4x (hors check)
perf:
    bun run build:demo
    bun run perf

# Régénère les captures du manifeste (public/screenshot-*.png, en clair) et du README (docs/screenshots/, en clair et en sombre), depuis la démonstration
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
    # Icônes pleines des systèmes qui appliquent leur masque: iOS (qui noircit la
    # transparence), Android, ChromeOS et macOS (maskable)
    icone 180 144 "$out/apple-touch-icon.png"
    icone 512 340 "$out/icon-maskable-512.png"
    # Icônes "any", affichées telles quelles par GNOME et Windows: carré arrondi sur
    # fond transparent (D041)
    for s in 192 512; do
        rsvg-convert -w "$s" -h "$s" assets/brand/app-icon.svg -o "$tmp/any.png"
        magick "$tmp/any.png" -strip -depth 8 "$out/icon-$s.png"
    done
    rsvg-convert -w 420 -h 420 "$src" -o "$tmp/logo.png"
    magick -size 1200x630 "xc:$fond" "$tmp/logo.png" -gravity center -composite -strip -depth 8 "$out/og-image.png"

# Régénère assets/fonts/ depuis @fontsource: mêmes caractères que leur sous-ensemble latin,
# sans les fonctions typographiques que la page n'emploie pas (D038)
fonts:
    #!/usr/bin/env bash
    set -euo pipefail
    out=assets/fonts
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    fonttools() { uvx --from 'fonttools[woff]==4.69.1' "$@"; }
    # Fonctions appliquées par défaut par les navigateurs, plus tnum (chiffres tabulaires);
    # tous les caractères et l'hinting restent, seuls tombent les noms et STAT, inutiles au rendu
    features='ccmp,locl,rlig,mark,mkmk,kern,liga,clig,calt,tnum'
    mkdir -p "$out"
    police() {
        fonttools pyftsubset "node_modules/$1" --unicodes='*' --layout-features="$features" \
            --name-IDs=0,1,2 --drop-tables+=STAT --output-file="$tmp/$2.ttf"
        fonttools fonttools ttLib.woff2 compress --hmtx-transform -o "$out/$2.woff2" "$tmp/$2.ttf"
        cp "node_modules/${1%%/files/*}/LICENSE" "$out/$2.LICENSE"
    }
    police @fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2 bagel-fat-one
    police @fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2 space-grotesk
    police @fontsource/space-mono/files/space-mono-latin-400-normal.woff2 space-mono

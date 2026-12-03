#!/usr/bin/env bash
# Publish or switch versions of the monomer active-shell data on the ActiveShell data host.
# Runs on the workstation. See docs/MONOMER_DATA.md.
#
#   publish_monomer_data.sh build <folder with the six files> <version>   build a new version
#   publish_monomer_data.sh activate <version>                           make it the live version
#   publish_monomer_data.sh status                                       list versions
#
# Building never changes what the site shows; only "activate" does, so rolling back is
# "activate <previous version>".
set -euo pipefail

WEB_ROOT="${WEB_ROOT:-/var/www/activeshell-data.structf.studio}"
PYTHON="${PYTHON:-python3}"
DATA="$WEB_ROOT/monomer"
SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

current_version() {
  if [ -f "$DATA/latest.json" ]; then
    "$PYTHON" -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$DATA/latest.json"
  else
    echo none
  fi
}

check_version() {
  local version="$1"
  "$PYTHON" - "$DATA/$version/index.json" "$version" <<'PY'
import json, pathlib, sys
index_path, version = pathlib.Path(sys.argv[1]), sys.argv[2]
index = json.loads(index_path.read_text())
root = index_path.parent
assert index["version"] == version, f"index.json says version {index['version']}"
first = index["pockets"][0]
for radius in index["radii"]:
    path = root / "pockets" / radius / f"pocket_{first[0]}_{first[1]}.pdb"
    assert path.is_file(), f"missing {path}"
assert (root / "pairs" / f"{first[0]}.json").is_file(), "missing pair file"
for item in index["downloads"]:
    assert (root / "downloads" / item["name"]).stat().st_size == item["bytes"], f"bad download {item['name']}"
print(f"{version}: {len(index['pockets']):,} pockets, {index['pair_counts']['rows']:,} pairs, files present")
PY
}

case "${1:-}" in
  build)
    [ $# -eq 3 ] || { echo "usage: $0 build <source folder> <version>" >&2; exit 2; }
    mkdir -p "$DATA"
    chmod 755 "$WEB_ROOT" "$DATA"
    "$PYTHON" "$SCRIPTS/build_monomer_data.py" --source "$2" --out "$DATA" --version "$3"
    chmod -R u=rwX,go=rX "$DATA/$3"
    check_version "$3"
    echo "Built $3. The live version is still: $(current_version). Run: $0 activate $3"
    ;;
  activate)
    [ $# -eq 2 ] || { echo "usage: $0 activate <version>" >&2; exit 2; }
    [ -d "$DATA/$2" ] || { echo "no such version: $DATA/$2" >&2; exit 1; }
    check_version "$2"
    previous="$(current_version)"
    printf '{"version":"%s"}\n' "$2" > "$DATA/latest.json.tmp"
    chmod 644 "$DATA/latest.json.tmp"
    mv -f "$DATA/latest.json.tmp" "$DATA/latest.json"
    echo "Live version: $2 (was: $previous)"
    ;;
  status)
    echo "Live version: $(current_version)"
    for dir in "$DATA"/*/; do
      [ -f "$dir/index.json" ] && echo "  $(basename "$dir")  $(du -sh "$dir" | cut -f1)"
    done
    ;;
  *)
    sed -n '2,11p' "$0" >&2
    exit 2
    ;;
esac

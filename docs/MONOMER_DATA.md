# Monomer hydrolase active shells — data

The **Monomer hydrolase active shells** tab (`/monomer`, `/monomer/<PDB ID>`) reads its data
from a separate static host, because the data set is several GB:

```text
https://activeshell-data.structf.studio/monomer/latest.json         {"version": "..."} — never cached
https://activeshell-data.structf.studio/monomer/<version>/
  index.json                         pockets, column definitions, pair counts, downloads
  pockets/<5A|10A|15A>/pocket_<ID>_<CHAIN>.pdb   pocket structures (byte-identical to the zips)
  pairs/<ID>.json                    all similarity pairs involving this pocket
  downloads/                         the six source files, as supplied
```

The frontend reads `VITE_ACTIVESHELL_DATA_BASE` (default `https://activeshell-data.structf.studio`).
Published versions never change and are cached for a year; publishing a new version and
switching `latest.json` is atomic, and the previous version stays available for rollback.

## Source files

One folder with these six files (names must match):

| File | Contents |
| --- | --- |
| `pockets_5A.zip`, `pockets_10A.zip`, `pockets_15A.zip` | `pockets_<R>/pocket_<PDBID>_<CHAIN>.pdb`, one pocket per PDB ID, the same IDs in all three |
| `5A_pair_similarity.csv`, `10A_pair_similarity.csv`, `15A_pair_similarity.csv` | `pdb_1,pdb_2,needle_sequence_similarity_pct,usalign_tm_full_structure,` then `usalign_tm_pocket_<R>, foldseek_lolalign_tm_<R>, voronota_cad_score_<R>, pocketmatch_p_min_<R>, pocketmatch_p_max_<R>, distogram_jaccard_ca_<R>, distogram_jaccard_cb_<R>` |

The three CSVs must list the same pairs in the same order with the same two shared
columns; the build stops with a clear error otherwise. Values are copied, never rounded;
empty cells stay empty (shown as —). Pairs with every value empty in all three files are
left out and counted in `index.json`. Pairs whose partner has no monomer pocket are kept;
the site links that partner to RCSB PDB instead of a monomer page.

`scripts/build_monomer_data.py` does the conversion (Python 3.10+, standard library only).
Its tests: `python3 -m unittest discover -s scripts`.

## Publishing an update (on the workstation)

```sh
ssh chowdhurylab01@100.123.152.3
cd ~/work/ActiveShell-data/RC-hydrolase && git pull   # scripts
mkdir -p ~/work/ActiveShell-data/sources/<version>     # e.g. 2027-01-15; copy the six files here
scripts/publish_monomer_data.sh build ~/work/ActiveShell-data/sources/<version> <version>
scripts/publish_monomer_data.sh activate <version>    # the site switches on the next page load
scripts/publish_monomer_data.sh status
```

Building takes about a minute and does not change the live site. Rollback:
`scripts/publish_monomer_data.sh activate <previous version>`. Remove versions that are no
longer needed with `rm -rf /var/www/activeshell-data.structf.studio/monomer/<version>`.

## Hosting

Cloudflare Tunnel `activeshell-data.structf.studio -> http://127.0.0.1:80` on the lab
workstation, nginx site `deploy/activeshell-data/activeshell-data.structf.studio.conf`, web
root `/var/www/activeshell-data.structf.studio` (owned by `chowdhurylab01`). nginx serves
GET/HEAD only, with `Access-Control-Allow-Origin: *` (public data), gzip for JSON/PDB, and
`Content-Disposition: attachment` for `downloads/`. No application server is involved.

```sh
curl -fsS https://activeshell-data.structf.studio/monomer/latest.json
```

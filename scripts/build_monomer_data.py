#!/usr/bin/env python3
"""Build the static data set behind ActiveShell's "Monomer hydrolase active shells" tab.

Input: one folder holding the six files exactly as supplied
    pockets_5A.zip, pockets_10A.zip, pockets_15A.zip      (pockets_<R>/pocket_<PDBID>_<CHAIN>.pdb)
    5A_pair_similarity.csv, 10A_pair_similarity.csv, 15A_pair_similarity.csv

Output: one self-contained, versioned folder for a static web server
    index.json                      pockets, column definitions, counts, download list
    pockets/<R>/pocket_<ID>_<CHAIN>.pdb   pocket structures, byte-identical to the zips
    pairs/<ID>.json                 every similarity pair that involves this pocket,
                                    with the metrics of all three radii in one row
    downloads/                      the six source files (hard links when possible)

Only the Python standard library is used. Values are never rounded or recomputed:
numbers are copied from the CSVs, and empty cells become null. Pairs whose every
metric is empty in all three files carry no information and are left out (counted
in index.json). Run with --help for options.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import json
import math
import os
import re
import shutil
import sys
import zipfile
from pathlib import Path

RADII = ("5A", "10A", "15A")
SHARED = ("needle_sequence_similarity_pct", "usalign_tm_full_structure")
PER_RADIUS = (
    "usalign_tm_pocket",
    "foldseek_lolalign_tm",
    "voronota_cad_score",
    "pocketmatch_p_min",
    "pocketmatch_p_max",
    "distogram_jaccard_ca",
    "distogram_jaccard_cb",
)
PDB_ID = re.compile(r"[0-9][0-9A-Z]{3}")
MEMBER = re.compile(r"pockets_(?P<radius>5A|10A|15A)/pocket_(?P<id>[0-9][0-9A-Z]{3})_(?P<chain>[A-Za-z0-9]{1,4})\.pdb")
IGNORED_MEMBER = re.compile(r"(__MACOSX/.*|.*\.DS_Store|pockets_(5A|10A|15A)/)")
MAX_POCKET_BYTES = 50 * 1024 * 1024
MAX_ZIP_TOTAL_BYTES = 20 * 1024 * 1024 * 1024

PAIR_COLUMNS = ["partner", "partner_has_pocket", *SHARED,
                *[f"{metric}_{radius}" for radius in RADII for metric in PER_RADIUS]]
POCKET_COLUMNS = ["pdb_id", "chain",
                  *[f"{kind}_{radius}" for radius in RADII for kind in ("atoms", "residues")],
                  "partners", "pocket_partners"]


class DataError(Exception):
    """The supplied files do not have the expected structure."""


def source_paths(source: Path) -> dict[str, Path]:
    paths = {}
    for radius in RADII:
        paths[f"pockets_{radius}"] = source / f"pockets_{radius}.zip"
        paths[f"pairs_{radius}"] = source / f"{radius}_pair_similarity.csv"
    missing = [path.name for path in paths.values() if not path.is_file()]
    if missing:
        raise DataError(f"missing input files in {source}: {', '.join(missing)}")
    return paths


def pocket_stats(data: bytes) -> tuple[int, int]:
    """Atom count and residue count (chain + number + insertion code) of a PDB file."""
    atoms, residues = 0, set()
    for line in data.decode("ascii", errors="replace").splitlines():
        if line.startswith(("ATOM  ", "HETATM")):
            atoms += 1
            residues.add(line[21:27])
    return atoms, len(residues)


def extract_pockets(paths: dict[str, Path], out: Path) -> dict[str, dict]:
    """Copy the pocket files out of the zips and return {pdb_id: {chain, atoms_R, residues_R}}."""
    pockets: dict[str, dict] = {}
    names_by_radius = {}
    for radius in RADII:
        target = out / "pockets" / radius
        target.mkdir(parents=True)
        seen = set()
        with zipfile.ZipFile(paths[f"pockets_{radius}"]) as archive:
            members = archive.infolist()
            if sum(member.file_size for member in members) > MAX_ZIP_TOTAL_BYTES:
                raise DataError(f"pockets_{radius}.zip unpacks to more than 20 GB")
            for member in members:
                if member.is_dir() or IGNORED_MEMBER.fullmatch(member.filename):
                    continue
                match = MEMBER.fullmatch(member.filename)
                if not match or match["radius"] != radius:
                    raise DataError(f"pockets_{radius}.zip: unexpected entry {member.filename!r}")
                if member.file_size > MAX_POCKET_BYTES:
                    raise DataError(f"{member.filename} is larger than 50 MB")
                pdb_id, chain = match["id"], match["chain"]
                if pdb_id in seen:
                    raise DataError(f"pockets_{radius}.zip: more than one pocket for {pdb_id}")
                seen.add(pdb_id)
                data = archive.read(member)
                if b"ATOM  " not in data and b"HETATM" not in data:
                    raise DataError(f"{member.filename} has no atoms")
                entry = pockets.setdefault(pdb_id, {"chain": chain})
                if entry["chain"] != chain:
                    raise DataError(f"{pdb_id}: chain {chain} in {radius} but {entry['chain']} elsewhere")
                entry[f"atoms_{radius}"], entry[f"residues_{radius}"] = pocket_stats(data)
                (target / f"pocket_{pdb_id}_{chain}.pdb").write_bytes(data)
        names_by_radius[radius] = seen
    first = names_by_radius[RADII[0]]
    for radius in RADII[1:]:
        if names_by_radius[radius] != first:
            only = sorted(first ^ names_by_radius[radius])[:5]
            raise DataError(f"pockets_{radius}.zip covers different PDB IDs than pockets_5A.zip, e.g. {only}")
    if not first:
        raise DataError("the pocket zips contain no pockets")
    return pockets


def number(text: str, where: str):
    """A CSV cell as a float (None when empty). Rejects text that is not a finite number."""
    text = text.strip()
    if not text:
        return None
    try:
        value = float(text)
    except ValueError:
        raise DataError(f"{where}: {text!r} is not a number") from None
    if not math.isfinite(value):
        raise DataError(f"{where}: {text!r} is not a finite number")
    return value


def read_pairs(paths: dict[str, Path], pockets: dict[str, dict], out: Path) -> dict:
    """Write pairs/<ID>.json for every pocket and return pair counts."""
    rows: dict[str, list[str]] = {pdb_id: [] for pdb_id in pockets}
    partners: dict[str, set] = {pdb_id: set() for pdb_id in pockets}
    counts = {"rows": 0, "skipped_empty": 0, "both_pockets": 0, "one_pocket": 0, "no_pocket": 0}
    handles = [open(paths[f"pairs_{radius}"], newline="", encoding="utf-8-sig") for radius in RADII]
    try:
        readers = [csv.reader(handle) for handle in handles]
        for radius, reader in zip(RADII, readers):
            header = next(reader, None)
            expected = ["pdb_1", "pdb_2", *SHARED, *[f"{metric}_{radius}" for metric in PER_RADIUS]]
            if header != expected:
                raise DataError(f"{radius}_pair_similarity.csv: columns are {header}, expected {expected}")
        for line_number, lines in enumerate(zip(*readers, strict=True), start=2):
            first = lines[0]
            for radius, line in zip(RADII, lines):
                if len(line) != 2 + len(SHARED) + len(PER_RADIUS):
                    raise DataError(f"{radius}_pair_similarity.csv line {line_number}: {len(line)} columns")
                if line[:4] != first[:4]:
                    raise DataError(f"line {line_number}: pair or shared values differ between "
                                    f"5A and {radius} files ({first[:4]} vs {line[:4]})")
            id_1, id_2 = first[0].strip().upper(), first[1].strip().upper()
            if not PDB_ID.fullmatch(id_1) or not PDB_ID.fullmatch(id_2) or id_1 == id_2:
                raise DataError(f"line {line_number}: invalid pair {first[0]!r}, {first[1]!r}")
            where = f"line {line_number}"
            values = [number(first[2], where), number(first[3], where)]
            for line in lines:
                values.extend(number(cell, where) for cell in line[4:])
            counts["rows"] += 1
            if all(value is None for value in values):
                counts["skipped_empty"] += 1
                continue
            has_1, has_2 = id_1 in pockets, id_2 in pockets
            counts["both_pockets" if has_1 and has_2 else "one_pocket" if has_1 or has_2 else "no_pocket"] += 1
            for owner, partner, partner_has_pocket in ((id_1, id_2, has_2), (id_2, id_1, has_1)):
                if owner in rows:
                    if partner in partners[owner]:
                        raise DataError(f"line {line_number}: pair {id_1}-{id_2} appears more than once")
                    partners[owner].add(partner)
                    rows[owner].append(json.dumps([partner, int(partner_has_pocket), *values],
                                                  separators=(",", ":")))
    finally:
        for handle in handles:
            handle.close()

    target = out / "pairs"
    target.mkdir()
    columns = json.dumps(PAIR_COLUMNS, separators=(",", ":"))
    for pdb_id, entries in rows.items():
        entries.sort()
        body = f'{{"id":"{pdb_id}","columns":{columns},"rows":[{",".join(entries)}]}}'
        (target / f"{pdb_id}.json").write_text(body, encoding="utf-8")
        pockets[pdb_id]["partners"] = len(entries)
        pockets[pdb_id]["pocket_partners"] = sum(1 for entry in entries if entry.split(",", 2)[1] == "1")
    return counts


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def publish_sources(paths: dict[str, Path], out: Path) -> list[dict]:
    target = out / "downloads"
    target.mkdir()
    downloads = []
    for key, path in paths.items():
        destination = target / path.name
        try:
            os.link(path, destination)
        except OSError:
            shutil.copyfile(path, destination)
        kind = "Pocket structures" if key.startswith("pockets_") else "Similarity pairs"
        downloads.append({"name": path.name, "description": f"{kind}, {key.split('_')[1].replace('A', ' Å')}",
                          "bytes": path.stat().st_size, "sha256": sha256(path)})
    return downloads


def build(source: Path, out: Path, version: str) -> dict:
    if out.exists():
        raise DataError(f"{out} already exists; choose a new version or remove it first")
    paths = source_paths(source)
    partial = out.with_name(out.name + ".partial")
    if partial.exists():
        shutil.rmtree(partial)
    partial.mkdir(parents=True)
    try:
        pockets = extract_pockets(paths, partial)
        counts = read_pairs(paths, pockets, partial)
        downloads = publish_sources(paths, partial)
        index = {
            "schema": 1,
            "dataset": "monomer-hydrolase-active-shells",
            "version": version,
            "built_at": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
            "radii": list(RADII),
            "pocket_columns": POCKET_COLUMNS,
            "pockets": [[pdb_id, entry["chain"],
                         *[entry[f"{kind}_{radius}"] for radius in RADII for kind in ("atoms", "residues")],
                         entry["partners"], entry["pocket_partners"]]
                        for pdb_id, entry in sorted(pockets.items())],
            "pair_columns": PAIR_COLUMNS,
            "pair_counts": counts,
            "downloads": downloads,
        }
        (partial / "index.json").write_text(json.dumps(index, separators=(",", ":")), encoding="utf-8")
        partial.rename(out)
    except BaseException:
        shutil.rmtree(partial, ignore_errors=True)
        raise
    return index


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--source", type=Path, required=True, help="folder with the six supplied files")
    parser.add_argument("--out", type=Path, required=True, help="folder that receives the version folder")
    parser.add_argument("--version", default=dt.date.today().isoformat(),
                        help="version name, e.g. 2026-12-02 (default: today)")
    args = parser.parse_args(argv)
    if not re.fullmatch(r"[0-9A-Za-z][0-9A-Za-z._-]{0,63}", args.version):
        parser.error("--version may contain letters, digits, '.', '_' and '-' only")
    try:
        index = build(args.source, args.out / args.version, args.version)
    except DataError as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
    counts = index["pair_counts"]
    print(f"Built {args.out / args.version}: {len(index['pockets']):,} pockets, "
          f"{counts['rows']:,} pairs ({counts['both_pockets']:,} between pockets, "
          f"{counts['one_pocket']:,} with one pocket, {counts['no_pocket']:,} without a pocket, "
          f"{counts['skipped_empty']:,} skipped because every metric is empty)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

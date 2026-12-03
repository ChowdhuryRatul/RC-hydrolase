"""Tests for build_monomer_data.py. Run: python3 -m unittest discover -s scripts"""
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_monomer_data as builder  # noqa: E402

ATOM = "ATOM  {serial:5d}  CA  {res} {chain}{resi:4d}      1.000   2.000   3.000  1.00  0.00           C  \n"


def pocket(chain, residues):
    lines = [ATOM.format(serial=i + 1, res="ALA", chain=chain, resi=r) for i, r in enumerate(residues)]
    return "".join(lines) + "TER\nEND   \n"


def header(radius):
    return ",".join(["pdb_1", "pdb_2", *builder.SHARED, *[f"{m}_{radius}" for m in builder.PER_RADIUS]])


class BuildTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.source = self.root / "source"
        self.source.mkdir()
        self.pockets = {"1ABC": ("A", [1, 2]), "2XYZ": ("B", [5, 6, 6, 7])}
        # 1ABC-2XYZ: both pockets; 1ABC-3QQQ: one pocket; 3QQQ-4RRR: no pocket; 1ABC-5SSS: all empty.
        self.rows = {
            radius: [
                f"1ABC,2XYZ,93.5,0.9975,{offset}0.9,0.8,,0.7,0.6,0.5,0.4",
                f"1ABC,3QQQ,40.1,0.51,{offset}0.3,0.2,0.1,0.11,0.12,0.13,0.14",
                "3QQQ,4RRR,10,0.2,0.1,0.1,0.1,0.1,0.1,0.1,0.1",
                "1ABC,5SSS,,,,,,,,,",
            ]
            for radius, offset in (("5A", ""), ("10A", ""), ("15A", ""))
        }
        self.write_sources()

    def tearDown(self):
        self.tmp.cleanup()

    def write_sources(self, extra_member=None):
        for radius in builder.RADII:
            with zipfile.ZipFile(self.source / f"pockets_{radius}.zip", "w") as archive:
                archive.writestr(f"pockets_{radius}/", "")
                for pdb_id, (chain, residues) in self.pockets.items():
                    archive.writestr(f"pockets_{radius}/pocket_{pdb_id}_{chain}.pdb", pocket(chain, residues))
                if extra_member:
                    archive.writestr(extra_member, "x")
            (self.source / f"{radius}_pair_similarity.csv").write_text(
                header(radius) + "\n" + "\n".join(self.rows[radius]) + "\n")

    def build(self):
        return builder.build(self.source, self.root / "out" / "v1", "v1")

    def test_builds_index_pairs_and_pockets(self):
        index = self.build()
        out = self.root / "out" / "v1"
        self.assertEqual(index["pocket_columns"][:4], ["pdb_id", "chain", "atoms_5A", "residues_5A"])
        self.assertEqual(index["pockets"], [["1ABC", "A", 2, 2, 2, 2, 2, 2, 2, 1],
                                            ["2XYZ", "B", 4, 3, 4, 3, 4, 3, 1, 1]])
        self.assertEqual(index["pair_counts"], {"rows": 4, "skipped_empty": 1, "both_pockets": 1,
                                                "one_pocket": 1, "no_pocket": 1})
        pairs = json.loads((out / "pairs" / "1ABC.json").read_text())
        self.assertEqual(pairs["columns"], builder.PAIR_COLUMNS)
        self.assertEqual(len(pairs["columns"]), 25)
        first, second = pairs["rows"]
        self.assertEqual(first[:4], ["2XYZ", 1, 93.5, 0.9975])
        self.assertEqual(first[4:11], [0.9, 0.8, None, 0.7, 0.6, 0.5, 0.4])
        self.assertEqual(second[:2], ["3QQQ", 0])
        reverse = json.loads((out / "pairs" / "2XYZ.json").read_text())["rows"]
        self.assertEqual([row[0] for row in reverse], ["1ABC"])
        source = zipfile.ZipFile(self.source / "pockets_10A.zip").read("pockets_10A/pocket_2XYZ_B.pdb")
        self.assertEqual((out / "pockets" / "10A" / "pocket_2XYZ_B.pdb").read_bytes(), source)
        self.assertEqual(sorted(d["name"] for d in index["downloads"]),
                         sorted(p.name for p in self.source.iterdir()))
        self.assertFalse((self.root / "out" / "v1.partial").exists())

    def test_rejects_mismatched_pairs_between_radii(self):
        self.rows["10A"][0] = self.rows["10A"][0].replace("93.5", "90.0")
        self.write_sources()
        with self.assertRaisesRegex(builder.DataError, "differ between 5A and 10A"):
            self.build()
        self.assertFalse((self.root / "out" / "v1").exists())
        self.assertFalse((self.root / "out" / "v1.partial").exists())

    def test_rejects_unexpected_zip_entries(self):
        self.write_sources(extra_member="../evil.pdb")
        with self.assertRaisesRegex(builder.DataError, "unexpected entry"):
            self.build()

    def test_rejects_non_numeric_values(self):
        self.rows["15A"][1] = self.rows["15A"][1].replace("0.14", "n/a")
        self.write_sources()
        with self.assertRaisesRegex(builder.DataError, "not a number"):
            self.build()

    def test_rejects_wrong_columns(self):
        (self.source / "5A_pair_similarity.csv").write_text("pdb_1,pdb_2,score\n1ABC,2XYZ,1\n")
        with self.assertRaisesRegex(builder.DataError, "columns are"):
            self.build()

    def test_refuses_to_overwrite_a_version(self):
        self.build()
        with self.assertRaisesRegex(builder.DataError, "already exists"):
            self.build()


if __name__ == "__main__":
    unittest.main()

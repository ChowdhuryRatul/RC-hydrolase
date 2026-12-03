import { useEffect, useState } from "react";

// Monomer active-shell data is served from a separate static host (it is several GB):
//   <base>/monomer/latest.json                  {"version": "..."}  (never cached)
//   <base>/monomer/<version>/index.json         pockets and column definitions
//   <base>/monomer/<version>/pairs/<ID>.json    similarity pairs of one pocket
//   <base>/monomer/<version>/pockets/<R>/pocket_<ID>_<CHAIN>.pdb
//   <base>/monomer/<version>/downloads/<file>   the source zips and CSVs
// It is built by scripts/build_monomer_data.py; see docs/MONOMER_DATA.md.
const DEFAULT_DATA_BASE = "https://activeshell-data.structf.studio";

const dataBase = (
  import.meta.env.VITE_ACTIVESHELL_DATA_BASE || DEFAULT_DATA_BASE
).replace(/\/+$/, "");

export const RADII = ["5A", "10A", "15A"];
export const radiusLabel = (radius) => radius.replace("A", " Å");

// Similarity columns, in the order of the source CSVs. "Radius" columns exist once per radius.
export const SIMILARITY_METRICS = [
  { key: "needle_sequence_similarity_pct", label: "Sequence similarity (%)", tool: "EMBOSS Needle" },
  { key: "usalign_tm_full_structure", label: "TM-score, full structure", tool: "US-align" },
  { key: "usalign_tm_pocket", label: "TM-score, active shell", tool: "US-align", radius: true },
  { key: "foldseek_lolalign_tm", label: "LoL-align TM-score", tool: "Foldseek", radius: true },
  { key: "voronota_cad_score", label: "CAD-score", tool: "Voronota", radius: true },
  { key: "pocketmatch_p_min", label: "PocketMatch Pmin", tool: "PocketMatch", radius: true },
  { key: "pocketmatch_p_max", label: "PocketMatch Pmax", tool: "PocketMatch", radius: true },
  { key: "distogram_jaccard_ca", label: "Distogram Jaccard (Cα)", tool: "Distogram", radius: true },
  { key: "distogram_jaccard_cb", label: "Distogram Jaccard (Cβ)", tool: "Distogram", radius: true },
];

export const metricColumn = (metric, radius) =>
  metric.radius ? `${metric.key}_${radius}` : metric.key;

async function getJson(url, cache) {
  const response = await fetch(url, cache ? { cache } : undefined);
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
  return response.json();
}

let datasetPromise = null;

// The current data version and its index (fetched once per page load).
export function loadMonomerDataset() {
  if (!datasetPromise) {
    datasetPromise = (async () => {
      const latest = await getJson(`${dataBase}/monomer/latest.json`, "no-cache");
      if (!/^[0-9A-Za-z._-]+$/.test(latest.version ?? "")) {
        throw new Error("Unexpected monomer data version");
      }
      const base = `${dataBase}/monomer/${latest.version}`;
      const index = await getJson(`${base}/index.json`);
      const column = (name) => index.pocket_columns.indexOf(name);
      const pockets = index.pockets.map((row) => {
        const pocket = { pdbId: row[column("pdb_id")], chain: row[column("chain")] };
        for (const radius of RADII) {
          pocket[`atoms_${radius}`] = row[column(`atoms_${radius}`)];
          pocket[`residues_${radius}`] = row[column(`residues_${radius}`)];
        }
        pocket.partners = row[column("partners")];
        pocket.pocketPartners = row[column("pocket_partners")];
        return pocket;
      });
      return {
        base,
        version: index.version,
        pockets,
        byId: new Map(pockets.map((pocket) => [pocket.pdbId, pocket])),
        pairCounts: index.pair_counts,
        downloads: index.downloads.map((file) => ({
          ...file,
          url: `${base}/downloads/${encodeURIComponent(file.name)}`,
        })),
      };
    })().catch((error) => {
      datasetPromise = null; // allow a retry on the next visit
      throw error;
    });
  }
  return datasetPromise;
}

export function useMonomerDataset() {
  const [state, setState] = useState({ dataset: null, error: null });
  useEffect(() => {
    let active = true;
    loadMonomerDataset()
      .then((dataset) => active && setState({ dataset, error: null }))
      .catch((error) => {
        console.error("Unable to load the monomer active-shell data:", error);
        if (active) setState({ dataset: null, error });
      });
    return () => {
      active = false;
    };
  }, []);
  return state;
}

export const pocketFileName = (pocket) => `pocket_${pocket.pdbId}_${pocket.chain}.pdb`;

export const pocketFileUrl = (dataset, pocket, radius) =>
  `${dataset.base}/pockets/${radius}/${pocketFileName(pocket)}`;

export async function loadPocketFile(dataset, pocket, radius, signal) {
  const response = await fetch(pocketFileUrl(dataset, pocket, radius), { signal });
  if (!response.ok) {
    throw new Error(`Pocket file request returned ${response.status}`);
  }
  return response.text();
}

// Similarity pairs of one pocket as objects keyed by the source column names.
export async function loadPairs(dataset, pdbId, signal) {
  const response = await fetch(`${dataset.base}/pairs/${pdbId}.json`, { signal });
  if (!response.ok) {
    throw new Error(`Similarity request returned ${response.status}`);
  }
  const { columns, rows } = await response.json();
  return rows.map((row) => {
    const pair = {};
    columns.forEach((name, index) => {
      pair[name] = row[index];
    });
    pair.partner_has_pocket = pair.partner_has_pocket === 1;
    return pair;
  });
}

export const formatBytes = (bytes) =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(2)} GB`
    : bytes >= 1e6
      ? `${(bytes / 1e6).toFixed(0)} MB`
      : `${Math.max(1, Math.round(bytes / 1e3))} KB`;

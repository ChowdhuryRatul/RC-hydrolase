import Papa from "papaparse";
import { useEffect, useState } from "react";

// The main-page table. To update it, replace this file (keeping the column names) and deploy.
export const SUPPLEMENTARY_DATA_URL = `${import.meta.env.BASE_URL}data/Hydrolase_Supplementary_Data_1.csv`;

export const SUPPLEMENTARY_FIELDS = [
  "PDB_ID",
  "EC_number",
  "EC_confidence",
  "SCOP_CATH_fold_class",
  "SCOP_CATH_fold_type",
  "Chain_count",
  "Pocket_classification",
  "Annotated_catalytic_residue_numbers",
];

// RCSB PDB's interactive 3D structure viewer (Mol*).
export const rcsbStructureViewUrl = (pdbId) =>
  `https://www.rcsb.org/3d-view/${encodeURIComponent(pdbId)}`;

// Several columns list more than one value separated by ";".
export const splitMultiValue = (value) =>
  value
    ? value
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

export function parseSupplementaryCsv(text) {
  const { data, errors, meta } = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
  });
  const missing = SUPPLEMENTARY_FIELDS.filter(
    (field) => !meta.fields?.includes(field)
  );
  if (missing.length > 0) {
    throw new Error(`Data file is missing columns: ${missing.join(", ")}`);
  }
  if (errors.length > 0) {
    const [first] = errors;
    throw new Error(`Data file line ${first.row + 2}: ${first.message}`);
  }
  return data.map((row) => ({
    ...row,
    ecConfidence: Number.parseFloat(row.EC_confidence),
    chainCount: Number.parseInt(row.Chain_count, 10),
  }));
}

export function useSupplementaryData() {
  const [state, setState] = useState({ rows: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetch(SUPPLEMENTARY_DATA_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Data file request returned ${response.status}`);
        }
        return response.text();
      })
      .then((text) => setState({ rows: parseSupplementaryCsv(text), error: null }))
      .catch((error) => {
        if (error.name === "AbortError") return;
        console.error("Unable to load the ActiveShell data table:", error);
        setState({ rows: [], error });
      });
    return () => controller.abort();
  }, []);

  return state;
}

export function downloadRowsAsCsv(rows, filename) {
  const csv = Papa.unparse(
    {
      fields: SUPPLEMENTARY_FIELDS,
      data: rows.map((row) => SUPPLEMENTARY_FIELDS.map((field) => row[field])),
    },
    { newline: "\n" }
  );
  const url = URL.createObjectURL(
    new Blob([`${csv}\n`], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

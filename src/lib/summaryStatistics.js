import Papa from "papaparse";
import { useEffect, useState } from "react";

// Homepage "Database distribution". To update it, replace this file (same columns) and deploy.
// Columns: dataset, dimension, category, count, fraction — one row per category, all categories.
export const SUMMARY_STATISTICS_URL = `${import.meta.env.BASE_URL}data/db_summary_statistics.csv`;

const FIELDS = ["dataset", "dimension", "category", "count", "fraction"];
export const TOP_CATEGORIES = 10;

const DIMENSION_LABELS = {
  EC_digit2: "EC number (digit 2)",
  Fold_type: "Fold type",
  Organism: "Organism",
};

export const dimensionLabel = (dimension) =>
  DIMENSION_LABELS[dimension] ?? dimension.replace(/_/g, " ");

// Each dimension's largest categories plus one "Other" slice, largest first.
export function summarizeStatistics(text) {
  const { data, errors, meta } = Papa.parse(text, { header: true, skipEmptyLines: true });
  const missing = FIELDS.filter((field) => !meta.fields?.includes(field));
  if (missing.length > 0) {
    throw new Error(`Statistics file is missing columns: ${missing.join(", ")}`);
  }
  if (errors.length > 0) {
    throw new Error(`Statistics file line ${errors[0].row + 2}: ${errors[0].message}`);
  }
  const groups = new Map();
  for (const row of data) {
    const count = Number(row.count);
    if (!Number.isFinite(count) || count < 0) {
      throw new Error(`Statistics file: invalid count ${JSON.stringify(row.count)}`);
    }
    if (!groups.has(row.dimension)) groups.set(row.dimension, []);
    groups.get(row.dimension).push({ category: row.category, count });
  }
  return [...groups].map(([dimension, rows]) => {
    rows.sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    const slices = rows.slice(0, TOP_CATEGORIES);
    const rest = rows.slice(TOP_CATEGORIES);
    if (rest.length > 0) {
      slices.push({
        category: "Other",
        count: rest.reduce((sum, row) => sum + row.count, 0),
        otherCategories: rest.length,
      });
    }
    return {
      dimension,
      label: dimensionLabel(dimension),
      total,
      categories: rows.length,
      slices: slices.map((slice) => ({ ...slice, fraction: total ? slice.count / total : 0 })),
    };
  });
}

export function useSummaryStatistics() {
  const [state, setState] = useState({ summaries: null, error: null });
  useEffect(() => {
    let active = true;
    fetch(SUMMARY_STATISTICS_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`Statistics request returned ${response.status}`);
        return response.text();
      })
      .then((text) => active && setState({ summaries: summarizeStatistics(text), error: null }))
      .catch((error) => {
        console.error("Unable to load the database statistics:", error);
        if (active) setState({ summaries: [], error });
      });
    return () => {
      active = false;
    };
  }, []);
  return state;
}

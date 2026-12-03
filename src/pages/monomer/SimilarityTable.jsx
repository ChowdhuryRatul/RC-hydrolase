/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Empty, Input, Segmented, Switch, Table, Tooltip } from "antd";
import { ExportOutlined, SearchOutlined } from "@ant-design/icons";

import {
  RADII,
  SIMILARITY_METRICS,
  loadPairs,
  metricColumn,
  radiusLabel,
} from "../../lib/monomerData";
import { rcsbStructureViewUrl, downloadRowsAsCsv } from "../../lib/supplementaryData";

const DEFAULT_SORT = { columnKey: "usalign_tm_pocket", order: "descend" };

// Numeric sort that keeps missing values at the bottom in both directions.
const numericSorter = (column) => (a, b, order) => {
  const x = a[column];
  const y = b[column];
  if (x == null || y == null) {
    if (x == null && y == null) return 0;
    const missingLast = x == null ? 1 : -1;
    return order === "descend" ? -missingLast : missingLast;
  }
  return x - y;
};

const SimilarityTable = ({ dataset, pocket }) => {
  const [pairs, setPairs] = useState(null);
  const [error, setError] = useState(null);
  const [radius, setRadius] = useState("5A");
  const [onlyPockets, setOnlyPockets] = useState(false);
  const [query, setQuery] = useState("");
  const [sortedInfo, setSortedInfo] = useState(DEFAULT_SORT);

  useEffect(() => {
    const controller = new AbortController();
    setPairs(null);
    setError(null);
    setQuery("");
    loadPairs(dataset, pocket.pdbId, controller.signal)
      .then(setPairs)
      .catch((reason) => {
        if (reason.name === "AbortError") return;
        console.error("Unable to load the similarity pairs:", reason);
        setError(reason);
      });
    return () => controller.abort();
  }, [dataset, pocket]);

  const shown = useMemo(() => {
    const term = query.trim().toUpperCase();
    return (pairs ?? []).filter(
      (pair) =>
        (!onlyPockets || pair.partner_has_pocket) && (!term || pair.partner.includes(term))
    );
  }, [pairs, onlyPockets, query]);

  const sortOrder = (key) => (sortedInfo.columnKey === key ? sortedInfo.order : null);

  const columns = [
    {
      title: "Structure",
      dataIndex: "partner",
      key: "partner",
      fixed: "left",
      width: 130,
      sorter: (a, b) => a.partner.localeCompare(b.partner),
      sortOrder: sortOrder("partner"),
      render: (partner, pair) =>
        pair.partner_has_pocket ? (
          <Link className="pdb-link" to={`/monomer/${partner}`} title={`Open the ${partner} active shells`}>
            {partner}
          </Link>
        ) : (
          <a
            className="pdb-link pdb-link-external"
            href={rcsbStructureViewUrl(partner)}
            target="_blank"
            rel="noopener noreferrer"
            title={`${partner} has no monomer active shell. View its structure at RCSB PDB.`}
          >
            {partner}
            <ExportOutlined aria-hidden="true" />
          </a>
        ),
    },
    ...SIMILARITY_METRICS.map((metric) => {
      const column = metricColumn(metric, radius);
      return {
        title: (
          <Tooltip title={`${metric.tool} · column ${column}`}>
            <span>{metric.label}</span>
          </Tooltip>
        ),
        dataIndex: column,
        key: metric.key,
        width: 150,
        align: "right",
        sorter: numericSorter(column),
        sortOrder: sortOrder(metric.key),
        render: (value) => (value == null ? <span className="missing-value">—</span> : value),
      };
    }),
  ];

  const handleDownload = () => {
    const fields = ["pdb_1", "pdb_2", ...SIMILARITY_METRICS.map((metric) => metricColumn(metric, radius))];
    downloadRowsAsCsv(
      shown.map((pair) => ({ ...pair, pdb_1: pocket.pdbId, pdb_2: pair.partner })),
      `${pocket.pdbId}_${radius}_pair_similarity.csv`,
      fields
    );
  };

  const withPocket = pairs?.filter((pair) => pair.partner_has_pocket).length ?? 0;

  return (
    <section className="result-card similarity-card">
      <div className="viewer-heading similarity-heading">
        <div>
          <h3>Similar structures</h3>
          <p>
            {pairs === null
              ? "Loading similarity pairs…"
              : `${pairs.length.toLocaleString()} structures, ${withPocket.toLocaleString()} with a monomer active shell.`}
          </p>
        </div>
        <Segmented
          aria-label="Active-shell radius"
          options={RADII.map((value) => ({ label: radiusLabel(value), value }))}
          value={radius}
          onChange={setRadius}
        />
      </div>

      {error ? (
        <Alert
          type="error"
          showIcon
          message="The similarity pairs could not be loaded."
          description="Please refresh the page. If the problem continues, contact the Chowdhury Lab."
        />
      ) : pairs !== null && pairs.length === 0 ? (
        <Empty description="No similarity pairs are available for this structure." />
      ) : (
        <>
          <div className="table-toolbar similarity-toolbar">
            <div className="similarity-filters">
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Find a PDB ID"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Find a PDB ID among similar structures"
              />
              <label className="shell-switch">
                <Switch size="small" checked={onlyPockets} onChange={setOnlyPockets} />
                Only monomer active shells
              </label>
            </div>
            <div className="table-actions">
              <Button className="rc-button" onClick={() => setSortedInfo(DEFAULT_SORT)}>
                Reset sort
              </Button>
              <Tooltip title={`Download the rows shown, with the ${radiusLabel(radius)} columns, as CSV.`}>
                <Button
                  className="rc-button rc-button-primary"
                  disabled={shown.length === 0}
                  onClick={handleDownload}
                >
                  Download CSV
                </Button>
              </Tooltip>
            </div>
          </div>
          <Table
            className="rc-table rc-table-static"
            rowKey="partner"
            columns={columns}
            dataSource={shown}
            loading={pairs === null}
            onChange={(pagination, filters, sorter) =>
              setSortedInfo(sorter.order ? sorter : { columnKey: null, order: null })
            }
            pagination={{
              position: ["bottomRight"],
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (total) => `${total.toLocaleString()} rows`,
            }}
            scroll={{ x: 1480 }}
            showSorterTooltip={{ target: "sorter-icon" }}
          />
          <p className="similarity-note">
            Sequence similarity and the full-structure TM-score do not depend on the radius;
            the other columns are for the selected radius. — means no value in the source data.
          </p>
        </>
      )}
    </section>
  );
};

export default SimilarityTable;

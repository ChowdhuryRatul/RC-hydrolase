import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Button, Input, Select, Table, Tooltip } from "antd";
import { DownloadOutlined, SearchOutlined } from "@ant-design/icons";

import EcNumbers from "../../components/EcNumbers";
import {
  RADII,
  formatBytes,
  radiusLabel,
  useMonomerDataset,
} from "../../lib/monomerData";
import {
  downloadRowsAsCsv,
  splitMultiValue,
  useSupplementaryData,
} from "../../lib/supplementaryData";
import "./monomer.css";

const NOT_ASSIGNED = "__not_assigned__";
const NO_ROWS = [];
const EXPORT_FIELDS = [
  "PDB_ID", "Chain", "EC_number", "SCOP_CATH_fold_class", "Pocket_classification",
  ...RADII.map((radius) => `Residues_${radius}`),
  "Similar_structures", "Similar_monomer_active_shells",
];

const byText = (field) => (a, b) =>
  a[field].localeCompare(b[field], undefined, { numeric: true });
const byNumber = (field) => (a, b) => a[field] - b[field];

const MonomerListContent = () => {
  const navigate = useNavigate();
  const { dataset, error } = useMonomerDataset();
  const { byId: annotations } = useSupplementaryData();
  const [filteredInfo, setFilteredInfo] = useState({});
  const [sortedInfo, setSortedInfo] = useState({});
  const [currentRows, setCurrentRows] = useState(null);

  const rows = useMemo(() => {
    if (!dataset) return NO_ROWS;
    return dataset.pockets.map((pocket) => {
      const annotation = annotations?.get(pocket.pdbId);
      return {
        ...pocket,
        ecNumber: annotation?.EC_number ?? "",
        foldClass: annotation?.SCOP_CATH_fold_class ?? "",
        pocketClass: annotation?.Pocket_classification ?? "",
      };
    });
  }, [dataset, annotations]);

  const shownRows = currentRows ?? rows;
  const isFiltered = currentRows !== null && currentRows.length !== rows.length;

  const foldClassFilters = useMemo(() => {
    const classes = new Set(rows.flatMap((row) => splitMultiValue(row.foldClass)));
    return [
      ...[...classes]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((value) => ({ text: value, value })),
      { text: "Not assigned", value: NOT_ASSIGNED },
    ];
  }, [rows]);

  const pocketFilters = useMemo(
    () =>
      [...new Set(rows.map((row) => row.pocketClass || NOT_ASSIGNED))]
        .sort()
        .map((value) => ({ text: value === NOT_ASSIGNED ? "Not assigned" : value, value })),
    [rows]
  );

  const searchOptions = useMemo(
    () => rows.map((row) => ({ value: row.pdbId, label: row.pdbId })),
    [rows]
  );

  const sortOrder = (key) => (sortedInfo.columnKey === key ? sortedInfo.order : null);

  const textSearch = (field, label) => ({
    filterDropdown: ({ setSelectedKeys, selectedKeys, confirm, clearFilters }) => (
      <div style={{ padding: 8, width: 220 }} onKeyDown={(event) => event.stopPropagation()}>
        <Input.Search
          autoFocus
          placeholder={`Search ${label}`}
          value={selectedKeys[0]}
          onChange={(event) => setSelectedKeys(event.target.value ? [event.target.value] : [])}
          onSearch={() => confirm()}
          enterButton
        />
        <Button size="small" style={{ marginTop: 8 }} onClick={() => clearFilters?.()}>
          Reset
        </Button>
      </div>
    ),
    filteredValue: filteredInfo[field] || null,
    onFilter: (value, record) =>
      record[field].toLowerCase().includes(String(value).trim().toLowerCase()),
    filterIcon: (filtered) => (
      <SearchOutlined style={{ color: filtered ? "#1677ff" : undefined }} />
    ),
  });

  const columns = [
    {
      title: "PDB ID",
      dataIndex: "pdbId",
      key: "pdbId",
      fixed: "left",
      width: 110,
      ...textSearch("pdbId", "PDB ID"),
      sorter: byText("pdbId"),
      sortOrder: sortOrder("pdbId"),
      render: (pdbId) => (
        <Link className="pdb-link" to={`/monomer/${pdbId}`} title={`Open the ${pdbId} active shells`}>
          {pdbId}
        </Link>
      ),
    },
    { title: "Chain", dataIndex: "chain", key: "chain", width: 80 },
    {
      title: "EC number",
      dataIndex: "ecNumber",
      key: "ecNumber",
      width: 150,
      ...textSearch("ecNumber", "EC number"),
      sorter: byText("ecNumber"),
      sortOrder: sortOrder("ecNumber"),
      render: (value) => <EcNumbers value={value} />,
      ellipsis: true,
    },
    {
      title: "SCOP/CATH fold class",
      dataIndex: "foldClass",
      key: "foldClass",
      width: 210,
      filters: foldClassFilters,
      filteredValue: filteredInfo.foldClass || null,
      onFilter: (value, record) =>
        value === NOT_ASSIGNED
          ? !record.foldClass
          : splitMultiValue(record.foldClass).includes(value),
      render: (value) => splitMultiValue(value).join("; ") || "—",
      ellipsis: true,
    },
    {
      title: "Pocket classification",
      dataIndex: "pocketClass",
      key: "pocketClass",
      width: 170,
      filters: pocketFilters,
      filteredValue: filteredInfo.pocketClass || null,
      onFilter: (value, record) => (record.pocketClass || NOT_ASSIGNED) === value,
      render: (value) => value || "—",
    },
    ...RADII.map((radius) => ({
      title: `Residues ${radiusLabel(radius)}`,
      dataIndex: `residues_${radius}`,
      key: `residues_${radius}`,
      width: 120,
      align: "right",
      sorter: byNumber(`residues_${radius}`),
      sortOrder: sortOrder(`residues_${radius}`),
    })),
    {
      title: (
        <Tooltip title="Structures in the similarity data paired with this one (in parentheses: those with a monomer active shell)">
          <span>Similar structures</span>
        </Tooltip>
      ),
      dataIndex: "partners",
      key: "partners",
      width: 150,
      align: "right",
      sorter: byNumber("partners"),
      sortOrder: sortOrder("partners"),
      render: (value, row) => `${value.toLocaleString()} (${row.pocketPartners.toLocaleString()})`,
    },
  ];

  const handleDownload = () => {
    downloadRowsAsCsv(
      shownRows.map((row) => ({
        PDB_ID: row.pdbId,
        Chain: row.chain,
        EC_number: row.ecNumber,
        SCOP_CATH_fold_class: row.foldClass,
        Pocket_classification: row.pocketClass,
        ...Object.fromEntries(RADII.map((radius) => [`Residues_${radius}`, row[`residues_${radius}`]])),
        Similar_structures: row.partners,
        Similar_monomer_active_shells: row.pocketPartners,
      })),
      isFiltered ? "ActiveShell_monomer_active_shells_filtered.csv" : "ActiveShell_monomer_active_shells.csv",
      EXPORT_FIELDS
    );
  };

  const clearAll = () => {
    setFilteredInfo({});
    setSortedInfo({});
    setCurrentRows(null);
  };

  return (
    <div className="database-page monomer-page">
      <div className="database-grid">
        <section>
          <div className="section-head">
            <span className="section-badge">MONOMER</span>
            <div>
              <h2>Monomer hydrolase active shells</h2>
              <p className="section-copy">
                Active shells of single-chain hydrolase structures at 5 Å, 10 Å and 15 Å.
                Open an entry to view the three shells side by side and compare it with
                similar structures.
              </p>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-heading">
              <div>
                <h3>PDB search</h3>
                <p>Go straight to a monomer active shell.</p>
              </div>
              <span className="blue-dot" aria-hidden="true" />
            </div>
            <Select
              className="rc-search-select"
              placeholder="Search for a PDB ID"
              showSearch
              suffixIcon={<SearchOutlined />}
              loading={!dataset && !error}
              options={searchOptions}
              filterOption={(input, option) =>
                option.value.startsWith(input.trim().toUpperCase())
              }
              onSelect={(pdbId) => navigate(`/monomer/${pdbId}`)}
              aria-label="Search for a PDB ID"
            />
          </div>

          <div className="panel-card">
            <div className="panel-heading">
              <div>
                <h3>Data set</h3>
                <p>
                  {dataset
                    ? `Version ${dataset.version} · ${dataset.pockets.length.toLocaleString()} structures · ${dataset.pairCounts.rows.toLocaleString()} similarity pairs per radius`
                    : "Loading…"}
                </p>
              </div>
              <span className="blue-dot" aria-hidden="true" />
            </div>
            <ul className="download-list">
              {(dataset?.downloads ?? []).map((file) => (
                <li key={file.name}>
                  <a href={file.url} download>
                    <DownloadOutlined aria-hidden="true" />
                    <span>{file.name}</span>
                  </a>
                  <small>
                    {file.description} · {formatBytes(file.bytes)}
                  </small>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <div className="section-head">
            <span className="section-badge">DATA</span>
            <div>
              <h2>Monomer active shells</h2>
              <p className="section-copy">
                Filter or sort any column, click a PDB ID to open its active shells, or
                download the current result set as CSV.
              </p>
            </div>
          </div>

          <div className="result-card">
            {error && (
              <Alert
                type="error"
                showIcon
                style={{ marginBottom: 14 }}
                message="The monomer active-shell data could not be loaded."
                description="Please refresh the page. If the problem continues, contact the Chowdhury Lab."
              />
            )}
            <div className="table-toolbar">
              <p className="table-count">
                {!dataset
                  ? "Loading structures…"
                  : isFiltered
                    ? `${shownRows.length.toLocaleString()} of ${rows.length.toLocaleString()} structures`
                    : `${rows.length.toLocaleString()} structures`}
              </p>
              <div className="table-actions">
                <Button className="rc-button" onClick={clearAll}>
                  Clear
                </Button>
                <Tooltip title="Download the rows matching the current filters and sort order as CSV.">
                  <Button
                    className="rc-button rc-button-primary"
                    disabled={shownRows.length === 0}
                    onClick={handleDownload}
                  >
                    Download data
                  </Button>
                </Tooltip>
              </div>
            </div>
            <Table
              className="rc-table rc-table-static"
              rowKey="pdbId"
              columns={columns}
              dataSource={rows}
              loading={!dataset && !error}
              onChange={(pagination, filters, sorter, extra) => {
                setFilteredInfo(filters);
                setSortedInfo(sorter);
                setCurrentRows(extra.currentDataSource);
              }}
              pagination={{
                position: ["bottomRight"],
                showSizeChanger: true,
                pageSizeOptions: [10, 20, 50, 100],
              }}
              scroll={{ x: 1260 }}
              showSorterTooltip={{ target: "sorter-icon" }}
            />
          </div>
        </section>
      </div>
    </div>
  );
};

export default MonomerListContent;

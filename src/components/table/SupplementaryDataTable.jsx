import { useMemo, useRef, useState } from "react";
import { Alert, Button, Input, Space, Table, Tooltip } from "antd";
import { ExportOutlined, SearchOutlined } from "@ant-design/icons";

import "./styles.css";
import EcNumbers from "../EcNumbers";
import {
  downloadRowsAsCsv,
  rcsbStructureViewUrl,
  splitMultiValue,
  useSupplementaryData,
} from "../../lib/supplementaryData";

const { Search } = Input;

const NOT_ASSIGNED = "__not_assigned__";
const EMPTY = "—";
const NO_ROWS = [];

const byText = (field) => (a, b) =>
  a[field].localeCompare(b[field], undefined, { numeric: true });
const byNumber = (field) => (a, b) => a[field] - b[field];
const showList = (value) => splitMultiValue(value).join("; ") || EMPTY;

const SupplementaryDataTable = () => {
  const { rows, error } = useSupplementaryData();
  const [filteredInfo, setFilteredInfo] = useState({});
  const [sortedInfo, setSortedInfo] = useState({});
  // Filtered and sorted rows as shown; null means every row in file order.
  const [currentRows, setCurrentRows] = useState(null);
  const searchInput = useRef(null);

  const allRows = rows ?? NO_ROWS;
  const shownRows = currentRows ?? allRows;
  const isFiltered = currentRows !== null && currentRows.length !== allRows.length;

  const foldClassFilters = useMemo(() => {
    const classes = new Set(
      allRows.flatMap((row) => splitMultiValue(row.SCOP_CATH_fold_class))
    );
    return [
      ...[...classes]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((value) => ({ text: value, value })),
      { text: "Not assigned", value: NOT_ASSIGNED },
    ];
  }, [allRows]);

  const pocketFilters = useMemo(
    () =>
      [...new Set(allRows.map((row) => row.Pocket_classification))]
        .sort()
        .map((value) => ({ text: value, value })),
    [allRows]
  );

  const handleChange = (pagination, filters, sorter, extra) => {
    setFilteredInfo(filters);
    setSortedInfo(sorter);
    setCurrentRows(extra.currentDataSource);
  };

  const clearAll = () => {
    setFilteredInfo({});
    setSortedInfo({});
    setCurrentRows(null);
  };

  const handleDownload = () => {
    downloadRowsAsCsv(
      shownRows,
      isFiltered
        ? "ActiveShell_Hydrolase_Supplementary_Data_1_filtered.csv"
        : "Hydrolase_Supplementary_Data_1.csv"
    );
  };

  const sortOrder = (key) =>
    sortedInfo.columnKey === key ? sortedInfo.order : null;

  const searchable = (field, label) => ({
    filterDropdown: ({ setSelectedKeys, selectedKeys, confirm, clearFilters, close }) => (
      <div style={{ padding: 8 }} onKeyDown={(event) => event.stopPropagation()}>
        <Search
          ref={searchInput}
          placeholder={`Search ${label}`}
          value={selectedKeys[0]}
          onChange={(event) =>
            setSelectedKeys(event.target.value ? [event.target.value] : [])
          }
          onSearch={() => confirm()}
          style={{ marginBottom: 8, display: "block" }}
          enterButton
        />
        <Space style={{ width: "100%" }} align="end" direction="vertical">
          <div>
            <Button onClick={() => clearFilters?.()} size="small">
              Reset
            </Button>
            <Button type="link" size="small" onClick={() => close()}>
              Close
            </Button>
          </div>
        </Space>
      </div>
    ),
    filteredValue: filteredInfo[field] || null,
    onFilter: (value, record) =>
      record[field].toLowerCase().includes(String(value).trim().toLowerCase()),
    onFilterDropdownOpenChange: (visible) => {
      if (visible) {
        setTimeout(() => searchInput.current?.select(), 100);
      }
    },
    filterIcon: (filtered) => (
      <SearchOutlined style={{ color: filtered ? "#1677ff" : undefined }} />
    ),
  });

  const columns = [
    {
      title: "PDB ID",
      dataIndex: "PDB_ID",
      key: "PDB_ID",
      fixed: "left",
      width: 120,
      ...searchable("PDB_ID", "PDB ID"),
      sorter: byText("PDB_ID"),
      sortOrder: sortOrder("PDB_ID"),
      render: (pdbId) => (
        <a
          className="pdb-link"
          href={rcsbStructureViewUrl(pdbId)}
          target="_blank"
          rel="noopener noreferrer"
          title={`View the 3D structure of ${pdbId} at RCSB PDB`}
        >
          {pdbId}
          <ExportOutlined aria-hidden="true" />
        </a>
      ),
    },
    {
      title: "EC number",
      dataIndex: "EC_number",
      key: "EC_number",
      width: 150,
      ...searchable("EC_number", "EC number"),
      sorter: byText("EC_number"),
      sortOrder: sortOrder("EC_number"),
      render: (value) => <EcNumbers value={value} />,
      ellipsis: true,
    },
    {
      title: "EC confidence",
      dataIndex: "EC_confidence",
      key: "EC_confidence",
      width: 130,
      sorter: byNumber("ecConfidence"),
      sortOrder: sortOrder("EC_confidence"),
    },
    {
      title: "SCOP/CATH fold class",
      dataIndex: "SCOP_CATH_fold_class",
      key: "SCOP_CATH_fold_class",
      width: 220,
      filters: foldClassFilters,
      filteredValue: filteredInfo.SCOP_CATH_fold_class || null,
      onFilter: (value, record) =>
        value === NOT_ASSIGNED
          ? !record.SCOP_CATH_fold_class
          : splitMultiValue(record.SCOP_CATH_fold_class).includes(value),
      sorter: byText("SCOP_CATH_fold_class"),
      sortOrder: sortOrder("SCOP_CATH_fold_class"),
      render: showList,
      ellipsis: true,
    },
    {
      title: "SCOP/CATH fold type",
      dataIndex: "SCOP_CATH_fold_type",
      key: "SCOP_CATH_fold_type",
      width: 300,
      ...searchable("SCOP_CATH_fold_type", "fold type"),
      sorter: byText("SCOP_CATH_fold_type"),
      sortOrder: sortOrder("SCOP_CATH_fold_type"),
      render: showList,
      ellipsis: true,
    },
    {
      title: "Chains",
      dataIndex: "Chain_count",
      key: "Chain_count",
      width: 100,
      sorter: byNumber("chainCount"),
      sortOrder: sortOrder("Chain_count"),
    },
    {
      title: "Pocket classification",
      dataIndex: "Pocket_classification",
      key: "Pocket_classification",
      width: 180,
      filters: pocketFilters,
      filteredValue: filteredInfo.Pocket_classification || null,
      onFilter: (value, record) => record.Pocket_classification === value,
      sorter: byText("Pocket_classification"),
      sortOrder: sortOrder("Pocket_classification"),
    },
    {
      title: "Annotated catalytic residues",
      dataIndex: "Annotated_catalytic_residue_numbers",
      key: "Annotated_catalytic_residue_numbers",
      width: 220,
      ...searchable("Annotated_catalytic_residue_numbers", "catalytic residues"),
      render: (value) => (value ? value.split(",").join(", ") : EMPTY),
      ellipsis: true,
    },
  ];

  return (
    <div>
      {error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 14 }}
          message="The data table could not be loaded."
          description="Please refresh the page. If the problem continues, contact the Chowdhury Lab."
        />
      )}
      <div className="table-toolbar">
        <p className="table-count">
          {rows === null
            ? "Loading structures…"
            : isFiltered
              ? `${shownRows.length.toLocaleString()} of ${allRows.length.toLocaleString()} structures`
              : `${allRows.length.toLocaleString()} structures`}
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
        rowKey="PDB_ID"
        columns={columns}
        dataSource={allRows}
        loading={rows === null}
        onChange={handleChange}
        pagination={{
          position: ["bottomRight"],
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50, 100],
        }}
        scroll={{ x: 1420 }}
        showSorterTooltip={{ target: "sorter-icon" }}
      />
    </div>
  );
};

export default SupplementaryDataTable;

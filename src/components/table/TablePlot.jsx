/* eslint-disable react/prop-types */
import { useRef, useState } from "react";
import { Button, Input, Space, Table, Tooltip } from "antd";
import { useNavigate } from "react-router-dom";

import "./styles.css";
import { SearchOutlined } from "@ant-design/icons";
import { fetchDownloadData } from "./utils";

const { Search } = Input;

const TablePlot = ({ data }) => {
  const [filteredInfo, setFilteredInfo] = useState({});
  const [sortedInfo, setSortedInfo] = useState({});

  const [filteredData, setFilteredData] = useState(data);
  const [numberData, setNumberData] = useState(data.length);

  const [isButtonDownload, setIsButtonDownload] = useState(false);

  const navigate = useNavigate();

  const handleDownload = async () => {
    setIsButtonDownload(true);

    await fetchDownloadData(filteredData);

    setIsButtonDownload(false);
  };

  const handleChange = (pagination, filters, sorter, extra) => {
    setNumberData(extra.currentDataSource.length);
    setFilteredData(extra.currentDataSource);

    setFilteredInfo(filters);
    setSortedInfo(sorter);
  };
  const clearAll = () => {
    setNumberData(data.length);
    setFilteredData(data);

    setFilteredInfo({});
    setSortedInfo({});
  };

  // search Props from Antd
  const searchInput = useRef(null);

  const getColumnSearchProps = (dataIndex) => ({
    filterDropdown: ({
      setSelectedKeys,
      selectedKeys,
      confirm,
      clearFilters,
      close,
    }) => (
      <div
        style={{
          padding: 8,
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <Search
          ref={searchInput}
          placeholder={`Search ${dataIndex}`}
          value={selectedKeys[0]}
          onChange={(e) =>
            setSelectedKeys(e.target.value ? [e.target.value] : [])
          }
          onSearch={() => confirm()}
          onPressEnter={() => confirm()}
          style={{
            marginBottom: 8,
            display: "block",
          }}
          enterButton
        />
        <Space style={{ width: "100%" }} align="end" direction="vertical">
          <div>
            <Button
              onClick={() => {
                if (clearFilters) {
                  clearFilters();
                }
              }}
              size="small"
              style={{
                width: "auto",
              }}
            >
              Reset
            </Button>
            <Button
              type="link"
              size="small"
              onClick={() => {
                close();
              }}
              color="danger"
            >
              Close
            </Button>
          </div>
        </Space>
      </div>
    ),
    filteredValue: filteredInfo[dataIndex] || null,
    onFilter: (value, record) =>
      record[dataIndex].toString().toLowerCase().includes(value.toLowerCase()),
    onFilterDropdownOpenChange: (visible) => {
      if (visible) {
        setTimeout(() => searchInput.current?.select(), 100);
      }
    },
    filterIcon: (filtered) => (
      <SearchOutlined
        style={{
          color: filtered ? "#1677ff" : undefined,
        }}
      />
    ),
  });
  // example from Antd

  const columns = [
    {
      title: "Pdb Id",
      dataIndex: "pdbId",
      key: "pdbId",
      ...getColumnSearchProps("pdbId"),
      sorter: (a, b) => a.pdbId.localeCompare(b.pdbId),
      sortOrder: sortedInfo.columnKey === "pdbId" ? sortedInfo.order : null,
      ellipsis: true,
    },
    {
      title: "Ligand",
      dataIndex: "ligand",
      key: "ligand",
      ...getColumnSearchProps("ligand"),
      sorter: (a, b) => a.ligand.localeCompare(b.ligand),
      sortOrder: sortedInfo.columnKey === "ligand" ? sortedInfo.order : null,
      ellipsis: true,
    },

    {
      title: "Residue Position",
      dataIndex: "residuePosition",
      key: "residuePosition",
      sorter: (a, b) => a.residuePosition.localeCompare(b.residuePosition),
      sortOrder:
        sortedInfo.columnKey === "residuePosition" ? sortedInfo.order : null,
      // sorter: (a, b) =>
      //   a.residuePosition.localeCompare(b.residuePosition, undefined, {
      //     numeric: true,
      //   }),
      // sortOrder:
      //   sortedInfo.columnKey === "residuePosition" ? sortedInfo.order : null,
      ellipsis: true,
    },
    {
      title: "EC Class",
      dataIndex: "ecClass",
      key: "ecClass",
      filters: [...new Set(data.map((e) => e.ecClass))]
        .toSorted((a, b) =>
          a.localeCompare(b, undefined, {
            numeric: true,
          })
        )
        .map((e) => ({ text: e, value: e })),
      filteredValue: filteredInfo.ecClass || null,
      onFilter: (value, record) => record.ecClass.includes(value),
      sorter: (a, b) => a.ecClass.localeCompare(b.ecClass),
      sortOrder: sortedInfo.columnKey === "ecClass" ? sortedInfo.order : null,
      ellipsis: true,
    },
    {
      title: "Organism",
      dataIndex: "organism",
      key: "organism",
      ...getColumnSearchProps("organism"),
      sorter: (a, b) => parseInt(a.organism) - parseInt(b.organism),
      sortOrder: sortedInfo.columnKey === "organism" ? sortedInfo.order : null,
      ellipsis: true,
    },
  ];

  return (
    <div>
      <div className="table-toolbar">
        <p className="table-count">
          {numberData.toLocaleString()} recovered structures
        </p>
        <div className="table-actions">
          <Button className="rc-button" onClick={() => clearAll()}>
            Clear
          </Button>

          <Tooltip title="Downloading the full database can take up to one minute.">
            <Button
              className="rc-button rc-button-primary"
              loading={isButtonDownload}
              disabled={isButtonDownload}
              onClick={handleDownload}
            >
              {isButtonDownload ? "Downloading..." : "Download data"}
            </Button>
          </Tooltip>
        </div>
      </div>
      <Table
        className="rc-table"
        onRow={(record) => ({
          onClick: () => navigate("/pdb/" + record.pdbId),
        })}
        rowKey={"pdbname"}
        columns={columns}
        pagination={{
          position: ["bottomRight"],
          showSizeChanger: false,
        }}
        dataSource={data ? data : []}
        onChange={handleChange}
        scroll={{ x: 720 }}
        showSorterTooltip={{
          target: "sorter-icon",
        }}
      />
    </div>
  );
};
export default TablePlot;

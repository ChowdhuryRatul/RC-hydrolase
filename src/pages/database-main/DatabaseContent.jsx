import { useState } from "react";

import { Flex, Select, Spin } from "antd";
import { useNavigate } from "react-router-dom";
import ContentSiderLayout from "../../components/layout/ContentSiderLayout";
import PieChart from "../../components/plots/PieChart";

import { SearchOutlined } from "@ant-design/icons";

import { useGlobalAppContext } from "../../app/AppProvider";
import { getPieChartData, nameMapping } from "../../components/plots/utils";
import { siderItems } from "../../lib/contants";
import TablePlot from "../../components/table/TablePlot";



const DatabaseContent = () => {
  const { pdbs, isLoading } = useGlobalAppContext();
  const [selectedKey, setSelectedKey] = useState(siderItems[0].key);

  const navigate = useNavigate();
  const tableData =
    pdbs?.map((entry) => {
      const name = entry.replace(".pdb", "");
      const portion = name.split("_");
      return {
        pdbname: entry,
        pdbId: portion[0].toUpperCase(),
        ligand: portion[1],
        residuePosition: portion[2],
        ecClass: portion[3],
        organism: portion[4],
      };
    }) ?? [];

  return (
    <div className="database-page">
      {isLoading && (
        <Spin
          tip="Loading data..."
          spinning={isLoading}
          size="large"
          fullscreen
        />
      )}
      <div className="database-grid">
        <section>
          <div className="section-head">
            <span className="section-badge">SEARCH</span>
            <div>
              <h2>Find reaction-core records</h2>
              <p className="section-copy">
                Search curated hydrolase structures by PDB ID, then inspect the
                complete protein, highlighted reaction-core residues, and
                similarity clusters.
              </p>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-heading">
              <div>
                <h3>PDB search</h3>
                <p>Prefix search across RC-Hydrolase structure IDs.</p>
              </div>
              <span className="blue-dot" aria-hidden="true" />
            </div>
            <Select
              className="rc-search-select"
              placeholder="Search for a protein in the database"
              showSearch
              suffixIcon={<SearchOutlined />}
              onSelect={(item) => navigate("pdb/" + item)}
              optionFilterProp="value"
              options={
                pdbs?.map((entry) => ({
                  value: entry.split("_")[0].toUpperCase(),
                  label: (
                    <Flex key={entry} gap={6} align="center">
                      <strong>{entry.split("_")[0].toUpperCase()}</strong>
                      <span style={{ color: "gray", fontSize: "12px" }}>
                        {entry}
                      </span>
                    </Flex>
                  ),
                })) ?? []
              }
            />
          </div>

          <div className="panel-card">
            <div className="panel-heading">
              <div>
                <h3>Database distribution</h3>
                <p>
                  Explore {pdbs?.length.toLocaleString() ?? "—"} unique
                  structures by annotation.
                </p>
              </div>
              <span className="blue-dot" aria-hidden="true" />
            </div>
            <ContentSiderLayout
              defaultSelectedKeys={selectedKey}
              items={siderItems}
              onClick={(menuObject) => setSelectedKey(menuObject.key)}
            >
              <div className="chart-frame">
                {pdbs && selectedKey ? (
                  <PieChart
                    data={getPieChartData(selectedKey, pdbs)}
                    title={nameMapping[selectedKey]}
                  />
                ) : null}
              </div>
            </ContentSiderLayout>
          </div>
        </section>

        <section>
          <div className="section-head">
            <span className="section-badge">DATA</span>
            <div>
              <h2>RC-Hydrolase database</h2>
              <p className="section-copy">
                Browse the complete reaction-core collection. Filter or sort
                any column, open a row for structure details, or download the
                current result set.
              </p>
            </div>
          </div>

          <div className="result-card">
            {pdbs ? <TablePlot data={tableData} /> : null}
          </div>
        </section>
      </div>
    </div>
  );
};

export default DatabaseContent;

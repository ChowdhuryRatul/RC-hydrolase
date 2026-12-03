import { Flex, Select, Spin } from "antd";
import { useNavigate } from "react-router-dom";

import { SearchOutlined } from "@ant-design/icons";

import { useGlobalAppContext } from "../../app/AppProvider";
import SummaryDistribution from "../../components/plots/SummaryDistribution";
import SupplementaryDataTable from "../../components/table/SupplementaryDataTable";

const DatabaseContent = () => {
  const { pdbs, isLoading } = useGlobalAppContext();

  const navigate = useNavigate();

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
              <h2>Find active-shell records</h2>
              <p className="section-copy">
                Search curated hydrolase structures by PDB ID, then inspect the
                complete protein, highlighted active-shell, and similarity
                clusters.
              </p>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-heading">
              <div>
                <h3>PDB search</h3>
                <p>Prefix search across ActiveShell structure IDs.</p>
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
                  The ten largest categories of the hydrolase catalog; the
                  rest are grouped as Other.
                </p>
              </div>
              <span className="blue-dot" aria-hidden="true" />
            </div>
            <SummaryDistribution />
          </div>
        </section>

        <section>
          <div className="section-head">
            <span className="section-badge">DATA</span>
            <div>
              <h2>Active-Shell 2026 (updated Dec, 2026)</h2>
              <p className="section-copy">
                Browse the hydrolase structure collection. Filter or sort any
                column, click a PDB ID to view its 3D structure at RCSB PDB, or
                download the current result set as CSV.
              </p>
            </div>
          </div>

          <div className="result-card">
            <SupplementaryDataTable />
          </div>
        </section>
      </div>
    </div>
  );
};

export default DatabaseContent;

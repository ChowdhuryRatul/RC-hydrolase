import { useState } from "react";
import { siderItems } from "../../lib/contants";
import { useNavigate } from "react-router-dom";
import { Flex, Select, Spin } from "antd";
import ContentSiderLayout from "../../components/layout/ContentSiderLayout";
import { SearchOutlined } from "@ant-design/icons";
import PieChart from "../../components/plots/PieChart";
import { getPieChartData, nameMapping } from "../../components/plots/utils";
import { useClusterContext } from "./ClusterProvider";
import ClusterTablePlot from "../../components/table/ClusterTablePlot";

const ClusterContent = () => {
  const { clusterPdbs, isLoading, pdbId, clusterRange } = useClusterContext();
  const [selectedKey, setSelectedKey] = useState(siderItems[0].key);

  const navigate = useNavigate();
  const tableData =
    clusterPdbs?.map((entry) => {
      const name = entry.replace(".pdb", "");
      const portion = name.split("_");
      return {
        pdbname: entry.split("_").slice(0, 5).join("_"),
        pdbId: portion[0].toUpperCase(),
        ligand: portion[1],
        residuePosition: portion[2],
        ecClass: portion[3],
        organism: portion[4],
        score: parseFloat(portion[5]).toFixed(2),
      };
    }) ?? [];

  return (
    <div className="cluster-page">
      {isLoading && (
        <Spin
          tip="Loading data..."
          spinning={isLoading}
          size="large"
          fullscreen
        />
      )}
      <div className="cluster-grid">
        <section>
          <div className="section-head">
            <span className="section-badge">FILTER</span>
            <div>
              <h2>{clusterRange}% similarity cluster</h2>
              <p className="section-copy">
                Reaction-core matches with at least {clusterRange}% similarity
                to {pdbId.toUpperCase()}.
              </p>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-heading">
              <div>
                <h3>Cluster search</h3>
                <p>Open another protein from this similarity result.</p>
              </div>
              <span className="blue-dot" aria-hidden="true" />
            </div>
            <Select
              className="rc-search-select"
              placeholder="Search for a protein in this cluster"
              showSearch
              suffixIcon={<SearchOutlined />}
              onSelect={(item) => navigate("/pdb/" + item)}
              optionFilterProp="value"
              options={
                clusterPdbs?.map((entry) => ({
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
                <h3>Cluster distribution</h3>
                <p>
                  Compare {clusterPdbs?.length.toLocaleString() ?? "—"} matched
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
                {clusterPdbs && selectedKey ? (
                  <PieChart
                    data={getPieChartData(selectedKey, clusterPdbs)}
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
              <h2>Similarity results</h2>
              <p className="section-copy">
                Sort and filter reaction-core matches, inspect their similarity
                scores, or download the current result set.
              </p>
            </div>
          </div>

          <div className="result-card">
            {clusterPdbs ? <ClusterTablePlot data={tableData} /> : null}
          </div>
        </section>
      </div>
    </div>
  );
};

export default ClusterContent;

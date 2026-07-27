import { useProteinContext } from "./ProteinProvider";

// to visualize protein structure (similar to Jmol)
import * as ThreeDmol from "3dmol/build/3Dmol.js";

import { Button, Empty, Spin } from "antd";
import Protein3DMol from "./Protein3DMol";
import "./styles.css";
import { pdbListItem } from "./utils";

import { useNavigate } from "react-router-dom";

const ProteinContent = () => {
  const {
    pdbId,
    isLoading,
    pdbIdStructure,
    pdbIdInfo,
    information,
    reactivePdb,
    sequence,
  } = useProteinContext();

  const navigate = useNavigate();

  return (
    <div className="protein-page">
      {isLoading ? (
        <Spin
          tip="Loading protein..."
          spinning={isLoading}
          size="large"
          fullscreen
        />
      ) : !sequence ? (
        <div className="empty-state">
          <Empty description={"No protein of pdb id found"} />
          <Button
            className="rc-button rc-button-primary"
            onClick={() => navigate("/")}
          >
            Back Home
          </Button>
        </div>
      ) : (
        <>
          <div className="section-head">
            <span className="section-badge">RECORD</span>
            <div>
              <h2>Reaction-core structure</h2>
              <p className="section-copy">
                Inspect the source structure, annotated reaction core,
                sequence, and direct similarity neighborhoods.
              </p>
            </div>
          </div>

          <article className="record-card">
            <div className="record-title-row">
              <div>
                <div className="record-kicker">RCSB PDB entry</div>
                <h1>
                  <a
                    href={`https://www.rcsb.org/structure/${pdbId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {pdbId}
                  </a>
                </h1>
              </div>
              <a
                className="rc-external-link"
                href={`https://www.rcsb.org/structure/${pdbId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View on RCSB
              </a>
            </div>

            <div className="protein-metadata-grid">
              {pdbListItem
                .filter((item) => pdbIdInfo[item.prop])
                .map((item) => (
                  <div className="metadata-item" key={item.prop}>
                    <span className="metadata-label">{item.text}</span>
                    <span className="metadata-value">
                      {pdbIdInfo[item.prop]}
                    </span>
                  </div>
                ))}
            </div>
          </article>

          <section className="cluster-actions-card">
            <div>
              <h3>Reaction-core similarity</h3>
              <p>Open direct matches at a minimum similarity threshold.</p>
            </div>
            <div className="cluster-buttons">
              {[60, 70, 80, 90].map((threshold) => (
                <Button
                  className="rc-button"
                  key={threshold}
                  onClick={() => navigate(threshold.toString())}
                >
                  ≥ {threshold}%
                </Button>
              ))}
            </div>
          </section>

          <section className="sequence-card">
            <div className="sequence-label">
              Protein sequence · highlighted residues form the reaction core
            </div>
            <div className="sequence-content">
              {sequence
                .split("|")
                .filter(Boolean)
                .map((fragment, index) =>
                  fragment === fragment.toUpperCase() ? (
                    <span key={`${fragment}-${index}`}>{fragment}</span>
                  ) : (
                    <span
                      className="sequence-core"
                      key={`${fragment}-${index}`}
                    >
                      {fragment.toUpperCase()}
                    </span>
                  ),
                )}
            </div>
          </section>

          <div className="viewer-grid">
            <article className="result-card viewer-card">
              <div className="viewer-heading">
                <div>
                  <h3>Complete structure</h3>
                  <p>Reaction-core residues are highlighted in yellow.</p>
                </div>
                <span className="blue-dot" aria-hidden="true" />
              </div>
              <Protein3DMol
                className="protein-viewer viewer-canvas"
                pdbIdStructure={pdbIdStructure}
                viewStyle={[{}, { cartoon: { color: "#C8102E" } }]}
                surfaceStyle={null}
                partialViewStyle={
                  reactivePdb
                    ? [
                        {
                          resi: [
                            ...new Set(
                              reactivePdb
                                .split("\n")
                                .map((line) => parseInt(line.slice(22, 26)))
                                .filter((residue) => !isNaN(residue)),
                            ),
                          ],
                        },
                        { cartoon: { color: "yellow" } },
                      ]
                    : null
                }
              />
            </article>

            <article className="panel-card viewer-card">
              <div className="viewer-heading">
                <div>
                  <h3>Reaction core</h3>
                  <p>Isolated catalytic environment and surface.</p>
                </div>
                <span className="blue-dot" aria-hidden="true" />
              </div>
              <Protein3DMol
                className="protein-viewer viewer-canvas"
                pdbIdStructure={reactivePdb}
                viewStyle={[{}, { stick: { radius: 0.2, color: "#F1BE48" } }]}
                surfaceStyle={[
                  ThreeDmol.SurfaceType.MS,
                  {
                    opacity: 1,
                    color: "#F1BE48",
                  },
                ]}
              />

              {information ? (
                <div className="reaction-facts">
                  <div className="reaction-fact">
                    <b>Ligand</b>
                    {information.ligand}
                  </div>
                  <div className="reaction-fact">
                    <b>EC class</b>
                    {information.ecClass}
                  </div>
                  <div className="reaction-fact">
                    <b>Organism</b>
                    {information.organism}
                  </div>
                </div>
              ) : (
                <Spin />
              )}
            </article>
          </div>
        </>
      )}
    </div>
  );
};

export default ProteinContent;

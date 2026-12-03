import { Link, useParams } from "react-router-dom";
import { Alert, Empty, Spin } from "antd";

import EcNumbers from "../../components/EcNumbers";
import { useMonomerDataset } from "../../lib/monomerData";
import {
  rcsbStructureViewUrl,
  splitMultiValue,
  useSupplementaryData,
} from "../../lib/supplementaryData";
import ShellViewers from "./ShellViewers";
import SimilarityTable from "./SimilarityTable";
import "./monomer.css";

const listText = (value) => splitMultiValue(value).join("; ") || "—";

const MonomerPocketContent = () => {
  const pdbId = (useParams().pdbId ?? "").toUpperCase();
  const { dataset, error } = useMonomerDataset();
  const { byId: annotations } = useSupplementaryData();

  if (error) {
    return (
      <div className="protein-page">
        <Alert
          type="error"
          showIcon
          message="The monomer active-shell data could not be loaded."
          description="Please refresh the page. If the problem continues, contact the Chowdhury Lab."
        />
      </div>
    );
  }
  if (!dataset) {
    return <Spin tip="Loading active shells..." size="large" fullscreen />;
  }

  const pocket = dataset.byId.get(pdbId);
  if (!pocket) {
    return (
      <div className="empty-state">
        <Empty description={`No monomer active shell for ${pdbId || "this ID"}.`} />
        <Link className="rc-external-link" to="/monomer">
          Back to monomer active shells
        </Link>
      </div>
    );
  }

  const annotation = annotations?.get(pdbId);
  // While the main table loads, show the same grid with placeholders so the page does not jump.
  const value = (render) => (annotation ? render(annotation) : "…");
  const facts = [
    ["EC number", value((row) => <EcNumbers value={row.EC_number} />)],
    ["EC confidence", value((row) => row.EC_confidence || "—")],
    ["SCOP/CATH fold class", value((row) => listText(row.SCOP_CATH_fold_class))],
    ["Pocket classification", value((row) => row.Pocket_classification || "—")],
    ["SCOP/CATH fold type", value((row) => listText(row.SCOP_CATH_fold_type))],
    [
      "Annotated catalytic residues",
      value((row) =>
        row.Annotated_catalytic_residue_numbers
          ? row.Annotated_catalytic_residue_numbers.split(",").join(", ")
          : "—"
      ),
    ],
  ];

  return (
    <div className="protein-page monomer-page">
      <div className="section-head">
        <span className="section-badge">MONOMER</span>
        <div>
          <h2>Monomer hydrolase active shell</h2>
          <p className="section-copy">
            The active shell of this single-chain structure at three radii, and its
            similarity to other structures in the database.
          </p>
        </div>
      </div>

      <article className="record-card">
        <div className="record-title-row">
          <div>
            <div className="record-kicker">PDB entry · chain {pocket.chain}</div>
            <h1>
              <a
                href={rcsbStructureViewUrl(pdbId)}
                target="_blank"
                rel="noopener noreferrer"
                title={`View the full structure of ${pdbId} at RCSB PDB`}
              >
                {pdbId}
              </a>
            </h1>
          </div>
          <div className="record-actions">
            <Link className="rc-external-link" to="/monomer">
              All monomer active shells
            </Link>
            <a
              className="rc-external-link"
              href={rcsbStructureViewUrl(pdbId)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Full structure on RCSB
            </a>
          </div>
        </div>
        {annotations && !annotation ? (
          <p className="record-note">This structure is not in the main database table.</p>
        ) : (
          <div className="protein-metadata-grid monomer-facts">
            {facts.map(([label, value]) => (
              <div className="metadata-item" key={label}>
                <span className="metadata-label">{label}</span>
                <span className="metadata-value">{value}</span>
              </div>
            ))}
          </div>
        )}
      </article>

      <ShellViewers dataset={dataset} pocket={pocket} />
      <SimilarityTable dataset={dataset} pocket={pocket} />
    </div>
  );
};

export default MonomerPocketContent;

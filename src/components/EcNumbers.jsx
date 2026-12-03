import { Fragment } from "react";

import { iubmbUrl } from "../lib/ec";
import { splitMultiValue } from "../lib/supplementaryData";

// One or more ";"-separated EC numbers, each linked to its IUBMB page when one exists.
const EcNumbers = ({ value }) => {
  const codes = splitMultiValue(value);
  if (codes.length === 0) return "—";
  return codes.map((code, index) => {
    const url = iubmbUrl(code);
    return (
      <Fragment key={`${code}-${index}`}>
        {index > 0 && "; "}
        {url ? (
          <a
            className="ec-link"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={`EC ${code} in the IUBMB Enzyme Nomenclature`}
            onClick={(event) => event.stopPropagation()}
          >
            {code}
          </a>
        ) : (
          code
        )}
      </Fragment>
    );
  });
};

export default EcNumbers;

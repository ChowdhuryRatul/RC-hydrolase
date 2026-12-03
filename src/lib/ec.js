// Links from EC numbers to the IUBMB Enzyme Nomenclature pages, e.g.
// 3.13.2.1 -> https://iubmb.qmul.ac.uk/enzyme/EC3/13/2/1.html and
// 3.2.2    -> https://iubmb.qmul.ac.uk/enzyme/EC3/2/2/ (the sub-subclass list).

const IUBMB_BASE = "https://iubmb.qmul.ac.uk/enzyme";

// Codes that IUBMB has no page for (all EC codes in the data were checked on
// 2026-12-02). Preliminary codes such as 3.2.1.n1 are never linked either.
const WITHOUT_IUBMB_PAGE = new Set(["3.6.4.13"]);

export function iubmbUrl(code) {
  const value = code.trim();
  if (!/^\d+(\.\d+){0,3}$/.test(value) || WITHOUT_IUBMB_PAGE.has(value)) {
    return null;
  }
  const parts = value.split(".");
  return `${IUBMB_BASE}/EC${parts.join("/")}${parts.length === 4 ? ".html" : "/"}`;
}

import { useRef } from "react";
import { CloseOutlined, HomeOutlined } from "@ant-design/icons";
import { Link, NavLink, Outlet } from "react-router-dom";
import ActiveShellLogo from "../../assets/ActiveShell_logo.png";

import "./styles.css";

const RootLayout = () => {
  const guideRef = useRef(null);

  const closeGuide = () => {
    guideRef.current?.removeAttribute("open");
  };

  return (
    <div className="rc-app-shell">
      <header className="rc-header">
        <div className="rc-brand">
          <Link className="rc-brand-home" to="/">
            <img src={ActiveShellLogo} alt="" />
            <h1>ActiveShell</h1>
          </Link>
          <span>Hydrolase active-shell database within structf.studio</span>
        </div>

        <nav aria-label="ActiveShell navigation">
          <NavLink
            className={({ isActive }) =>
              isActive ? "rc-pill active" : "rc-pill"
            }
            end
            to="/"
            aria-label="Home"
            title="Home"
          >
            <HomeOutlined aria-hidden="true" />
          </NavLink>

          <NavLink
            className={({ isActive }) =>
              isActive ? "rc-pill active" : "rc-pill"
            }
            to="/monomer"
          >
            Monomer hydrolase active shells
          </NavLink>

          <details className="rc-nav-dropdown" ref={guideRef}>
            <summary>Guide</summary>
            <div className="rc-nav-panel">
              <div className="rc-nav-panel-heading">
                <strong>Use ActiveShell</strong>
                <button
                  aria-label="Close guide"
                  className="rc-guide-close"
                  onClick={closeGuide}
                  type="button"
                >
                  <CloseOutlined aria-hidden="true" />
                </button>
              </div>
              <ol>
                <li>Search for a PDB entry or browse the complete database.</li>
                <li>
                  Open a record to inspect the full structure, highlighted
                  active shell, sequence, and metadata.
                </li>
                <li>
                  Explore active-shell matches at 60%, 70%, 80%, or 90%
                  similarity and download the filtered data.
                </li>
              </ol>
              <p>
                In the database table, click a PDB ID to view its 3D structure
                at RCSB PDB, or an EC number to open its IUBMB entry. The
                Monomer hydrolase active shells tab shows each monomer&apos;s 5,
                10 and 15 Å active shells side by side, with similar
                structures.
              </p>
            </div>
          </details>

          <a
            className="rc-link"
            href="https://www.biorxiv.org/content/10.1101/2025.01.09.632218"
            target="_blank"
            rel="noopener noreferrer"
          >
            Paper
          </a>

          <a
            className="rc-link"
            href="https://chowdhurylab.github.io/"
            target="_blank"
            rel="noopener noreferrer"
          >
            ChowdhuryLab
          </a>

          <span className="rc-update-chip">Updated Dec, 2026</span>
        </nav>
      </header>

      <main className="rc-main">
        <Outlet />
      </main>

      <footer className="rc-footer">
        ActiveShell ©{new Date().getFullYear()} Created and developed by{" "}
        <a
          href="https://chowdhurylab.github.io/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Chowdhury Lab
        </a>
      </footer>
    </div>
  );
};

export default RootLayout;

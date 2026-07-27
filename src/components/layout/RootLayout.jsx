import { Link, NavLink, Outlet } from "react-router-dom";

import "./styles.css";

const RootLayout = () => {
  return (
    <div className="rc-app-shell">
      <header className="rc-header">
        <div className="rc-brand">
          <Link className="rc-brand-home" to="/">
            <h1>RC-Hydrolase</h1>
          </Link>
          <span>Hydrolase reaction-core database within AgriVax.studio</span>
        </div>

        <nav aria-label="RC-Hydrolase navigation">
          <NavLink
            className={({ isActive }) =>
              isActive ? "rc-pill active" : "rc-pill"
            }
            end
            to="/"
          >
            Database
          </NavLink>

          <details className="rc-nav-dropdown">
            <summary>Guide</summary>
            <div className="rc-nav-panel">
              <strong>Use RC-Hydrolase</strong>
              <ol>
                <li>Search for a PDB entry or browse the complete database.</li>
                <li>
                  Open a record to inspect the full structure, highlighted
                  reaction core, sequence, and metadata.
                </li>
                <li>
                  Explore reaction-core matches at 60%, 70%, 80%, or 90%
                  similarity and download the filtered data.
                </li>
              </ol>
              <p>Click any table row to open its structure record.</p>
            </div>
          </details>

          <a
            className="rc-link"
            href="https://chowdhurylab.github.io/"
            target="_blank"
            rel="noopener noreferrer"
          >
            ChowdhuryLab
          </a>

          <span className="rc-update-chip">Updated Oct 31, 2024</span>
        </nav>
      </header>

      <main className="rc-main">
        <Outlet />
      </main>

      <footer className="rc-footer">
        RC-Hydrolase ©{new Date().getFullYear()} Created and developed by{" "}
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

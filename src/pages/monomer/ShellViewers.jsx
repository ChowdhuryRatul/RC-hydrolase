/* eslint-disable react/prop-types */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Spin, Switch, Tooltip } from "antd";
import { DownloadOutlined } from "@ant-design/icons";

import * as ThreeDmol from "3dmol/build/3Dmol.js";

import {
  RADII,
  loadPocketFile,
  pocketFileName,
  radiusLabel,
} from "../../lib/monomerData";

const SURFACE = { opacity: 0.5, color: "#9aa6f5" };
const STICK = { stick: { radius: 0.16, colorscheme: "Jmol" } };

function saveText(text, filename) {
  const url = URL.createObjectURL(new Blob([text], { type: "chemical/x-pdb" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const showHoverLabel = (atom, viewer) => {
  if (atom.hoverLabel) return;
  atom.hoverLabel = viewer.addLabel(
    `${atom.resn} ${atom.resi}${atom.inscode ? atom.inscode.trim() : ""} · ${atom.chain} · ${atom.atom}`,
    {
      position: atom,
      backgroundColor: "#111111",
      backgroundOpacity: 0.85,
      fontColor: "#ffffff",
      fontSize: 12,
      inFront: true,
    }
  );
};

const hideHoverLabel = (atom, viewer) => {
  if (atom.hoverLabel) {
    viewer.removeLabel(atom.hoverLabel);
    delete atom.hoverLabel;
  }
};

// One 3Dmol viewer: sticks with a 50% transparent molecular surface.
const ShellViewer = ({ pdbText, onViewer }) => {
  const containerRef = useRef(null);
  const [surfaceReady, setSurfaceReady] = useState(false);

  // A layout effect, so the teardown below runs while the canvas is still in the page.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!pdbText || !container) return undefined;
    let active = true;
    setSurfaceReady(false);

    const viewer = ThreeDmol.createViewer(container, {
      backgroundColor: "#f7f8fb",
      disableFog: true,
    });
    viewer.addModel(pdbText, "pdb");
    viewer.setStyle({}, STICK);
    viewer.setHoverable({}, true, showHoverLabel, hideHoverLabel);
    viewer.setHoverDuration(80);
    viewer.zoomTo();
    viewer.render();
    Promise.resolve(viewer.addSurface(ThreeDmol.SurfaceType.MS, SURFACE)).then(() => {
      if (!active) return;
      viewer.render();
      setSurfaceReady(true);
    });
    onViewer(viewer);

    return () => {
      active = false;
      onViewer(null);
      viewer.setViewChangeCallback(null);
      // 3Dmol keeps observing its container; stop that, drop the scene, and free the
      // WebGL context right away (browsers only allow a few at a time).
      viewer.divwatcher?.disconnect();
      viewer.intwatcher?.disconnect();
      const canvas = viewer.getCanvas();
      viewer.clear();
      const gl = canvas?.getContext("webgl2") ?? canvas?.getContext("webgl");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      container.replaceChildren();
    };
  }, [pdbText, onViewer]);

  return (
    <div className="shell-canvas-wrap">
      <div ref={containerRef} className="shell-canvas" />
      {pdbText && !surfaceReady && <span className="shell-status">Computing surface…</span>}
    </div>
  );
};

const ShellViewers = ({ dataset, pocket }) => {
  const [files, setFiles] = useState({});
  const [error, setError] = useState(null);
  const [linked, setLinked] = useState(true);
  const viewers = useRef({});
  const homeViews = useRef({});
  const linkedRef = useRef(linked);
  const applying = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setFiles({});
    setError(null);
    Promise.all(
      RADII.map((radius) =>
        loadPocketFile(dataset, pocket, radius, controller.signal).then((text) => [radius, text])
      )
    )
      .then((entries) => setFiles(Object.fromEntries(entries)))
      .catch((reason) => {
        if (reason.name === "AbortError") return;
        console.error("Unable to load the active-shell structures:", reason);
        setError(reason);
      });
    return () => controller.abort();
  }, [dataset, pocket]);

  // Copy the rotation (not the zoom or centre) of one viewer to the others.
  const syncFrom = useCallback((source) => {
    const sourceViewer = viewers.current[source];
    if (!linkedRef.current || applying.current || !sourceViewer) return;
    const rotation = sourceViewer.getView().slice(4, 8);
    applying.current = true;
    try {
      for (const [radius, viewer] of Object.entries(viewers.current)) {
        if (radius === source || !viewer) continue;
        const view = viewer.getView();
        if (view.slice(4, 8).every((value, index) => value === rotation[index])) continue;
        view.splice(4, 4, ...rotation);
        viewer.setView(view, true);
      }
    } finally {
      applying.current = false;
    }
  }, []);

  // Stable per-radius callbacks, so a viewer is only rebuilt when its structure changes.
  const registerViewer = useMemo(
    () =>
      Object.fromEntries(
        RADII.map((radius) => [
          radius,
          (viewer) => {
            viewers.current[radius] = viewer;
            if (viewer) {
              homeViews.current[radius] = viewer.getView();
              viewer.setViewChangeCallback(() => syncFrom(radius));
            }
          },
        ])
      ),
    [syncFrom]
  );

  const toggleLinked = (checked) => {
    linkedRef.current = checked;
    setLinked(checked);
    if (checked) syncFrom(RADII[0]);
  };

  const resetViews = () => {
    applying.current = true;
    try {
      for (const [radius, viewer] of Object.entries(viewers.current)) {
        if (viewer && homeViews.current[radius]) viewer.setView(homeViews.current[radius], true);
      }
    } finally {
      applying.current = false;
    }
  };

  return (
    <section className="result-card shell-card">
      <div className="viewer-heading shell-heading">
        <div>
          <h3>Active shells at 5 Å, 10 Å and 15 Å</h3>
          <p>
            Sticks with a 50% transparent molecular surface. Drag to rotate, scroll to
            zoom, and point at an atom to see its residue.
          </p>
        </div>
        <div className="shell-controls">
          <Tooltip title="Rotate all three shells together">
            <label className="shell-switch">
              <Switch size="small" checked={linked} onChange={toggleLinked} />
              Rotate together
            </label>
          </Tooltip>
          <Button className="rc-button" size="small" onClick={resetViews}>
            Reset view
          </Button>
        </div>
      </div>
      {error && (
        <Alert
          type="error"
          showIcon
          message="The active-shell structures could not be loaded."
          description="Please refresh the page. If the problem continues, contact the Chowdhury Lab."
        />
      )}
      <div className="shell-grid">
        {RADII.map((radius) => (
          <article className="shell-panel" key={radius}>
            <div className="shell-panel-head">
              <div>
                <strong>{radiusLabel(radius)}</strong>
                <span>
                  {pocket[`residues_${radius}`].toLocaleString()} residues ·{" "}
                  {pocket[`atoms_${radius}`].toLocaleString()} atoms
                </span>
              </div>
              <Tooltip title={`Download ${pocketFileName(pocket)} (${radiusLabel(radius)})`}>
                <Button
                  aria-label={`Download the ${radiusLabel(radius)} structure`}
                  icon={<DownloadOutlined />}
                  size="small"
                  disabled={!files[radius]}
                  onClick={() =>
                    saveText(files[radius], pocketFileName(pocket).replace(".pdb", `_${radius}.pdb`))
                  }
                />
              </Tooltip>
            </div>
            {files[radius] ? (
              <ShellViewer pdbText={files[radius]} onViewer={registerViewer[radius]} />
            ) : (
              <div className="shell-canvas-wrap shell-loading">{!error && <Spin />}</div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
};

export default ShellViewers;

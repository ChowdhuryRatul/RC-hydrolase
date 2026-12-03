# ActiveShell

Frontend for the ActiveShell hydrolase active-shell database.

## Local development

```bash
npm ci
npm run dev
```

The frontend uses `https://agrivax.studio` as its default API base. Override it
for local backend development:

```bash
VITE_RC_HYDROLASE_API_BASE=http://127.0.0.1:5010 npm run dev
```

## Main-page data table

The main-page table is loaded from
`public/data/Hydrolase_Supplementary_Data_1.csv` (one row per PDB entry). To
update it, replace that file, keeping the same column names, and deploy. The PDB
ID column links to the RCSB PDB 3D viewer (`https://www.rcsb.org/3d-view/<ID>`),
and **Download data** exports the currently filtered and sorted rows as CSV.

The PDB search box and the database distribution chart still use the ActiveShell
API (`/api/v1/rc-hydrolase/pairs`). EC numbers link to the IUBMB Enzyme
Nomenclature (`src/lib/ec.js`).

## Monomer hydrolase active shells

The `/monomer` tab lists the monomer active shells; each `/monomer/<PDB ID>` page shows
the 5, 10 and 15 Å shells side by side (sticks with a 50% transparent surface) and the
similarity pairs. Its data (several GB) is served from
`https://activeshell-data.structf.studio`; format, updates and hosting are described in
[docs/MONOMER_DATA.md](docs/MONOMER_DATA.md). For local development against a local copy:

```bash
VITE_ACTIVESHELL_DATA_BASE=http://127.0.0.1:8099 npm run dev
```

## Backups

The version deployed before the December 2026 table update is tagged
`backup/activeshell-2026-07`. Its build reproduces the deployed bundle exactly.
To restore it, roll back to that deployment in the Cloudflare Pages dashboard
(project `rc-hydrolase`, Deployments), or redeploy the tag:

```bash
git checkout backup/activeshell-2026-07
npm ci && npm run build
npx wrangler pages deploy dist --project-name rc-hydrolase --branch main
```

## CI/CD

GitHub Actions runs a clean production build for frontend pull requests and
pushes to `main`.

Production deployment uses Wrangler to upload `dist/` to the existing
Cloudflare Pages project:

- Project: `rc-hydrolase`
- Production branch: `main`
- Custom domain: `https://activeshell.structf.studio`
- Pages domain: `https://rc-hydrolase.pages.dev`

The Cloudflare Pages project keeps its original internal identifier,
`rc-hydrolase`, so existing deployments and GitHub Actions secrets continue to
work. ActiveShell is the public product name and hostname.

The deployment workflow expects these GitHub Actions repository secrets:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

The API token needs `Account > Cloudflare Pages > Edit` permission. When either
secret is missing, CI still builds the application and the deployment step is
skipped with a notice.

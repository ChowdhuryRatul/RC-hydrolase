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

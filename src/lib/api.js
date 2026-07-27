const DEFAULT_API_BASE = "https://agrivax.studio";

const apiBase = (
  import.meta.env.VITE_RC_HYDROLASE_API_BASE || DEFAULT_API_BASE
).replace(/\/+$/, "");

export const apiUrl = (path) =>
  `${apiBase}${path.startsWith("/") ? path : `/${path}`}`;

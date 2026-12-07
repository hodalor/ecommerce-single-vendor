/**
 * Resolve the API origin for Vite builds.
 * Netlify must set VITE_API_URL to the Cloud Run origin, e.g.
 *   https://ecommerce-single-vendor-….run.app
 * Do NOT include a trailing /api — this helper adds /api.
 * Also accepts REACT_APP_API_URL and strips a trailing /api if someone pasted it.
 */
export function resolveApiBase() {
  const raw = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.REACT_APP_API_URL ||
    ''
  ).trim();

  if (!raw) return '/api';

  const cleaned = raw.replace(/\/+$/, '').replace(/\/api$/i, '');
  return `${cleaned}/api`;
}

/** Fixed local addresses (DEV-012 as amended by DEV-015). Loopback only. */
export const LOOPBACK_HOST = '127.0.0.1';
/** Production: backend serves API + built frontend on ONE origin. */
export const APP_PORT = 4222;
/** Development: Vite dev server (proxies /api to DEV_API_PORT). */
export const DEV_WEB_PORT = 5173;
export const DEV_API_PORT = 4223;

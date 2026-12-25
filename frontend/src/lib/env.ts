/**
 * Single access point for Vite env vars. Keeping `import.meta` here lets the
 * rest of the app (and Jest) stay free of Vite-specific syntax.
 */
export const API_URL: string = import.meta.env.VITE_API_URL ?? '';
export const IS_DEV: boolean = import.meta.env.DEV;
export const DEV_EMAIL: string | undefined = import.meta.env.VITE_DEV_EMAIL;
export const DEV_PASSWORD: string | undefined = import.meta.env.VITE_DEV_PASSWORD;

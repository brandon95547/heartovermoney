// Which website the app talks to: set for each build (.env.development, eas.json).
const site = process.env.EXPO_PUBLIC_SITE_URL;
if (!site) throw new Error("EXPO_PUBLIC_SITE_URL is not set");

export const SITE_URL = site.replace(/\/$/, "");

export const siteUrl = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path}`);

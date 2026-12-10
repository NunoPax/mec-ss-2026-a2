export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
export const appVariant = import.meta.env.VITE_APP_VARIANT || "secure";
export const isVulnerableVariant = appVariant === "vulnerable";

export function variantPath(securePath, vulnerablePath) {
  return isVulnerableVariant ? vulnerablePath : securePath;
}

/** Customer QR destinations never inherit the editor/preview host. */
export const PUBLIC_SITE_URL = "https://cloud-cafe1.lovable.app";
export function branchSiteLink(code: string, target: "menu" | "home") {
  return `${PUBLIC_SITE_URL}${target === "menu" ? "/menu" : "/"}?branch=${encodeURIComponent(code)}`;
}
export function tableSiteLink(number: string, branchCode?: string) {
  return `${PUBLIC_SITE_URL}/menu?table=${encodeURIComponent(number)}${branchCode ? `&branch=${encodeURIComponent(branchCode)}` : ""}`;
}

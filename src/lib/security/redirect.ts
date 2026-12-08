/**
 * Validates post-auth redirect targets against open-redirect attacks.
 * Allows only relative same-origin paths beginning with a single '/'.
 */
export function safeRedirectPath(rawNext: string | null | undefined): string {
  if (!rawNext) return "/";
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/")) return "/";
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return "/";
  if (/[\r\n\t]/.test(trimmed)) return "/";

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

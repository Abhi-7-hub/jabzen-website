import { extractLinks, extractHeadings } from "../utils";

export default function analyzeTrustSignals(postData, config) {
  const authorName = postData.authorName || "";
  const content = postData.content || "";
  const lowerContent = content.toLowerCase();

  const links = extractLinks(content);
  const headings = extractHeadings(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 50; // Base score starts at 50

  // 1. Author profile check
  if (authorName.trim() && authorName !== "Guest") {
    strengths.push(`Published under clear author profile: "${authorName}".`);
    score += 25;
  } else {
    fixes.push({
      problem: "Anonymous author profile",
      reason: "Search crawlers verify E-E-A-T credentials of explicit writers over generic ghost postings.",
      fix: "Set a clear display name on your account profile settings before publishing.",
      impact: "SEO +10, Trust Signals +15"
    });
  }

  // 2. References section / bibliographic outline
  const referencesKeywords = ["references", "sources", "bibliography", "citations", "further reading"];
  const hasReferencesHeading = headings.some(h => 
    referencesKeywords.some(keyword => h.text.toLowerCase().includes(keyword))
  ) || lowerContent.includes("references:") || lowerContent.includes("sources:");

  if (hasReferencesHeading) {
    strengths.push("Has explicit references/citations directory listing.");
    score += 15;
  } else {
    weaknesses.push("No bibliography section. Adding citation/reference links increases reader confidence.");
  }

  // 3. Outbound citation links density
  const httpLinks = links.filter(l => l.href.startsWith("http"));
  if (httpLinks.length >= 2) {
    strengths.push(`Provides ${httpLinks.length} outbound reference links.`);
    score += 10;
  }

  return {
    score: Math.min(100, score),
    fixes,
    weaknesses,
    strengths
  };
}

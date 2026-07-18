import { extractHeadings, extractLinks, extractImages } from "../utils";

export default function analyzeSeo(postData, config) {
  const title = postData.title || "";
  const metaDescription = postData.metaDescription || "";
  const slug = postData.slug || "";
  const content = postData.content || "";

  const headings = extractHeadings(content);
  const links = extractLinks(content);
  const images = extractImages(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 100;

  // 1. Title length check (30-65 chars is ideal for search snippets)
  if (title.length < 30 || title.length > 65) {
    weaknesses.push(`Title length (${title.length} characters) is not optimal. Target between 30 and 65 characters for search results.`);
    score -= 10;
  } else {
    strengths.push("Title length is perfect for SEO display.");
  }

  // 2. Meta description checks
  if (!metaDescription) {
    score -= 15;
  } else if (metaDescription.length < 50 || metaDescription.length > 160) {
    score -= 8;
  } else {
    strengths.push("Meta description is optimized.");
  }

  // 3. Slug validation
  const cleanSlug = slug.trim().toLowerCase();
  const isValidSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug);
  if (!isValidSlug) {
    fixes.push({
      problem: "Invalid URL slug format",
      reason: "URL slugs should only contain lowercase letters, numbers, and dashes to remain readable.",
      fix: "Format the slug e.g. 'my-optimized-post' instead of uppercase letters or spaces.",
      impact: "SEO +10"
    });
    score -= 15;
  } else {
    strengths.push("URL slug format is clean.");
  }

  // 4. Internal linking check (search for jabzen.com or relative links)
  const internalLinks = links.filter(l => l.href.startsWith("/") || l.href.includes("jabzen.com"));
  if (internalLinks.length === 0) {
    fixes.push({
      problem: "No internal links",
      reason: "Internal links form an crawlable network of pages, distributing ranking equity.",
      fix: "Link to at least one related page on jabzen.com (e.g. /services or contact).",
      impact: "SEO +10"
    });
    score -= 15;
  } else {
    strengths.push(`Found ${internalLinks.length} internal link(s).`);
  }

  // 5. External reference check
  const externalLinks = links.filter(l => l.href.startsWith("http") && !l.href.includes("jabzen.com"));
  if (externalLinks.length === 0) {
    fixes.push({
      problem: "No outbound references",
      reason: "Linking to external authority sources validates assertions and boosts context trust.",
      fix: "Cite at least one reliable external reference link (e.g. Wikipedia, documentation).",
      impact: "SEO +8, Trust Signals +5"
    });
    score -= 12;
  } else {
    strengths.push(`Cites ${externalLinks.length} external authority reference(s).`);
  }

  // 6. Image alt attributes
  const missingAlt = images.filter(img => !img.alt.trim());
  if (images.length > 0 && missingAlt.length > 0) {
    score -= 10;
  }

  // 7. Table of Contents check
  const hasToc = lowerContent.includes("table of contents") || lowerContent.includes("toc") || lowerContent.includes("index of sections");
  if (headings.length > 4 && !hasToc) {
    weaknesses.push("No Table of Contents. Long articles should include a link list outline index.");
    score -= 5;
  } else if (hasToc) {
    strengths.push("Includes Table of Contents linking.");
  }

  return {
    score: Math.max(0, score),
    fixes,
    weaknesses,
    strengths
  };
}

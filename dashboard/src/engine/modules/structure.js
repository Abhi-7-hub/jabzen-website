import { extractHeadings, getParagraphs, extractImages } from "../utils";

export default function analyzeStructure(postData, config) {
  const content = postData.content || "";
  const title = postData.title || "";
  const headings = extractHeadings(content);
  const paragraphs = getParagraphs(content);
  const images = extractImages(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 100;

  // 1. Introduction check (first paragraph)
  if (paragraphs.length === 0) {
    return { score: 0, fixes: [], weaknesses: ["Empty content"], strengths: [] };
  }

  const intro = paragraphs[0];
  const introWordCount = intro.split(" ").length;
  if (introWordCount < 35) {
    fixes.push({
      problem: "Introduction too short",
      reason: "Search engines and readers lack context to understand the post's core value early.",
      fix: "Expand the introduction to at least two meaningful paragraphs explaining the problem and what the reader will learn.",
      impact: "Readability +8, SEO +5"
    });
    score -= 15;
  } else {
    strengths.push("Good introduction length.");
  }

  // 2. Heading hierarchy check (H2/H3 validation)
  const h2s = headings.filter(h => h.level === 2);
  const h3s = headings.filter(h => h.level === 3);

  if (h2s.length === 0) {
    fixes.push({
      problem: "No H2 subheadings found",
      reason: "H2 headings create high-level categories that segment the page roadmap.",
      fix: "Divide your main sections and mark them using H2 markers (## in markdown or <h2> in HTML).",
      impact: "Structure +20, SEO +10"
    });
    score -= 25;
  } else {
    strengths.push(`Detected ${h2s.length} high-level section(s) (H2).`);
  }

  // H3 nesting checks: h3 should come after an h2
  let badH3Nesting = false;
  let firstHeadingLevel = headings.length > 0 ? headings[0].level : 0;
  if (firstHeadingLevel === 3) {
    badH3Nesting = true;
  } else {
    for (let i = 1; i < headings.length; i++) {
      if (headings[i].level === 3 && headings[i-1].level > 3) {
        badH3Nesting = true;
      }
    }
  }
  if (badH3Nesting) {
    weaknesses.push("Heading hierarchy is disjointed. H3 titles should be nested inside H2 parent sections.");
    score -= 10;
  }

  // 3. Lists check
  const hasLists = content.includes("<li>") || /^\s*[-*+]\s+/m.test(content) || /^\s*\d+\.\s+/m.test(content);
  if (!hasLists) {
    weaknesses.push("No lists or bullet points detected in the article.");
    score -= 8;
  } else {
    strengths.push("Uses bullet points or numbered lists to improve structure.");
  }

  // 4. Tables check
  const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
  if (!hasTables) {
    weaknesses.push("No tables found. Tables are great for structuring comparative data.");
    // Small penalty
    score -= 5;
  } else {
    strengths.push("Includes data tables.");
  }

  // 5. Images check
  if (images.length === 0) {
    weaknesses.push("No images embedded inside content body.");
    score -= 8;
  } else {
    strengths.push(`Embedded ${images.length} body image(s).`);
  }

  // 6. Conclusion check
  // Look at last heading or check if headings have keywords like "Conclusion", "Summary", "Final Thoughts"
  const conclusionKeywords = ["conclusion", "summary", "final thoughts", "wrapping up", "takeaway", "nishkarsh"];
  const hasConclusionHeading = headings.some(h => 
    conclusionKeywords.some(keyword => h.text.toLowerCase().includes(keyword))
  );
  if (!hasConclusionHeading) {
    fixes.push({
      problem: "No conclusion section",
      reason: "Articles without conclusions end abruptly, leaving readers without a recap.",
      fix: "Add a final H2 heading (e.g. 'Conclusion') summarizing key lessons and action steps.",
      impact: "Structure +10, SEO +5"
    });
    score -= 15;
  } else {
    strengths.push("Has a dedicated summary/conclusion section.");
  }

  return {
    score: Math.max(0, score),
    fixes,
    weaknesses,
    strengths
  };
}

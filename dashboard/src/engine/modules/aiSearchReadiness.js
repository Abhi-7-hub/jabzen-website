import { extractHeadings } from "../utils";

export default function analyzeAiSearchReadiness(postData, config) {
  const content = postData.content || "";
  const lowerContent = content.toLowerCase();
  const headings = extractHeadings(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 25; // Base score starts at 25

  // 1. Check for FAQs
  const hasFaq = headings.some(h => h.text.includes("?")) || lowerContent.includes("faq") || lowerContent.includes("frequently asked questions");
  if (hasFaq) {
    strengths.push("FAQ block detected (great for quick conversational queries).");
    score += 15;
  } else {
    weaknesses.push("No FAQ sections. Adding a Q&A list helps conversational engines extract answers.");
  }

  // 2. Check for Tables
  const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
  if (hasTables) {
    strengths.push("Comparison tables present (makes data structures easy to parse).");
    score += 15;
  }

  // 3. Check for Lists
  const listItemsCount = (content.match(/<li[^>]*>/gi) || []).length + (content.match(/^\s*[-*+]\s+/gm) || []).length;
  if (listItemsCount >= 5) {
    strengths.push("Frequent bullet lists (helpful for AI search snippets summaries).");
    score += 15;
  }

  // 4. Comparison sections
  const hasComparisonHeading = headings.some(h => 
    ["vs", "versus", "comparison", "difference", "compare"].some(k => h.text.toLowerCase().includes(k))
  );
  if (hasComparisonHeading) {
    strengths.push("Direct comparison section exists.");
    score += 10;
  }

  // 5. Summary block (TL;DR or Key Takeaways)
  const hasSummary = headings.some(h => 
    ["summary", "tldr", "tl;dr", "key takeaways", "recap"].some(k => h.text.toLowerCase().includes(k))
  ) || lowerContent.includes("tl;dr") || lowerContent.includes("key takeaways:");

  if (hasSummary) {
    strengths.push("Contains a dedicated summary/TL;DR outline node.");
    score += 10;
  } else {
    weaknesses.push("No summary / TL;DR block found.");
  }

  // 6. Direct QA phrasing ("Q:" / "A:")
  const hasQAFormat = /q\s*:/i.test(content) && /a\s*:/i.test(content);
  if (hasQAFormat) {
    strengths.push("Features explicit Q&A shorthand markers.");
    score += 10;
  }

  if (score < 60) {
    fixes.push({
      problem: "Low Generative AI Search compatibility",
      reason: "Large language model search crawlers (Gemini, ChatGPT) prioritize structured data summaries, tables, and FAQs.",
      fix: "Add a 'TL;DR' summary block at the top, create a comparison table, or append an FAQ section.",
      impact: "AI Search Readiness +20, SEO +5"
    });
  }

  return {
    score: Math.min(100, score),
    fixes,
    weaknesses,
    strengths
  };
}

import { tokenize, getSentences } from "../utils";

export default function analyzeSearchIntent(postData, config) {
  const title = postData.title || "";
  const content = postData.content || "";

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  if (!title.trim() || !content.trim()) {
    return { score: 0, fixes: [], weaknesses: ["No title or content provided"], strengths: [] };
  }

  // Normalize Title Terms
  const stopWords = new Set([
    "how", "to", "the", "a", "an", "and", "or", "in", "on", "at", "for", "with", "about",
    "by", "of", "from", "your", "my", "our", "you", "we", "us", "is", "are", "was", "were"
  ]);

  const titleTokens = title.toLowerCase()
    .replace(/[^\w\s]/g, "")
    .split(/\s+/)
    .filter(t => t.length > 2 && !stopWords.has(t));

  const bodyTokens = tokenize(content);
  const totalBodyWords = bodyTokens.length;

  if (titleTokens.length === 0) {
    return { score: 100, fixes: [], weaknesses: [], strengths: ["Title contains standard terms."] };
  }

  // 1. Calculate matching density of core title terms in body
  let matchesCount = 0;
  const wordFreq = {};
  bodyTokens.forEach(w => {
    wordFreq[w] = (wordFreq[w] || 0) + 1;
  });

  const missingTerms = [];
  titleTokens.forEach(term => {
    const termCount = wordFreq[term] || 0;
    if (termCount > 0) {
      matchesCount += termCount;
    } else {
      missingTerms.push(term);
    }
  });

  // Calculate density of title words in the content body
  const titleTermDensity = totalBodyWords > 0 ? (matchesCount / totalBodyWords) * 100 : 0;
  
  let score = 100;

  if (titleTermDensity < 0.8) {
    fixes.push({
      problem: "Weak title-body semantic link",
      reason: "The main topics in the title are rarely mentioned in the content, creating an intent mismatch.",
      fix: `Ensure the core keywords from the title (e.g. ${titleTokens.slice(0, 3).map(t => `"${t}"`).join(", ")}) are integrated naturally throughout the article.`,
      impact: "Search Intent +15, SEO +10"
    });
    score -= 20;
  } else {
    strengths.push("Good alignment of core title terms inside the article.");
  }

  if (missingTerms.length > titleTokens.length * 0.5) {
    weaknesses.push(`Several main keywords from the title (e.g., ${missingTerms.slice(0, 2).map(t => `"${t}"`).join(", ")}) are completely absent from the article.`);
    score -= 10;
  }

  // 2. Format / intent structure match
  const lowerTitle = title.toLowerCase();

  // A. Tutorial Intent
  const isTutorialTitle = ["how to", "tutorial", "guide", "learn", "steps", "course"].some(k => lowerTitle.includes(k));
  if (isTutorialTitle) {
    // Tutorials should have steps, lists, or code blocks
    const hasSteps = content.toLowerCase().includes("step") || /h\d[^>]*>.*step/i.test(content) || /^\s*\d+\.\s+/m.test(content);
    const hasCodeBlocks = content.includes("<code>") || content.includes("```") || content.includes("<pre>");
    
    if (!hasSteps) {
      fixes.push({
        problem: "Tutorial missing steps structure",
        reason: "Articles promising a 'how-to' guide require step-by-step numbering or sequence blocks.",
        fix: "Structure the article using numbered headers or lists (e.g., 'Step 1: Setup').",
        impact: "Search Intent +10, Structure +10"
      });
      score -= 15;
    }
  }

  // B. Comparison Intent
  const isComparisonTitle = ["comparison", "vs", "compare", "alternative", "difference", "best"].some(k => lowerTitle.includes(k));
  if (isComparisonTitle) {
    // Comparison articles should have tables, comparison headings, or lists
    const hasTable = content.includes("<table>") || /\|.+\|/m.test(content);
    if (!hasTable) {
      weaknesses.push("This comparison post lacks a comparison table. Readers appreciate summary grids for comparing items.");
      score -= 5;
    }
  }

  // C. List Intent
  const numberMatch = /\b\d+\b/.exec(lowerTitle);
  if (numberMatch && !lowerTitle.includes("2026") && !lowerTitle.includes("2025")) {
    const listNumber = parseInt(numberMatch[0], 10);
    // Find number of list tags or numbered header counts
    const mdListCount = (content.match(/^\s*\d+\.\s+/gm) || []).length;
    const htmlListCount = (content.match(/<li[^>]*>/gi) || []).length;
    const headerNumCount = (content.match(/<h[23][^>]*>\s*\d+[\s.-]/gi) || []).length;

    const maxListItemsFound = Math.max(mdListCount, htmlListCount, headerNumCount);
    if (listNumber > 2 && maxListItemsFound < listNumber) {
      fixes.push({
        problem: "List counts do not match title numeric promise",
        reason: `Title promises ${listNumber} items but the content only structures ${maxListItemsFound || 0} distinct elements.`,
        fix: "Make sure your subheaders or list elements matches the exact digit count claimed in the title.",
        impact: "Search Intent +10"
      });
      score -= 15;
    }
  }

  return {
    score: Math.max(0, score),
    fixes,
    weaknesses,
    strengths
  };
}

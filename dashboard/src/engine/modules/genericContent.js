import { tokenize, extractImages } from "../utils";

export default function analyzeGenericContent(postData, config) {
  const content = postData.content || "";
  const lowerContent = content.toLowerCase();
  const words = tokenize(content);
  const totalWords = words.length;
  const images = extractImages(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  if (totalWords === 0) {
    return { score: 0, fixes: [], weaknesses: ["No content to analyze"], strengths: [] };
  }

  // 1. Definition patterns count
  const definitionPatterns = [
    "is defined as", "refers to", "stands for", "means", "what is", "was founded by",
    "was created in", "the origin of", "history of"
  ];
  let definitionMatches = 0;
  definitionPatterns.forEach(p => {
    const matches = (lowerContent.match(new RegExp(p, "g")) || []).length;
    definitionMatches += matches;
  });

  // Calculate generic indicator: percentage of text that matches definitions/obvious statements
  const definitionScore = totalWords > 0 ? (definitionMatches / totalWords) * 100 : 0;

  // 2. Obvious facts & filler check
  const obviousStatements = [
    "seo is important for business", "internet has changed our lives", "marketing is crucial",
    "every business needs a website", "social media is popular", "technology is evolving fast"
  ];
  let obviousMatches = 0;
  obviousStatements.forEach(s => {
    if (lowerContent.includes(s)) obviousMatches++;
  });

  // 3. Lack of structural elements
  const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
  const hasCode = content.includes("<code>") || content.includes("<pre>") || content.includes("```");
  const listItemsCount = (content.match(/<li[^>]*>/gi) || []).length + (content.match(/^\s*[-*+]\s+/gm) || []).length;

  let genericPoints = 0;

  // Penalize for high definition count
  if (definitionScore > 0.8) {
    genericPoints += 25;
    weaknesses.push("Contains a high density of definition text (e.g. 'what is X', 'X stands for').");
  }

  // Penalize for obvious facts
  if (obviousMatches >= 2) {
    genericPoints += 15;
    weaknesses.push("Contains over-generalized statements and obvious marketing facts.");
  }

  // Penalize for absolute lack of code/tables/lists/images
  if (!hasTables && !hasCode && listItemsCount < 2 && images.length === 0) {
    genericPoints += 30;
    weaknesses.push("Thin structure: content consists entirely of simple text paragraphs without tables, lists, code, or images.");
  }

  let finalScore = 100 - genericPoints;
  finalScore = Math.max(0, finalScore);

  if (finalScore < 70) {
    fixes.push({
      problem: "Highly generic text layout",
      reason: "The post contains generic definitions or obvious statements instead of custom insights.",
      fix: "Remove standard definition lists. Add direct tutorials, concrete examples, or comparative tables.",
      impact: "Original Value +25"
    });
  } else {
    strengths.push("Writing is concrete and avoids generic definitions or obvious statements.");
  }

  return {
    score: finalScore,
    fixes,
    weaknesses,
    strengths
  };
}

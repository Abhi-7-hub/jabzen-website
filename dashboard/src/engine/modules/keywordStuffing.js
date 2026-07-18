import { tokenize, extractLinks } from "../utils";

export default function analyzeKeywordStuffing(postData, config) {
  const content = postData.content || "";
  const title = postData.title || "";
  const words = tokenize(content);
  const totalWords = words.length;

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  if (totalWords === 0) {
    return { score: 100, fixes: [], weaknesses: [], strengths: [] };
  }

  // 1. Single word stuffing (excluding stop words)
  const stopWords = new Set([
    "the", "and", "that", "this", "with", "from", "your", "they", "have", "more", "about",
    "will", "their", "there", "what", "which", "when", "where", "who", "whom", "whose",
    "here", "there", "then", "once", "here", "each", "both", "some", "such", "other",
    "than", "then", "into", "over", "down", "only", "also", "just", "very"
  ]);

  const wordCounts = {};
  words.forEach(w => {
    const cleanWord = w.toLowerCase().replace(/[^\w]/g, "");
    if (cleanWord.length <= 3 || stopWords.has(cleanWord)) return;
    wordCounts[cleanWord] = (wordCounts[cleanWord] || 0) + 1;
  });

  // Stuffing detection threshold: let's flag if any single non-stopword accounts for a very high raw count
  // or if its frequency exceeds 3.5% of total words (which is extremely high for non-stopwords)
  const singleStuffing = Object.entries(wordCounts)
    .filter(([word, count]) => {
      const percentage = (count / totalWords) * 100;
      return count >= 8 && percentage > 3.5;
    })
    .sort((a, b) => b[1] - a[1]);

  if (singleStuffing.length > 0) {
    const stuffedWords = singleStuffing.map(([word]) => `"${word}"`).join(", ");
    fixes.push({
      problem: "Keyword stuffing detected",
      reason: `The term(s) ${stuffedWords} are repeated excessively, which triggers search spam filters.`,
      fix: "Replace repeated keywords with synonyms, rewrite stuffed sentences, or rephrase terms.",
      impact: "SEO +15, Human Value +10"
    });
  }

  // 2. Multi-word phrase stuffing (2 and 3 word shingles)
  const phraseCounts2 = {};
  const phraseCounts3 = {};

  for (let i = 0; i < words.length - 1; i++) {
    const p2 = words.slice(i, i + 2).join(" ");
    phraseCounts2[p2] = (phraseCounts2[p2] || 0) + 1;
  }
  for (let i = 0; i < words.length - 2; i++) {
    const p3 = words.slice(i, i + 3).join(" ");
    phraseCounts3[p3] = (phraseCounts3[p3] || 0) + 1;
  }

  const stuffedPhrases2 = Object.entries(phraseCounts2)
    .filter(([p, count]) => count >= 5 && (count / totalWords) * 100 > 1.8)
    .map(([p]) => p);

  const stuffedPhrases3 = Object.entries(phraseCounts3)
    .filter(([p, count]) => count >= 4 && (count / totalWords) * 100 > 1.2)
    .map(([p]) => p);

  if (stuffedPhrases2.length > 0 || stuffedPhrases3.length > 0) {
    const allStuffed = [...stuffedPhrases2, ...stuffedPhrases3].map(p => `"${p}"`).slice(0, 3).join(", ");
    fixes.push({
      problem: "Repeated phrasing patterns",
      reason: `Phrases like ${allStuffed} are repeated too often, sounding unnatural.`,
      fix: "Reword duplicate paragraphs or lists to vary sentence structure and vocabulary style.",
      impact: "SEO +10, Readability +10"
    });
  }

  // 3. Anchor repetition (reusing exact anchor text on different links)
  const links = extractLinks(content);
  const anchorCounts = {};
  links.forEach(l => {
    const normAnchor = l.text.toLowerCase().trim();
    if (!normAnchor || normAnchor.length < 3) return;
    anchorCounts[normAnchor] = (anchorCounts[normAnchor] || 0) + 1;
  });

  const stuffedAnchors = Object.entries(anchorCounts)
    .filter(([anchor, count]) => count >= 3);

  if (stuffedAnchors.length > 0) {
    weaknesses.push(`Anchor text stuffing: the label "${stuffedAnchors[0][0]}" is repeated on multiple hyperlinks. Vary your anchor link texts.`);
  }

  // Determine score
  let score = 100;
  score -= (fixes.length * 15);
  score -= (weaknesses.length * 5);
  score = Math.max(0, score);

  if (score === 100) {
    strengths.push("No keyword stuffing or unnatural anchor text repetitions detected.");
  }

  return {
    score,
    fixes,
    weaknesses,
    strengths
  };
}

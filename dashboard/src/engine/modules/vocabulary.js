import { tokenize, getParagraphs } from "../utils";

export default function analyzeVocabulary(postData, config) {
  const content = postData.content || "";
  const words = tokenize(content);
  const totalWords = words.length;
  const paragraphs = getParagraphs(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  if (totalWords === 0) {
    return { score: 0, fixes: [], weaknesses: ["No content to analyze"], strengths: [] };
  }

  // 1. Lexical Diversity (Type-Token Ratio: TTR)
  const uniqueWordsSet = new Set(words);
  const uniqueWordCount = uniqueWordsSet.size;
  const lexicalDiversity = totalWords > 0 ? (uniqueWordCount / totalWords) : 0;

  // 2. Word repetitions
  const wordFreq = {};
  words.forEach(w => {
    // Ignore small stop words
    if (w.length <= 3) return;
    wordFreq[w] = (wordFreq[w] || 0) + 1;
  });

  const repeatedWords = Object.entries(wordFreq)
    .filter(([word, count]) => count > 6)
    .sort((a, b) => b[1] - a[1]);

  // 3. Phrase repetitions (size 3-4 shingles)
  const phraseFreq = {};
  const phraseSize = 3;
  for (let i = 0; i <= words.length - phraseSize; i++) {
    const phrase = words.slice(i, i + phraseSize).join(" ");
    phraseFreq[phrase] = (phraseFreq[phrase] || 0) + 1;
  }

  const repeatedPhrases = Object.entries(phraseFreq)
    .filter(([phrase, count]) => count > 3)
    .sort((a, b) => b[1] - a[1]);

  // 4. Repeated paragraphs
  const paragraphSet = new Set();
  let duplicateParagraphsCount = 0;
  paragraphs.forEach(p => {
    const normP = p.toLowerCase().replace(/\s+/g, " ").trim();
    if (normP.length < 15) return; // Ignore small lines
    if (paragraphSet.has(normP)) {
      duplicateParagraphsCount++;
    } else {
      paragraphSet.add(normP);
    }
  });

  if (duplicateParagraphsCount > 0) {
    fixes.push({
      problem: "Duplicate paragraphs detected",
      reason: "Identical paragraphs exist in the post, causing confusing content duplications.",
      fix: "Remove or rewrite matching paragraph duplicates.",
      impact: "SEO +10, Readability +10"
    });
  }

  // Evaluation
  let score = 100;
  
  // Lexical diversity evaluation: typically > 0.45 is good for blog posts
  if (lexicalDiversity < 0.40) {
    weaknesses.push(`Low vocabulary variety (diversity ratio: ${(lexicalDiversity * 100).toFixed(1)}%). The article uses a repetitive word choice.`);
    score -= 15;
  } else {
    strengths.push(`Rich vocabulary diversity (ratio: ${(lexicalDiversity * 100).toFixed(1)}%).`);
  }

  if (repeatedPhrases.length > 5) {
    weaknesses.push(`Detected ${repeatedPhrases.length} highly repetitive multi-word phrases.`);
    score -= 10;
  }

  score -= (duplicateParagraphsCount * 15);
  score = Math.max(0, score);

  return {
    score,
    fixes,
    weaknesses,
    strengths,
    stats: {
      uniqueWords: uniqueWordCount,
      repeatedWords: repeatedWords.slice(0, 5),
      repeatedPhrases: repeatedPhrases.slice(0, 5),
      lexicalDiversity: parseFloat(lexicalDiversity.toFixed(4))
    }
  };
}

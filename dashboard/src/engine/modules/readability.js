import { tokenize, getSentences, getParagraphs, extractHeadings } from "../utils";

export default function analyzeReadability(postData, config) {
  const content = postData.content || "";
  const sentences = getSentences(content);
  const paragraphs = getParagraphs(content);
  const words = tokenize(content);

  const totalWords = words.length;
  const totalSentences = sentences.length;
  const totalParagraphs = paragraphs.length;

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  if (totalWords === 0) {
    return { score: 0, fixes: [], weaknesses: ["No content to analyze"], strengths: [] };
  }

  // 1. Long sentence detection (>25 words)
  let longSentencesCount = 0;
  sentences.forEach(s => {
    const sWords = tokenize(s);
    if (sWords.length > 25) {
      longSentencesCount++;
    }
  });
  const longSentenceRatio = totalSentences > 0 ? (longSentencesCount / totalSentences) : 0;
  if (longSentenceRatio > 0.2) {
    fixes.push({
      problem: "Excessive long sentences",
      reason: "Sentences with more than 25 words make contents hard to scan and comprehend.",
      fix: "Break down long sentences into shorter, punchy thoughts (ideally 10-15 words).",
      impact: "Readability +10"
    });
  } else if (longSentencesCount > 0) {
    weaknesses.push(`${longSentencesCount} sentence(s) are longer than 25 words.`);
  } else {
    strengths.push("No excessively long sentences detected.");
  }

  // 2. Long paragraph detection (>120 words)
  let longParagraphsCount = 0;
  paragraphs.forEach(p => {
    const pWords = tokenize(p);
    if (pWords.length > 120) {
      longParagraphsCount++;
    }
  });
  const longParagraphRatio = totalParagraphs > 0 ? (longParagraphsCount / totalParagraphs) : 0;
  if (longParagraphRatio > 0.15) {
    fixes.push({
      problem: "Paragraph blocks are too long",
      reason: "Large walls of text trigger high bounce rates because they are difficult to read.",
      fix: "Split long paragraphs into shorter, cohesive sections (maximum 3-4 sentences each).",
      impact: "Readability +8"
    });
  } else if (longParagraphsCount > 0) {
    weaknesses.push(`${longParagraphsCount} paragraph(s) exceed 120 words.`);
  } else {
    strengths.push("Paragraph spacing and sizes are well proportioned.");
  }

  // 3. Sentence variation (standard deviation of sentence lengths)
  const sentenceLengths = sentences.map(s => tokenize(s).length);
  let sentenceLengthVar = 0;
  if (totalSentences > 1) {
    const mean = sentenceLengths.reduce((a, b) => a + b, 0) / totalSentences;
    const sqDiffs = sentenceLengths.map(l => Math.pow(l - mean, 2));
    const variance = sqDiffs.reduce((a, b) => a + b, 0) / totalSentences;
    sentenceLengthVar = Math.sqrt(variance);
  }
  if (sentenceLengthVar < 3 && totalSentences > 3) {
    weaknesses.push("Monotonous writing detected. Vary your sentence lengths to create flow.");
  } else if (sentenceLengthVar >= 5) {
    strengths.push("Good sentence length variation (rhythm is engaging).");
  }

  // 4. Scanability & Formatting Quality
  // Scanability increases with list items (<li> or markdown bullets), headings, tables
  const hasBullets = content.includes("<li>") || /^\s*[-*+]\s+/m.test(content) || /^\s*\d+\.\s+/m.test(content);
  const headingsCount = extractHeadings(content).length;
  const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
  const hasBoldText = content.includes("<strong>") || content.includes("<b>") || /\*\*([^\*]+)\*\*/.test(content);

  let scanabilityBonus = 0;
  if (hasBullets) scanabilityBonus += 10;
  if (headingsCount > 2) scanabilityBonus += 10;
  if (hasTables) scanabilityBonus += 5;
  if (hasBoldText) scanabilityBonus += 5;

  if (headingsCount === 0) {
    fixes.push({
      problem: "No heading structures found",
      reason: "Headings help readers skim key highlights without reading every word.",
      fix: "Add H2 and H3 subheadings to partition main sections.",
      impact: "Readability +10, SEO +10, Structure +15"
    });
  }

  // Base score calculation
  let baseScore = 80; // Start at 80
  
  // Apply penalties
  baseScore -= (longSentenceRatio * 35);
  baseScore -= (longParagraphRatio * 35);
  if (sentenceLengthVar < 3 && totalSentences > 3) baseScore -= 10;
  
  // Apply formatting bonus
  baseScore += scanabilityBonus;
  
  // Bound score
  const finalScore = Math.max(0, Math.min(100, Math.round(baseScore)));

  return {
    score: finalScore,
    fixes,
    weaknesses,
    strengths
  };
}

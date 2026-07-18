import { tokenize } from "../utils";

export default function analyzeSpamDetection(postData, config) {
  const content = postData.content || "";
  const title = postData.title || "";
  const lowerContent = content.toLowerCase();
  const lowerTitle = title.toLowerCase();
  const words = tokenize(content);
  const totalWords = words.length;

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 100;

  // 1. Clickbait flags in title or body
  const clickbaitTerms = [
    "you won't believe", "secret trick", "insane results", "shocking truth", "make money fast",
    "100% free", "earn money from home", "guaranteed success", "double your income",
    "shocking secrets", "must see"
  ];
  let clickbaitCount = 0;
  clickbaitTerms.forEach(t => {
    if (lowerTitle.includes(t) || lowerContent.includes(t)) {
      clickbaitCount++;
    }
  });

  if (clickbaitCount > 0) {
    weaknesses.push(`Detected clickbait phrasing ("${clickbaitCount}" matches). Ensure title and body remain professional.`);
    score -= (clickbaitCount * 15);
  }

  // 2. Excessive capitalization
  // Find words longer than 4 letters that are ALL CAPS (excluding common technical tags)
  const techAbbreviations = new Set(["HTML", "CSS", "JSON", "REST", "W3C", "HTTPS", "HTTP", "YAML", "DBMS", "SaaS", "PaaS", "IaaS", "VITE", "AJAX", "CORS"]);
  let capCount = 0;
  const uppercaseRegex = /\b[A-Z]{4,}\b/g;
  let capMatch;
  while ((capMatch = uppercaseRegex.exec(content)) !== null) {
    const word = capMatch[0];
    if (!techAbbreviations.has(word)) {
      capCount++;
    }
  }

  if (capCount > 5) {
    fixes.push({
      problem: "Excessive uppercase words",
      reason: "Capitalized words look unprofessional and simulate shouting at the reader.",
      fix: "Convert capitalized body text to standard mixed case.",
      impact: "Spam +10, Readability +5"
    });
    score -= 15;
  }

  // 3. Repeated emojis
  // Find sequences of 3 or more emojis or same emoji repeated
  const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]/gu;
  const emojiMatches = content.match(emojiRegex) || [];
  if (emojiMatches.length > 8) {
    weaknesses.push("High density of emojis detected. Emojis can distract readers and look spammy.");
    score -= 10;
  }

  // Check for exact consecutive emoji repetitions
  const consecutiveEmojiRegex = /([\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]){3,}/gu;
  if (consecutiveEmojiRegex.test(content)) {
    fixes.push({
      problem: "Consecutive emoji spam",
      reason: "Repeating multiple emojis consecutively breaks structural readability.",
      fix: "Remove clustered emojis and limit emoji usage to line highlights.",
      impact: "Spam +15"
    });
    score -= 15;
  }

  // 4. Hidden keyword injections
  const hasHiddenKeywords = /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0|opacity\s*:\s*0/i.test(content);
  if (hasHiddenKeywords) {
    fixes.push({
      problem: "Hidden styling markup detected",
      reason: "Using styling markup to hide search phrases gets penalised heavily by engines.",
      fix: "Remove hidden container blocks or micro-sized keywords.",
      impact: "Spam +30, SEO +20"
    });
    score -= 30;
  }

  // 5. Meaningless placeholder filler text
  const hasLoremIpsum = lowerContent.includes("lorem ipsum") || lowerContent.includes("lorem-ipsum");
  if (hasLoremIpsum) {
    fixes.push({
      problem: "Placeholder text detected",
      reason: "Lorem Ipsum filler text signals unfinished or spam content drafts.",
      fix: "Replace all Lorem Ipsum sentences with real, helpful article paragraphs.",
      impact: "Spam +20, SEO +15"
    });
    score -= 20;
  }

  // 6. Excessive punctuation
  const excessivePunctuation = /!{2,}|\?{2,}|\.{4,}/g;
  if (excessivePunctuation.test(content) || excessivePunctuation.test(title)) {
    weaknesses.push("Excessive punctuation marks (e.g. '!!', '??', '....') detected. Maintain clean syntax.");
    score -= 10;
  }

  if (score === 100) {
    strengths.push("No spam clickbait, hidden keyword styling, or punctuation spikes detected.");
  }

  return {
    score: Math.max(0, score),
    fixes,
    weaknesses,
    strengths
  };
}

export default function analyzeHumanValue(postData, config) {
  const content = postData.content || "";
  const lowerContent = content.toLowerCase();

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 50; // Base score starts at 50

  // 1. Actionable content (imperative verbs, checklists, commands)
  const actionableKeywords = ["run this", "configure", "type", "execute", "setup", "implement", "make sure to", "ensure you", "download", "install"];
  let actionableMatches = 0;
  actionableKeywords.forEach(k => {
    if (lowerContent.includes(k)) actionableMatches++;
  });

  if (actionableMatches >= 3) {
    strengths.push("Highly actionable content (clear commands and actions).");
    score += 15;
  } else {
    weaknesses.push("Content lacks direct actionable steps. Write explicit user tasks.");
  }

  // 2. Reader benefits
  const benefitKeywords = ["save time", "reduce cost", "increase conversion", "improve speed", "scale up", "avoid errors", "optimise your", "boost your"];
  let benefitMatches = 0;
  benefitKeywords.forEach(k => {
    if (lowerContent.includes(k)) benefitMatches++;
  });

  if (benefitMatches >= 2) {
    strengths.push("Directly highlights user benefits and optimizations.");
    score += 15;
  }

  // 3. Practical examples
  const hasExamples = ["for example", "e.g.", "such as", "to demonstrate", "for instance", "scenario"].some(k => lowerContent.includes(k));
  if (hasExamples) {
    strengths.push("Includes practical examples to illustrate points.");
    score += 10;
  } else {
    fixes.push({
      problem: "No practical examples provided",
      reason: "Without tangible examples, conceptual articles remain theoretical and harder to understand.",
      fix: "Add at least one real-world example, config file block, or concrete scenario.",
      impact: "Human Value +10, Original Value +10"
    });
    score -= 10;
  }

  // 4. Easy explanations & Beginner Friendliness
  const beginnerKeywords = ["easy to follow", "getting started", "simple step", "beginner", "introduction to", "explained simply", "in short"];
  const isBeginnerFriendly = beginnerKeywords.some(k => lowerContent.includes(k));
  if (isBeginnerFriendly) {
    strengths.push("Includes simplified, beginner-friendly explanations.");
    score += 10;
  }

  // Calculate bullet point count as accessibility value
  const bulletCount = (content.match(/<li[^>]*>/gi) || []).length + (content.match(/^\s*[-*+]\s+/gm) || []).length;
  if (bulletCount >= 5) {
    strengths.push("Uses visual bullet points to break down complex lists.");
    score += 10;
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    fixes,
    weaknesses,
    strengths
  };
}

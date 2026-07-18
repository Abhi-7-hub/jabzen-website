import { extractImages } from "../utils";

export default function analyzeExperienceSignals(postData, config) {
  const content = postData.content || "";
  const lowerContent = content.toLowerCase();
  const images = extractImages(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 40; // Base score starts at 40

  // 1. Personal Experience Pronouns / Indicators
  const firstPersonRegex = /\b(i|we|my|our|me|us)\b/gi;
  const matchFirstPerson = (content.match(firstPersonRegex) || []).length;
  if (matchFirstPerson > 8) {
    strengths.push("Uses first-person experience signals (I/we/my/our).");
    score += 20;
  } else {
    weaknesses.push("Sparse use of first-person pronouns. Writing lacks direct author voice.");
  }

  // 2. Custom Code Blocks
  const hasCode = content.includes("<code>") || content.includes("<pre>") || content.includes("```");
  if (hasCode) {
    strengths.push("Provides custom code snippets or configurations.");
    score += 20;
  }

  // 3. Own Examples
  const hasExamples = ["for example", "for instance", "let's look at", "to illustrate this", "such as this"].some(k => lowerContent.includes(k));
  if (hasExamples) {
    strengths.push("Shares explicit product/service usage examples.");
    score += 10;
  }

  // 4. Benchmarking/Testing
  const hasBenchmarks = ["benchmarks", "latency", "latency dropped", "throughput", "response time", "performance comparison"].some(k => lowerContent.includes(k));
  if (hasBenchmarks) {
    strengths.push("Discusses custom performance benchmarks.");
    score += 15;
  }

  // 5. Embedded Assets (Images/Screenshots)
  if (images.length >= 2) {
    strengths.push(`Includes ${images.length} content visuals/screenshots.`);
    score += 15;
  } else if (images.length === 1) {
    score += 5;
  }

  // 6. Own research
  const hasResearch = ["our research", "surveyed", "we analyzed", "gathered data from", "interviewed"].some(k => lowerContent.includes(k));
  if (hasResearch) {
    strengths.push("Includes original research or data collections.");
    score += 10;
  }

  if (score < 60) {
    fixes.push({
      problem: "Lack of experience credentials",
      reason: "Search systems favor content displaying direct experience or hands-on trials over summaries.",
      fix: "Add first-person accounts, screenshots of configuration menus, custom sample code, or testing metrics.",
      impact: "Experience +25, SEO +5"
    });
  }

  return {
    score: Math.min(100, score),
    fixes,
    weaknesses,
    strengths
  };
}

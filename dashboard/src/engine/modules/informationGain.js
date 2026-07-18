import { tokenize } from "../utils";

export default function analyzeInformationGain(postData, config) {
  const content = postData.content || "";
  const lowerContent = content.toLowerCase();

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 50; // Start at 50 base points

  // 1. Workflows
  const hasWorkflow = ["workflow", "pipeline", "integrating", "setup", "automation", "infrastructure", "configuration"].some(k => lowerContent.includes(k));
  if (hasWorkflow) {
    strengths.push("Mentions real-world workflows or setups.");
    score += 10;
  }

  // 2. Original opinions
  const hasOpinion = ["i believe", "my opinion", "in our view", "we advocate", "our experience showed", "from what i've seen", "we recommend"].some(k => lowerContent.includes(k));
  if (hasOpinion) {
    strengths.push("Includes original developer/marketer opinions.");
    score += 10;
  }

  // 3. Lessons learned & Retrospectives
  const hasLessons = ["lessons learned", "what we learned", "retrospective", "takeaway", "key lesson", "lesson from"].some(k => lowerContent.includes(k));
  if (hasLessons) {
    strengths.push("Shares valuable lessons learned.");
    score += 10;
  }

  // 4. Case studies
  const hasCaseStudy = ["case study", "in our test", "experiment", "benchmarked", "we tested", "tested on"].some(k => lowerContent.includes(k));
  if (hasCaseStudy) {
    strengths.push("Contains case studies or experimental tests.");
    score += 12;
  }

  // 5. Mistakes / Pitfalls
  const hasMistakes = ["mistake", "pitfall", "common error", "avoid doing", "failed to", "gotcha", "warning:"].some(k => lowerContent.includes(k));
  if (hasMistakes) {
    strengths.push("Highlights common pitfalls or mistakes to avoid.");
    score += 8;
  }

  // 6. Checklists
  const hasChecklist = ["checklist", "check list", "action item", "todo list", "things to verify"].some(k => lowerContent.includes(k));
  if (hasChecklist) {
    strengths.push("Provides a useful checking list.");
    score += 8;
  }

  // 7. Numerical metrics & statistics (new insights indicator)
  const numbersCount = (lowerContent.match(/\b\d+%\b/g) || []).length; // Percentage matches (e.g. 50%)
  if (numbersCount > 1) {
    strengths.push("Backs claims with quantitative metrics/percentages.");
    score += 10;
  }

  // Generic content checks: search engine filler
  const fillerPhrases = [
    "in today's digital world", "it is important to note that", "needless to say",
    "at the end of the day", "when it comes to", "with that being said",
    "crucial role to play", "it goes without saying"
  ];
  let fillerCount = 0;
  fillerPhrases.forEach(p => {
    if (lowerContent.includes(p)) fillerCount++;
  });

  if (fillerCount >= 3) {
    weaknesses.push(`Generic SEO filler patterns detected (${fillerCount} matches). Avoid overused empty phrases.`);
    score -= 15;
  }

  // If score is still low, provide a priority fix
  if (score < 65) {
    fixes.push({
      problem: "Generic or thin information value",
      reason: "The article reads like a generic overview without benchmarks, specific metrics, or practical workflows.",
      fix: "Add real-world statistics, case study details, custom workflows, or code snippets from your project files.",
      impact: "Original Value +20, Experience +10"
    });
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    fixes,
    weaknesses,
    strengths
  };
}

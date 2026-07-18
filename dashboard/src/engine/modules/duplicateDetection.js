import { generateShingles } from "../utils";

export default function analyzeDuplicateDetection(postData, fingerprints, config) {
  const content = postData.content || "";
  const currentId = postData.id || ""; // To avoid matching against itself when editing!
  
  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  const currentShingles = generateShingles(content, 3);
  
  if (currentShingles.length === 0) {
    return { score: 100, fixes: [], weaknesses: [], strengths: [], blockPublish: false };
  }

  const threshold = config.duplicateThreshold || 0.60;
  let highestSimilarity = 0;
  let matchedPost = null;

  // Compare shingles against each stored blog post fingerprint
  fingerprints.forEach(f => {
    // Skip checking self
    if (f.id === currentId) return;
    if (!f.hashes || f.hashes.length === 0) return;

    const storedHashes = new Set(f.hashes);
    let intersectionCount = 0;
    currentShingles.forEach(shingle => {
      if (storedHashes.has(shingle)) {
        intersectionCount++;
      }
    });

    const unionCount = currentShingles.length + storedHashes.size - intersectionCount;
    const similarity = unionCount > 0 ? intersectionCount / unionCount : 0;

    if (similarity > highestSimilarity) {
      highestSimilarity = similarity;
      matchedPost = f;
    }
  });

  const percentageSim = Math.round(highestSimilarity * 100);
  let score = 100 - percentageSim;
  score = Math.max(0, score);

  let blockPublish = false;

  if (highestSimilarity > threshold) {
    blockPublish = true;
    fixes.push({
      problem: `Plagiarism trigger: matches existing article "${matchedPost.title || 'Untitled'}" by ${percentageSim}%`,
      reason: "This article is too similar to another post in your database, which creates internal duplicate indexing problems.",
      fix: "Rewrite the matching paragraphs or use unique case studies. Ensure at least 60% of the content is rewritten.",
      impact: "Publish Lock: BLOCKED"
    });
  } else if (highestSimilarity > 0.25) {
    weaknesses.push(`Noticeable similarity (${percentageSim}%) detected with "${matchedPost.title || 'Untitled'}". Consider rewriting overlapping sections.`);
  } else {
    strengths.push("Excellent text originality: no duplicate drafts found in database.");
  }

  return {
    score,
    fixes,
    weaknesses,
    strengths,
    highestSimilarity,
    matchedPostTitle: matchedPost ? matchedPost.title : null,
    blockPublish,
    currentShingles // Return current shingles so they can be saved to Firestore on successful publish!
  };
}

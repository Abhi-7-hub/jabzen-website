import { tokenize, getParagraphs, extractHeadings, extractImages } from "../utils";

export default function analyzeBasicValidation(postData, config) {
  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  const title = postData.title || "";
  const metaDescription = postData.metaDescription || "";
  const image = postData.image || "";
  const slug = postData.slug || "";
  const category = postData.category || "";
  const content = postData.content || "";

  const words = tokenize(content);
  const wordCount = words.length;

  // Title check
  if (!title.trim()) {
    fixes.push({
      problem: "Title is missing",
      reason: "Articles require a clear title to guide readers and search engines.",
      fix: "Enter a descriptive title for the article.",
      impact: "SEO +15, Structure +10"
    });
  } else if (title.length < 10) {
    weaknesses.push("Title is very short (less than 10 characters).");
  } else {
    strengths.push("Article has a valid title.");
  }

  // Meta description check
  if (!metaDescription.trim()) {
    fixes.push({
      problem: "Meta description is missing",
      reason: "Meta descriptions summarize search result snippets and drive CTR.",
      fix: "Add a meta description of 120-160 characters describing the post.",
      impact: "SEO +15"
    });
  } else if (metaDescription.length < 50 || metaDescription.length > 160) {
    weaknesses.push("Meta description is not optimal. Keep it between 50 and 160 characters.");
  } else {
    strengths.push("Meta description is well-sized.");
  }

  // Featured image check
  if (!image) {
    fixes.push({
      problem: "Featured image is missing",
      reason: "Visual graphics capture social media previews and reader engagement.",
      fix: "Upload a featured/cover image in the metadata fields.",
      impact: "SEO +5, Human Value +5"
    });
  } else {
    strengths.push("Featured image is attached.");
  }

  // Slug check
  if (!slug.trim()) {
    fixes.push({
      problem: "URL Slug is missing",
      reason: "Slugs define the web routing address and index mapping.",
      fix: "Create a descriptive lowercase url slug using hyphens.",
      impact: "SEO +10"
    });
  }

  // Category check
  if (!category || category === "Select...") {
    fixes.push({
      problem: "No category selected",
      reason: "Categories help index the post in relevant feed filter listings.",
      fix: "Select an appropriate topic category in the settings.",
      impact: "Structure +5"
    });
  }

  // Word count check
  const minWords = config.minWordCount || 300;
  const maxWords = config.maxWordCount || 3000;
  if (wordCount < minWords) {
    fixes.push({
      problem: `Word count too low (${wordCount} words)`,
      reason: "Articles below minimum length often fail to cover subjects deeply.",
      fix: `Expand content to at least ${minWords} words with useful examples or explanations.`,
      impact: "Original Value +15, SEO +10"
    });
  } else if (wordCount > maxWords) {
    fixes.push({
      problem: `Word count exceeds maximum (${wordCount} words)`,
      reason: "Extremely long content can overwhelm readers and lose focus.",
      fix: `Trim redundant sentences and divide heavy sections. Target under ${maxWords} words.`,
      impact: "Readability +10"
    });
  } else {
    strengths.push(`Word count is optimal (${wordCount} words).`);
  }

  // Empty headings check
  const headings = extractHeadings(content);
  const emptyHeadings = headings.filter(h => !h.text.trim());
  if (emptyHeadings.length > 0) {
    fixes.push({
      problem: "Empty headings detected",
      reason: "Blank heading tags disrupt page outline indices and accessibility reader flows.",
      fix: "Remove or populate empty markdown header markers (#) or HTML header tags.",
      impact: "Structure +10"
    });
  }

  // Empty paragraphs check
  const paragraphBlocks = content.split(/\n+/);
  const emptyParagraphs = paragraphBlocks.filter(p => p.trim() === "<p></p>" || p.trim() === "<p> </p>");
  if (emptyParagraphs.length > 0) {
    weaknesses.push("Detected empty paragraph HTML tags that create excessive whitespace.");
  }

  // Broken HTML check
  const openTags = [];
  const htmlTagRegex = /<\/?([a-z1-6]+)(?:\s+[a-z-]+="[^"]*")*\s*>/gi;
  let match;
  const voidElements = ["img", "br", "hr", "input", "meta", "link"];
  while ((match = htmlTagRegex.exec(content)) !== null) {
    const tag = match[0];
    const tagName = match[1].toLowerCase();
    const isClosing = tag.startsWith("</");
    
    if (voidElements.includes(tagName)) continue;

    if (!isClosing) {
      openTags.push(tagName);
    } else {
      const lastOpen = openTags.pop();
      if (lastOpen !== tagName) {
        fixes.push({
          problem: "Broken HTML tags detected",
          reason: "Overlapping or unclosed HTML tags break page layout designs.",
          fix: "Ensure all custom HTML tags (e.g. <div>, <strong>) are closed in the correct order.",
          impact: "Structure +10, SEO +5"
        });
        break;
      }
    }
  }

  // Broken markdown check
  const unclosedBold = (content.match(/\*\*/g) || []).length % 2 !== 0;
  const unclosedItalic = (content.match(/\*(?!\*)/g) || []).length % 2 !== 0;
  if (unclosedBold || unclosedItalic) {
    fixes.push({
      problem: "Broken markdown formatting",
      reason: "Unbalanced markdown asterisks disrupt font weights rendering in the parser.",
      fix: "Complete matching markdown formatting tags (e.g. **bold** or *italic*).",
      impact: "Readability +5"
    });
  }

  // Missing alt text check
  const images = extractImages(content);
  const missingAlt = images.filter(img => !img.alt.trim());
  if (missingAlt.length > 0) {
    fixes.push({
      problem: `${missingAlt.length} image(s) missing Alt text`,
      reason: "Images without alt descriptions are bad for search indexing and visual access tools.",
      fix: "Add descriptive 'alt' attribute text to all image insertions in your content.",
      impact: "SEO +8"
    });
  } else if (images.length > 0) {
    strengths.push("All content images have descriptive alt text.");
  }

  // Calculate score based on findings
  // Total penalties starting from 100
  let score = 100;
  score -= (fixes.length * 15);
  score -= (weaknesses.length * 5);
  score = Math.max(0, score);

  return {
    score,
    fixes,
    weaknesses,
    strengths
  };
}

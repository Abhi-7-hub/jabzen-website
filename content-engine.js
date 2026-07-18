/**
 * JABZEN Content Intelligence & Publishing Quality Engine
 * Improved strict scoring engine & context-aware category detection.
 */

// 1. UTILITIES
export function stringHash(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

export function htmlToText(html) {
  if (!html) return "";
  return html
    .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, "")
    .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeText(text) {
  if (!text) return "";
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text) {
  const clean = normalizeText(text);
  if (!clean) return [];
  return clean.split(" ").filter(w => w.length > 0);
}

export function getSentences(htmlOrMarkdown) {
  const plainText = htmlToText(htmlOrMarkdown);
  if (!plainText) return [];
  return plainText
    .split(/[.!?]+(?=\s|$)/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

export function getParagraphs(htmlOrMarkdown) {
  if (!htmlOrMarkdown) return [];
  if (htmlOrMarkdown.includes("<p>")) {
    const paragraphs = [];
    const regex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    let match;
    while ((match = regex.exec(htmlOrMarkdown)) !== null) {
      const pText = htmlToText(match[1]).trim();
      if (pText) paragraphs.push(pText);
    }
    return paragraphs;
  } else {
    return htmlOrMarkdown
      .split(/\n\s*\n/)
      .map(p => htmlToText(p).trim())
      .filter(p => p.length > 0);
  }
}

export function generateShingles(text, n = 3) {
  const tokens = tokenize(text);
  const shingles = [];
  if (tokens.length < n) return shingles;
  for (let i = 0; i <= tokens.length - n; i++) {
    const shingle = tokens.slice(i, i + n).join(" ");
    shingles.push(stringHash(shingle));
  }
  return [...new Set(shingles)];
}

export function parseTipTapDocument(content) {
  const result = {
    title: "",
    h1s: [],
    h2s: [],
    h3s: [],
    paragraphsCount: 0,
    wordCount: 0,
    readingTime: 0,
    images: [],
    tablesCount: 0,
    codeBlocksCount: 0,
    listsCount: 0,
    quotesCount: 0,
    internalLinks: [],
    externalLinks: [],
    faqsCount: 0,
    hasConclusion: false
  };

  if (!content) return result;

  const plain = htmlToText(content);
  const words = plain.trim().split(/\s+/).filter(Boolean);
  result.wordCount = words.length;
  result.readingTime = Math.max(1, Math.ceil(result.wordCount / 200));

  if (typeof DOMParser !== "undefined") {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(content, "text/html");
      
      const h1s = Array.from(doc.querySelectorAll("h1")).map(el => el.textContent.trim());
      result.h1s = h1s;
      if (h1s.length > 0) result.title = h1s[0];
      
      result.h2s = Array.from(doc.querySelectorAll("h2")).map(el => el.textContent.trim());
      result.h3s = Array.from(doc.querySelectorAll("h3")).map(el => el.textContent.trim());
      
      result.paragraphsCount = doc.querySelectorAll("p").length;
      
      result.images = Array.from(doc.querySelectorAll("img")).map(img => ({
        src: img.getAttribute("src") || "",
        alt: img.getAttribute("alt") || ""
      }));
      
      result.tablesCount = doc.querySelectorAll("table").length;
      result.codeBlocksCount = doc.querySelectorAll("pre, code").length;
      result.listsCount = doc.querySelectorAll("ul, ol").length;
      result.quotesCount = doc.querySelectorAll("blockquote").length;
      
      const links = Array.from(doc.querySelectorAll("a")).map(a => a.getAttribute("href") || "");
      links.forEach(href => {
        if (href.startsWith("http://localhost") || href.startsWith("/") || href.startsWith("https://jabzen.com")) {
          result.internalLinks.push(href);
        } else if (href.startsWith("http") || href.startsWith("https")) {
          result.externalLinks.push(href);
        }
      });

      // FAQ detection
      let faqCount = 0;
      doc.querySelectorAll("p, h1, h2, h3, li").forEach(el => {
        const text = el.textContent.toLowerCase();
        if (text.includes("?") || text.includes("faq")) {
          faqCount++;
        }
      });
      result.faqsCount = faqCount;

      // Conclusion detection
      let hasConclusion = false;
      doc.querySelectorAll("h1, h2, h3, p").forEach(el => {
        const text = el.textContent.toLowerCase();
        if (text.includes("conclusion") || text.includes("summary") || text.includes("final thoughts")) {
          hasConclusion = true;
        }
      });
      result.hasConclusion = hasConclusion;
      
      return result;
    } catch (e) {
      console.warn("DOMParser failed, falling back to regex matching:", e);
    }
  }

  // Fallback regex matching
  const h1Regex = /<h1[^>]*>([\s\S]*?)<\/h1>/gi;
  let match;
  while ((match = h1Regex.exec(content)) !== null) {
    const text = htmlToText(match[1]).trim();
    result.h1s.push(text);
  }
  if (result.h1s.length > 0) result.title = result.h1s[0];

  const h2Regex = /<h2[^>]*>([\s\S]*?)<\/h2>/gi;
  while ((match = h2Regex.exec(content)) !== null) {
    result.h2s.push(htmlToText(match[1]).trim());
  }

  const h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
  while ((match = h3Regex.exec(content)) !== null) {
    result.h3s.push(htmlToText(match[1]).trim());
  }

  result.paragraphsCount = (content.match(/<p>/gi) || []).length;
  result.tablesCount = (content.match(/<table/gi) || []).length;
  result.codeBlocksCount = (content.match(/<pre|<code/gi) || []).length;
  result.quotesCount = (content.match(/<blockquote/gi) || []).length;
  result.listsCount = (content.match(/<ul|<ol/gi) || []).length;

  const imgRegex = /<img[^>]+src="([^">]+)"([^>]*)>/gi;
  while ((match = imgRegex.exec(content)) !== null) {
    const attributes = match[2];
    const altMatch = /alt="([^"]*)"/i.exec(attributes);
    result.images.push({
      src: match[1],
      alt: altMatch ? altMatch[1].trim() : ""
    });
  }

  const linkRegex = /<a[^>]+href="([^">]+)"[^>]*>/gi;
  while ((match = linkRegex.exec(content)) !== null) {
    const href = match[1].trim();
    if (href.startsWith("http://localhost") || href.startsWith("/") || href.startsWith("https://jabzen.com")) {
      result.internalLinks.push(href);
    } else if (href.startsWith("http") || href.startsWith("https")) {
      result.externalLinks.push(href);
    }
  }

  result.faqsCount = (content.match(/\?/g) || []).length;
  result.hasConclusion = /conclusion|summary|final thoughts/i.test(content);

  return result;
}

export function extractHeadings(content) {
  const headings = [];
  if (/<h[1-6][^>]*>/.test(content)) {
    const regex = /<(h[1-6])[^>]*>([\s\S]*?)<\/h[1-6]>/gi;
    let match;
    while ((match = regex.exec(content)) !== null) {
      headings.push({
        level: parseInt(match[1][1], 10),
        text: htmlToText(match[2]).trim()
      });
    }
  } else {
    const regex = /^(#{1,6})\s+(.+)$/gm;
    let match;
    while ((match = regex.exec(content)) !== null) {
      headings.push({
        level: match[1].length,
        text: match[2].trim()
      });
    }
  }
  return headings;
}

export function extractImages(content) {
  const images = [];
  if (!content) return images;
  const htmlRegex = /<img[^>]+src="([^">]+)"([^>]*)>/gi;
  let match;
  while ((match = htmlRegex.exec(content)) !== null) {
    const attributes = match[2];
    const altMatch = /alt="([^"]*)"/i.exec(attributes);
    images.push({
      src: match[1],
      alt: altMatch ? altMatch[1].trim() : ""
    });
  }
  const mdRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  while ((match = mdRegex.exec(content)) !== null) {
    images.push({
      src: match[2].trim(),
      alt: match[1].trim()
    });
  }
  return images;
}

export function extractLinks(content) {
  const links = [];
  if (!content) return links;
  const htmlRegex = /<a[^>]+href="([^">]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = htmlRegex.exec(content)) !== null) {
    links.push({
      href: match[1].trim(),
      text: htmlToText(match[2]).trim()
    });
  }
  const mdRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  while ((match = mdRegex.exec(content)) !== null) {
    if (match.index > 0 && content[match.index - 1] === "!") continue;
    links.push({
      href: match[2].trim(),
      text: match[1].trim()
    });
  }
  return links;
}

// Category Detection Logic
export function detectCategory(postData) {
  const title = (postData.title || "").toLowerCase();
  const content = (postData.content || "").toLowerCase();
  const text = title + " " + content;

  const categories = {
    "AI": ["ai", "artificial intelligence", "machine learning", "deep learning", "neural network", "llm", "chatgpt", "gpt", "model training", "prompt", "transformers"],
    "Web Development": ["css", "html", "javascript", "react", "vue", "angular", "node.js", "frontend", "backend", "web dev", "website", "dom", "flexbox", "grid", "tailwind", "bootstrap"],
    "Mobile Development": ["ios", "android", "swift", "kotlin", "flutter", "react native", "mobile app", "apk", "xcode", "gradle"],
    "Programming": ["code", "developer", "function", "variable", "syntax", "git", "github", "bug", "debugging", "compiler", "python", "rust", "java", "c++", "ruby", "array", "database", "sql"],
    "Marketing": ["seo", "marketing", "ads", "conversion", "roi", "funnel", "ad copy", "leads", "brand", "advertising", "traffic", "click-through"],
    "Finance": ["finance", "crypto", "investment", "budget", "money", "wallet", "stocks", "savings", "currency", "tax", "inflation"],
    "Health": ["diet", "exercise", "workout", "fitness", "nutrition", "disease", "sleep", "wellness", "doctor", "health", "calories"],
    "Parenting": ["parenting", "child", "kid", "baby", "toddler", "schooling", "safety", "play", "family", "son", "daughter"],
    "Education": ["learn", "study", "classroom", "student", "teacher", "academic", "course", "lesson", "school", "university"],
    "Travel": ["travel", "trip", "flight", "destination", "hotel", "itinerary", "budget", "map", "location", "explore", "tourist"],
    "Lifestyle": ["routine", "design", "fashion", "decor", "productivity", "habits", "self-care", "lifestyle"],
    "Food & Recipes": ["recipe", "cook", "bake", "ingredient", "kitchen", "meal", "seasoning", "oven", "taste", "dish", "food"],
    "News": ["breaking", "report", "politics", "election", "press release", "news", "event", "headline"],
    "Case Study": ["case study", "experiment", "findings", "conversion rate", "results", "study", "client success"],
    "Comparison": ["vs", "compare", "alternative", "comparison", "side-by-side", "best option"],
    "Tutorial": ["how-to", "tutorial", "guide", "setup", "step-by-step", "walkthrough", "learn how to"],
    "Review": ["review", "pros and cons", "hands-on", "rating", "score", "evaluate", "unboxing"],
    "Opinion": ["i think", "my view", "stance", "belief", "opinion", "editorial", "perspective"],
    "Business": ["business", "strategy", "startup", "revenue", "product", "growth", "operations", "leadership", "management", "company"],
    "Technology": ["device", "software", "computer", "hardware", "gadget", "processor", "cloud", "security", "privacy", "internet", "technology"]
  };

  let bestCategory = "Other";
  let maxMatches = 0;

  Object.entries(categories).forEach(([cat, keywords]) => {
    let matches = 0;
    keywords.forEach(keyword => {
      const escaped = keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(escaped.length > 4 ? escaped : `\\b${escaped}\\b`, "g");
      const count = (text.match(regex) || []).length;
      matches += count;
    });
    keywords.forEach(keyword => {
      if (title.includes(keyword)) {
        matches += 5;
      }
    });

    if (matches > maxMatches) {
      maxMatches = matches;
      bestCategory = cat;
    }
  });

  return bestCategory;
}

// 2. ANALYZER MODULES
function analyzeBasicValidation(postData, config) {
  const fixes = [];
  const weaknesses = [];
  const strengths = [];
  const title = postData.title || "";
  const metaDescription = postData.metaDescription || "";
  const image = postData.image || "";
  const slug = postData.slug || "";
  const category = postData.category || "";
  const content = postData.content || "";
  const wordCount = tokenize(content).length;

  if (!title.trim()) {
    fixes.push({
      problem: "Title is missing",
      evidence: "The title field input is empty.",
      reason: "Articles require a clear title for reader guidance and search indexing.",
      fix: "Enter a descriptive title in the title box.",
      impact: "SEO +15, Structure +10"
    });
  } else if (title.length < 10) {
    weaknesses.push("Title is very short.");
  } else {
    strengths.push("Valid article title.");
  }

  if (!metaDescription.trim()) {
    fixes.push({
      problem: "Meta description is missing",
      evidence: "The meta description field is empty.",
      reason: "Meta descriptions summarize search snippets.",
      fix: "Add a description of 120-160 characters.",
      impact: "SEO +15"
    });
  } else if (metaDescription.length < 50 || metaDescription.length > 160) {
    weaknesses.push("Meta description size is not optimal.");
  } else {
    strengths.push("Meta description is optimized.");
  }

  if (!image) {
    fixes.push({
      problem: "Featured image is missing",
      evidence: "No cover image has been uploaded or attached.",
      reason: "Images capture social previews and clicks.",
      fix: "Attach a featured cover image in metadata settings.",
      impact: "SEO +5, Human Value +5"
    });
  }

  if (!slug.trim()) {
    fixes.push({
      problem: "URL Slug is missing",
      evidence: "Slug routing text is empty.",
      reason: "URL slugs define the web routing addresses.",
      fix: "Provide a unique url slug.",
      impact: "SEO +10"
    });
  }

  const minWords = config.minWordCount || 300;
  const maxWords = config.maxWordCount || 3000;
  if (wordCount < minWords) {
    fixes.push({
      problem: `Word count too low (${wordCount} words)`,
      evidence: `Content has ${wordCount} words, which is below the minimum limit of ${minWords} words.`,
      reason: "Short articles fail to cover subjects deeply.",
      fix: `Expand to at least ${minWords} words.`,
      impact: "Original Value +15, SEO +10"
    });
  } else if (wordCount > maxWords) {
    fixes.push({
      problem: `Word count exceeds maximum (${wordCount} words)`,
      evidence: `Content has ${wordCount} words, which is above the maximum limit of ${maxWords} words.`,
      reason: "Very long content can lose reader focus.",
      fix: `Trim content to under ${maxWords} words.`,
      impact: "Readability +10"
    });
  } else {
    strengths.push(`Word count is optimal (${wordCount} words).`);
  }

  const headings = extractHeadings(content);
  if (headings.filter(h => !h.text.trim()).length > 0) {
    fixes.push({
      problem: "Empty headings detected",
      evidence: "Blank headings exist in the text outline.",
      reason: "Blank headings disrupt outlining indices.",
      fix: "Remove empty heading markers (#) or tags.",
      impact: "Structure +10"
    });
  }

  const unclosedBold = (content.match(/\*\*/g) || []).length % 2 !== 0;
  if (unclosedBold) {
    fixes.push({
      problem: "Broken markdown bold tags",
      evidence: "Detected an odd number of double asterisks (**).",
      reason: "Unclosed asterisks disrupt font weights.",
      fix: "Ensure all bold text blocks are closed.",
      impact: "Readability +5"
    });
  }

  const images = extractImages(content);
  const missingAlt = images.filter(img => !img.alt.trim());
  if (missingAlt.length > 0) {
    fixes.push({
      problem: `${missingAlt.length} image(s) missing alt text`,
      evidence: `${missingAlt.length} image tags have empty alt attributes.`,
      reason: "Alt attributes are necessary for accessibility and search crawler bots.",
      fix: "Add alt description texts.",
      impact: "SEO +8"
    });
  }

  let score = 100 - (fixes.length * 15) - (weaknesses.length * 5);
  return { score: Math.max(0, score), fixes, weaknesses, strengths };
}

function analyzeReadability(postData, detectedCategory, config) {
  const content = postData.content || "";
  const sentences = getSentences(content);
  const paragraphs = getParagraphs(content);
  const words = tokenize(content);
  const totalWords = words.length;

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  if (totalWords === 0) return { score: 0, fixes, weaknesses, strengths };

  // 1. Long Sentence detection
  let longSentences = 0;
  sentences.forEach(s => {
    if (tokenize(s).length > 25) longSentences++;
  });
  const longSentenceRatio = sentences.length > 0 ? longSentences / sentences.length : 0;
  if (longSentenceRatio > 0.20) {
    fixes.push({
      problem: "Excessive long sentences",
      evidence: `${Math.round(longSentenceRatio * 100)}% of sentences contain more than 25 words.`,
      reason: "Long sentences make the article hard to skim.",
      fix: "Break sentences into shorter thoughts.",
      impact: "Readability +10"
    });
  }

  // 2. Long Paragraph detection
  let longParagraphs = 0;
  paragraphs.forEach(p => {
    if (tokenize(p).length > 120) longParagraphs++;
  });
  const longParagraphRatio = paragraphs.length > 0 ? longParagraphs / paragraphs.length : 0;
  if (longParagraphRatio > 0.15) {
    fixes.push({
      problem: "Paragraph blocks are too long",
      evidence: `${Math.round(longParagraphRatio * 100)}% of paragraphs exceed 120 words.`,
      reason: "Walls of text increase bounce rates.",
      fix: "Keep paragraphs under 4 sentences each.",
      impact: "Readability +8"
    });
  }

  // 3. Spacing / paragraph length variation
  const paragraphLengths = paragraphs.map(p => tokenize(p).length);
  let pVar = 0;
  if (paragraphs.length > 1) {
    const mean = paragraphLengths.reduce((a,b)=>a+b, 0) / paragraphs.length;
    const sqDiffs = paragraphLengths.map(l => Math.pow(l - mean, 2));
    pVar = Math.sqrt(sqDiffs.reduce((a,b)=>a+b, 0) / paragraphs.length);
  }
  if (pVar < 10 && paragraphs.length > 3) {
    weaknesses.push("Monotonous paragraph sizing. Vary paragraph lengths to improve spacing rhythm.");
  }

  // 4. Formatting and Scanability elements
  const headings = extractHeadings(content);
  
  const hasBullets = content.includes("<li>") || /^\s*[-*+]\s+/m.test(content) || /^\s*\d+\.\s+/m.test(content);
  const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
  const hasBold = content.includes("<strong>") || content.includes("<b>") || /\*\*([^\*]+)\*\*/.test(content);

  let scanabilityBonus = 0;
  if (hasBullets) scanabilityBonus += 10;
  if (hasTables) scanabilityBonus += 10;
  if (headings.length > 2) scanabilityBonus += 10;
  if (hasBold) scanabilityBonus += 5;

  const strictCategories = ["Programming", "Web Development", "Mobile Development", "AI", "Technology", "Marketing", "Business", "Finance", "Tutorial"];
  const requiresHierarchy = strictCategories.includes(detectedCategory);

  if (headings.length === 0 && requiresHierarchy) {
    fixes.push({
      problem: "No heading structures found",
      evidence: "There are no H2 or H3 headers in the content body.",
      reason: "Without headings, readers cannot skim content headings.",
      fix: "Divide sections with subheaders (H2/H3).",
      impact: "Readability +10, Structure +15"
    });
  }

  // 5. Repetitive writing checks
  const phraseCounts = {};
  for (let i = 0; i < words.length - 2; i++) {
    const ph = words.slice(i, i + 3).join(" ");
    phraseCounts[ph] = (phraseCounts[ph] || 0) + 1;
  }
  const duplicatesCount = Object.values(phraseCounts).filter(c => c > 3).length;
  const hasRepetitiveWriting = duplicatesCount > 2;

  let score = 75 - (longSentenceRatio * 20) - (longParagraphRatio * 20) + scanabilityBonus;
  
  if (hasRepetitiveWriting) {
    score -= 25;
    weaknesses.push("Repetitive sentence structures or phrase patterns.");
  }

  // Cap readability at 70 if repetitive or generic obivous flags are triggered
  const isGenericObvious = (content.toLowerCase().includes("seo is important") || content.toLowerCase().includes("marketing is key")) && headings.length < 2;
  if (hasRepetitiveWriting || isGenericObvious) {
    score = Math.min(70, score);
  }

  return { score: Math.max(0, Math.min(100, Math.round(score))), fixes, weaknesses, strengths };
}

function analyzeStructure(postData, config) {
  const content = postData.content || "";
  const paragraphs = getParagraphs(content);
  const headings = extractHeadings(content);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 100;

  if (paragraphs.length === 0) return { score: 0, fixes, weaknesses, strengths };

  if (paragraphs[0].split(" ").length < 30) {
    fixes.push({
      problem: "Introduction too short",
      evidence: `First paragraph has only ${paragraphs[0].split(" ").length} words.`,
      reason: "Readers lack context on the core topic early.",
      fix: "Expand the opening paragraph to explain context clearly.",
      impact: "Readability +8"
    });
    score -= 15;
  }

  const h2s = headings.filter(h => h.level === 2);
  if (h2s.length === 0) {
    fixes.push({
      problem: "No H2 subheadings found",
      evidence: "No <h2> headings were found in the outline.",
      reason: "H2 headings outline the article sections.",
      fix: "Add H2 markers (## or <h2>).",
      impact: "Structure +20"
    });
    score -= 25;
  }

  let badH3Nesting = false;
  if (headings.length > 0 && headings[0].level === 3) {
    badH3Nesting = true;
  } else {
    for (let i = 1; i < headings.length; i++) {
      if (headings[i].level === 3 && headings[i-1].level > 3) {
        badH3Nesting = true;
      }
    }
  }
  if (badH3Nesting) {
    weaknesses.push("Disjointed heading hierarchy (H3 is not nested under H2).");
    score -= 15;
  }

  const conclusionKeywords = ["conclusion", "summary", "final thoughts", "wrapping up"];
  const hasConclusion = headings.some(h => conclusionKeywords.some(k => h.text.toLowerCase().includes(k)));
  if (!hasConclusion) {
    fixes.push({
      problem: "No conclusion section",
      evidence: "No conclusion heading matched in the article.",
      reason: "Articles without summary ending feel unfinished.",
      fix: "Add a final 'Conclusion' header and summary.",
      impact: "Structure +10"
    });
    score -= 15;
  }

  return { score: Math.max(0, score), fixes, weaknesses, strengths };
}

function analyzeVocabulary(postData, config) {
  const content = postData.content || "";
  const words = tokenize(content);
  const totalWords = words.length;

  const weaknesses = [];
  const strengths = [];

  if (totalWords === 0) return { score: 0, weaknesses, strengths };

  const unique = new Set(words).size;
  const ratio = totalWords > 0 ? unique / totalWords : 0;

  let score = 100;
  if (ratio < 0.42) {
    weaknesses.push(`Low vocabulary variety (diversity ratio: ${(ratio*100).toFixed(1)}%).`);
    score -= 25;
  } else {
    strengths.push("Good vocabulary choices and word variety.");
  }
  return { score: Math.max(0, score), weaknesses, strengths };
}

function analyzeKeywordStuffing(postData, config) {
  const content = postData.content || "";
  const words = tokenize(content);
  const totalWords = words.length;

  const fixes = [];
  const weaknesses = [];

  if (totalWords === 0) return { score: 100, fixes, weaknesses, strengths: [] };

  const stopWords = new Set([
    "the", "and", "of", "to", "in", "is", "that", "it", "on", "for", "with", "this", "as", "are", "be", "at", "by", "an", "from", 
    "your", "can", "about", "more", "their", "will", "what", "which", "how", "you", "they", "our", "there", "has"
  ]);

  const counts = {};
  words.forEach(w => {
    if (w.length <= 4 || stopWords.has(w)) return;
    counts[w] = (counts[w] || 0) + 1;
  });

  // Category-aware keyword expected frequency check
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (sorted.length > 0) {
    const [topWord, topCount] = sorted[0];
    const topRatio = topCount / totalWords;

    // Expected topic frequency limit is 4.5% for focused keywords
    if (topRatio > 0.045 && topCount >= 7) {
      // Proximity check: are they repeated close together in content?
      const normalizedContent = content.toLowerCase();
      const sentenceRepeats = normalizedContent.split(/[.!?]+/).filter(s => s.includes(topWord)).length;
      const sentenceCount = getSentences(content).length;
      const repeatProximityRatio = sentenceCount > 0 ? sentenceRepeats / sentenceCount : 0;

      if (repeatProximityRatio > 0.40) {
        fixes.push({
          problem: "Keyword stuffing (Unnatural Repetition)",
          evidence: `Top topic keyword "${topWord}" represents ${(topRatio * 100).toFixed(1)}% of total text and is used in ${Math.round(repeatProximityRatio*100)}% of sentences.`,
          reason: "Unnatural frequency of primary topic terms triggers search engine crawler spam penalties.",
          fix: `Vary keyword usages for "${topWord}" by using synonyms or rephrasing statements.`,
          impact: "SEO +15"
        });
      }
    }
  }

  let score = 100 - (fixes.length * 20) - (weaknesses.length * 5);
  return { score: Math.max(0, score), fixes, weaknesses, strengths: [] };
}

function analyzeSearchIntent(postData, detectedCategory, config) {
  const title = postData.title || "";
  const content = postData.content || "";
  const titleWords = title.toLowerCase().replace(/[^\w\s]/g, "").split(/\s+/).filter(w => w.length > 3);
  const bodyWords = tokenize(content);
  const lowerContent = content.toLowerCase();

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  let score = 100;

  let matches = 0;
  titleWords.forEach(tw => {
    if (bodyWords.includes(tw)) matches++;
  });

  if (titleWords.length > 0 && matches / titleWords.length < 0.40) {
    fixes.push({
      problem: "Weak topic coverage",
      evidence: `Only ${matches} of ${titleWords.length} main title keywords are present in the body.`,
      reason: "Title target keywords are missing inside the body paragraphs.",
      fix: "Add your main title topics naturally into content.",
      impact: "Search Intent +15"
    });
    score -= 30;
  }

  // Category-aware subtopics estimation
  const topicMap = {
    "AI": ["model", "training", "datasets", "neural", "prompt", "chatgpt", "deep learning", "ml", "weights", "generation"],
    "Web Development": ["components", "frontend", "backend", "react", "html", "css", "layout", "web", "dom", "scripts"],
    "Mobile Development": ["ios", "android", "swift", "kotlin", "flutter", "mobile app", "xcode", "apk", "devices"],
    "Programming": ["code", "developer", "function", "variable", "git", "github", "bug", "syntax", "array", "database"],
    "Marketing": ["campaigns", "conversion", "roi", "leads", "ads", "seo", "brand", "audience", "metrics", "strategy"],
    "Finance": ["investment", "budget", "money", "wallet", "stocks", "savings", "tax", "costs", "crypto"],
    "Health": ["routine", "symptoms", "diet", "nutrition", "exercise", "wellness", "recovery", "doctor"],
    "Parenting": ["child", "age group", "safety", "advice", "activities", "play", "family", "schooling"],
    "Education": ["learn", "study", "classroom", "student", "teacher", "academic", "course", "lesson", "school"],
    "Travel": ["travel", "trip", "flight", "destination", "hotel", "itinerary", "budget", "map", "location", "transport"],
    "Lifestyle": ["routine", "design", "fashion", "productivity", "habits", "lifestyle"],
    "Food & Recipes": ["recipe", "cook", "bake", "ingredient", "kitchen", "meal", "seasoning", "oven", "taste"],
    "News": ["breaking", "report", "politics", "news", "event", "headline"],
    "Case Study": ["case study", "experiment", "findings", "conversion rate", "results", "study", "client success"],
    "Comparison": ["vs", "compare", "alternative", "comparison", "side-by-side", "best option"],
    "Tutorial": ["how-to", "tutorial", "guide", "setup", "step-by-step", "walkthrough"],
    "Review": ["review", "pros and cons", "hands-on", "rating", "score", "evaluate"],
    "Opinion": ["i think", "my view", "stance", "belief", "perspective", "opinion"],
    "Business": ["business", "strategy", "startup", "revenue", "growth", "operations", "leadership", "management", "company"],
    "Technology": ["device", "software", "computer", "hardware", "gadget", "cloud", "security", "privacy", "internet"]
  };

  const expectedKeywords = topicMap[detectedCategory] || ["details", "context", "summary", "conclusion", "examples"];

  const covered = expectedKeywords.filter(k => lowerContent.includes(k));
  const coverageRatio = covered.length / expectedKeywords.length;

  if (coverageRatio < 0.70) {
    score -= 35;
    const missing = expectedKeywords.filter(k => !lowerContent.includes(k)).slice(0, 3).map(k => `"${k}"`).join(", ");
    fixes.push({
      problem: `Incomplete expected subtopics for "${detectedCategory}"`,
      evidence: `Only ${Math.round(coverageRatio * 100)}% of expected subtopics are covered (required 70%).`,
      reason: "Search crawlers and users expect a comprehensive answer covering key subtopics.",
      fix: `Add sections and details covering: ${missing}.`,
      impact: "Search Intent +20"
    });
  } else {
    strengths.push(`Excellent subtopic coverage for "${detectedCategory}" topic (${Math.round(coverageRatio * 100)}%).`);
  }

  return { score: Math.max(0, score), fixes, weaknesses, strengths };
}

function analyzeInformationGain(postData, detectedCategory, config) {
  const content = postData.content || "";
  const lower = content.toLowerCase();

  const fixes = [];
  const strengths = [];

  let score = 0;
  
  const hasWorkflow = ["workflow", "pipeline", "setup", "architecture"].some(k => lower.includes(k));
  const hasOpinion = ["i believe", "my opinion", "in our view", "we advocate"].some(k => lower.includes(k));
  const hasLessons = ["learned", "lesson", "takeaway", "retrospective"].some(k => lower.includes(k));
  const hasCaseStudy = lower.includes("case study") || lower.includes("benchmarked") || lower.includes("experiment");
  const hasComparison = lower.includes("vs") || lower.includes("comparison") || content.includes("<table>") || /\|.+\|/m.test(content);
  const hasNumbers = (lower.match(/\b\d+(?:%\s*|\s+percent|\s+units)\b/g) || []).length > 0;
  
  if (hasWorkflow) { score += 20; strengths.push("Shares actual workflow setups."); }
  if (hasOpinion) { score += 20; strengths.push("Includes original opinions."); }
  if (hasLessons) { score += 15; strengths.push("Contains takeaways/lessons learned."); }
  if (hasCaseStudy) { score += 20; strengths.push("Discusses experiments/case studies."); }
  if (hasComparison) { score += 15; strengths.push("Features comparisons or tables."); }
  if (hasNumbers) { score += 10; strengths.push("Integrates benchmark metrics/numbers."); }

  // Generic content checks
  const definitions = ["is defined as", "refers to", "what is"].filter(p => lower.includes(p)).length;
  const fillers = ["in today's digital world", "it is important to note", "crucial role"].filter(p => lower.includes(p)).length;
  const isGeneric = (definitions >= 2 && score <= 30) || (fillers >= 2);

  if (isGeneric) {
    score = Math.min(29, score);
  }

  if (score < 60) {
    fixes.push({
      problem: "Thin original information gain",
      evidence: `Original gain score is ${score}/100. Text lacks benchmarks, comparisons, or workflows.`,
      reason: "Search algorithms reward posts that present fresh insights over summarized public knowledge.",
      fix: "Add your own experiments, benchmark metrics, pros/cons comparisons, or personal frameworks.",
      impact: "Original Value +25"
    });
  }

  return { score: Math.min(100, score), fixes, weaknesses: [], strengths };
}

function analyzeExperienceSignals(postData, detectedCategory, config) {
  const content = postData.content || "";
  const lower = content.toLowerCase();
  const images = extractImages(content);

  const fixes = [];
  const strengths = [];

  let score = 0;

  // Category-specific experience keywords
  const categoryExperienceKeywords = {
    "AI": ["i deployed", "i benchmarked", "i trained", "my prompt", "we run", "tested model", "weights"],
    "Web Development": ["i deployed", "i benchmarked", "i compiled", "i configured", "my repo", "tested component", "production environment"],
    "Mobile Development": ["i deployed", "i benchmarked", "i compiled", "i configured", "my app", "tested interface", "production environment"],
    "Programming": ["i deployed", "i benchmarked", "i compiled", "i configured", "i coded", "my repo", "debugged", "tested function"],
    "Travel": ["i visited", "i stayed", "i traveled", "i flew", "my trip", "we walked", "local guide", "hotel room"],
    "Parenting": ["my child", "as a parent", "my daughter", "my son", "our family", "my kids", "we played"],
    "Marketing": ["we launched", "our campaign", "we tested", "client site", "our revenue", "marketing funnel", "the client", "my client"],
    "Business": ["we launched", "we test", "client team", "our revenue", "corporate project", "the client", "my client"],
    "Finance": ["we invested", "my portfolio", "i tracked", "client account", "saving routine", "my wallet"],
    "Health": ["my recovery", "my routine", "my doctor", "i practiced", "my diet", "i felt", "i noticed"],
    "Food & Recipes": ["i baked", "i cooked", "my kitchen", "i tasted", "i prepared", "in my recipe", "i seasoned"]
  };

  const keywords = categoryExperienceKeywords[detectedCategory] || ["i built", "i tested", "i compared", "i measured", "my project", "production", "client", "experiment", "case study", "screenshot"];
  const matches = keywords.filter(k => lower.includes(k)).length;

  if (matches > 0) {
    score += 40;
    score += (matches * 15);
    if (images.length > 0) {
      score += 20;
      strengths.push("Provides screenshots or visuals.");
    }
    strengths.push(`Contains ${matches} firsthand experience terms for ${detectedCategory}.`);
  } else {
    score = 25;
  }

  score = Math.min(100, score);

  if (score < 30) {
    fixes.push({
      problem: "Insufficient experience credentials",
      evidence: `No first-person experience terms matching "${detectedCategory}" detected.`,
      reason: "E-E-A-T indexes look for firsthand author involvement to establish authority.",
      fix: `Add details describing your own actions matching ${detectedCategory} (e.g. key actions you performed).`,
      impact: "Experience +30"
    });
  }

  return { score, fixes, weaknesses: [], strengths };
}

function analyzeHumanValue(postData, detectedCategory, config) {
  const content = postData.content || "";
  const lower = content.toLowerCase();

  const fixes = [];
  const strengths = [];

  let score = 50;

  // Category-specific Human Value scoring parameters
  const isTechCat = ["Programming", "Web Development", "Mobile Development", "AI", "Technology", "Tutorial"].includes(detectedCategory);
  const isParentingCat = ["Parenting", "Education"].includes(detectedCategory);
  const isTravelCat = ["Travel"].includes(detectedCategory);
  const isRecipeCat = ["Food & Recipes"].includes(detectedCategory);
  const isMarketingCat = ["Marketing", "Business", "Finance", "Case Study"].includes(detectedCategory);

  let hasActionable = false;

  if (isTechCat) {
    const hasCode = content.includes("<code>") || content.includes("```") || content.includes("<pre>");
    const hasCommands = ["install", "npm", "pip", "git", "run", "setup", "configure"].some(k => lower.includes(k));
    const hasExamples = ["for example", "e.g.", "such as"].some(k => lower.includes(k));
    if (hasCode) { score += 20; strengths.push("Provides configurations/code."); }
    if (hasCommands) { score += 15; strengths.push("Lists executable setup commands."); }
    if (hasExamples) { score += 15; strengths.push("Illustrates points with code examples."); }
    hasActionable = hasCode || hasCommands;
  } else if (isParentingCat) {
    const hasSafety = ["safety", "secure", "safe", "hazard"].some(k => lower.includes(k));
    const hasActivities = ["activities", "game", "play", "draw", "creative"].some(k => lower.includes(k));
    const hasAdvice = ["advice", "tips", "suggest", "recommended"].some(k => lower.includes(k));
    if (hasSafety) { score += 20; strengths.push("Highlights child safety protocols."); }
    if (hasActivities) { score += 15; strengths.push("Proposes child-focused activities."); }
    if (hasAdvice) { score += 15; strengths.push("Provides actionable parenting tips."); }
    hasActionable = hasSafety || hasActivities || hasAdvice;
  } else if (isTravelCat) {
    const hasBudget = ["budget", "cost", "price", "spending", "dollar", "currency"].some(k => lower.includes(k));
    const hasItinerary = ["itinerary", "schedule", "day 1", "route", "trip plan"].some(k => lower.includes(k));
    const hasTransport = ["transport", "flight", "bus", "train", "drive", "car"].some(k => lower.includes(k));
    if (hasBudget) { score += 20; strengths.push("Outlines cost structure and travel budget."); }
    if (hasItinerary) { score += 15; strengths.push("Proposes structured trip itinerary."); }
    if (hasTransport) { score += 15; strengths.push("Specifies local transit details."); }
    hasActionable = hasBudget || hasItinerary;
  } else if (isRecipeCat) {
    const hasIngredients = ["ingredients", "grams", "cups", "tablespoon", "seasoning"].some(k => lower.includes(k));
    const hasSteps = content.includes("<li>") || /^\s*\d+\.\s+/m.test(content);
    const hasTips = ["cooking tips", "pro-tip", "oven", "temperature", "bake", "fry"].some(k => lower.includes(k));
    if (hasIngredients) { score += 20; strengths.push("Provides precise ingredients list."); }
    if (hasSteps) { score += 15; strengths.push("Outlines clear sequential cooking steps."); }
    if (hasTips) { score += 15; strengths.push("Offers useful culinary recommendations."); }
    hasActionable = hasIngredients || hasSteps;
  } else if (isMarketingCat) {
    const hasCampaign = ["campaign", "audience", "conversion", "leads"].some(k => lower.includes(k));
    const hasROI = ["roi", "percent", "growth", "revenue", "return"].some(k => lower.includes(k));
    const hasStrategy = ["strategy", "funnel", "pillar", "execution"].some(k => lower.includes(k));
    if (hasCampaign) { score += 20; strengths.push("Explores marketing campaign logic."); }
    if (hasROI) { score += 15; strengths.push("Discusses metrics/ROI indicators."); }
    if (hasStrategy) { score += 15; strengths.push("Details strategic execution framework."); }
    hasActionable = hasCampaign || hasROI || hasStrategy;
  } else {
    // Default general check
    const hasChecklist = ["checklist", "check list", "action items"].some(k => lower.includes(k));
    const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
    if (hasChecklist) { score += 25; strengths.push("Contains helpful checklist checklists."); }
    if (hasTables) { score += 25; strengths.push("Includes data summaries/tables."); }
    hasActionable = hasChecklist || hasTables;
  }

  if (!hasActionable) {
    score = 45;
    fixes.push({
      problem: "Thin human utility value",
      evidence: `Missing expected actionable structures associated with ${detectedCategory} articles.`,
      reason: "Search crawlers check text elements for actionable features matching reader interest categories.",
      fix: `Incorporate context-appropriate tools (e.g. itineraries for Travel, recipes for Food, lists/tips for Parenting).`,
      impact: "Human Value +20"
    });
  }

  return { score: Math.max(0, Math.min(100, score)), fixes, weaknesses: [], strengths };
}

function analyzeGenericContent(postData, config) {
  const content = postData.content || "";
  const lower = content.toLowerCase();

  const fixes = [];
  const weaknesses = [];

  let genericScore = 0;

  // 1. Definition patterns
  const definitions = ["is defined as", "refers to", "what is", "stands for", "means"].filter(p => lower.includes(p)).length;
  genericScore += (definitions * 12);

  // 2. Filler phrases
  const filler = ["in today's digital world", "it is important to note", "crucial role to play", "goes without saying"].filter(p => lower.includes(p)).length;
  genericScore += (filler * 8);

  // 3. Obvious facts
  const obvious = ["seo is important", "marketing is key", "business needs a website", "technology is evolving"].filter(p => lower.includes(p)).length;
  genericScore += (obvious * 15);

  // 4. Practical assets
  const hasExamples = ["for example", "e.g.", "such as"].some(k => lower.includes(k));
  if (!hasExamples) { genericScore += 20; weaknesses.push("Lacks real-world usage examples."); }

  const numbersCount = (lower.match(/\b\d+%\b/g) || []).length;
  if (numbersCount === 0) { genericScore += 15; weaknesses.push("Contains zero statistical data."); }

  const hasCode = content.includes("<code>") || content.includes("```");
  const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
  if (!hasCode && !hasTables) { genericScore += 20; weaknesses.push("Lacks code snippets or tables."); }

  const hasExperience = ["i built", "i tested", "i compared", "i measured"].some(k => lower.includes(k));
  if (!hasExperience) { genericScore += 15; weaknesses.push("No firsthand experience markers."); }

  genericScore = Math.min(100, genericScore);

  if (genericScore > 40) {
    fixes.push({
      problem: "Excessive generic writing style",
      evidence: `Generic Score of ${genericScore} exceeds the maximum allowed limit of 40.`,
      reason: "Dictionary definitions and obvious marketing generalities result in thin indexing score.",
      fix: "Remove definitions-only sections, add custom test cases, or comparative tables.",
      impact: "Publish Lock: BLOCKED"
    });
  }

  let originalValueScore = 100 - genericScore;
  
  const workflowOpinionCount = ["workflow", "my opinion", "tested", "lessons learned"].filter(k => lower.includes(k)).length;
  if (workflowOpinionCount <= 1 || genericScore > 30) {
    originalValueScore = Math.min(50, originalValueScore);
  }

  return { 
    score: originalValueScore, 
    genericScore, 
    fixes, 
    weaknesses, 
    strengths: genericScore <= 20 ? ["Writing is highly specific and avoids generic copy."] : [] 
  };
}

function analyzeSpamDetection(postData, config) {
  const content = postData.content || "";
  const lower = content.toLowerCase();

  const fixes = [];
  const weaknesses = [];

  let score = 100;
  if (lower.includes("secret trick") || lower.includes("make money fast")) {
    weaknesses.push("Clickbait phrases detected.");
    score -= 20;
  }
  if (lower.includes("lorem ipsum")) {
    fixes.push({ 
      problem: "Placeholder template text", 
      evidence: "Detected 'Lorem Ipsum' filler.",
      reason: "Lorem Ipsum filler is bad for SEO.", 
      fix: "Replace placeholders with real descriptions.", 
      impact: "Spam +20" 
    });
    score -= 25;
  }

  return { score: Math.max(0, score), fixes, weaknesses, strengths: [] };
}

function analyzeDuplicateDetection(postData, fingerprints, config) {
  const content = postData.content || "";
  const currentId = postData.id || "";
  const currentShingles = generateShingles(content, 3);

  const fixes = [];
  const weaknesses = [];
  const strengths = [];

  if (currentShingles.length === 0) {
    return { score: 100, fixes, weaknesses, strengths, blockPublish: false };
  }

  const threshold = config.duplicateThreshold || 0.60;
  let maxSimilarity = 0;
  let matched = null;

  fingerprints.forEach(f => {
    if (f.id === currentId) return;
    if (!f.hashes || f.hashes.length === 0) return;

    const stored = new Set(f.hashes);
    let intersection = 0;
    currentShingles.forEach(h => {
      if (stored.has(h)) intersection++;
    });

    const union = currentShingles.length + stored.size - intersection;
    const sim = union > 0 ? intersection / union : 0;
    if (sim > maxSimilarity) {
      maxSimilarity = sim;
      matched = f;
    }
  });

  const percentage = Math.round(maxSimilarity * 100);
  let score = 100 - percentage;
  let blockPublish = false;

  if (maxSimilarity > threshold) {
    blockPublish = true;
    fixes.push({
      problem: `Duplicate draft matches "${matched.title || 'existing post'}" by ${percentage}%`,
      evidence: `Jaccard similarity index is ${percentage}%, which is above the duplicate threshold limit of ${Math.round(threshold*100)}%.`,
      reason: "This article is too similar to an existing post in the database.",
      fix: "Rewrite overlapping paragraphs to pass 60% uniqueness.",
      impact: "Publish Lock: BLOCKED"
    });
  } else if (maxSimilarity > 0.25) {
    weaknesses.push(`Overlaps with "${matched.title}" by ${percentage}%.`);
  } else {
    strengths.push("No internal duplicate found.");
    strengths.push("Internet originality cannot be verified without an external search database.");
  }

  return { score, fixes, weaknesses, strengths, blockPublish, currentShingles };
}

function analyzeAiSearchReadiness(postData, config) {
  const content = postData.content || "";
  const lower = content.toLowerCase();

  const fixes = [];
  const strengths = [];

  let score = 30;
  if (lower.includes("faq") || lower.includes("frequently asked")) { strengths.push("FAQ listings present."); score += 20; }
  if (content.includes("<table>")) { strengths.push("Data comparative grids exist."); score += 20; }
  if (lower.includes("tl;dr") || lower.includes("key takeaways")) { strengths.push("Includes outline summary."); score += 20; }
  if ((content.match(/<li/g) || []).length >= 4) score += 10;

  if (score < 60) {
    fixes.push({ 
      problem: "Low Search AI snippet formats", 
      evidence: `AI Search Ready score is ${score}/100.`,
      reason: "Generative search bots prefer TL;DR blocks and QA formats.", 
      fix: "Add an FAQ section or comparison table.", 
      impact: "AI Search Readiness +20" 
    });
  }

  return { score: Math.min(100, score), fixes, weaknesses: [], strengths };
}

function analyzeSeo(postData, config) {
  const title = postData.title || "";
  const metaDescription = postData.metaDescription || "";
  const slug = postData.slug || "";
  const content = postData.content || "";

  const links = extractLinks(content);
  const fixes = [];
  const strengths = [];

  let score = 100;
  if (title.length < 30 || title.length > 65) score -= 10;
  if (!metaDescription || metaDescription.length < 50) score -= 15;

  const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim().toLowerCase());
  if (!validSlug) {
    fixes.push({ 
      problem: "Broken Slug structure", 
      evidence: `Slug string "${slug}" has invalid characters.`,
      reason: "URL path parameters require lowercase dashes.", 
      fix: "Revise slug configuration to only include lowercase letters, digits, and hyphens.", 
      impact: "SEO +10" 
    });
    score -= 15;
  }

  const internal = links.filter(l => l.href.startsWith("/") || l.href.includes("jabzen.com"));
  if (internal.length === 0) {
    fixes.push({ 
      problem: "No internal links found", 
      evidence: "Zero internal links exist in the text.",
      reason: "Outbound internal links pass page authority.", 
      fix: "Add links to jabzen.com pages.", 
      impact: "SEO +10" 
    });
    score -= 15;
  }

  const external = links.filter(l => l.href.startsWith("http") && !l.href.includes("jabzen.com"));
  if (external.length === 0) {
    fixes.push({ 
      problem: "No outbound citations", 
      evidence: "Zero external authority citations exist.",
      reason: "Outbound authority citations support claims.", 
      fix: "Link to authoritative third-party source articles.", 
      impact: "SEO +8" 
    });
    score -= 12;
  }

  return { score: Math.max(0, score), fixes, weaknesses: [], strengths };
}

function analyzeTrustSignals(postData, config) {
  const author = postData.authorName || "";
  const content = postData.content || "";
  const headings = extractHeadings(content);

  const fixes = [];
  const strengths = [];

  let score = 50;
  if (author && author !== "Guest") { strengths.push("Valid creator profile."); score += 25; }
  else {
    fixes.push({ 
      problem: "Anonymous post profile", 
      evidence: "Author profile is unset.",
      reason: "Ghost postings score low in search engines E-E-A-T indexes.", 
      fix: "Set name in settings.", 
      impact: "Trust Signals +20" 
    });
  }

  const hasCitations = headings.some(h => ["references", "sources", "citations"].some(k => h.text.toLowerCase().includes(k)));
  if (hasCitations) { strengths.push("Cites bibliography references."); score += 25; }

  return { score: Math.min(100, score), fixes, weaknesses: [], strengths };
}

// Google Ranking Potential calculation helper
function estimateRankingPotential(uiMetrics, genericScore) {
  let score = 0;
  score += uiMetrics.seo * 0.15;
  score += uiMetrics.originalValue * 0.20;
  score += uiMetrics.humanValue * 0.20;
  score += uiMetrics.searchIntent * 0.15;
  score += uiMetrics.aiSearchReadiness * 0.10;
  score += uiMetrics.structure * 0.10;
  score += (100 - genericScore) * 0.10;

  let potential = "Low";
  let explanation = "";

  if (score >= 80 && genericScore <= 25) {
    potential = "High";
    explanation = "Excellent optimization. Strong original value, high human actionability, and solid search intent alignment suggest search engines will favor indexing.";
  } else if (score >= 68 && genericScore <= 38) {
    potential = "Medium";
    explanation = "Good coverage of core topics and formatting. Ranking potential is moderate, but can be improved by adding custom workflows and reducing generic statements.";
  } else if (score >= 50 && genericScore <= 45) {
    potential = "Low";
    explanation = "Limited search utility. The article matches basic indexing structures but suffers from generic descriptions and low interactive value.";
  } else {
    potential = "Very Low";
    explanation = "Blocked or low indexing value. The article contains thin structure, excessive definition lists, or lacks personal experience signals.";
  }

  return { potential, explanation };
}

// 3. ENGINE ORCHESTRATOR
export async function runContentIntelligenceEngine(postData, fingerprints, adminConfig) {
  const startTime = performance.now();
  const config = adminConfig || {};
  const enabled = config.enabledModules || {};

  // Step 1: Detect Category
  const detectedCategory = detectCategory(postData);

  // Step 2: Run category-aware checks
  const results = {
    basicValidation: enabled.basicValidation !== false ? analyzeBasicValidation(postData, config) : null,
    readability: enabled.readability !== false ? analyzeReadability(postData, detectedCategory, config) : null,
    structure: enabled.structure !== false ? analyzeStructure(postData, config) : null,
    vocabulary: enabled.vocabulary !== false ? analyzeVocabulary(postData, config) : null,
    keywordStuffing: enabled.keywordStuffing !== false ? analyzeKeywordStuffing(postData, config) : null,
    searchIntent: enabled.searchIntent !== false ? analyzeSearchIntent(postData, detectedCategory, config) : null,
    informationGain: enabled.informationGain !== false ? analyzeInformationGain(postData, detectedCategory, config) : null,
    experienceSignals: enabled.experienceSignals !== false ? analyzeExperienceSignals(postData, detectedCategory, config) : null,
    humanValue: enabled.humanValue !== false ? analyzeHumanValue(postData, detectedCategory, config) : null,
    genericContent: enabled.genericContent !== false ? analyzeGenericContent(postData, config) : null,
    spamDetection: enabled.spamDetection !== false ? analyzeSpamDetection(postData, config) : null,
    duplicateDetection: enabled.duplicateDetection !== false ? analyzeDuplicateDetection(postData, fingerprints, config) : null,
    aiSearchReadiness: enabled.aiSearchReadiness !== false ? analyzeAiSearchReadiness(postData, config) : null,
    seoAnalysis: enabled.seoAnalysis !== false ? analyzeSeo(postData, config) : null,
    trustSignals: enabled.trustSignals !== false ? analyzeTrustSignals(postData, config) : null
  };

  const getScore = (key, fallback = 100) => {
    return results[key] ? results[key].score : fallback;
  };

  // Category-aware Thin Content calculation
  const content = postData.content || "";
  const wordCount = tokenize(content).length;
  const headingsCount = extractHeadings(content).length;
  const examplesCount = ["for example", "e.g.", "such as"].filter(p => content.toLowerCase().includes(p)).length;
  const hasTables = content.includes("<table>") || /\|.+\|/m.test(content);
  const hasCode = content.includes("<code>") || content.includes("```") || content.includes("<pre>");
  const hasFaq = content.toLowerCase().includes("faq") || content.includes("?");

  const thinContent = (wordCount < 350) && (headingsCount < 2) && (examplesCount === 0) && (!hasTables && !hasCode) && (!hasFaq);

  const uiMetrics = {
    readability: Math.round((getScore("readability") + getScore("vocabulary")) / 2),
    seo: Math.round((getScore("seoAnalysis") + getScore("trustSignals") * 0.2 + getScore("keywordStuffing") * 0.8) / 2),
    structure: getScore("structure"),
    humanValue: getScore("humanValue"),
    searchIntent: getScore("searchIntent"),
    originalValue: results.genericContent ? results.genericContent.score : 50,
    experience: getScore("experienceSignals"),
    spam: getScore("spamDetection"),
    duplicate: getScore("duplicateDetection"),
    aiSearchReadiness: getScore("aiSearchReadiness")
  };

  Object.keys(uiMetrics).forEach(k => {
    uiMetrics[k] = Math.max(0, Math.min(100, uiMetrics[k]));
  });

  const weights = config.weights || {};
  let totalWeight = 0;
  let weightedSum = 0;

  Object.entries(uiMetrics).forEach(([metric, score]) => {
    const weight = weights[metric] !== undefined ? weights[metric] : 10;
    weightedSum += score * weight;
    totalWeight += weight;
  });

  const overallScore = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 100;

  // Step 3: Google Ranking Potential
  const genericScore = results.genericContent ? results.genericContent.genericScore : 0;
  const { potential: rankingPotential, explanation: rankingPotentialReason } = estimateRankingPotential(uiMetrics, genericScore);

  let strengths = [];
  let weaknesses = [];
  let priorityFixes = [];

  Object.entries(results).forEach(([moduleName, r]) => {
    if (!r) return;
    if (r.strengths) strengths = [...strengths, ...r.strengths];
    if (r.weaknesses) weaknesses = [...weaknesses, ...r.weaknesses];
    if (r.fixes) {
      r.fixes.forEach(f => {
        priorityFixes.push({
          problem: f.problem,
          evidence: f.evidence || "Content doesn't satisfy requirements.",
          reason: f.reason,
          fix: f.fix,
          expectedImprovement: f.impact || "Score +5"
        });
      });
    }
  });

  if (thinContent) {
    priorityFixes.push({
      problem: "Thin Content Blocked",
      evidence: `Depth has only ${wordCount} words, heading hierarchy, FAQs, and code/table assets are missing or thin.`,
      reason: "Crawl index bots categorise thin content as low utility, leading to poor page authority.",
      fix: "Expand content to over 400 words, split text using headings, and add FAQs or comparison tables.",
      expectedImprovement: "Publish Lock: AUTHORIZED"
    });
  }

  // HARD FAIL RULES
  const failsOriginalValue = uiMetrics.originalValue < 60;
  const failsHumanValue = uiMetrics.humanValue < 60;
  const failsSearchIntent = uiMetrics.searchIntent < 70;
  const failsThinContent = thinContent;
  const failsGenericScore = genericScore > 40;
  const failsDuplicate = results.duplicateDetection && results.duplicateDetection.blockPublish === true;
  const failsSpam = uiMetrics.spam < 60;

  const hasHardFail = failsOriginalValue || failsHumanValue || failsSearchIntent || failsThinContent || failsGenericScore || failsDuplicate || failsSpam;

  if (failsOriginalValue && !priorityFixes.some(f => f.problem.includes("Original Value"))) {
    priorityFixes.push({
      problem: "Original Value score is too low",
      evidence: `Original value score is ${uiMetrics.originalValue}/100, which is below the required 60 limit.`,
      reason: "Low original value makes the article look like standard internet copy.",
      fix: "Add original workflows, lessons learned, or case study details.",
      expectedImprovement: "Original Value +20"
    });
  }
  if (failsHumanValue && !priorityFixes.some(f => f.problem.includes("Human Value"))) {
    priorityFixes.push({
      problem: "Human Value score is too low",
      evidence: `Human value score is ${uiMetrics.humanValue}/100, which is below the required 60 limit.`,
      reason: "Articles must provide immediate actionable guide takeaways for readers.",
      fix: "Include a step-by-step tutorial checklist, actionable setup commands, or code.",
      expectedImprovement: "Human Value +20"
    });
  }
  if (failsSearchIntent && !priorityFixes.some(f => f.problem.includes("subtopics"))) {
    priorityFixes.push({
      problem: "Search Intent subtopic coverage is incomplete",
      evidence: `Search intent score is ${uiMetrics.searchIntent}/100, which is below the required 70 limit.`,
      reason: "Your page content doesn't cover expected keywords associated with the title.",
      fix: "Verify you cover at least 70% of associated keywords (e.g. key terms in title category).",
      expectedImprovement: "Search Intent +20"
    });
  }

  strengths = [...new Set(strengths)].slice(0, 5);
  weaknesses = [...new Set(weaknesses)].slice(0, 5);

  const suggestions = priorityFixes.map(f => ({
    problem: f.problem,
    evidence: f.evidence,
    reason: f.reason,
    fix: f.fix,
    improvement: f.expectedImprovement
  }));

  const autoFixSuggestions = [];
  if (uiMetrics.structure < 85) {
    if (!content.includes("## Conclusion") && !content.includes("## Summary")) {
      autoFixSuggestions.push("Add a conclusion");
    }
    if ((content.match(/<h2/g) || []).length < 2) {
      autoFixSuggestions.push("Add another H2 heading");
    }
  }
  if (uiMetrics.seo < 80) {
    const links = extractLinks(content);
    if (links.filter(l => l.href.includes("jabzen.com")).length === 0) {
      autoFixSuggestions.push("Add internal links");
    }
    if (postData.title.length < 30 || postData.title.length > 60) {
      autoFixSuggestions.push("Improve title clarity");
    }
  }
  if (uiMetrics.aiSearchReadiness < 80) {
    if (!content.includes("faq") && !content.includes("question")) {
      autoFixSuggestions.push("Add FAQs");
    }
    if (!content.includes("<table>")) {
      autoFixSuggestions.push("Add a comparison table");
    }
  }
  if (uiMetrics.readability < 80) {
    autoFixSuggestions.push("Split long paragraphs");
  }
  if (uiMetrics.searchIntent < 90 || uiMetrics.originalValue < 90) {
    autoFixSuggestions.push("Auto-Fix Search Intent & Originality (English)");
  }

  const estimatedImprovements = { seo: 0, readability: 0, aiSearchReadiness: 0 };
  priorityFixes.forEach(f => {
    const impStr = f.expectedImprovement.toLowerCase();
    if (impStr.includes("seo")) {
      const m = /\+(\d+)/.exec(impStr);
      if (m) estimatedImprovements.seo += parseInt(m[1], 10);
    }
    if (impStr.includes("readability")) {
      const m = /\+(\d+)/.exec(impStr);
      if (m) estimatedImprovements.readability += parseInt(m[1], 10);
    }
    if (impStr.includes("ai")) {
      const m = /\+(\d+)/.exec(impStr);
      if (m) estimatedImprovements.aiSearchReadiness += parseInt(m[1], 10);
    }
  });

  estimatedImprovements.seo = Math.min(25, estimatedImprovements.seo || 8);
  estimatedImprovements.readability = Math.min(20, estimatedImprovements.readability || 6);
  estimatedImprovements.aiSearchReadiness = Math.min(15, estimatedImprovements.aiSearchReadiness || 5);

  let status = "publish_immediate";
  let decision = "Publish";

  const draftThreshold = config.draftThreshold || 60;
  const publishThreshold = config.publishingThreshold || 75;

  if (hasHardFail) {
    if (failsDuplicate || failsThinContent || failsGenericScore || failsSpam) {
      status = "blocked";
      decision = "Do Not Publish";
    } else {
      status = "save_as_draft";
      decision = "Draft";
    }
  } else if (overallScore >= 90) {
    status = "publish_immediate";
    decision = "Publish";
  } else if (overallScore >= publishThreshold) {
    status = "publish_with_suggestions";
    decision = "Publish";
  } else if (overallScore >= draftThreshold) {
    status = "save_as_draft";
    decision = "Draft";
  } else {
    status = "blocked";
    decision = "Draft";
  }

  const analysisTime = Math.round(performance.now() - startTime);

  return {
    overallScore,
    status,
    moduleScores: uiMetrics,
    strengths,
    weaknesses,
    priorityFixes,
    suggestions,
    autoFixSuggestions,
    estimatedImprovements,
    decision,
    analysisTime,
    thinContent,
    detectedCategory,
    rankingPotential,
    rankingPotentialReason,
    docInfo: parseTipTapDocument(content)
  };
}

if (typeof window !== "undefined") {
  window.runContentIntelligenceEngine = runContentIntelligenceEngine;
}

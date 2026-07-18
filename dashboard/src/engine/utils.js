/**
 * Content Intelligence Engine Text & HTML Utilities
 */

// Simple 32-bit Murmur-like hash function for shingles fingerprinting
export function stringHash(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0; // Return unsigned 32-bit int
}

// Convert HTML content into plain text
export function htmlToText(html) {
  if (!html) return "";
  // Simple regex-based HTML tag stripper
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

// Normalize text for duplicate check & vocab diversity
export function normalizeText(text) {
  if (!text) return "";
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "") // Remove punctuation
    .replace(/\s+/g, " ")     // Standardize spacing
    .trim();
}

// Tokenize text into words
export function tokenize(text) {
  const cleanText = normalizeText(text);
  if (!cleanText) return [];
  return cleanText.split(" ").filter(w => w.length > 0);
}

// Get sentences
export function getSentences(htmlOrMarkdown) {
  const plainText = htmlToText(htmlOrMarkdown);
  if (!plainText) return [];
  // Split on sentence-ending punctuation followed by whitespace
  return plainText
    .split(/[.!?]+(?=\s|$)/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

// Get paragraphs from HTML or markdown
export function getParagraphs(htmlOrMarkdown) {
  if (!htmlOrMarkdown) return [];
  
  if (htmlOrMarkdown.includes("<p>")) {
    // HTML paragraphs
    const paragraphs = [];
    const regex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    let match;
    while ((match = regex.exec(htmlOrMarkdown)) !== null) {
      const pText = htmlToText(match[1]).trim();
      if (pText) paragraphs.push(pText);
    }
    return paragraphs;
  } else {
    // Markdown or plain text paragraphs (split on double newline)
    return htmlOrMarkdown
      .split(/\n\s*\n/)
      .map(p => htmlToText(p).trim())
      .filter(p => p.length > 0);
  }
}

// Generate shingles of size N (default 3 words)
export function generateShingles(text, n = 3) {
  const tokens = tokenize(text);
  const shingles = [];
  if (tokens.length < n) return shingles;
  
  for (let i = 0; i <= tokens.length - n; i++) {
    const shingle = tokens.slice(i, i + n).join(" ");
    shingles.push(stringHash(shingle));
  }
  
  // Return unique hashes
  return [...new Set(shingles)];
}

// Parse markdown or HTML headings hierarchy
export function extractHeadings(content) {
  const headings = [];
  
  if (/<h[1-6][^>]*>/.test(content)) {
    // Parse HTML headings
    const regex = /<(h[1-6])[^>]*>([\s\S]*?)<\/h[1-6]>/gi;
    let match;
    while ((match = regex.exec(content)) !== null) {
      headings.push({
        level: parseInt(match[1][1], 10),
        text: htmlToText(match[2]).trim()
      });
    }
  } else {
    // Parse Markdown headings (e.g. #, ##, ###)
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

// Extract image tags and their alt descriptions
export function extractImages(content) {
  const images = [];
  if (!content) return images;

  // HTML images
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

  // Markdown images e.g. ![alt text](url)
  const mdRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  while ((match = mdRegex.exec(content)) !== null) {
    images.push({
      src: match[2].trim(),
      alt: match[1].trim()
    });
  }

  return images;
}

// Extract hyperlinks
export function extractLinks(content) {
  const links = [];
  if (!content) return links;

  // HTML links e.g. <a href="url">text</a>
  const htmlRegex = /<a[^>]+href="([^">]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = htmlRegex.exec(content)) !== null) {
    links.push({
      href: match[1].trim(),
      text: htmlToText(match[2]).trim()
    });
  }

  // Markdown links e.g. [text](url)
  const mdRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  while ((match = mdRegex.exec(content)) !== null) {
    // Ignore images
    if (match.index > 0 && content[match.index - 1] === "!") continue;
    links.push({
      href: match[2].trim(),
      text: match[1].trim()
    });
  }

  return links;
}

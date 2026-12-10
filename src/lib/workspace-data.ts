import portfolioData from "@/data/portfolio-data.json";
import type { MemoryRecord } from "@/types/workspace";

export const PORTFOLIO_DATA = {
  featuredCaseStudy: portfolioData.featuredCaseStudy,
  brandsAndCollaborations: portfolioData.brandsAndCollaborations,
};

export const INITIAL_MEMORIES: MemoryRecord[] = [
  {
    id: "mem-brand-igpl",
    category: "project",
    title: "IGPL League Operations Scope",
    content: `${portfolioData.featuredCaseStudy.title} (${portfolioData.featuredCaseStudy.organization}): ${portfolioData.featuredCaseStudy.accountsManaged} across ${portfolioData.featuredCaseStudy.platforms.join(", ")}.`,
    source: "portfolio-data.json",
    timestamp: "Confirmed",
    ownership: "Professional Workspace",
    confidence: 1.0,
    confirmationStatus: "confirmed",
    retentionPolicy: "persistent",
  },
  {
    id: "mem-brands-list",
    category: "brand",
    title: "Preserved Client & Brand Portfolio",
    content: portfolioData.brandsAndCollaborations.map((b) => b.name).join(", "),
    source: "portfolio-data.json",
    timestamp: "Confirmed",
    ownership: "Professional Workspace",
    confidence: 1.0,
    confirmationStatus: "confirmed",
    retentionPolicy: "persistent",
  },
  {
    id: "mem-pref-lang",
    category: "preference",
    title: "Natural Multilingual Communication",
    content: "Supports English, Hindi, and Hinglish naturally with concise, direct answers.",
    source: "User Product Vision",
    timestamp: "Confirmed",
    ownership: "Personal Workspace",
    confidence: 0.98,
    confirmationStatus: "confirmed",
    retentionPolicy: "persistent",
  },
];

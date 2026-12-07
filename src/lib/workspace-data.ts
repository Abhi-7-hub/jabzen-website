import portfolioData from "@/data/portfolio-data.json";
import type { ApprovalRecord, MemoryRecord, TaskRecord, WorkspacePanelId } from "@/types/workspace";

export const PORTFOLIO_DATA = portfolioData;

export const CONTEXTUAL_PANELS: {
  id: WorkspacePanelId;
  label: string;
  group: "primary" | "work" | "intelligence";
  phaseLabel?: string;
}[] = [
  { id: "conversation", label: "Conversation", group: "primary" },
  { id: "tasks", label: "Personal Tasks", group: "work", phaseLabel: "Preview" },
  { id: "projects", label: "Projects", group: "work", phaseLabel: "Portfolio" },
  { id: "approvals", label: "Approvals", group: "work", phaseLabel: "Preview" },
  { id: "content", label: "Content Creation", group: "work", phaseLabel: "Phase 12" },
  { id: "calendar", label: "Calendar", group: "work", phaseLabel: "Phase 12" },
  { id: "team", label: "Team Management", group: "work", phaseLabel: "Phase 4+" },
  { id: "reports", label: "Reports", group: "work", phaseLabel: "Phase 8+" },
  { id: "memory", label: "AI Memory", group: "intelligence", phaseLabel: "Session" },
  { id: "automation", label: "Automation", group: "intelligence", phaseLabel: "L1–L5" },
  { id: "integrations", label: "Integrations", group: "intelligence", phaseLabel: "Phase 10" },
  { id: "settings", label: "Settings", group: "intelligence" },
];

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

export const INITIAL_DEMO_TASKS: TaskRecord[] = [
  {
    id: "t-1",
    title: "Review Match-Day Reel Cut & Sponsor Placement",
    project: "IGPL (@official.igpl)",
    owner: "You",
    status: "open",
    verifiedBy: "Pending user confirmation",
    isDemo: true,
  },
  {
    id: "t-2",
    title: "Confirm Carousel Copy for Mumbai Garudas",
    project: "IGPL Franchises",
    owner: "You",
    status: "open",
    verifiedBy: "Pending user confirmation",
    isDemo: true,
  },
];

export const INITIAL_DEMO_APPROVALS: ApprovalRecord[] = [
  {
    id: "a-1",
    title: "Pre-Season Countdown Reel (9:16)",
    workspace: "Goa Eagles",
    requestedBy: "Sample Workflow",
    status: "pending",
    isDemo: true,
  },
  {
    id: "a-2",
    title: "Player Spotlight Carousel (6 Slides)",
    workspace: "Bengaluru Stallions",
    requestedBy: "Sample Workflow",
    status: "pending",
    isDemo: true,
  },
];

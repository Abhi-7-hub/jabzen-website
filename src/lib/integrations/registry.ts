export type IntegrationDomain =
  | "communication"
  | "productivity"
  | "social_media"
  | "life_context"
  | "operations";

export interface IntegrationModuleSpec {
  id: string;
  name: string;
  domain: IntegrationDomain;
  status: "planned";
  requiresExplicitConsent: boolean;
  minimumAutonomyForWrite: 2 | 3 | 4 | 5;
  targetPhase: string;
  capabilities: string[];
}

export const DIGITAL_TWIN_INTEGRATIONS: IntegrationModuleSpec[] = [
  {
    id: "gmail",
    name: "Gmail",
    domain: "communication",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 3,
    targetPhase: "Phase 10",
    capabilities: ["Read authorized threads", "Draft replies for approval", "Flag urgent client follow-ups"],
  },
  {
    id: "google_calendar",
    name: "Google Calendar",
    domain: "productivity",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 3,
    targetPhase: "Phase 10",
    capabilities: ["Sync deadlines & meetings", "Prepare schedule proposals", "Detect time conflicts"],
  },
  {
    id: "google_sheets",
    name: "Google Sheets",
    domain: "productivity",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 3,
    targetPhase: "Phase 10",
    capabilities: ["Read campaign trackers", "Append verified daily reports"],
  },
  {
    id: "google_drive",
    name: "Google Drive",
    domain: "productivity",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 3,
    targetPhase: "Phase 10",
    capabilities: ["Index approved brand assets", "Organize client deliverables"],
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    domain: "communication",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 4,
    targetPhase: "Phase 10",
    capabilities: ["Human-approved reminders", "Authorized team/client updates"],
  },
  {
    id: "instagram",
    name: "Instagram",
    domain: "social_media",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 4,
    targetPhase: "Phase 12",
    capabilities: ["Content calendar publishing", "Post-approval Reel/Carousel scheduling", "Verified insights"],
  },
  {
    id: "facebook",
    name: "Facebook",
    domain: "social_media",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 4,
    targetPhase: "Phase 12",
    capabilities: ["Page publishing", "Campaign metric sync"],
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    domain: "social_media",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 4,
    targetPhase: "Phase 12",
    capabilities: ["Executive & brand publishing", "Lead/engagement sync"],
  },
  {
    id: "mobile_phone",
    name: "Mobile & Phone Services",
    domain: "communication",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 4,
    targetPhase: "Phase 10",
    capabilities: ["Consent-gated call/notification bridges", "Voice assistant handoff"],
  },
  {
    id: "client_portfolio_ops",
    name: "Client & Portfolio Management",
    domain: "operations",
    status: "planned",
    requiresExplicitConsent: false,
    minimumAutonomyForWrite: 3,
    targetPhase: "Phase 8–12",
    capabilities: ["Multi-brand accounts (IGPL & future clients)", "Case studies", "Approval workflows"],
  },
  {
    id: "research_engine",
    name: "Research & Synthesis",
    domain: "operations",
    status: "planned",
    requiresExplicitConsent: false,
    minimumAutonomyForWrite: 2,
    targetPhase: "Phase 5–9",
    capabilities: ["Source-cited research briefs", "Trend & competitor checks"],
  },
  {
    id: "personal_life_context",
    name: "Personal Life, Family & Friends Context",
    domain: "life_context",
    status: "planned",
    requiresExplicitConsent: true,
    minimumAutonomyForWrite: 3,
    targetPhase: "Phase 6–11",
    capabilities: ["Strictly isolated private workspace", "Consent-based relationship & routine memory"],
  },
];

const SECRET_PATTERNS: Array<{ reason: string; regex: RegExp }> = [
  {
    reason: "Sensitive token detected.",
    regex: /\b(?:bearer\s+[a-z0-9._~+/=-]{12,}|AQ\.Ab[\w-]{16,}|github_pat_[\w]{20,})/i,
  },
  {
    reason: "Private key material is never allowed in long-term memory.",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/i,
  },
  {
    reason: "API keys and platform secret tokens must not be saved in memory.",
    regex:
      /\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{25,}|sb_secret_[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16})\b/,
  },
  {
    reason: "Bearer tokens and JWT credentials must never be stored in memory.",
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  },
  {
    reason: "Sensitive password, OTP, PIN, or secret assignment detected.",
    regex:
      /\b(?:my\s+)?(?:password|passcode|pin|otp|api[_\s-]*key|secret[_\s-]*key|access[_\s-]*token|refresh[_\s-]*token)\s*(?:is|=|:)\s*\S{3,}/i,
  },
];

export interface CredentialCheckResult {
  safe: boolean;
  reason: string | null;
}

/**
 * Prevents passwords, API keys, JWTs, private keys, or secret tokens from ever being
 * persisted to long-term memory or sent to cloud embedding models.
 */
export function inspectSensitiveMemoryContent(text: string): CredentialCheckResult {
  const input = text.trim();
  if (!input) return { safe: true, reason: null };

  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(input)) {
      return { safe: false, reason: rule.reason };
    }
  }
  return { safe: true, reason: null };
}

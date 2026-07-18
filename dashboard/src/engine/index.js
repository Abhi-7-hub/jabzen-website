import { runContentIntelligenceEngine as rootEngine } from "../../../content-engine.js";

export async function runContentIntelligenceEngine(postData, fingerprints, adminConfig) {
  return rootEngine(postData, fingerprints, adminConfig);
}


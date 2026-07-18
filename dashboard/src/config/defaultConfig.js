export const defaultConfig = {
  minWordCount: 300,
  maxWordCount: 3000,
  publishingThreshold: 75,
  draftThreshold: 60,
  duplicateThreshold: 0.60,
  enabledModules: {
    basicValidation: true,
    readability: true,
    structure: true,
    vocabulary: true,
    keywordStuffing: true,
    searchIntent: true,
    informationGain: true,
    experienceSignals: true,
    humanValue: true,
    genericContent: true,
    spamDetection: true,
    duplicateDetection: true,
    aiSearchReadiness: true,
    seoAnalysis: true,
    trustSignals: true
  },
  weights: {
    originalValue: 25,
    searchIntent: 15,
    humanValue: 15,
    seo: 15,
    readability: 10,
    structure: 10,
    experience: 5,
    aiSearchReadiness: 5,
    duplicate: 5,
    spam: 5
  }
};

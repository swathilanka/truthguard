export type Verdict = 'VERIFIED_TRUE' | 'FALSE' | 'MISLEADING' | 'UNVERIFIED';
export type EvidenceStrength = 'STRONG' | 'MODERATE' | 'LIMITED' | 'INSUFFICIENT';
export type InputType = 'text' | 'url' | 'image' | 'video' | 'audio' | 'telugu';
export type LanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'bn' | 'mr' | 'es' | 'fr';
export type StatementType = 'FACTUAL' | 'OPINION' | 'PREDICTION' | 'RHETORICAL';
export type SourceType =
  | 'OFFICIAL_GOVERNMENT'
  | 'FACT_CHECKER'
  | 'CREDIBLE_NEWS'
  | 'INSTITUTIONAL_RECORD'
  | 'RESEARCH_PUBLICATION'
  | 'OTHER';
export type RelationshipType = 'SUPPORTS' | 'CONTRADICTS' | 'QUOTES' | 'DERIVES_FROM' | 'RELATED_TO';
export type DnaChangeType =
  | 'ORIGINAL'
  | 'IMPORTANT_CHANGE'
  | 'CONTEXTUAL_DIFFERENCE'
  | 'CONTRADICTION'
  | 'CLARIFICATION';

export interface NamedEntities {
  people: string[];
  organizations: string[];
  locations: string[];
  dates: string[];
  numbers: string[];
  events: string[];
}

export interface ClaimItem {
  id?: number;
  claimText: string;
  statementType: StatementType;
  verdict: Verdict;
  explanation: string;
  supportingEvidence: string[];
  contradictingEvidence: string[];
  namedEntities: NamedEntities;
  sourceReliabilitySummary: string;
}

export interface EvidenceSourceItem {
  id?: number;
  sourceName: string;
  headline: string;
  publicationDate: string | null;
  url: string;
  domain: string;
  sourceType: SourceType;
  evidenceSummary: string;
  relationship: RelationshipType;
  isPrimarySource: boolean;
  derivedFromSourceName?: string | null;
}

export interface VerificationReport {
  id?: number;
  verificationCode: string;
  inputType: InputType;
  submittedContent: string;
  submittedUrl?: string | null;
  mediaFileName?: string | null;
  mediaMimeType?: string | null;
  transcript?: string | null;
  detectedLanguage: string;
  explanationLanguage: LanguageCode;
  overallVerdict: Verdict;
  evidenceStrength: EvidenceStrength;
  verdictSummary: string;
  whatConfirmed: string[];
  whatDisputed: string[];
  whatUnknown: string[];
  verdictRationale: string;
  additionalEvidenceNeeded: string[];
  humanReviewFlag: boolean;
  humanReviewReason?: string | null;
  isOpinionOrSatire: boolean;
  pipelineNotes: string[];
  claims: ClaimItem[];
  sources: EvidenceSourceItem[];
  savedToAccount?: boolean;
  createdAt: string;
}

export interface NewsDnaRecord {
  id?: number;
  versionOrder: number;
  versionLabel: string;
  headline: string;
  sourceName: string;
  sourceUrl: string | null;
  publicationDate: string | null;
  changeType: DnaChangeType;
  changedNumbers: string[];
  changedLocations: string[];
  changedNames: string[];
  changedContext: string;
  summary: string;
}

export interface NewsDnaResult {
  claimQuery: string;
  overallEvolutionSummary: string;
  observedSourceCount: number;
  earliestObservedDate: string | null;
  latestObservedDate: string | null;
  versions: NewsDnaRecord[];
  limitationsNote: string;
  savedToAccount?: boolean;
}

export interface DashboardStats {
  total: number;
  verifiedTrue: number;
  falseCount: number;
  misleading: number;
  unverified: number;
  byInputType: { type: string; count: number }[];
  recentActivity: { date: string; count: number }[];
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: string;
  preferredLanguage: LanguageCode;
  retentionDays: number;
  createdAt: string;
}

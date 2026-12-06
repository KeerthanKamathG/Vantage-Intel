export type ChangeSeverity = 'HIGH' | 'MEDIUM' | 'LOW';

export type ChangeCategory =
  | 'Pricing'
  | 'Feature Gating'
  | 'Free Tier'
  | 'Feature Launch'
  | 'Audience Shift'
  | 'Positioning & Copy';

export interface PricingTier {
  tier_name: string;
  monthly_price: string;
  annual_price: string;
  key_features: string[];
}

export interface CompetitorProfile {
  competitor_name: string;
  tagline_and_positioning: string;
  target_audience: string;
  pricing_tiers: PricingTier[];
  core_differentiators: string[];
}

export interface CompetitorSnapshot {
  id: string;
  competitorId: string;
  timestamp: string;
  label?: string;
  sourceUrl: string;
  sourceMode: 'url' | 'raw_text' | 'demo' | 'simulation';
  rawTextExcerpt: string;
  profile: CompetitorProfile;
}

export interface CompetitorRecord {
  id: string;
  name: string;
  domain: string;
  sourceUrl: string;
  isBaseline?: boolean;
  createdAt: string;
  updatedAt: string;
  latestProfile: CompetitorProfile;
  snapshots: CompetitorSnapshot[];
}

export interface ChangeLog {
  id: string;
  competitorId: string;
  competitorName: string;
  timestamp: string;
  sourceUrl: string;
  severity: ChangeSeverity;
  category: ChangeCategory;
  title: string;
  beforeValue: string;
  afterValue: string;
  impactAnalysis: string;
  previousSnapshotId: string;
  newSnapshotId: string;
}

export interface EvidenceCitation {
  competitorName: string;
  reference: string;
  changeId?: string;
}

export interface StrategyInsightItem {
  id: string;
  title: string;
  summary: string;
  actionableDetail: string;
  priority: ChangeSeverity;
  citations: EvidenceCitation[];
}

export interface StrategicBrief {
  id: string;
  generatedAt: string;
  startupContext: string;
  executiveSummary: string;
  positioningAndPricingGaps: StrategyInsightItem[];
  competitiveThreats: StrategyInsightItem[];
  recommendedCounterMoves: StrategyInsightItem[];
}

export interface IntelDatabase {
  competitors: CompetitorRecord[];
  changes: ChangeLog[];
  strategicBrief: StrategicBrief | null;
  lastUpdated: string;
}

export type PipelineStage =
  | 'idle'
  | 'fetching'
  | 'extracting'
  | 'discovering'
  | 'diffing'
  | 'analyzing'
  | 'complete'
  | 'error';

export interface PipelineProgressEvent {
  stage: PipelineStage;
  message: string;
  competitor?: CompetitorRecord;
  newChanges?: ChangeLog[];
  errorCode?: 'BOT_BLOCKED' | 'FETCH_FAILED' | 'EMPTY_CONTENT' | 'INVALID_URL' | 'GEMINI_ERROR';
  errorDetail?: string;
}

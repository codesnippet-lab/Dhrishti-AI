export type IssueCategory =
  | 'Road Infrastructure'
  | 'Street Lighting'
  | 'Waste Management'
  | 'Water Supply & Leaks'
  | 'Drainage & Flooding'
  | 'Public Infrastructure';

export type MunicipalDepartment =
  | 'Municipal Road Maintenance'
  | 'Urban Street Lighting Division'
  | 'Solid Waste & Sanitation'
  | 'Water Supply & Sewerage Board'
  | 'Stormwater & Drainage Authority'
  | 'Public Works & Parks';

export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type PriorityLevel = 'Urgent (P1)' | 'High (P2)' | 'Normal (P3)' | 'Scheduled (P4)';

export type ComplaintStatus =
  | 'Reported'
  | 'Submitted'
  | 'Acknowledged'
  | 'In Progress'
  | 'Resolved';

export type AnalysisSource = 'gemini-ai' | 'local-rule-engine';

export type LanguageCode = 'en-IN' | 'hi-IN' | 'kn-IN' | 'ta-IN' | 'mr-IN' | 'bn-IN';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  speechLang: string;
  sampleVoiceText: string;
  sampleLocation: string;
}

export interface TimelineEvent {
  id: string;
  stage: ComplaintStatus;
  message: string;
  actor: string;
  actorRole: 'citizen' | 'admin' | 'system';
  timestamp: string;
}

export interface CivicLocation {
  address: string;
  ward: string;
  lat: number;
  lng: number;
  isSimulated?: boolean;
}

export interface CivicComplaint {
  id: string;
  title: string;
  description: string;
  originalTranscript?: string;
  language: LanguageCode;
  category: IssueCategory;
  department: MunicipalDepartment;
  severity: SeverityLevel;
  priority: PriorityLevel;
  suggestedAction: string;
  aiReasoning: string;
  analysisSource: AnalysisSource;
  status: ComplaintStatus;
  location: CivicLocation;
  images: string[];
  reporterId: string;
  reporterName: string;
  supportCount: number;
  supporterIds: string[];
  createdAt: string;
  updatedAt: string;
  estimatedResolutionDate: string;
  resolvedAt?: string;
  timeline: TimelineEvent[];
  duplicateOfId?: string;
  isDemoSeed?: boolean;
}

export interface AIAnalysisResult {
  title: string;
  description: string;
  category: IssueCategory;
  department: MunicipalDepartment;
  severity: SeverityLevel;
  priority: PriorityLevel;
  suggestedAction: string;
  reasoning: string;
  estimatedResolutionDays: number;
  detectedLanguage: string;
  source: AnalysisSource;
  disclaimer?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: 'citizen' | 'admin';
  preferredLanguage: LanguageCode;
  homeWard: string;
  phone?: string;
  isDemoAccount?: boolean;
}

export interface CivicNotification {
  id: string;
  complaintId: string;
  title: string;
  message: string;
  stage: ComplaintStatus;
  timestamp: string;
  read: boolean;
  targetRole: 'citizen' | 'admin' | 'all';
}

export interface CivicInsightItem {
  id: string;
  type: 'recurring-potholes' | 'waste-hotspot' | 'water-leak-zone' | 'high-attention' | 'duplicate-cluster' | 'urgent-intervention';
  title: string;
  ward: string;
  summary: string;
  explanation: string;
  affectedComplaintIds: string[];
  severity: SeverityLevel;
  dataOrigin: 'actual' | 'mixed' | 'simulated-baseline';
  recommendedDepartment: MunicipalDepartment;
}

export interface CivicInsightsResponse {
  insights: CivicInsightItem[];
  source: AnalysisSource | 'local-analytics-engine';
  generatedAt: string;
  actualCount: number;
  baselineCount: number;
}

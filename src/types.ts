export type InvestigationStatus =
  | 'Folklore and mythology'
  | 'Historically documented reports'
  | 'Eyewitness reports'
  | 'Disputed evidence'
  | 'Unexplained reports'
  | 'Likely misidentification'
  | 'Confirmed hoax'
  | 'Previously unidentified, now scientifically recognized'
  | 'Extinct species survival claims'
  | 'Insufficient documentation'
  | 'Under review';

export type Region =
  | 'North America'
  | 'Central & South America'
  | 'Europe'
  | 'Asia'
  | 'Africa'
  | 'Australia & Oceania'
  | 'Oceans & Polar';

export type CreatureCategory =
  | 'Humanoid creatures'
  | 'Aquatic cryptids'
  | 'Flying creatures'
  | 'Canine cryptids'
  | 'Reptilian cryptids'
  | 'Primate-like creatures'
  | 'Unknown mammals'
  | 'Prehistoric survival claims'
  | 'Underground creatures'
  | 'Forest creatures'
  | 'Lake monsters'
  | 'Sea serpents'
  | 'Culturally significant legends'
  | 'Disputed and debunked';

export type AssetCategory =
  | 'AI Visual Reconstruction'
  | 'Historical Evidence'
  | 'Archival Field Plate'
  | 'Newspaper Record'
  | 'Scientific Assessment';

export type ArchiveDocType =
  | 'Newspaper Clipping'
  | 'Historical Photograph'
  | 'Scientific Publication'
  | 'Research Journal'
  | 'Government Record'
  | 'Witness Statement'
  | 'Historical Map'
  | 'Research Sketch';

export type AppTab = 'home' | 'cryptids' | 'sightings' | 'archives' | 'profile';

export type DossierTab = 'OVERVIEW' | 'SIGHTINGS' | 'EVIDENCE' | 'HISTORY' | 'THEORIES' | 'SOURCES';

export type SecondaryView =
  | { type: 'none' }
  | { type: 'dossier'; cryptidId: string; initialTab?: DossierTab }
  | { type: 'archivist'; seedQuery?: string }
  | { type: 'report'; prefillCryptidId?: string }
  | { type: 'nearby' }
  | { type: 'timeline'; cryptidId?: string }
  | { type: 'gallery' }
  | { type: 'admin' };

export interface SourceCitation {
  id: string;
  title: string;
  publisher: string;
  year: string;
  url: string;
  type: string;
  accessNote: string;
}

export interface CryptidRecord {
  id: string;
  caseId: string;
  name: string;
  aliases: string[];
  region: Region;
  subRegion: string;
  country: string;
  category: CreatureCategory;
  secondaryCategories?: CreatureCategory[];
  habitat: string;
  era: string;
  earliestReference: string;
  coordinates: { lat: number; lng: number; approximate: boolean };
  status: InvestigationStatus;
  summary: string;
  physicalDescription: string;
  reportedSize: string;
  reportedBehavior: string;
  allegedAbilities: string;
  culturalSignificance: string;
  historicalOrigins: string;
  modernSightingsSummary: string;
  scientificAnalysis: string;
  alternativeExplanations: string;
  knownHoaxes: string;
  contradictoryEvidence: string;
  physicalEvidenceReported: string;
  relatedIds: string[];
  sources: SourceCitation[];
  imageUrl?: string;
  imageLabel?: AssetCategory;
  silhouetteKey:
    | 'hominid'
    | 'winged'
    | 'aquatic'
    | 'canine'
    | 'reptilian'
    | 'mammal'
    | 'serpent'
    | 'insectoid'
    | 'terrestrial'
    | 'legendary';
  featured?: boolean;
  popular?: boolean;
  lastUpdated: string;
}

export interface SightingRecord {
  id: string;
  cryptidId: string;
  cryptidName: string;
  date: string;
  year: number;
  decade: string;
  monthDay?: string;
  country: string;
  regionState: string;
  locationLabel: string;
  lat: number;
  lng: number;
  approximateLocation: true;
  classification: InvestigationStatus;
  evidenceType: string;
  reportOrigin: 'historical' | 'community';
  summary: string;
  witnessAttribution: string;
  sourceTitle: string;
  sourceUrl: string;
}

export interface ArchiveItem {
  id: string;
  referenceCode: string;
  title: string;
  docType: ArchiveDocType;
  publicationDate: string;
  year: number;
  decade: string;
  publisher: string;
  authorOrPhotographer: string;
  sourceInstitution: string;
  relatedCryptidId: string;
  relatedCryptidName: string;
  region: Region;
  location: string;
  copyrightStatus: string;
  sourceUrl: string;
  authenticityAssessment: string;
  summary: string;
  transcriptionExcerpt?: string;
  imageUrl?: string;
  assetCategory: AssetCategory;
  disputedClaims?: string;
  knownExplanations?: string;
}

export interface UserSettings {
  highContrast: boolean;
  textScale: 'normal' | 'large' | 'xl';
  showTextures: boolean;
  reducedMotion: boolean;
  notifDaily: boolean;
  notifDocuments: boolean;
  notifSightings: boolean;
  notifUpdates: boolean;
  notifSubmissions: boolean;
}

export interface UserProfileDoc extends UserSettings {
  uid: string;
  email?: string;
  displayName: string;
  photoURL?: string;
  membershipTier: 'free' | 'archivist_preview';
  savedCryptidIds: string[];
  savedArchiveIds: string[];
  followedCryptidIds: string[];
  recentCryptidIds: string[];
}

export interface ResearchCollectionDoc {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  itemIds: string[];
}

export interface ResearchNoteDoc {
  id: string;
  ownerId: string;
  targetType: 'cryptid' | 'archive' | 'sighting';
  targetId: string;
  content: string;
  updatedLabel?: string;
}

export interface SubmissionDoc {
  id: string;
  ownerId: string;
  cryptidName: string;
  cryptidId?: string;
  encounterDate: string;
  approximateTime?: string;
  country: string;
  regionState?: string;
  approximateLocation: string;
  lat?: number;
  lng?: number;
  weather?: string;
  creatureDescription: string;
  encounterSummary: string;
  estimatedDistance?: string;
  duration?: string;
  witnessCount?: number;
  publicDisplayName?: string;
  anonymous: boolean;
  evidenceNotes?: string;
  status: 'pending_review' | 'under_review' | 'approved' | 'rejected';
  moderatorNote?: string;
}

export interface AdminConfigDoc {
  featuredCryptidId: string;
  dailyAiLimit: number;
  archivistAccessEnabled: boolean;
  broadcastMessage?: string;
}

export interface CorrectionRequestDoc {
  id: string;
  ownerId: string;
  targetType: 'cryptid' | 'archive' | 'sighting' | 'source';
  targetId: string;
  issueType: 'factual_correction' | 'broken_link' | 'licensing' | 'removal' | 'other';
  details: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
}

export interface AuditLogDoc {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetPath: string;
  summary: string;
  createdAt?: unknown;
}

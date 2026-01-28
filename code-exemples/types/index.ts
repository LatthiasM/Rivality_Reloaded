// =============================================
// TYPES GLOBAUX - RIVALITY / LE VESTIAIRE
// =============================================

// =============================================
// ENTITIES (Domain Models)
// =============================================

/**
 * User - Utilisateur de la plateforme
 */
export interface User {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
  metadata?: UserMetadata;
}

export interface UserMetadata {
  preferred_sports?: string[];
  notification_preferences?: NotificationPreferences;
  onboarding_completed?: boolean;
}

export interface NotificationPreferences {
  email_notifications: boolean;
  push_notifications: boolean;
  match_reminders: boolean;
  achievement_alerts: boolean;
}

// =============================================
// GROUPS (Clubs / Teams)
// =============================================

export type SportType =
  | 'badminton'
  | 'tennis'
  | 'tennis_de_table'
  | 'squash'
  | 'padel'
  | 'football'
  | 'basketball'
  | 'volleyball'
  | 'handball'
  | 'flechettes'
  | 'billard'
  | 'bowling'
  | 'golf'
  | 'boxe'
  | 'judo'
  | 'lutte'
  | 'course'
  | 'natation'
  | 'musculation'
  | 'escalade'
  | 'esport'
  | 'echecs';

export type SportCategory = 'individual' | 'team' | 'combat' | 'precision';

export interface SportDefinition {
  id: SportType;
  name: string;
  icon: string;
  category: SportCategory;
  requiresOpponent: boolean;
  hasScoring: boolean;
  trackingMetrics: string[];
}

export interface Group {
  id: string;
  name: string;
  sport_type: SportType;
  created_by: string;
  created_at: string;
  updated_at: string;
  description?: string;
  avatar_url?: string;
  settings: GroupSettings;
  
  // Relations (populated on demand)
  members?: GroupMember[];
  memberCount?: number;
}

export interface GroupSettings {
  visibility: 'public' | 'private';
  require_approval: boolean;
  enable_achievements: boolean;
  enable_leaderboard: boolean;
  custom_fields?: Record<string, any>;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: GroupRole;
  joined_at: string;
  stats: MemberStats;
  
  // Relations
  user?: User;
  group?: Group;
}

export type GroupRole = 'owner' | 'admin' | 'coach' | 'member';

export interface MemberStats {
  total_sessions: number;
  total_wins?: number;
  total_losses?: number;
  win_rate?: number;
  attendance_rate: number;
  last_activity?: string;
  custom_stats?: Record<string, number>;
}

// =============================================
// SESSIONS (Matchs / Entraînements)
// =============================================

export type SessionType = 'training' | 'match' | 'tournament' | 'friendly';

export interface Session {
  id: string;
  group_id: string;
  date: string; // ISO string
  session_type: SessionType;
  location?: string;
  notes?: string;
  created_by: string;
  created_at: string;
  matches: Match[];
  
  // Relations
  group?: Group;
}

export interface Match {
  id: string; // Local ID (not in DB)
  player1: string; // User ID or name
  player2: string;
  score1: number;
  score2: number;
  sets?: SetScore[];
  duration_minutes?: number;
  notes?: string;
}

export interface SetScore {
  set_number: number;
  score1: number;
  score2: number;
}

// =============================================
// SOLO TRACKING (Sports individuels)
// =============================================

export interface SoloLog {
  id: string;
  group_id: string;
  user_id: string;
  date: string; // ISO date (YYYY-MM-DD)
  data: SoloLogData;
  created_at: string;
  
  // Relations
  user?: User;
  group?: Group;
}

// Data polymorphique selon le sport
export type SoloLogData = 
  | MusculationData
  | NatationData
  | CourseData
  | GenericSoloData;

export interface MusculationData {
  type: 'musculation';
  exercises: Exercise[];
  duration_minutes?: number;
  notes?: string;
}

export interface Exercise {
  name: string;
  sets: ExerciseSet[];
  muscle_group?: string;
}

export interface ExerciseSet {
  reps: number;
  weight_kg: number;
  rest_seconds?: number;
}

export interface NatationData {
  type: 'natation';
  distance_meters: number;
  duration_minutes: number;
  style: 'libre' | 'brasse' | 'dos' | 'papillon' | 'mixte';
  pool_length: 25 | 50;
  notes?: string;
}

export interface CourseData {
  type: 'course';
  distance_km: number;
  duration_minutes: number;
  average_pace?: string; // "5:30" (min/km)
  elevation_gain_m?: number;
  route?: string;
}

export interface GenericSoloData {
  type: 'generic';
  metrics: Record<string, number | string>;
  notes?: string;
}

// =============================================
// ACHIEVEMENTS (Gamification)
// =============================================

export interface Achievement {
  id: string;
  user_id: string;
  group_id?: string;
  badge_id: string;
  unlocked_at: string;
  progress: AchievementProgress;
  
  // Relations
  badge?: BadgeDefinition;
  user?: User;
}

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: BadgeCategory;
  sport_type?: SportType; // null = all sports
  requirement: BadgeRequirement;
  rarity: BadgeRarity;
}

export type BadgeCategory = 
  | 'attendance'    // Assiduité
  | 'performance'   // Performance
  | 'social'        // Social
  | 'milestone'     // Jalons
  | 'special';      // Événements spéciaux

export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface BadgeRequirement {
  type: 'count' | 'streak' | 'threshold' | 'custom';
  target: number;
  metric: string; // 'sessions', 'wins', 'distance', etc.
  timeframe?: 'day' | 'week' | 'month' | 'season' | 'all_time';
}

export interface AchievementProgress {
  current: number;
  target: number;
  percentage: number;
  metadata?: Record<string, any>;
}

// =============================================
// STATISTICS & ANALYTICS
// =============================================

export interface UserStatistics {
  user_id: string;
  group_id?: string;
  period: StatPeriod;
  
  // Métriques communes
  total_sessions: number;
  total_matches?: number;
  wins?: number;
  losses?: number;
  win_rate?: number;
  
  // Métriques par sport
  sport_specific: Record<string, any>;
  
  // Progression
  trend: 'improving' | 'stable' | 'declining';
  comparison_to_previous?: number; // Pourcentage
}

export type StatPeriod = 'week' | 'month' | 'quarter' | 'year' | 'all_time';

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  score: number;
  metric: string;
  change_from_last?: number; // Position change
  
  user?: User;
}

// =============================================
// DTOs (Data Transfer Objects)
// =============================================

// CREATE
export interface CreateGroupDTO {
  name: string;
  sport_type: SportType;
  description?: string;
  settings?: Partial<GroupSettings>;
}

export interface CreateSessionDTO {
  group_id: string;
  date: string;
  session_type: SessionType;
  location?: string;
  matches: Omit<Match, 'id'>[];
  notes?: string;
}

export interface CreateSoloLogDTO {
  group_id: string;
  date: string;
  data: SoloLogData;
}

// UPDATE
export interface UpdateGroupDTO {
  name?: string;
  description?: string;
  avatar_url?: string;
  settings?: Partial<GroupSettings>;
}

export interface UpdateSessionDTO {
  date?: string;
  session_type?: SessionType;
  location?: string;
  matches?: Omit<Match, 'id'>[];
  notes?: string;
}

export interface UpdateSoloLogDTO {
  date?: string;
  data?: SoloLogData;
}

export interface UpdateUserProfileDTO {
  full_name?: string;
  avatar_url?: string;
  metadata?: Partial<UserMetadata>;
}

// =============================================
// API RESPONSES
// =============================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  metadata?: ResponseMetadata;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
}

export interface ResponseMetadata {
  timestamp: string;
  request_id?: string;
  pagination?: PaginationMetadata;
}

export interface PaginationMetadata {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

// =============================================
// QUERY PARAMS
// =============================================

export interface PaginationParams {
  page?: number;
  per_page?: number;
}

export interface SortParams {
  sort_by?: string;
  order?: 'asc' | 'desc';
}

export interface FilterParams {
  [key: string]: string | number | boolean | undefined;
}

export interface QueryParams extends PaginationParams, SortParams {
  filters?: FilterParams;
}

// =============================================
// UI STATE
// =============================================

export interface LoadingState {
  isLoading: boolean;
  isRefetching?: boolean;
  isError: boolean;
  error?: Error;
}

export interface FormState<T> {
  data: T;
  errors: Record<keyof T, string>;
  isDirty: boolean;
  isSubmitting: boolean;
}

// =============================================
// UTILITY TYPES
// =============================================

export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;
export type Maybe<T> = T | null | undefined;

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type WithTimestamps<T> = T & {
  created_at: string;
  updated_at: string;
};

export type WithId<T> = T & {
  id: string;
};

// =============================================
// CONSTANTS
// =============================================

export const SPORT_ICONS: Record<SportType, string> = {
  badminton: '🏸',
  tennis: '🎾',
  tennis_de_table: '🏓',
  squash: 'Squash',
  padel: 'Padel',
  football: '⚽',
  basketball: '🏀',
  volleyball: '🏐',
  handball: 'Handball',
  flechettes: '🎯',
  billard: '🎱',
  bowling: '🎳',
  golf: '⛳',
  boxe: '🥊',
  judo: 'Judo',
  lutte: 'Lutte',
  course: '🏃',
  natation: '🏊',
  musculation: '🏋️',
  escalade: '🧗',
  esport: '🎮',
  echecs: '♟️',
};

export const SPORT_CATEGORIES: Record<SportType, SportCategory> = {
  badminton: 'team',
  tennis: 'team',
  tennis_de_table: 'team',
  squash: 'team',
  padel: 'team',
  football: 'team',
  basketball: 'team',
  volleyball: 'team',
  handball: 'team',
  flechettes: 'precision',
  billard: 'precision',
  bowling: 'precision',
  golf: 'precision',
  boxe: 'combat',
  judo: 'combat',
  lutte: 'combat',
  course: 'individual',
  natation: 'individual',
  musculation: 'individual',
  escalade: 'individual',
  esport: 'precision',
  echecs: 'precision',
};

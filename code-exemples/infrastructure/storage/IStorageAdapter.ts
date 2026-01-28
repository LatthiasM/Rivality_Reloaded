// =============================================
// STORAGE ADAPTER - ABSTRACTION LAYER
// =============================================

import type {
  Group,
  CreateGroupDTO,
  UpdateGroupDTO,
  Session,
  CreateSessionDTO,
  UpdateSessionDTO,
  SoloLog,
  CreateSoloLogDTO,
  UpdateSoloLogDTO,
  GroupMember,
  Achievement,
  User,
} from '../types';

/**
 * Interface Storage Adapter
 * 
 * Cette interface définit le contrat pour tous les adapters de stockage.
 * Permet de changer facilement de backend (Supabase, Postgres, MongoDB, etc.)
 * sans modifier le code applicatif.
 */
export interface IStorageAdapter {
  // ============== AUTH ==============
  getCurrentUser(): Promise<User | null>;
  signInWithOAuth(provider: 'google' | 'github'): Promise<void>;
  signOut(): Promise<void>;
  
  // ============== GROUPS ==============
  getGroups(userId: string): Promise<Group[]>;
  getGroupById(groupId: string): Promise<Group | null>;
  createGroup(data: CreateGroupDTO, userId: string): Promise<Group>;
  updateGroup(groupId: string, data: UpdateGroupDTO): Promise<Group>;
  deleteGroup(groupId: string): Promise<void>;
  
  // ============== GROUP MEMBERS ==============
  getGroupMembers(groupId: string): Promise<GroupMember[]>;
  addGroupMember(groupId: string, userId: string, role?: string): Promise<GroupMember>;
  removeGroupMember(groupId: string, userId: string): Promise<void>;
  updateMemberRole(groupId: string, userId: string, role: string): Promise<GroupMember>;
  
  // ============== SESSIONS ==============
  getSessions(groupId: string): Promise<Session[]>;
  getSessionById(sessionId: string): Promise<Session | null>;
  createSession(data: CreateSessionDTO): Promise<Session>;
  updateSession(sessionId: string, data: UpdateSessionDTO): Promise<Session>;
  deleteSession(sessionId: string): Promise<void>;
  
  // ============== SOLO LOGS ==============
  getSoloLogs(groupId: string, userId?: string): Promise<SoloLog[]>;
  getSoloLogById(logId: string): Promise<SoloLog | null>;
  createSoloLog(data: CreateSoloLogDTO, userId: string): Promise<SoloLog>;
  updateSoloLog(logId: string, data: UpdateSoloLogDTO): Promise<SoloLog>;
  deleteSoloLog(logId: string): Promise<void>;
  
  // ============== ACHIEVEMENTS ==============
  getUserAchievements(userId: string, groupId?: string): Promise<Achievement[]>;
  unlockAchievement(userId: string, badgeId: string, groupId?: string): Promise<Achievement>;
  
  // ============== STATS ==============
  getUserStats(userId: string, groupId?: string): Promise<any>;
  getGroupStats(groupId: string): Promise<any>;
}

/**
 * Configuration pour l'adapter
 */
export interface StorageConfig {
  provider: 'supabase' | 'postgres' | 'local';
  url?: string;
  apiKey?: string;
  options?: Record<string, any>;
}

/**
 * Erreurs custom pour le storage
 */
export class StorageError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

export class NotFoundError extends StorageError {
  constructor(resource: string, id: string) {
    super(`${resource} with id ${id} not found`, 'NOT_FOUND', 404);
  }
}

export class UnauthorizedError extends StorageError {
  constructor(message: string = 'Unauthorized') {
    super(message, 'UNAUTHORIZED', 401);
  }
}

export class ValidationError extends StorageError {
  constructor(message: string, public fields?: Record<string, string>) {
    super(message, 'VALIDATION_ERROR', 400);
  }
}

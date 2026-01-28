// =============================================
// SUPABASE STORAGE ADAPTER
// =============================================

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  IStorageAdapter,
  StorageConfig,
  StorageError,
  NotFoundError,
  UnauthorizedError,
} from './IStorageAdapter';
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
} from '../../types';

/**
 * Implémentation Supabase du Storage Adapter
 */
export class SupabaseStorageAdapter implements IStorageAdapter {
  private client: SupabaseClient;

  constructor(config: StorageConfig) {
    if (!config.url || !config.apiKey) {
      throw new Error('Supabase URL and API Key are required');
    }

    this.client = createClient(config.url, config.apiKey, config.options);
  }

  // ============== UTILITIES ==============
  
  private async handleError<T>(
    promise: Promise<{ data: T | null; error: any }>
  ): Promise<T> {
    const { data, error } = await promise;
    
    if (error) {
      console.error('Supabase Error:', error);
      
      if (error.code === 'PGRST116') {
        throw new NotFoundError('Resource', 'unknown');
      }
      
      throw new Error(error.message || 'An error occurred');
    }
    
    if (!data) {
      throw new NotFoundError('Resource', 'unknown');
    }
    
    return data;
  }

  // ============== AUTH ==============

  async getCurrentUser(): Promise<User | null> {
    const { data: { user }, error } = await this.client.auth.getUser();
    
    if (error || !user) return null;
    
    return {
      id: user.id,
      email: user.email!,
      full_name: user.user_metadata?.full_name,
      avatar_url: user.user_metadata?.avatar_url,
      created_at: user.created_at,
      updated_at: user.updated_at || user.created_at,
    };
  }

  async signInWithOAuth(provider: 'google' | 'github'): Promise<void> {
    const { error } = await this.client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    
    if (error) {
      throw new Error(error.message);
    }
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
  }

  // ============== GROUPS ==============

  async getGroups(userId: string): Promise<Group[]> {
    const { data, error } = await this.client
      .from('groups')
      .select(`
        *,
        group_members!inner(user_id)
      `)
      .eq('group_members.user_id', userId);

    if (error) {
      console.error('Error loading groups:', error);
      return [];
    }

    return data as Group[];
  }

  async getGroupById(groupId: string): Promise<Group | null> {
    const { data, error } = await this.client
      .from('groups')
      .select('*')
      .eq('id', groupId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(error.message);
    }

    return data as Group;
  }

  async createGroup(data: CreateGroupDTO, userId: string): Promise<Group> {
    // 1. Créer le groupe
    const { data: newGroup, error: groupError } = await this.client
      .from('groups')
      .insert({
        name: data.name,
        sport_type: data.sport_type,
        description: data.description,
        created_by: userId,
        settings: data.settings || {
          visibility: 'private',
          require_approval: false,
          enable_achievements: true,
          enable_leaderboard: true,
        },
      })
      .select()
      .single();

    if (groupError || !newGroup) {
      throw new Error(groupError?.message || 'Failed to create group');
    }

    // 2. Ajouter l'utilisateur comme owner
    const { error: memberError } = await this.client
      .from('group_members')
      .insert({
        group_id: newGroup.id,
        user_id: userId,
        role: 'owner',
      });

    if (memberError) {
      // Rollback: supprimer le groupe créé
      await this.client.from('groups').delete().eq('id', newGroup.id);
      throw new Error(memberError.message);
    }

    return newGroup as Group;
  }

  async updateGroup(groupId: string, data: UpdateGroupDTO): Promise<Group> {
    const { data: updated, error } = await this.client
      .from('groups')
      .update({
        name: data.name,
        description: data.description,
        avatar_url: data.avatar_url,
        settings: data.settings,
        updated_at: new Date().toISOString(),
      })
      .eq('id', groupId)
      .select()
      .single();

    if (error || !updated) {
      throw new Error(error?.message || 'Failed to update group');
    }

    return updated as Group;
  }

  async deleteGroup(groupId: string): Promise<void> {
    const { error } = await this.client
      .from('groups')
      .delete()
      .eq('id', groupId);

    if (error) {
      throw new Error(error.message);
    }
  }

  // ============== GROUP MEMBERS ==============

  async getGroupMembers(groupId: string): Promise<GroupMember[]> {
    const { data, error } = await this.client
      .from('group_members')
      .select(`
        *,
        user:user_id (
          id,
          email,
          full_name,
          avatar_url
        )
      `)
      .eq('group_id', groupId);

    if (error) {
      throw new Error(error.message);
    }

    return data as unknown as GroupMember[];
  }

  async addGroupMember(
    groupId: string,
    userId: string,
    role: string = 'member'
  ): Promise<GroupMember> {
    const { data, error } = await this.client
      .from('group_members')
      .insert({
        group_id: groupId,
        user_id: userId,
        role,
        stats: {
          total_sessions: 0,
          attendance_rate: 0,
        },
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to add member');
    }

    return data as GroupMember;
  }

  async removeGroupMember(groupId: string, userId: string): Promise<void> {
    const { error } = await this.client
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId);

    if (error) {
      throw new Error(error.message);
    }
  }

  async updateMemberRole(
    groupId: string,
    userId: string,
    role: string
  ): Promise<GroupMember> {
    const { data, error } = await this.client
      .from('group_members')
      .update({ role })
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to update role');
    }

    return data as GroupMember;
  }

  // ============== SESSIONS ==============

  async getSessions(groupId: string): Promise<Session[]> {
    const { data, error } = await this.client
      .from('sessions')
      .select('*')
      .eq('group_id', groupId)
      .order('date', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return data as Session[];
  }

  async getSessionById(sessionId: string): Promise<Session | null> {
    const { data, error } = await this.client
      .from('sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(error.message);
    }

    return data as Session;
  }

  async createSession(data: CreateSessionDTO): Promise<Session> {
    const user = await this.getCurrentUser();
    if (!user) {
      throw new UnauthorizedError();
    }

    const { data: session, error } = await this.client
      .from('sessions')
      .insert({
        group_id: data.group_id,
        date: data.date,
        session_type: data.session_type,
        location: data.location,
        matches: data.matches,
        notes: data.notes,
        created_by: user.id,
      })
      .select()
      .single();

    if (error || !session) {
      throw new Error(error?.message || 'Failed to create session');
    }

    return session as Session;
  }

  async updateSession(
    sessionId: string,
    data: UpdateSessionDTO
  ): Promise<Session> {
    const { data: updated, error } = await this.client
      .from('sessions')
      .update({
        date: data.date,
        session_type: data.session_type,
        location: data.location,
        matches: data.matches,
        notes: data.notes,
      })
      .eq('id', sessionId)
      .select()
      .single();

    if (error || !updated) {
      throw new Error(error?.message || 'Failed to update session');
    }

    return updated as Session;
  }

  async deleteSession(sessionId: string): Promise<void> {
    const { error } = await this.client
      .from('sessions')
      .delete()
      .eq('id', sessionId);

    if (error) {
      throw new Error(error.message);
    }
  }

  // ============== SOLO LOGS ==============

  async getSoloLogs(groupId: string, userId?: string): Promise<SoloLog[]> {
    let query = this.client
      .from('solo_logs')
      .select('*')
      .eq('group_id', groupId)
      .order('date', { ascending: false });

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return data as SoloLog[];
  }

  async getSoloLogById(logId: string): Promise<SoloLog | null> {
    const { data, error } = await this.client
      .from('solo_logs')
      .select('*')
      .eq('id', logId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(error.message);
    }

    return data as SoloLog;
  }

  async createSoloLog(data: CreateSoloLogDTO, userId: string): Promise<SoloLog> {
    const { data: log, error } = await this.client
      .from('solo_logs')
      .insert({
        group_id: data.group_id,
        user_id: userId,
        date: data.date,
        data: data.data,
      })
      .select()
      .single();

    if (error || !log) {
      throw new Error(error?.message || 'Failed to create log');
    }

    return log as SoloLog;
  }

  async updateSoloLog(logId: string, data: UpdateSoloLogDTO): Promise<SoloLog> {
    const { data: updated, error } = await this.client
      .from('solo_logs')
      .update({
        date: data.date,
        data: data.data,
      })
      .eq('id', logId)
      .select()
      .single();

    if (error || !updated) {
      throw new Error(error?.message || 'Failed to update log');
    }

    return updated as SoloLog;
  }

  async deleteSoloLog(logId: string): Promise<void> {
    const { error } = await this.client
      .from('solo_logs')
      .delete()
      .eq('id', logId);

    if (error) {
      throw new Error(error.message);
    }
  }

  // ============== ACHIEVEMENTS ==============

  async getUserAchievements(
    userId: string,
    groupId?: string
  ): Promise<Achievement[]> {
    let query = this.client
      .from('achievements')
      .select('*')
      .eq('user_id', userId);

    if (groupId) {
      query = query.eq('group_id', groupId);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return data as Achievement[];
  }

  async unlockAchievement(
    userId: string,
    badgeId: string,
    groupId?: string
  ): Promise<Achievement> {
    const { data, error } = await this.client
      .from('achievements')
      .insert({
        user_id: userId,
        badge_id: badgeId,
        group_id: groupId,
        progress: {
          current: 100,
          target: 100,
          percentage: 100,
        },
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to unlock achievement');
    }

    return data as Achievement;
  }

  // ============== STATS ==============

  async getUserStats(userId: string, groupId?: string): Promise<any> {
    // TODO: Implémenter les statistiques
    // Peut utiliser une vue SQL ou calculer côté client
    return {
      total_sessions: 0,
      total_matches: 0,
      wins: 0,
      losses: 0,
      win_rate: 0,
    };
  }

  async getGroupStats(groupId: string): Promise<any> {
    // TODO: Implémenter les statistiques de groupe
    return {
      total_members: 0,
      total_sessions: 0,
      active_members: 0,
    };
  }
}

// ============== FACTORY ==============

/**
 * Factory pour créer l'adapter approprié selon la config
 */
export function createStorageAdapter(config: StorageConfig): IStorageAdapter {
  switch (config.provider) {
    case 'supabase':
      return new SupabaseStorageAdapter(config);
    
    // Futurs adapters
    // case 'postgres':
    //   return new PostgresStorageAdapter(config);
    // case 'local':
    //   return new LocalStorageAdapter(config);
    
    default:
      throw new Error(`Unknown storage provider: ${config.provider}`);
  }
}

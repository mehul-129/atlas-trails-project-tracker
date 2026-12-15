import {
  DEFAULT_EVENT_TYPES,
  type AuthSession,
  type ProjectRecord,
  type TeamMember,
} from '../types/operations';

const STORAGE_KEYS = {
  PROJECTS: 'atlas_trails_projects_v2',
  TEAM_MEMBERS: 'atlas_trails_team_v2',
  CUSTOM_EVENT_TYPES: 'atlas_trails_event_types_v3',
  SESSION: 'atlas_trails_session_v2',
} as const;

const LEGACY_KEYS = [
  'atlas_trails_projects_v1',
  'atlas_trails_event_types_v1',
  'atlas_trails_event_types_v2',
  'atlas_trails_session_v1',
  'atlas_trails_team_pins_v1',
];

/**
 * Modular persistence interface designed for clean localStorage operation today
 * and drop-in replacement with Firebase Firestore or Supabase sync later.
 */
export interface OperationsRepository {
  loadProjects(): ProjectRecord[];
  saveProjects(projects: ProjectRecord[]): void;
  clearAllProjects(): void;
  loadTeamMembers(): TeamMember[];
  saveTeamMembers(members: TeamMember[]): void;
  loadEventTypes(): string[];
  saveEventTypes(types: string[]): void;
  loadSession(): AuthSession | null;
  saveSession(session: AuthSession | null): void;
}

class LocalStorageOperationsRepository implements OperationsRepository {
  constructor() {
    try {
      for (const k of LEGACY_KEYS) {
        localStorage.removeItem(k);
      }
    } catch {
      // ignore storage errors
    }
  }

  loadProjects(): ProjectRecord[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PROJECTS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ProjectRecord[]) : [];
    } catch {
      return [];
    }
  }

  saveProjects(projects: ProjectRecord[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
    } catch (err) {
      console.error('Failed to persist projects to localStorage:', err);
    }
  }

  clearAllProjects(): void {
    this.saveProjects([]);
  }

  loadTeamMembers(): TeamMember[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TEAM_MEMBERS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as TeamMember[]) : [];
    } catch {
      return [];
    }
  }

  saveTeamMembers(members: TeamMember[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.TEAM_MEMBERS, JSON.stringify(members));
    } catch (err) {
      console.error('Failed to persist team members to localStorage:', err);
    }
  }

  loadEventTypes(): string[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_EVENT_TYPES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return [...DEFAULT_EVENT_TYPES];
  }

  saveEventTypes(types: string[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_EVENT_TYPES, JSON.stringify(types));
    } catch {
      // ignore
    }
  }

  loadSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
      if (!raw) return null;
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  }

  saveSession(session: AuthSession | null): void {
    try {
      if (!session) {
        localStorage.removeItem(STORAGE_KEYS.SESSION);
      } else {
        localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
      }
    } catch {
      // ignore
    }
  }
}

export const operationsRepo: OperationsRepository = new LocalStorageOperationsRepository();

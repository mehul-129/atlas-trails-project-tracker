import {
  DEFAULT_EVENT_TYPES,
  type ProjectRecord,
  type ProjectStage,
  type TeamMember,
} from '../types/operations.ts';
import { operationsRepo } from './storageAdapter.ts';

export interface WorkspaceResponse {
  projects: ProjectRecord[];
  teamMembers: TeamMember[];
  eventTypes: string[];
}

export async function fetchWorkspace(): Promise<WorkspaceResponse> {
  const projects = operationsRepo
    .loadProjects()
    .slice()
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  const teamMembers = operationsRepo.loadTeamMembers();
  const storedTypes = operationsRepo.loadEventTypes();
  const eventTypes = storedTypes.length > 0 ? storedTypes : [...DEFAULT_EVENT_TYPES];

  return {
    projects,
    teamMembers,
    eventTypes,
  };
}

export async function saveProjectApi(record: ProjectRecord): Promise<ProjectRecord> {
  const now = new Date().toISOString();
  const existing = operationsRepo.loadProjects();
  const prev = existing.find((p) => p.id === record.id);
  const saved: ProjectRecord = {
    ...record,
    createdAt: prev?.createdAt || record.createdAt || now,
    updatedAt: now,
  };

  const next = prev
    ? existing.map((p) => (p.id === saved.id ? saved : p))
    : [saved, ...existing];
  operationsRepo.saveProjects(next);
  return saved;
}

export async function bulkImportProjectsApi(records: ProjectRecord[]): Promise<ProjectRecord[]> {
  const now = new Date().toISOString();
  const existing = operationsRepo.loadProjects();
  const byId = new Map(existing.map((p) => [p.id, p]));
  const savedList: ProjectRecord[] = [];

  for (const rec of records) {
    const prev = byId.get(rec.id);
    const saved: ProjectRecord = {
      ...rec,
      createdAt: prev?.createdAt || rec.createdAt || now,
      updatedAt: now,
    };
    byId.set(saved.id, saved);
    savedList.push(saved);
  }

  operationsRepo.saveProjects(Array.from(byId.values()));
  return savedList;
}

export async function updateProjectStageApi(
  projectCode: string,
  stage: ProjectStage,
): Promise<ProjectRecord> {
  const now = new Date().toISOString();
  const existing = operationsRepo.loadProjects();
  const target = existing.find((p) => p.id === projectCode);
  if (!target) {
    throw new Error('Project not found.');
  }
  const updated: ProjectRecord = {
    ...target,
    stage,
    updatedAt: now,
  };
  operationsRepo.saveProjects(existing.map((p) => (p.id === projectCode ? updated : p)));
  return updated;
}

export async function deleteProjectApi(projectCode: string): Promise<void> {
  const existing = operationsRepo.loadProjects();
  operationsRepo.saveProjects(existing.filter((p) => p.id !== projectCode));
}

export async function clearAllProjectsApi(): Promise<void> {
  operationsRepo.clearAllProjects();
}

export async function addTeamMemberApi(member: TeamMember): Promise<TeamMember> {
  const existing = operationsRepo.loadTeamMembers();
  const next = [...existing.filter((m) => m.id !== member.id), member];
  operationsRepo.saveTeamMembers(next);
  return member;
}

export async function removeTeamMemberApi(memberId: string): Promise<void> {
  const existingMembers = operationsRepo.loadTeamMembers();
  operationsRepo.saveTeamMembers(existingMembers.filter((m) => m.id !== memberId));

  const existingProjects = operationsRepo.loadProjects();
  const now = new Date().toISOString();
  const updatedProjects = existingProjects.map((p) => {
    if (!p.assignedMembers.includes(memberId) && p.leadOwner !== memberId) {
      return p;
    }
    const nextAssigned = p.assignedMembers.filter((id) => id !== memberId);
    const nextLead = p.leadOwner === memberId ? nextAssigned[0] ?? '' : p.leadOwner;
    return {
      ...p,
      assignedMembers: nextAssigned,
      leadOwner: nextLead,
      updatedAt: now,
    };
  });
  operationsRepo.saveProjects(updatedProjects);
}

export async function saveEventTypesApi(eventTypes: string[]): Promise<string[]> {
  const cleaned = eventTypes.map((t) => String(t).trim()).filter(Boolean);
  operationsRepo.saveEventTypes(cleaned);
  return cleaned;
}

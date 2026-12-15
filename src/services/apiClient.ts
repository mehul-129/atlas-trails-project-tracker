import { authFetch } from '../lib/firebase.ts';
import type { ProjectRecord, ProjectStage, TeamMember } from '../types/operations.ts';

export interface WorkspaceResponse {
  user: {
    uid: string;
    email: string;
    displayName: string;
  };
  projects: ProjectRecord[];
  teamMembers: TeamMember[];
  eventTypes: string[];
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchWorkspace(): Promise<WorkspaceResponse> {
  const res = await authFetch('/api/workspace');
  return parseJsonOrThrow<WorkspaceResponse>(res);
}

export async function saveProjectApi(record: ProjectRecord): Promise<ProjectRecord> {
  const res = await authFetch('/api/projects', {
    method: 'POST',
    body: JSON.stringify(record),
  });
  const data = await parseJsonOrThrow<{ project: ProjectRecord }>(res);
  return data.project;
}

export async function bulkImportProjectsApi(records: ProjectRecord[]): Promise<ProjectRecord[]> {
  const res = await authFetch('/api/projects/bulk', {
    method: 'POST',
    body: JSON.stringify({ projects: records }),
  });
  const data = await parseJsonOrThrow<{ projects: ProjectRecord[] }>(res);
  return data.projects;
}

export async function updateProjectStageApi(
  projectCode: string,
  stage: ProjectStage,
): Promise<ProjectRecord> {
  const res = await authFetch(`/api/projects/${encodeURIComponent(projectCode)}/stage`, {
    method: 'PATCH',
    body: JSON.stringify({ stage }),
  });
  const data = await parseJsonOrThrow<{ project: ProjectRecord }>(res);
  return data.project;
}

export async function deleteProjectApi(projectCode: string): Promise<void> {
  const res = await authFetch(`/api/projects/${encodeURIComponent(projectCode)}`, {
    method: 'DELETE',
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function clearAllProjectsApi(): Promise<void> {
  const res = await authFetch('/api/projects', {
    method: 'DELETE',
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function addTeamMemberApi(member: TeamMember): Promise<TeamMember> {
  const res = await authFetch('/api/team', {
    method: 'POST',
    body: JSON.stringify(member),
  });
  const data = await parseJsonOrThrow<{ member: TeamMember }>(res);
  return data.member;
}

export async function removeTeamMemberApi(memberId: string): Promise<void> {
  const res = await authFetch(`/api/team/${encodeURIComponent(memberId)}`, {
    method: 'DELETE',
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function saveEventTypesApi(eventTypes: string[]): Promise<string[]> {
  const res = await authFetch('/api/event-types', {
    method: 'PUT',
    body: JSON.stringify({ eventTypes }),
  });
  const data = await parseJsonOrThrow<{ eventTypes: string[] }>(res);
  return data.eventTypes;
}

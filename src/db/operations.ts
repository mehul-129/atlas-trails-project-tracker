import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { projects, teamMembers, users, workspaceSettings } from './schema.ts';
import {
  DEFAULT_EVENT_TYPES,
  type ProjectRecord,
  type ProjectStage,
  type TeamMember,
} from '../types/operations.ts';

function dbError(label: string, error: unknown): never {
  console.error(`${label}:`, error);
  throw new Error('Database query failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName },
      })
      .returning();
    return result[0];
  } catch (error) {
    dbError('Database user upsert failed', error);
  }
}

function rowToProject(row: typeof projects.$inferSelect): ProjectRecord {
  return {
    id: row.projectCode,
    name: row.name,
    clientName: row.clientName,
    companyName: row.companyName,
    clientPhone: row.clientPhone,
    clientEmail: row.clientEmail,
    eventType: row.eventType,
    city: row.city,
    venue: row.venue,
    travelNotes: row.travelNotes,
    startDate: row.startDate,
    endDate: row.endDate,
    stage: row.stage as ProjectStage,
    milestones: Array.isArray(row.milestones) ? row.milestones : [],
    assignedMembers: Array.isArray(row.assignedMembers) ? row.assignedMembers : [],
    leadOwner: row.leadOwner,
    totalAmount: Number(row.totalAmount) || 0,
    advanceReceived: Number(row.advanceReceived) || 0,
    estimatedCost: Number(row.estimatedCost) || 0,
    actualCost: Number(row.actualCost) || 0,
    paymentDueDate: row.paymentDueDate || '',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function loadWorkspaceSnapshot(userId: number): Promise<{
  projects: ProjectRecord[];
  teamMembers: TeamMember[];
  eventTypes: string[];
}> {
  try {
    const [projectRows, memberRows, settingsRows] = await Promise.all([
      db
        .select()
        .from(projects)
        .where(eq(projects.userId, userId))
        .orderBy(desc(projects.updatedAt)),
      db.select().from(teamMembers).where(eq(teamMembers.userId, userId)),
      db.select().from(workspaceSettings).where(eq(workspaceSettings.userId, userId)),
    ]);

    const mappedProjects = projectRows.map(rowToProject);
    const mappedMembers: TeamMember[] = memberRows.map((m) => ({
      id: m.id,
      name: m.name,
      fullName: m.fullName,
      role: m.role,
      initials: m.initials,
      email: m.email,
      pin: '',
      badgeColor: m.badgeColor,
    }));

    const eventTypes =
      settingsRows[0]?.customEventTypes && settingsRows[0].customEventTypes.length > 0
        ? settingsRows[0].customEventTypes
        : [...DEFAULT_EVENT_TYPES];

    return {
      projects: mappedProjects,
      teamMembers: mappedMembers,
      eventTypes,
    };
  } catch (error) {
    dbError('Failed to load workspace snapshot', error);
  }
}

export async function upsertProjectForUser(
  userId: number,
  record: ProjectRecord,
): Promise<ProjectRecord> {
  try {
    const now = new Date();
    const result = await db
      .insert(projects)
      .values({
        userId,
        projectCode: record.id,
        name: record.name,
        clientName: record.clientName,
        companyName: record.companyName || '',
        clientPhone: record.clientPhone || '',
        clientEmail: record.clientEmail || '',
        eventType: record.eventType || 'Corporate Events',
        city: record.city || '',
        venue: record.venue || '',
        travelNotes: record.travelNotes || '',
        startDate: record.startDate || '',
        endDate: record.endDate || '',
        stage: record.stage || 'Upcoming',
        milestones: record.milestones ?? [],
        assignedMembers: record.assignedMembers ?? [],
        leadOwner: record.leadOwner || '',
        totalAmount: Number(record.totalAmount) || 0,
        advanceReceived: Number(record.advanceReceived) || 0,
        estimatedCost: Number(record.estimatedCost) || 0,
        actualCost: Number(record.actualCost) || 0,
        paymentDueDate: record.paymentDueDate || '',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [projects.userId, projects.projectCode],
        set: {
          name: record.name,
          clientName: record.clientName,
          companyName: record.companyName || '',
          clientPhone: record.clientPhone || '',
          clientEmail: record.clientEmail || '',
          eventType: record.eventType || 'Corporate Events',
          city: record.city || '',
          venue: record.venue || '',
          travelNotes: record.travelNotes || '',
          startDate: record.startDate || '',
          endDate: record.endDate || '',
          stage: record.stage || 'Upcoming',
          milestones: record.milestones ?? [],
          assignedMembers: record.assignedMembers ?? [],
          leadOwner: record.leadOwner || '',
          totalAmount: Number(record.totalAmount) || 0,
          advanceReceived: Number(record.advanceReceived) || 0,
          estimatedCost: Number(record.estimatedCost) || 0,
          actualCost: Number(record.actualCost) || 0,
          paymentDueDate: record.paymentDueDate || '',
          updatedAt: now,
        },
      })
      .returning();

    return rowToProject(result[0]);
  } catch (error) {
    dbError('Failed to save project', error);
  }
}

export async function bulkUpsertProjectsForUser(
  userId: number,
  records: ProjectRecord[],
): Promise<ProjectRecord[]> {
  try {
    const saved: ProjectRecord[] = [];
    for (const rec of records) {
      saved.push(await upsertProjectForUser(userId, rec));
    }
    return saved;
  } catch (error) {
    dbError('Failed to bulk import projects', error);
  }
}

export async function updateProjectStageForUser(
  userId: number,
  projectCode: string,
  stage: ProjectStage,
): Promise<ProjectRecord | null> {
  try {
    const result = await db
      .update(projects)
      .set({ stage, updatedAt: new Date() })
      .where(and(eq(projects.userId, userId), eq(projects.projectCode, projectCode)))
      .returning();
    return result[0] ? rowToProject(result[0]) : null;
  } catch (error) {
    dbError('Failed to update project stage', error);
  }
}

export async function deleteProjectForUser(
  userId: number,
  projectCode: string,
): Promise<boolean> {
  try {
    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.userId, userId), eq(projects.projectCode, projectCode)))
      .returning({ recordId: projects.recordId });
    return deleted.length > 0;
  } catch (error) {
    dbError('Failed to delete project', error);
  }
}

export async function clearProjectsForUser(userId: number): Promise<void> {
  try {
    await db.delete(projects).where(eq(projects.userId, userId));
  } catch (error) {
    dbError('Failed to clear projects', error);
  }
}

export async function createTeamMemberForUser(
  userId: number,
  member: TeamMember,
): Promise<TeamMember> {
  try {
    const result = await db
      .insert(teamMembers)
      .values({
        id: member.id,
        userId,
        name: member.name,
        fullName: member.fullName,
        role: member.role,
        initials: member.initials,
        email: member.email || '',
        badgeColor: member.badgeColor,
      })
      .returning();
    const row = result[0];
    return {
      id: row.id,
      name: row.name,
      fullName: row.fullName,
      role: row.role,
      initials: row.initials,
      email: row.email,
      pin: '',
      badgeColor: row.badgeColor,
    };
  } catch (error) {
    dbError('Failed to add team member', error);
  }
}

export async function deleteTeamMemberForUser(
  userId: number,
  memberId: string,
): Promise<void> {
  try {
    await db
      .delete(teamMembers)
      .where(and(eq(teamMembers.userId, userId), eq(teamMembers.id, memberId)));

    // Clean references in user's projects
    const userProjects = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId));
    for (const p of userProjects) {
      const assigned = Array.isArray(p.assignedMembers) ? p.assignedMembers : [];
      if (assigned.includes(memberId) || p.leadOwner === memberId) {
        const nextAssigned = assigned.filter((id) => id !== memberId);
        const nextLead = p.leadOwner === memberId ? nextAssigned[0] ?? '' : p.leadOwner;
        await db
          .update(projects)
          .set({
            assignedMembers: nextAssigned,
            leadOwner: nextLead,
            updatedAt: new Date(),
          })
          .where(eq(projects.recordId, p.recordId));
      }
    }
  } catch (error) {
    dbError('Failed to remove team member', error);
  }
}

export async function saveEventTypesForUser(
  userId: number,
  types: string[],
): Promise<string[]> {
  try {
    const result = await db
      .insert(workspaceSettings)
      .values({
        userId,
        customEventTypes: types,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: workspaceSettings.userId,
        set: {
          customEventTypes: types,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0].customEventTypes;
  } catch (error) {
    dbError('Failed to save event types', error);
  }
}

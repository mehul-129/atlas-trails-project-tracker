import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  DEFAULT_EVENT_TYPES,
  type MilestoneItem,
  type ProjectRecord,
  type ProjectStage,
  type TeamMember,
} from '../types/operations.ts';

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

function requireUid(): { uid: string; email: string; displayName: string } {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || '',
  };
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
  if (cleaned) return cleaned;
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function nonNegativeNumber(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

function docToProject(data: Record<string, unknown>, fallbackId: string): ProjectRecord {
  const rawMilestones = Array.isArray(data.milestones) ? data.milestones : [];
  const milestones: MilestoneItem[] = rawMilestones.slice(0, 30).map((m, idx) => {
    const item = typeof m === 'object' && m !== null ? (m as Record<string, unknown>) : {};
    return {
      id: clampString(item.id, 64) || `ms-${idx + 1}`,
      label: clampString(item.label, 120) || 'Milestone',
      completed: Boolean(item.completed),
    };
  });

  const assignedMembers = Array.isArray(data.assignedMembers)
    ? data.assignedMembers.map((id) => String(id)).filter(Boolean).slice(0, 25)
    : [];

  return {
    id: String(data.id || fallbackId),
    name: String(data.name || ''),
    clientName: String(data.clientName || ''),
    companyName: String(data.companyName || ''),
    clientPhone: String(data.clientPhone || ''),
    clientEmail: String(data.clientEmail || ''),
    eventType: String(data.eventType || 'Corporate Events'),
    city: String(data.city || ''),
    venue: String(data.venue || ''),
    travelNotes: String(data.travelNotes || ''),
    startDate: String(data.startDate || ''),
    endDate: String(data.endDate || ''),
    stage: (['Upcoming', 'Ongoing', 'Completed', 'On Hold'].includes(String(data.stage))
      ? data.stage
      : 'Upcoming') as ProjectStage,
    milestones,
    assignedMembers,
    leadOwner: String(data.leadOwner || ''),
    totalAmount: nonNegativeNumber(data.totalAmount),
    advanceReceived: nonNegativeNumber(data.advanceReceived),
    estimatedCost: nonNegativeNumber(data.estimatedCost),
    actualCost: nonNegativeNumber(data.actualCost),
    paymentDueDate: String(data.paymentDueDate || ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

function buildProjectFields(uid: string, record: ProjectRecord, safeId: string) {
  const milestones = (record.milestones ?? []).slice(0, 30).map((m, idx) => ({
    id: clampString(m.id, 64) || `ms-${idx + 1}`,
    label: clampString(m.label, 120) || 'Milestone',
    completed: Boolean(m.completed),
  }));
  const assignedMembers = (record.assignedMembers ?? [])
    .map((id) => clampString(id, 128))
    .filter(Boolean)
    .slice(0, 25);

  return {
    id: safeId,
    userId: uid,
    name: clampString(record.name, 200) || 'Untitled Project',
    clientName: clampString(record.clientName, 160),
    companyName: clampString(record.companyName, 160),
    clientPhone: clampString(record.clientPhone, 40),
    clientEmail: clampString(record.clientEmail, 254),
    eventType: clampString(record.eventType, 80) || 'Corporate Events',
    city: clampString(record.city, 120),
    venue: clampString(record.venue, 200),
    travelNotes: clampString(record.travelNotes, 2000),
    startDate: clampString(record.startDate, 20),
    endDate: clampString(record.endDate, 20),
    stage: (['Upcoming', 'Ongoing', 'Completed', 'On Hold'].includes(record.stage)
      ? record.stage
      : 'Upcoming') as ProjectStage,
    milestones,
    assignedMembers,
    leadOwner: clampString(record.leadOwner, 128),
    totalAmount: nonNegativeNumber(record.totalAmount),
    advanceReceived: nonNegativeNumber(record.advanceReceived),
    estimatedCost: nonNegativeNumber(record.estimatedCost),
    actualCost: nonNegativeNumber(record.actualCost),
    paymentDueDate: clampString(record.paymentDueDate, 20),
  };
}

async function ensureUserProfile(uid: string, email: string, displayName: string): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        email: clampString(email, 254),
        displayName: clampString(displayName, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      const nextEmail = clampString(email, 254);
      const nextName = clampString(displayName, 120);
      if (existing.email !== nextEmail || existing.displayName !== nextName) {
        await updateDoc(userRef, {
          email: nextEmail,
          displayName: nextName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function fetchWorkspace(): Promise<WorkspaceResponse> {
  const { uid, email, displayName } = requireUid();
  await ensureUserProfile(uid, email, displayName);

  const projectsPath = `users/${uid}/projects`;
  const teamPath = `users/${uid}/teamMembers`;
  const prefsPath = `users/${uid}/settings/preferences`;

  let projectSnap;
  try {
    const pq = query(
      collection(db, 'users', uid, 'projects'),
      where('userId', '==', uid),
      limit(500),
    );
    projectSnap = await getDocs(pq);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, projectsPath);
  }

  let teamSnap;
  try {
    const tq = query(
      collection(db, 'users', uid, 'teamMembers'),
      where('userId', '==', uid),
      limit(100),
    );
    teamSnap = await getDocs(tq);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, teamPath);
  }

  let prefsSnap;
  try {
    prefsSnap = await getDoc(doc(db, 'users', uid, 'settings', 'preferences'));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, prefsPath);
  }

  const projects = projectSnap.docs
    .map((d) => docToProject(d.data() as Record<string, unknown>, d.id))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const teamMembers: TeamMember[] = teamSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: String(data.id || d.id),
      name: String(data.name || ''),
      fullName: String(data.fullName || ''),
      role: String(data.role || ''),
      initials: String(data.initials || 'TM'),
      email: String(data.email || ''),
      pin: '',
      badgeColor: String(data.badgeColor || '#C45D28'),
    };
  });

  const prefsData = prefsSnap.exists() ? (prefsSnap.data() as Record<string, unknown>) : null;
  const rawTypes = prefsData && Array.isArray(prefsData.customEventTypes)
    ? prefsData.customEventTypes.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const eventTypes = rawTypes.length > 0 ? rawTypes : [...DEFAULT_EVENT_TYPES];

  return {
    user: { uid, email, displayName },
    projects,
    teamMembers,
    eventTypes,
  };
}

export async function saveProjectApi(record: ProjectRecord): Promise<ProjectRecord> {
  const { uid } = requireUid();
  const safeId = sanitizeId(record.id, 'AT-PRJ');
  const projectPath = `users/${uid}/projects/${safeId}`;
  const projectRef = doc(db, 'users', uid, 'projects', safeId);
  const fields = buildProjectFields(uid, record, safeId);

  try {
    const existingSnap = await getDoc(projectRef);
    if (!existingSnap.exists()) {
      await setDoc(projectRef, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { id: _omitId, userId: _omitUser, ...updatable } = fields;
      await updateDoc(projectRef, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(projectRef);
    if (fresh.exists()) {
      return docToProject(fresh.data() as Record<string, unknown>, safeId);
    }
    const now = new Date().toISOString();
    return {
      ...record,
      ...fields,
      createdAt: record.createdAt || now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, projectPath);
  }
}

export async function bulkImportProjectsApi(records: ProjectRecord[]): Promise<ProjectRecord[]> {
  const saved: ProjectRecord[] = [];
  for (const rec of records) {
    saved.push(await saveProjectApi(rec));
  }
  return saved;
}

export async function updateProjectStageApi(
  projectCode: string,
  stage: ProjectStage,
): Promise<ProjectRecord> {
  const { uid } = requireUid();
  const safeId = sanitizeId(projectCode, 'AT-PRJ');
  const projectPath = `users/${uid}/projects/${safeId}`;
  const projectRef = doc(db, 'users', uid, 'projects', safeId);

  try {
    await updateDoc(projectRef, {
      stage,
      updatedAt: serverTimestamp(),
    });
    const fresh = await getDoc(projectRef);
    if (!fresh.exists()) {
      throw new Error('Project not found.');
    }
    return docToProject(fresh.data() as Record<string, unknown>, safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, projectPath);
  }
}

export async function deleteProjectApi(projectCode: string): Promise<void> {
  const { uid } = requireUid();
  const safeId = sanitizeId(projectCode, 'AT-PRJ');
  const projectPath = `users/${uid}/projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, projectPath);
  }
}

export async function clearAllProjectsApi(): Promise<void> {
  const { uid } = requireUid();
  const projectsPath = `users/${uid}/projects`;
  try {
    const pq = query(
      collection(db, 'users', uid, 'projects'),
      where('userId', '==', uid),
      limit(500),
    );
    const snap = await getDocs(pq);
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      for (const d of snap.docs.slice(i, i + 400)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, projectsPath);
  }
}

export async function addTeamMemberApi(member: TeamMember): Promise<TeamMember> {
  const { uid } = requireUid();
  const safeId = sanitizeId(member.id || member.name, 'member');
  const memberPath = `users/${uid}/teamMembers/${safeId}`;
  const memberRef = doc(db, 'users', uid, 'teamMembers', safeId);

  const payload = {
    id: safeId,
    userId: uid,
    name: clampString(member.name, 80) || 'Member',
    fullName: clampString(member.fullName, 120) || clampString(member.name, 80) || 'Member',
    role: clampString(member.role, 100),
    initials: clampString(member.initials, 8) || 'TM',
    email: clampString(member.email, 254),
    badgeColor: clampString(member.badgeColor, 20) || '#C45D28',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(memberRef, payload);
    return {
      id: payload.id,
      name: payload.name,
      fullName: payload.fullName,
      role: payload.role,
      initials: payload.initials,
      email: payload.email,
      pin: '',
      badgeColor: payload.badgeColor,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, memberPath);
  }
}

export async function removeTeamMemberApi(memberId: string): Promise<void> {
  const { uid } = requireUid();
  const safeId = sanitizeId(memberId, 'member');
  const memberPath = `users/${uid}/teamMembers/${safeId}`;

  try {
    await deleteDoc(doc(db, 'users', uid, 'teamMembers', safeId));

    const pq = query(
      collection(db, 'users', uid, 'projects'),
      where('userId', '==', uid),
      limit(500),
    );
    const projectSnap = await getDocs(pq);
    for (const d of projectSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      const assigned = Array.isArray(data.assignedMembers)
        ? data.assignedMembers.map((id) => String(id))
        : [];
      const lead = String(data.leadOwner || '');
      if (assigned.includes(safeId) || lead === safeId) {
        const nextAssigned = assigned.filter((id) => id !== safeId);
        const nextLead = lead === safeId ? nextAssigned[0] ?? '' : lead;
        await updateDoc(d.ref, {
          assignedMembers: nextAssigned,
          leadOwner: nextLead,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, memberPath);
  }
}

export async function saveEventTypesApi(eventTypes: string[]): Promise<string[]> {
  const { uid } = requireUid();
  const cleaned = eventTypes
    .map((t) => clampString(t, 80))
    .filter(Boolean)
    .slice(0, 40);
  const prefsPath = `users/${uid}/settings/preferences`;
  const prefsRef = doc(db, 'users', uid, 'settings', 'preferences');

  try {
    const snap = await getDoc(prefsRef);
    if (!snap.exists()) {
      await setDoc(prefsRef, {
        userId: uid,
        customEventTypes: cleaned,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(prefsRef, {
        customEventTypes: cleaned,
        updatedAt: serverTimestamp(),
      });
    }
    return cleaned;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, prefsPath);
  }
}

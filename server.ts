import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bulkUpsertProjectsForUser,
  clearProjectsForUser,
  createTeamMemberForUser,
  deleteProjectForUser,
  deleteTeamMemberForUser,
  getOrCreateUser,
  loadWorkspaceSnapshot,
  saveEventTypesForUser,
  updateProjectStageForUser,
  upsertProjectForUser,
} from './src/db/operations.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import type { ProjectRecord, ProjectStage, TeamMember } from './src/types/operations.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

const app = express();
app.use(express.json({ limit: '5mb' }));

// Helper to resolve authenticated DB user
async function resolveDbUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const name = typeof req.user!.name === 'string' ? req.user!.name : '';
  return getOrCreateUser(uid, email, name);
}

// --- Protected Cloud SQL Workspace API Routes ---

app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    const snapshot = await loadWorkspaceSnapshot(dbUser.id);
    res.json({
      user: {
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
      },
      ...snapshot,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load workspace';
    res.status(500).json({ error: message });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const record = req.body as ProjectRecord;
    if (!record || typeof record.id !== 'string' || typeof record.name !== 'string' || !record.name.trim()) {
      res.status(400).json({ error: 'Invalid project payload: id and name are required.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const saved = await upsertProjectForUser(dbUser.id, record);
    res.json({ project: saved });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save project';
    res.status(500).json({ error: message });
  }
});

app.post('/api/projects/bulk', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = req.body?.projects;
    if (!Array.isArray(items)) {
      res.status(400).json({ error: 'Invalid payload: projects array is required.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const saved = await bulkUpsertProjectsForUser(dbUser.id, items as ProjectRecord[]);
    res.json({ projects: saved });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to import projects';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/projects/:projectCode/stage', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectCode = String(req.params['projectCode'] ?? '');
    const stage = req.body?.stage as ProjectStage;
    if (!['Upcoming', 'Ongoing', 'Completed', 'On Hold'].includes(stage)) {
      res.status(400).json({ error: 'Invalid project stage.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const updated = await updateProjectStageForUser(dbUser.id, projectCode, stage);
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update stage';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/projects/:projectCode', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectCode = String(req.params['projectCode'] ?? '');
    const dbUser = await resolveDbUser(req);
    await deleteProjectForUser(dbUser.id, projectCode);
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete project';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    await clearProjectsForUser(dbUser.id);
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to clear projects';
    res.status(500).json({ error: message });
  }
});

app.post('/api/team', requireAuth, async (req: AuthRequest, res) => {
  try {
    const member = req.body as TeamMember;
    if (!member || typeof member.id !== 'string' || typeof member.fullName !== 'string' || !member.fullName.trim()) {
      res.status(400).json({ error: 'Invalid team member payload.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const created = await createTeamMemberForUser(dbUser.id, member);
    res.json({ member: created });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to add team member';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/team/:memberId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const memberId = String(req.params['memberId'] ?? '');
    const dbUser = await resolveDbUser(req);
    await deleteTeamMemberForUser(dbUser.id, memberId);
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to remove team member';
    res.status(500).json({ error: message });
  }
});

app.put('/api/event-types', requireAuth, async (req: AuthRequest, res) => {
  try {
    const types = req.body?.eventTypes;
    if (!Array.isArray(types)) {
      res.status(400).json({ error: 'Invalid payload: eventTypes array is required.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const saved = await saveEventTypesForUser(
      dbUser.id,
      types.map((t) => String(t).trim()).filter(Boolean),
    );
    res.json({ eventTypes: saved });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save event types';
    res.status(500).json({ error: message });
  }
});

// --- Build & Static / Vite Middleware Setup ---

const httpServer = http.createServer(app);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Atlas Trails server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

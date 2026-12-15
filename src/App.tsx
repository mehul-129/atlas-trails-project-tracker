/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FolderKanban,
  LayoutGrid,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  TableProperties,
  X,
} from 'lucide-react';
import { AlertsStrip } from './components/AlertsStrip';
import { BrandMark } from './components/BrandMark';
import { BusinessEvaluation } from './components/BusinessEvaluation';
import { ExcelImportModal } from './components/ExcelImportModal';
import { KanbanBoard } from './components/KanbanBoard';
import { LoginScreen } from './components/LoginScreen';
import { ProjectDrawer } from './components/ProjectDrawer';
import { ProjectTable } from './components/ProjectTable';
import { TeamSettingsModal } from './components/TeamSettingsModal';
import { auth, logOut } from './lib/firebase';
import {
  addTeamMemberApi,
  bulkImportProjectsApi,
  clearAllProjectsApi,
  deleteProjectApi,
  fetchWorkspace,
  removeTeamMemberApi,
  saveEventTypesApi,
  saveProjectApi,
  updateProjectStageApi,
} from './services/apiClient';
import {
  DEFAULT_EVENT_TYPES,
  type ActiveView,
  type PaymentStatus,
  type PipelineDisplayMode,
  type ProjectRecord,
  type ProjectStage,
  type TeamMember,
  type TeamMemberId,
} from './types/operations';
import {
  downloadBlankExcelTemplate,
  exportBusinessReportToExcel,
} from './utils/excelService';
import {
  computeProjectMetrics,
  generateNextProjectId,
  getInitials,
} from './utils/formatters';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [eventTypes, setEventTypes] = useState<string[]>([...DEFAULT_EVENT_TYPES]);

  // Navigation & UI state
  const [activeView, setActiveView] = useState<ActiveView>('pipeline');
  const [displayMode, setDisplayMode] = useState<PipelineDisplayMode>('kanban');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Pipeline Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<'ALL' | TeamMemberId>('ALL');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | PaymentStatus>('ALL');

  // Drawers & Modals
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRecord | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProjects([]);
        setTeamMembers([]);
        setEventTypes([...DEFAULT_EVENT_TYPES]);
        setWorkspaceError('');
        return;
      }

      setWorkspaceLoading(true);
      setWorkspaceError('');
      try {
        const data = await fetchWorkspace();
        setProjects(data.projects);
        setTeamMembers(data.teamMembers);
        setEventTypes(data.eventTypes);
      } catch (err) {
        const raw = err instanceof Error ? err.message : 'Unable to load workspace from Firebase.';
        try {
          const parsed = JSON.parse(raw) as { error?: string };
          setWorkspaceError(parsed?.error || raw);
        } catch {
          setWorkspaceError(raw);
        }
      } finally {
        setWorkspaceLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const handleLogout = async () => {
    await logOut();
  };

  const handleOpenCreate = () => {
    setEditingProject(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (project: ProjectRecord) => {
    setEditingProject(project);
    setDrawerOpen(true);
  };

  const handleSaveProject = async (record: ProjectRecord, isNew: boolean) => {
    try {
      const saved = await saveProjectApi(record);
      if (isNew) {
        setProjects((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
        showToast(`Created ${saved.id} — ${saved.name}`);
      } else {
        setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        showToast(`Updated ${saved.id} — ${saved.name}`);
      }
      setDrawerOpen(false);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to save project.');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await deleteProjectApi(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setDrawerOpen(false);
      showToast(`Deleted project ${projectId}`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to delete project.');
    }
  };

  const handleChangeStage = async (projectId: string, newStage: ProjectStage) => {
    const previous = projects;
    const now = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, stage: newStage, updatedAt: now } : p)),
    );
    try {
      const updated = await updateProjectStageApi(projectId, newStage);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      showToast(`Moved ${projectId} to ${newStage}`);
    } catch (err) {
      setProjects(previous);
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to update project stage.');
    }
  };

  const handleAddCustomEventType = async (newType: string) => {
    if (!eventTypes.includes(newType)) {
      const updated = [...eventTypes, newType];
      setEventTypes(updated);
      try {
        await saveEventTypesApi(updated);
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : 'Failed to save event type.');
      }
    }
  };

  const handleImportProjects = async (
    imported: ProjectRecord[],
    mode: 'append' | 'merge',
  ) => {
    try {
      let toUpload = imported;
      if (mode === 'append') {
        const existingIds = new Set(projects.map((p) => p.id));
        const pool = [...projects];
        toUpload = imported.map((item) => {
          if (!existingIds.has(item.id)) {
            pool.push(item);
            return item;
          }
          const newId = generateNextProjectId(pool);
          const adjusted = { ...item, id: newId };
          pool.push(adjusted);
          return adjusted;
        });
      }

      const savedRows = await bulkImportProjectsApi(toUpload);
      const byId = new Map(projects.map((p) => [p.id, p]));
      for (const s of savedRows) {
        byId.set(s.id, s);
      }
      setProjects(Array.from(byId.values()));
      showToast(`Imported ${savedRows.length} projects to Firebase.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to import projects.');
    }
  };

  const handleAddTeamMember = async (member: TeamMember) => {
    const created = await addTeamMemberApi(member);
    setTeamMembers((prev) => [...prev, created]);
    showToast(`Added ${created.fullName} to team directory.`);
  };

  const handleRemoveTeamMember = async (memberId: string) => {
    await removeTeamMemberApi(memberId);
    setTeamMembers((prev) => prev.filter((m) => m.id !== memberId));
    setProjects((prev) =>
      prev.map((p) => {
        const nextAssigned = p.assignedMembers.filter((id) => id !== memberId);
        const nextLead = p.leadOwner === memberId ? nextAssigned[0] ?? '' : p.leadOwner;
        return { ...p, assignedMembers: nextAssigned, leadOwner: nextLead };
      }),
    );
    if (memberFilter === memberId) {
      setMemberFilter('ALL');
    }
    showToast('Removed team member.');
  };

  const handleClearAllProjects = async () => {
    try {
      await clearAllProjectsApi();
      setProjects([]);
      showToast('All projects cleared from Firebase.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to clear projects.');
    }
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (q) {
        const hay = `${p.id} ${p.name} ${p.clientName} ${p.companyName} ${p.city} ${p.venue}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (memberFilter !== 'ALL') {
        if (!p.assignedMembers.includes(memberFilter) && p.leadOwner !== memberFilter) {
          return false;
        }
      }
      if (eventTypeFilter !== 'ALL' && p.eventType !== eventTypeFilter) {
        return false;
      }
      if (paymentFilter !== 'ALL') {
        const m = computeProjectMetrics(p);
        if (m.paymentStatus !== paymentFilter) return false;
      }
      return true;
    });
  }, [projects, searchQuery, memberFilter, eventTypeFilter, paymentFilter]);

  const nextProjectId = useMemo(() => generateNextProjectId(projects), [projects]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5ECE0] flex items-center justify-center text-sm text-[#6C5A4E]">
        Loading Atlas Trails...
      </div>
    );
  }

  if (!authUser) {
    return <LoginScreen />;
  }

  const userDisplay = authUser.displayName || authUser.email || 'Workspace User';
  const userInitials = getInitials(userDisplay);

  const SidebarContent = () => (
    <div className="h-full flex flex-col justify-between bg-[#FFFDF9] border-r border-[#E4D5C3]">
      <div>
        <div className="px-6 py-5 border-b border-[#E4D5C3]/80 flex items-center justify-between">
          <BrandMark size="md" />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-[#6C5A4E] hover:bg-[#F5ECE0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-4 space-y-1.5" aria-label="Primary workspace navigation">
          <button
            type="button"
            onClick={() => {
              setActiveView('pipeline');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeView === 'pipeline'
                ? 'bg-[#C45D28] text-[#FFFDF9]'
                : 'text-[#2A1F1A] hover:bg-[#F5ECE0]'
            }`}
          >
            <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Projects Pipeline</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveView('evaluation');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeView === 'evaluation'
                ? 'bg-[#C45D28] text-[#FFFDF9]'
                : 'text-[#2A1F1A] hover:bg-[#F5ECE0]'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Business Evaluation</span>
          </button>
        </nav>

        <div className="px-4 pt-4 mt-2 border-t border-[#E4D5C3]/70 space-y-1.5">
          <div className="px-3.5 pb-1 text-[11px] font-semibold text-[#8E352E] uppercase tracking-wider">
            Excel &amp; Reporting
          </div>
          <button
            type="button"
            onClick={() => {
              setImportModalOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-[#2A1F1A] hover:bg-[#F5ECE0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#C45D28] shrink-0" aria-hidden="true" />
            <span>Import from Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadBlankExcelTemplate();
              showToast('Downloaded blank Excel import template.');
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-[#6C5A4E] hover:text-[#2A1F1A] hover:bg-[#F5ECE0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Download Blank Template</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportBusinessReportToExcel(projects, teamMembers);
              showToast('Exported Atlas Trails Business Report (.xlsx).');
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-[#2E6F40] hover:bg-[#2E6F40]/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Export Business Report</span>
          </button>
        </div>
      </div>

      {/* Signed-in Profile Footer */}
      <div className="p-4 border-t border-[#E4D5C3]/80 bg-[#F5ECE0]/45 space-y-3">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-[#FFFDF9] bg-[#8E352E] shrink-0">
            {userInitials}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#2A1F1A] truncate">
              {userDisplay}
            </div>
            <div className="text-[11px] text-[#6C5A4E] truncate">
              {authUser.email}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6C5A4E] hover:text-[#2A1F1A] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Team &amp; Data</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8E352E] hover:text-[#9E2A2B] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5ECE0] text-[#2A1F1A] flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#2A1F1A]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-xs border-b border-[#E4D5C3] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#2A1F1A] hover:bg-[#F5ECE0] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-[#8E352E] truncate">
                {activeView === 'pipeline'
                  ? 'Project & Event Pipeline'
                  : 'Business Evaluation'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C45D28] hover:bg-[#AD4F1F] text-[#FFFDF9] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Project</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 space-y-5 max-w-[1600px] w-full mx-auto pb-24">
          {workspaceError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#9E2A2B]/10 border border-[#9E2A2B]/30 text-xs font-medium text-[#9E2A2B] flex items-center justify-between gap-3"
            >
              <span>{workspaceError}</span>
              <button
                type="button"
                onClick={() => setWorkspaceError('')}
                className="underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {workspaceLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-64 rounded-xl bg-[#FFFDF9] border border-[#E4D5C3] animate-pulse p-4"
                />
              ))}
            </div>
          ) : activeView === 'pipeline' ? (
            <>
              <AlertsStrip projects={projects} onOpenProject={handleOpenEdit} />

              <section className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search
                      className="w-4 h-4 text-[#6C5A4E] absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search ID, project, client, or city..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#F5ECE0]/50 border border-[#E4D5C3] text-xs text-[#2A1F1A] placeholder:text-[#6C5A4E]/75 focus:outline-none focus:border-[#C45D28]"
                    />
                  </div>

                  {teamMembers.length > 0 && (
                    <select
                      aria-label="Filter by team member"
                      value={memberFilter}
                      onChange={(e) =>
                        setMemberFilter(e.target.value as 'ALL' | TeamMemberId)
                      }
                      className="px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-xs font-medium text-[#2A1F1A] focus:outline-none focus:border-[#C45D28] cursor-pointer"
                    >
                      <option value="ALL">All Team Members</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    aria-label="Filter by event type"
                    value={eventTypeFilter}
                    onChange={(e) => setEventTypeFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-xs font-medium text-[#2A1F1A] focus:outline-none focus:border-[#C45D28] cursor-pointer"
                  >
                    <option value="ALL">All Event Types</option>
                    {eventTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by payment status"
                    value={paymentFilter}
                    onChange={(e) =>
                      setPaymentFilter(e.target.value as 'ALL' | PaymentStatus)
                    }
                    className="px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-xs font-medium text-[#2A1F1A] focus:outline-none focus:border-[#C45D28] cursor-pointer"
                  >
                    <option value="ALL">All Payments</option>
                    <option value="Paid in Full">Paid in Full</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Unpaid">Unpaid</option>
                  </select>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs text-[#6C5A4E] tabular-nums hidden sm:inline">
                    {filteredProjects.length} of {projects.length} projects
                  </span>
                  <div className="flex items-center gap-1 p-1 bg-[#F5ECE0] rounded-lg border border-[#E4D5C3]/70">
                    <button
                      type="button"
                      onClick={() => setDisplayMode('kanban')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        displayMode === 'kanban'
                          ? 'bg-[#C45D28] text-[#FFFDF9]'
                          : 'text-[#6C5A4E] hover:text-[#2A1F1A]'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Board</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisplayMode('table')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        displayMode === 'table'
                          ? 'bg-[#C45D28] text-[#FFFDF9]'
                          : 'text-[#6C5A4E] hover:text-[#2A1F1A]'
                      }`}
                    >
                      <TableProperties className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Table</span>
                    </button>
                  </div>
                </div>
              </section>

              {filteredProjects.length === 0 ? (
                <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-12 text-center">
                  <h2 className="font-serif text-xl font-semibold text-[#2A1F1A]">
                    {projects.length === 0 ? 'No projects added yet' : 'No matching projects'}
                  </h2>
                  <p className="text-sm text-[#6C5A4E] mt-1.5 max-w-md mx-auto">
                    {projects.length === 0
                      ? 'Create your first project or import existing records from an Excel or CSV file.'
                      : 'Adjust your search filters or create a new project record.'}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    {projects.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setMemberFilter('ALL');
                          setEventTypeFilter('ALL');
                          setPaymentFilter('ALL');
                        }}
                        className="px-4 py-2 rounded-lg border border-[#E4D5C3] bg-[#F5ECE0] text-xs font-semibold text-[#2A1F1A] cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setImportModalOpen(true)}
                      className="px-4 py-2 rounded-lg border border-[#E4D5C3] bg-[#F5ECE0] text-xs font-semibold text-[#2A1F1A] cursor-pointer"
                    >
                      Import from Excel
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="px-4 py-2 rounded-lg bg-[#C45D28] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      + New Project
                    </button>
                  </div>
                </div>
              ) : displayMode === 'kanban' ? (
                <KanbanBoard
                  projects={filteredProjects}
                  teamMembers={teamMembers}
                  onSelectProject={handleOpenEdit}
                  onChangeStage={handleChangeStage}
                />
              ) : (
                <ProjectTable
                  projects={filteredProjects}
                  teamMembers={teamMembers}
                  onSelectProject={handleOpenEdit}
                  onChangeStage={handleChangeStage}
                />
              )}
            </>
          ) : (
            <BusinessEvaluation
              projects={projects}
              teamMembers={teamMembers}
              eventTypes={eventTypes}
              onExportReport={(filtered) => {
                exportBusinessReportToExcel(filtered, teamMembers);
                showToast(`Exported report for ${filtered.length} projects (.xlsx).`);
              }}
            />
          )}
        </main>
      </div>

      <button
        type="button"
        onClick={handleOpenCreate}
        aria-label="Quick add new project"
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#C45D28] hover:bg-[#AD4F1F] text-[#FFFDF9] text-sm font-semibold shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        <span className="hidden sm:inline">New Project</span>
      </button>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#2A1F1A] text-[#FFFDF9] text-xs font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      <ProjectDrawer
        isOpen={drawerOpen}
        project={editingProject}
        nextProjectId={nextProjectId}
        currentMemberId={teamMembers[0]?.id ?? ''}
        teamMembers={teamMembers}
        eventTypes={eventTypes}
        onAddCustomEventType={handleAddCustomEventType}
        onOpenTeamSettings={() => {
          setDrawerOpen(false);
          setSettingsModalOpen(true);
        }}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveProject}
        onDelete={handleDeleteProject}
      />

      <ExcelImportModal
        isOpen={importModalOpen}
        existingProjects={projects}
        teamMembers={teamMembers}
        currentMemberId={teamMembers[0]?.id ?? ''}
        onClose={() => setImportModalOpen(false)}
        onImportProjects={handleImportProjects}
      />

      <TeamSettingsModal
        isOpen={settingsModalOpen}
        userEmail={authUser.email || userDisplay}
        teamMembers={teamMembers}
        onClose={() => setSettingsModalOpen(false)}
        onAddTeamMember={handleAddTeamMember}
        onRemoveTeamMember={handleRemoveTeamMember}
        onClearAllProjects={handleClearAllProjects}
      />
    </div>
  );
}

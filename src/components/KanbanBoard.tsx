import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  MapPin,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import type { ProjectRecord, ProjectStage, TeamMember } from '../types/operations';
import {
  buildTeamMap,
  computeProjectMetrics,
  formatCompactINR,
  formatDateRange,
} from '../utils/formatters';

interface KanbanBoardProps {
  projects: ProjectRecord[];
  teamMembers: TeamMember[];
  onSelectProject: (project: ProjectRecord) => void;
  onChangeStage: (projectId: string, newStage: ProjectStage) => void;
}

const COLUMNS: {
  stage: ProjectStage;
  title: string;
  accentHex: string;
  icon: typeof Calendar;
}[] = [
  { stage: 'Upcoming', title: 'Upcoming / Lead', accentHex: '#3B5978', icon: Calendar },
  { stage: 'Ongoing', title: 'Ongoing / Active', accentHex: '#B4690E', icon: PlayCircle },
  { stage: 'Completed', title: 'Completed', accentHex: '#2E6F40', icon: CheckCircle2 },
  { stage: 'On Hold', title: 'On Hold', accentHex: '#9E2A2B', icon: PauseCircle },
];

export function KanbanBoard({
  projects,
  teamMembers,
  onSelectProject,
  onChangeStage,
}: KanbanBoardProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ProjectStage | null>(null);

  const teamById = useMemo(() => buildTeamMap(teamMembers), [teamMembers]);

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, stage: ProjectStage) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStage !== stage) {
      setDragOverStage(stage);
    }
  };

  const handleDrop = (e: React.DragEvent, stage: ProjectStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedId;
    setDraggedId(null);
    setDragOverStage(null);
    if (id) {
      onChangeStage(id, stage);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
      {COLUMNS.map((col) => {
        const colProjects = projects.filter((p) => p.stage === col.stage);
        const colValue = colProjects.reduce((sum, p) => sum + p.totalAmount, 0);
        const Icon = col.icon;
        const isDropTarget = dragOverStage === col.stage;

        return (
          <div
            key={col.stage}
            onDragOver={(e) => handleDragOver(e, col.stage)}
            onDragLeave={() => {
              if (dragOverStage === col.stage) setDragOverStage(null);
            }}
            onDrop={(e) => handleDrop(e, col.stage)}
            className={`rounded-xl border transition-colors p-3.5 min-h-[420px] flex flex-col gap-3 ${
              isDropTarget
                ? 'bg-[#EDE0CE]/90 border-[#C45D28]'
                : 'bg-[#EDE0CE]/55 border-[#E4D5C3]'
            }`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E4D5C3]">
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  className="w-4 h-4 shrink-0"
                  style={{ color: col.accentHex }}
                  aria-hidden="true"
                />
                <h3 className="font-semibold text-sm text-[#2A1F1A] truncate">
                  {col.title}
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#6C5A4E] shrink-0 tabular-nums">
                <span className="font-mono font-semibold text-[#2A1F1A]">{colProjects.length}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{formatCompactINR(colValue)}</span>
              </div>
            </div>

            {/* Cards */}
            {colProjects.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center py-10 px-4">
                <p className="text-xs text-[#6C5A4E]">
                  No projects in {col.title}. Drag a card here or add a new project.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {colProjects.map((project) => {
                  const metrics = computeProjectMetrics(project);
                  const lead = project.leadOwner ? teamById[project.leadOwner] : undefined;
                  const visibleAssignees = project.assignedMembers
                    .map((id) => teamById[id])
                    .filter(Boolean);

                  const paymentColor =
                    metrics.paymentStatus === 'Paid in Full'
                      ? 'text-[#2E6F40] bg-[#2E6F40]/10'
                      : metrics.paymentStatus === 'Partially Paid'
                        ? 'text-[#B4690E] bg-[#B4690E]/10'
                        : 'text-[#9E2A2B] bg-[#9E2A2B]/10';

                  return (
                    <article
                      key={project.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, project.id)}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverStage(null);
                      }}
                      className={`bg-[#FFFDF9] border border-[#E4D5C3] rounded-lg p-4 transition-all hover:border-[#CBB69E] hover:shadow-xs cursor-pointer ${
                        draggedId === project.id ? 'opacity-50' : ''
                      }`}
                      onClick={() => onSelectProject(project)}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#6C5A4E]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-medium text-[#8E352E] shrink-0">
                            {project.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{project.eventType}</span>
                        </div>
                        {metrics.isStartingSoon && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B5978] shrink-0">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {metrics.daysUntilStart === 0 ? 'Today' : `In ${metrics.daysUntilStart}d`}
                          </span>
                        )}
                        {!metrics.isStartingSoon && metrics.isOverduePayment && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E2A2B] shrink-0">
                            <AlertCircle className="w-3 h-3" aria-hidden="true" />
                            Due
                          </span>
                        )}
                      </div>

                      <h4 className="mt-1.5 font-semibold text-sm text-[#2A1F1A] leading-snug line-clamp-2">
                        {project.name}
                      </h4>
                      <p className="mt-1 text-xs text-[#6C5A4E] truncate">
                        {project.clientName}
                        {project.companyName ? ` · ${project.companyName}` : ''}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6C5A4E]">
                        <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                          <MapPin className="w-3.5 h-3.5 text-[#C45D28] shrink-0" aria-hidden="true" />
                          <span className="truncate">{project.city || 'TBD'}</span>
                        </span>
                        <span className="tabular-nums truncate">
                          {formatDateRange(project.startDate, project.endDate)}
                        </span>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] text-[#6C5A4E] mb-1">
                          <span>
                            Milestones ({metrics.milestoneCompletedCount}/{metrics.milestoneTotalCount})
                          </span>
                          <span className="font-mono tabular-nums font-medium text-[#2A1F1A]">
                            {metrics.milestoneProgressPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#EDE0CE] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${metrics.milestoneProgressPct}%`,
                              backgroundColor: col.accentHex,
                            }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#E4D5C3]/70 flex items-center justify-between gap-2">
                        <div className="tabular-nums">
                          <div className="font-mono text-xs font-semibold text-[#2A1F1A]">
                            {formatCompactINR(project.totalAmount)}
                          </div>
                          <div className="text-[11px] text-[#6C5A4E]">
                            Margin:{' '}
                            <span
                              className={
                                metrics.profitMarginPct >= 20
                                  ? 'text-[#2E6F40] font-medium'
                                  : metrics.profitMarginPct >= 0
                                    ? 'text-[#B4690E] font-medium'
                                    : 'text-[#9E2A2B] font-medium'
                              }
                            >
                              {metrics.profitMarginPct.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${paymentColor}`}
                        >
                          {metrics.paymentStatus}
                        </span>
                      </div>

                      <div
                        className="mt-2.5 pt-2.5 border-t border-[#E4D5C3]/70 flex items-center justify-between gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {visibleAssignees.length > 0 ? (
                            <>
                              <div className="flex -space-x-1.5">
                                {visibleAssignees.map((m) => {
                                  const isLead = project.leadOwner === m.id;
                                  return (
                                    <span
                                      key={m.id}
                                      title={`${m.fullName}${isLead ? ' (Lead Owner)' : ''}`}
                                      className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-semibold text-[#FFFDF9] border border-[#FFFDF9] ${
                                        isLead ? 'ring-1 ring-[#C45D28]' : ''
                                      }`}
                                      style={{ backgroundColor: m.badgeColor }}
                                    >
                                      {m.initials}
                                    </span>
                                  );
                                })}
                              </div>
                              {lead && (
                                <span className="text-[11px] text-[#6C5A4E] inline-flex items-center gap-1 truncate">
                                  <Crown className="w-3 h-3 text-[#C45D28] shrink-0" aria-hidden="true" />
                                  <span className="truncate">{lead.name}</span>
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] text-[#6C5A4E]">Unassigned</span>
                          )}
                        </div>

                        <select
                          aria-label={`Change stage for ${project.name}`}
                          value={project.stage}
                          onChange={(e) => onChangeStage(project.id, e.target.value as ProjectStage)}
                          className="text-[11px] bg-[#F5ECE0] border border-[#E4D5C3] rounded-md px-1.5 py-1 text-[#2A1F1A] cursor-pointer focus:outline-none focus:border-[#C45D28]"
                        >
                          <option value="Upcoming">Upcoming</option>
                          <option value="Ongoing">Ongoing</option>
                          <option value="Completed">Completed</option>
                          <option value="On Hold">On Hold</option>
                        </select>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

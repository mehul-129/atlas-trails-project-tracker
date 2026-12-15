import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Crown } from 'lucide-react';
import type { ProjectRecord, ProjectStage, TeamMember } from '../types/operations';
import {
  buildTeamMap,
  computeProjectMetrics,
  formatDateRange,
  formatINR,
} from '../utils/formatters';

interface ProjectTableProps {
  projects: ProjectRecord[];
  teamMembers: TeamMember[];
  onSelectProject: (project: ProjectRecord) => void;
  onChangeStage: (projectId: string, newStage: ProjectStage) => void;
}

type SortKey = 'id' | 'name' | 'startDate' | 'stage' | 'totalAmount' | 'pendingBalance' | 'margin';

const STAGE_STYLE: Record<ProjectStage, string> = {
  Upcoming: 'text-[#3B5978] bg-[#3B5978]/10',
  Ongoing: 'text-[#B4690E] bg-[#B4690E]/10',
  Completed: 'text-[#2E6F40] bg-[#2E6F40]/10',
  'On Hold': 'text-[#9E2A2B] bg-[#9E2A2B]/10',
};

export function ProjectTable({
  projects,
  teamMembers,
  onSelectProject,
  onChangeStage,
}: ProjectTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('startDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const teamById = useMemo(() => buildTeamMap(teamMembers), [teamMembers]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'id' ? 'asc' : 'desc');
    }
  };

  const sortedRows = useMemo(() => {
    return projects
      .map((project) => ({ project, metrics: computeProjectMetrics(project) }))
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        switch (sortKey) {
          case 'id':
            return a.project.id.localeCompare(b.project.id) * dir;
          case 'name':
            return a.project.name.localeCompare(b.project.name) * dir;
          case 'startDate':
            return (a.project.startDate || '').localeCompare(b.project.startDate || '') * dir;
          case 'stage':
            return a.project.stage.localeCompare(b.project.stage) * dir;
          case 'totalAmount':
            return (a.project.totalAmount - b.project.totalAmount) * dir;
          case 'pendingBalance':
            return (a.metrics.pendingBalance - b.metrics.pendingBalance) * dir;
          case 'margin':
            return (a.metrics.profitMarginPct - b.metrics.profitMarginPct) * dir;
          default:
            return 0;
        }
      });
  }, [projects, sortKey, sortDir]);

  const SortButton = ({
    label,
    column,
    align = 'left',
  }: {
    label: string;
    column: SortKey;
    align?: 'left' | 'right';
  }) => {
    const active = sortKey === column;
    return (
      <button
        type="button"
        onClick={() => toggleSort(column)}
        className={`inline-flex items-center gap-1 text-xs font-semibold text-[#6C5A4E] hover:text-[#2A1F1A] cursor-pointer whitespace-nowrap ${
          align === 'right' ? 'ml-auto' : ''
        }`}
      >
        <span>{label}</span>
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="w-3.5 h-3.5 text-[#C45D28]" aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3.5 h-3.5 text-[#C45D28]" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-50" aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[1060px]">
          <thead>
            <tr className="bg-[#F5ECE0]/75 border-b border-[#E4D5C3]">
              <th className="py-3 px-4">
                <SortButton label="ID" column="id" />
              </th>
              <th className="py-3 px-4">
                <SortButton label="Project & Client" column="name" />
              </th>
              <th className="py-3 px-4 text-xs font-semibold text-[#6C5A4E] whitespace-nowrap">
                Type &amp; Location
              </th>
              <th className="py-3 px-4">
                <SortButton label="Timeline" column="startDate" />
              </th>
              <th className="py-3 px-4">
                <SortButton label="Stage" column="stage" />
              </th>
              <th className="py-3 px-4 text-xs font-semibold text-[#6C5A4E] whitespace-nowrap">
                Team (Lead)
              </th>
              <th className="py-3 px-4 text-right">
                <SortButton label="Deal (₹)" column="totalAmount" align="right" />
              </th>
              <th className="py-3 px-4 text-right">
                <SortButton label="Pending (₹)" column="pendingBalance" align="right" />
              </th>
              <th className="py-3 px-4 text-right">
                <SortButton label="Profit &amp; Margin" column="margin" align="right" />
              </th>
              <th className="py-3 px-4 text-xs font-semibold text-[#6C5A4E] whitespace-nowrap">
                Payment
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4D5C3]/70 text-sm">
            {sortedRows.map(({ project, metrics }) => {
              const lead = project.leadOwner ? teamById[project.leadOwner] : undefined;
              const assignedNames = project.assignedMembers
                .map((id) => teamById[id]?.name)
                .filter(Boolean);
              const paymentStyle =
                metrics.paymentStatus === 'Paid in Full'
                  ? 'text-[#2E6F40] bg-[#2E6F40]/10'
                  : metrics.paymentStatus === 'Partially Paid'
                    ? 'text-[#B4690E] bg-[#B4690E]/10'
                    : 'text-[#9E2A2B] bg-[#9E2A2B]/10';

              return (
                <tr
                  key={project.id}
                  onClick={() => onSelectProject(project)}
                  className="hover:bg-[#F5ECE0]/55 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    <span className="font-mono text-xs font-medium text-[#8E352E]">
                      {project.id}
                    </span>
                  </td>

                  <td className="py-3 px-4 align-top max-w-[260px]">
                    <div className="font-semibold text-[#2A1F1A] text-sm leading-snug truncate">
                      {project.name}
                    </div>
                    <div className="text-xs text-[#6C5A4E] truncate mt-0.5">
                      {project.clientName}
                      {project.companyName ? ` · ${project.companyName}` : ''}
                    </div>
                  </td>

                  <td className="py-3 px-4 align-top max-w-[180px]">
                    <div className="text-xs font-medium text-[#2A1F1A] truncate">
                      {project.eventType}
                    </div>
                    <div className="text-xs text-[#6C5A4E] truncate mt-0.5">
                      {project.city || 'TBD'}
                    </div>
                  </td>

                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    <div className="text-xs text-[#2A1F1A] tabular-nums">
                      {formatDateRange(project.startDate, project.endDate)}
                    </div>
                    <div className="text-[11px] text-[#6C5A4E] tabular-nums mt-0.5">
                      Progress: {metrics.milestoneProgressPct}% ({metrics.milestoneCompletedCount}/
                      {metrics.milestoneTotalCount})
                    </div>
                  </td>

                  <td
                    className="py-3 px-4 align-top whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      aria-label={`Stage for ${project.name}`}
                      value={project.stage}
                      onChange={(e) => onChangeStage(project.id, e.target.value as ProjectStage)}
                      className={`px-2 py-1 rounded-md text-xs font-semibold border border-transparent focus:outline-none focus:border-[#C45D28] cursor-pointer ${STAGE_STYLE[project.stage]}`}
                    >
                      <option value="Upcoming">Upcoming</option>
                      <option value="Ongoing">Ongoing</option>
                      <option value="Completed">Completed</option>
                      <option value="On Hold">On Hold</option>
                    </select>
                  </td>

                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    {lead || assignedNames.length > 0 ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          {lead && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A1F1A]">
                              <Crown className="w-3 h-3 text-[#C45D28]" aria-hidden="true" />
                              {lead.name}
                            </span>
                          )}
                          {assignedNames.length > 1 && (
                            <span className="text-xs text-[#6C5A4E]">
                              +{assignedNames.length - 1}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#6C5A4E] mt-0.5 truncate max-w-[150px]">
                          {assignedNames.join(', ')}
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-[#6C5A4E]">Unassigned</span>
                    )}
                  </td>

                  <td className="py-3 px-4 align-top text-right whitespace-nowrap font-mono tabular-nums text-xs font-semibold text-[#2A1F1A]">
                    {formatINR(project.totalAmount)}
                  </td>

                  <td className="py-3 px-4 align-top text-right whitespace-nowrap font-mono tabular-nums text-xs">
                    <span
                      className={
                        metrics.pendingBalance > 0
                          ? metrics.isOverduePayment
                            ? 'text-[#9E2A2B] font-semibold'
                            : 'text-[#B4690E] font-medium'
                          : 'text-[#2E6F40]'
                      }
                    >
                      {formatINR(metrics.pendingBalance)}
                    </span>
                  </td>

                  <td className="py-3 px-4 align-top text-right whitespace-nowrap tabular-nums">
                    <div className="font-mono text-xs font-semibold text-[#2A1F1A]">
                      {formatINR(metrics.expectedProfit)}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        metrics.profitMarginPct >= 20
                          ? 'text-[#2E6F40]'
                          : metrics.profitMarginPct >= 0
                            ? 'text-[#B4690E]'
                            : 'text-[#9E2A2B]'
                      }`}
                    >
                      {metrics.profitMarginPct.toFixed(1)}%
                    </div>
                  </td>

                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${paymentStyle}`}
                    >
                      {metrics.paymentStatus}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

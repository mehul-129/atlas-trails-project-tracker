import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, ChevronDown, ChevronUp, Clock, IndianRupee } from 'lucide-react';
import type { ProjectRecord } from '../types/operations';
import { computeProjectMetrics, formatCompactINR, formatDateShort } from '../utils/formatters';

interface AlertsStripProps {
  projects: ProjectRecord[];
  onOpenProject: (project: ProjectRecord) => void;
}

export function AlertsStrip({ projects, onOpenProject }: AlertsStripProps) {
  const [expanded, setExpanded] = useState(true);

  const alerts = useMemo(() => {
    const startingSoon: { project: ProjectRecord; days: number }[] = [];
    const overduePayments: { project: ProjectRecord; pending: number }[] = [];
    const stalledProjects: { project: ProjectRecord; progress: number }[] = [];

    for (const p of projects) {
      const m = computeProjectMetrics(p);
      if (m.isStartingSoon) {
        startingSoon.push({ project: p, days: m.daysUntilStart });
      }
      if (m.isOverduePayment) {
        overduePayments.push({ project: p, pending: m.pendingBalance });
      }
      if (m.isStalled) {
        stalledProjects.push({ project: p, progress: m.milestoneProgressPct });
      }
    }

    startingSoon.sort((a, b) => a.days - b.days);
    overduePayments.sort((a, b) => b.pending - a.pending);

    return {
      startingSoon,
      overduePayments,
      stalledProjects,
      totalCount: startingSoon.length + overduePayments.length + stalledProjects.length,
    };
  }, [projects]);

  if (alerts.totalCount === 0) {
    return null;
  }

  return (
    <section
      aria-label="Operational schedule and deadline alerts"
      className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3 flex items-center justify-between gap-4 border-b border-[#E4D5C3]/60">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-[#8E352E] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[#C45D28]" aria-hidden="true" />
            Attention Needed
          </span>
          <span className="text-[#E4D5C3]" aria-hidden="true">|</span>
          <span className="text-[#3B5978] font-medium tabular-nums">
            {alerts.startingSoon.length} starting within 7 days
          </span>
          <span className="text-[#6C5A4E]" aria-hidden="true">·</span>
          <span className="text-[#9E2A2B] font-medium tabular-nums">
            {alerts.overduePayments.length} overdue payments
          </span>
          {alerts.stalledProjects.length > 0 && (
            <>
              <span className="text-[#6C5A4E]" aria-hidden="true">·</span>
              <span className="text-[#B4690E] font-medium tabular-nums">
                {alerts.stalledProjects.length} stalled milestones
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#6C5A4E] hover:text-[#2A1F1A] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{expanded ? 'Collapse' : 'Show details'}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-3 gap-4 divide-y md:divide-y-0 md:divide-x divide-[#E4D5C3]/70">
          {/* Upcoming Within 7 Days */}
          <div className="pt-2 md:pt-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3B5978] mb-2">
              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Departing Within 7 Days</span>
            </div>
            {alerts.startingSoon.length === 0 ? (
              <p className="text-xs text-[#6C5A4E]">No departures in the next 7 days.</p>
            ) : (
              <ul className="space-y-1.5">
                {alerts.startingSoon.slice(0, 3).map(({ project, days }) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="w-full text-left text-xs flex items-center justify-between gap-2 py-1 px-2 -mx-2 rounded-md hover:bg-[#F5ECE0]/70 transition-colors cursor-pointer"
                    >
                      <span className="truncate font-medium text-[#2A1F1A]">{project.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-[#3B5978] tabular-nums">
                        {days === 0 ? 'Today' : `In ${days}d`} · {formatDateShort(project.startDate)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Overdue Payments */}
          <div className="pt-3 md:pt-0 md:pl-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9E2A2B] mb-2">
              <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Overdue Client Balances</span>
            </div>
            {alerts.overduePayments.length === 0 ? (
              <p className="text-xs text-[#6C5A4E]">All due collections are on schedule.</p>
            ) : (
              <ul className="space-y-1.5">
                {alerts.overduePayments.slice(0, 3).map(({ project, pending }) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="w-full text-left text-xs flex items-center justify-between gap-2 py-1 px-2 -mx-2 rounded-md hover:bg-[#F5ECE0]/70 transition-colors cursor-pointer"
                    >
                      <span className="truncate font-medium text-[#2A1F1A]">{project.name}</span>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#9E2A2B] tabular-nums">
                        {formatCompactINR(pending)} due
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Stalled Milestones */}
          <div className="pt-3 md:pt-0 md:pl-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B4690E] mb-2">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stalled / Low-Progress Active</span>
            </div>
            {alerts.stalledProjects.length === 0 ? (
              <p className="text-xs text-[#6C5A4E]">All ongoing milestones are on track.</p>
            ) : (
              <ul className="space-y-1.5">
                {alerts.stalledProjects.slice(0, 3).map(({ project, progress }) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="w-full text-left text-xs flex items-center justify-between gap-2 py-1 px-2 -mx-2 rounded-md hover:bg-[#F5ECE0]/70 transition-colors cursor-pointer"
                    >
                      <span className="truncate font-medium text-[#2A1F1A]">{project.name}</span>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#B4690E] tabular-nums">
                        {progress}% complete
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

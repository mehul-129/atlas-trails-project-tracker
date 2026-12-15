import type {
  ComputedProjectMetrics,
  MilestoneItem,
  PaymentStatus,
  ProjectRecord,
  TeamMember,
} from '../types/operations';

export const TEAM_BADGE_COLORS = [
  '#C45D28',
  '#8E352E',
  '#3B5978',
  '#2E6F40',
  '#B4690E',
  '#6C5A4E',
] as const;

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function buildTeamMap(members: TeamMember[]): Record<string, TeamMember> {
  const map: Record<string, TeamMember> = {};
  for (const m of members) {
    map[m.id] = m;
  }
  return map;
}

export const DEFAULT_MILESTONES: Omit<MilestoneItem, 'completed'>[] = [
  { id: 'recce', label: 'Recce & Scope Confirmed' },
  { id: 'vendors', label: 'Vendors & Stays Booked' },
  { id: 'briefing', label: 'Logistics & Crew Briefing' },
  { id: 'execution', label: 'On-Site Execution' },
  { id: 'handover', label: 'Final Handover & Settlement' },
];

export function createDefaultMilestones(completedCount = 0): MilestoneItem[] {
  return DEFAULT_MILESTONES.map((m, idx) => ({
    ...m,
    completed: idx < completedCount,
  }));
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatCompactINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateRange(startDate: string, endDate: string): string {
  if (!startDate && !endDate) return 'Dates TBD';
  if (!endDate || startDate === endDate) return formatDateShort(startDate);
  const s = new Date(startDate + 'T00:00:00');
  const e = new Date(endDate + 'T00:00:00');
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    return `${startDate} – ${endDate}`;
  }
  const sameYear = s.getFullYear() === e.getFullYear();
  const sameMonth = sameYear && s.getMonth() === e.getMonth();
  if (sameMonth) {
    return `${s.getDate()}–${e.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`;
  }
  if (sameYear) {
    return `${s.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} – ${e.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`;
  }
  return `${formatDateShort(startDate)} – ${formatDateShort(endDate)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDaysFromToday(dateStr: string, todayStr: string): number {
  if (!dateStr) return 999;
  const target = new Date(dateStr + 'T00:00:00');
  const today = new Date(todayStr + 'T00:00:00');
  if (Number.isNaN(target.getTime()) || Number.isNaN(today.getTime())) return 999;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function computePaymentStatus(totalAmount: number, advanceReceived: number): PaymentStatus {
  if (totalAmount > 0 && advanceReceived >= totalAmount) return 'Paid in Full';
  if (advanceReceived > 0 && advanceReceived < totalAmount) return 'Partially Paid';
  if (totalAmount === 0 && advanceReceived === 0) return 'Paid in Full';
  return 'Unpaid';
}

export function computeProjectMetrics(project: ProjectRecord, todayISO = getTodayISO()): ComputedProjectMetrics {
  const pendingBalance = Math.max(0, project.totalAmount - project.advanceReceived);
  const effectiveCost = project.actualCost > 0 ? project.actualCost : project.estimatedCost;
  const expectedProfit = project.totalAmount - effectiveCost;
  const profitMarginPct = project.totalAmount > 0 ? (expectedProfit / project.totalAmount) * 100 : 0;
  const paymentStatus = computePaymentStatus(project.totalAmount, project.advanceReceived);

  const milestoneTotalCount = project.milestones.length;
  const milestoneCompletedCount = project.milestones.filter((m) => m.completed).length;
  const milestoneProgressPct =
    milestoneTotalCount > 0 ? Math.round((milestoneCompletedCount / milestoneTotalCount) * 100) : 0;

  const daysUntilStart = diffDaysFromToday(project.startDate, todayISO);
  const daysUntilEnd = diffDaysFromToday(project.endDate, todayISO);

  const isStartingSoon = project.stage === 'Upcoming' && daysUntilStart >= 0 && daysUntilStart <= 7;

  const dueDatePast = Boolean(project.paymentDueDate && diffDaysFromToday(project.paymentDueDate, todayISO) < 0);
  const isOverduePayment =
    pendingBalance > 0 &&
    (dueDatePast ||
      (project.stage === 'Completed' && pendingBalance > 0) ||
      (project.stage === 'Ongoing' && paymentStatus === 'Unpaid' && daysUntilStart <= 0));

  const isStalled =
    project.stage === 'Ongoing' &&
    ((daysUntilEnd < 0 && milestoneProgressPct < 100) ||
      (daysUntilEnd <= 4 && milestoneProgressPct < 60));

  return {
    pendingBalance,
    effectiveCost,
    expectedProfit,
    profitMarginPct,
    paymentStatus,
    milestoneCompletedCount,
    milestoneTotalCount,
    milestoneProgressPct,
    daysUntilStart,
    daysUntilEnd,
    isStartingSoon,
    isOverduePayment,
    isStalled,
  };
}

export function generateNextProjectId(projects: ProjectRecord[]): string {
  let maxNum = 0;
  for (const p of projects) {
    const match = p.id.match(/AT-PRJ-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `AT-PRJ-${String(maxNum + 1).padStart(3, '0')}`;
}

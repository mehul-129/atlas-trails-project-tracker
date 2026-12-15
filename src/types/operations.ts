export type TeamMemberId = string;

export interface TeamMember {
  id: TeamMemberId;
  name: string;
  fullName: string;
  role: string;
  initials: string;
  email: string;
  pin: string;
  badgeColor: string;
}

export type ProjectStage = 'Upcoming' | 'Ongoing' | 'Completed' | 'On Hold';

export type PaymentStatus = 'Paid in Full' | 'Partially Paid' | 'Unpaid';

export const DEFAULT_EVENT_TYPES = [
  'Corporate Events',
  'Corporate Gifting',
  'Flights Booking',
  'Hotel Booking',
  'Online Orders',
] as const;

export interface MilestoneItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface ProjectRecord {
  id: string;
  name: string;
  clientName: string;
  companyName: string;
  clientPhone: string;
  clientEmail: string;
  eventType: string;
  city: string;
  venue: string;
  travelNotes: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  stage: ProjectStage;
  milestones: MilestoneItem[];
  assignedMembers: TeamMemberId[];
  leadOwner: TeamMemberId; // empty string if unassigned
  totalAmount: number;
  advanceReceived: number;
  estimatedCost: number;
  actualCost: number;
  paymentDueDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface ComputedProjectMetrics {
  pendingBalance: number;
  effectiveCost: number;
  expectedProfit: number;
  profitMarginPct: number;
  paymentStatus: PaymentStatus;
  milestoneCompletedCount: number;
  milestoneTotalCount: number;
  milestoneProgressPct: number;
  daysUntilStart: number;
  daysUntilEnd: number;
  isStartingSoon: boolean;
  isOverduePayment: boolean;
  isStalled: boolean;
}

export type ActiveView = 'pipeline' | 'evaluation';
export type PipelineDisplayMode = 'kanban' | 'table';

export interface AuthSession {
  memberId: TeamMemberId;
  loggedInAt: string;
}

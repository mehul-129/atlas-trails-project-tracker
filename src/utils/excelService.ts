import * as XLSX from 'xlsx';
import type { ProjectRecord, ProjectStage, TeamMember, TeamMemberId } from '../types/operations';
import {
  buildTeamMap,
  computeProjectMetrics,
  createDefaultMilestones,
  generateNextProjectId,
  getTodayISO,
} from './formatters';

export interface ParsedSheetData {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

export type ProjectFieldKey =
  | 'id'
  | 'name'
  | 'clientName'
  | 'companyName'
  | 'clientPhone'
  | 'clientEmail'
  | 'eventType'
  | 'city'
  | 'venue'
  | 'startDate'
  | 'endDate'
  | 'stage'
  | 'leadOwner'
  | 'assignedMembers'
  | 'totalAmount'
  | 'advanceReceived'
  | 'estimatedCost'
  | 'actualCost'
  | 'travelNotes';

export const MAPPABLE_FIELDS: {
  key: ProjectFieldKey;
  label: string;
  required?: boolean;
  aliases: string[];
}[] = [
  { key: 'id', label: 'Project ID', aliases: ['id', 'project id', 'code', 'ref'] },
  {
    key: 'name',
    label: 'Project / Event Name',
    required: true,
    aliases: ['project name', 'event name', 'name', 'title', 'project'],
  },
  {
    key: 'clientName',
    label: 'Client / Customer Name',
    required: true,
    aliases: ['client', 'client name', 'customer', 'customer name', 'contact'],
  },
  {
    key: 'companyName',
    label: 'Company Name',
    aliases: ['company', 'company name', 'organization', 'org'],
  },
  { key: 'clientPhone', label: 'Client Phone', aliases: ['phone', 'mobile', 'contact phone'] },
  { key: 'clientEmail', label: 'Client Email', aliases: ['email', 'client email'] },
  {
    key: 'eventType',
    label: 'Event / Project Type',
    aliases: ['type', 'event type', 'project type', 'category'],
  },
  {
    key: 'city',
    label: 'City / Destination',
    aliases: ['city', 'destination', 'location'],
  },
  { key: 'venue', label: 'Venue / Property', aliases: ['venue', 'property', 'hotel'] },
  { key: 'startDate', label: 'Start Date', aliases: ['start', 'start date', 'from date'] },
  { key: 'endDate', label: 'End Date', aliases: ['end', 'end date', 'to date'] },
  { key: 'stage', label: 'Stage / Status', aliases: ['stage', 'status'] },
  { key: 'leadOwner', label: 'Lead Owner', aliases: ['lead', 'lead owner', 'owner'] },
  {
    key: 'assignedMembers',
    label: 'Team Assigned',
    aliases: ['team', 'assigned', 'assigned members', 'members'],
  },
  {
    key: 'totalAmount',
    label: 'Deal Amount (INR)',
    aliases: ['amount', 'deal amount', 'total amount', 'revenue', 'deal'],
  },
  {
    key: 'advanceReceived',
    label: 'Advance Received (INR)',
    aliases: ['advance', 'advance received', 'paid', 'received'],
  },
  {
    key: 'estimatedCost',
    label: 'Estimated Cost (INR)',
    aliases: ['estimated cost', 'est cost', 'budget', 'cost'],
  },
  {
    key: 'actualCost',
    label: 'Actual Cost (INR)',
    aliases: ['actual cost', 'final cost'],
  },
  { key: 'travelNotes', label: 'Travel / Notes', aliases: ['notes', 'travel notes', 'remarks'] },
];

export async function parseSpreadsheetFile(file: File): Promise<ParsedSheetData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded file contains no readable sheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  if (rows.length === 0) {
    throw new Error('No data rows found in the uploaded sheet.');
  }

  const headers = Object.keys(rows[0]);
  return {
    fileName: file.name,
    sheetName,
    headers,
    rows,
  };
}

export function autoDetectMapping(headers: string[]): Partial<Record<ProjectFieldKey, string>> {
  const mapping: Partial<Record<ProjectFieldKey, string>> = {};
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: h.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(),
  }));

  for (const field of MAPPABLE_FIELDS) {
    const exact = normalizedHeaders.find((h) => field.aliases.includes(h.norm));
    if (exact) {
      mapping[field.key] = exact.raw;
      continue;
    }
    const partial = normalizedHeaders.find((h) =>
      field.aliases.some((alias) => h.norm.includes(alias)),
    );
    if (partial) {
      mapping[field.key] = partial.raw;
    }
  }
  return mapping;
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? Math.max(0, val) : 0;
  const cleaned = String(val ?? '')
    .replace(/[₹,\s]/g, '')
    .trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

function parseDateValue(val: unknown): string {
  if (!val) return getTodayISO();
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`;
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }
  return getTodayISO();
}

function parseStage(val: unknown): ProjectStage {
  const s = String(val ?? '').toLowerCase().trim();
  if (s.includes('ongoing') || s.includes('active') || s.includes('progress')) return 'Ongoing';
  if (s.includes('complete') || s.includes('done') || s.includes('closed')) return 'Completed';
  if (s.includes('hold') || s.includes('pause')) return 'On Hold';
  return 'Upcoming';
}

function parseMemberId(
  val: unknown,
  teamMembers: TeamMember[],
  fallback: TeamMemberId,
): TeamMemberId {
  const s = String(val ?? '').toLowerCase().trim();
  if (s) {
    const matched = teamMembers.find(
      (m) =>
        s.includes(m.name.toLowerCase()) ||
        s.includes(m.fullName.toLowerCase()) ||
        s === m.id.toLowerCase(),
    );
    if (matched) return matched.id;
  }
  return teamMembers.some((m) => m.id === fallback) ? fallback : '';
}

function parseMemberList(
  val: unknown,
  teamMembers: TeamMember[],
  lead: TeamMemberId,
): TeamMemberId[] {
  const raw = String(val ?? '').toLowerCase();
  const matched: TeamMemberId[] = [];
  for (const m of teamMembers) {
    if (raw.includes(m.name.toLowerCase()) || raw.includes(m.id.toLowerCase())) {
      matched.push(m.id);
    }
  }
  if (lead && !matched.includes(lead)) {
    matched.unshift(lead);
  }
  return matched;
}

export function buildProjectsFromMappedRows(
  rows: Record<string, unknown>[],
  mapping: Partial<Record<ProjectFieldKey, string>>,
  existingProjects: ProjectRecord[],
  teamMembers: TeamMember[],
  fallbackLead: TeamMemberId,
): ProjectRecord[] {
  const runningPool = [...existingProjects];
  const nowISO = new Date().toISOString();
  const imported: ProjectRecord[] = [];

  for (const row of rows) {
    const get = (key: ProjectFieldKey): unknown => {
      const col = mapping[key];
      return col ? row[col] : '';
    };

    const rawName = String(get('name') ?? '').trim();
    const rawClient = String(get('clientName') ?? '').trim();
    if (!rawName && !rawClient) continue;

    const rawId = String(get('id') ?? '').trim();
    const id = rawId || generateNextProjectId(runningPool);
    const stage = parseStage(get('stage'));
    const leadOwner = parseMemberId(get('leadOwner'), teamMembers, fallbackLead);
    const assignedMembers = parseMemberList(get('assignedMembers'), teamMembers, leadOwner);

    const record: ProjectRecord = {
      id,
      name: rawName || `Imported Event (${rawClient})`,
      clientName: rawClient || 'Client TBD',
      companyName: String(get('companyName') ?? '').trim(),
      clientPhone: String(get('clientPhone') ?? '').trim(),
      clientEmail: String(get('clientEmail') ?? '').trim(),
      eventType: String(get('eventType') ?? '').trim() || 'Corporate Events',
      city: String(get('city') ?? '').trim() || 'TBD',
      venue: String(get('venue') ?? '').trim(),
      travelNotes: String(get('travelNotes') ?? '').trim(),
      startDate: parseDateValue(get('startDate')),
      endDate: parseDateValue(get('endDate') || get('startDate')),
      stage,
      milestones: createDefaultMilestones(stage === 'Completed' ? 5 : stage === 'Ongoing' ? 2 : 0),
      assignedMembers,
      leadOwner,
      totalAmount: parseNumber(get('totalAmount')),
      advanceReceived: parseNumber(get('advanceReceived')),
      estimatedCost: parseNumber(get('estimatedCost')),
      actualCost: parseNumber(get('actualCost')),
      paymentDueDate: parseDateValue(get('endDate') || get('startDate')),
      createdAt: nowISO,
      updatedAt: nowISO,
    };

    runningPool.push(record);
    imported.push(record);
  }

  return imported;
}

export function downloadBlankExcelTemplate(): void {
  const headers = [
    'Project ID',
    'Project Name',
    'Client Name',
    'Company Name',
    'Client Phone',
    'Client Email',
    'Event Type',
    'City',
    'Venue',
    'Start Date',
    'End Date',
    'Stage',
    'Lead Owner',
    'Team Assigned',
    'Deal Amount (INR)',
    'Advance Received (INR)',
    'Estimated Cost (INR)',
    'Actual Cost (INR)',
    'Travel Notes',
  ];

  const worksheet = XLSX.utils.aoa_to_sheet([headers]);
  worksheet['!cols'] = headers.map(() => ({ wch: 20 }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Projects Template');
  XLSX.writeFile(workbook, 'AtlasTrails_Project_Import_Template.xlsx');
}

export function exportBusinessReportToExcel(
  projects: ProjectRecord[],
  teamMembers: TeamMember[],
): void {
  const teamById = buildTeamMap(teamMembers);

  const projectRows = projects.map((p) => {
    const m = computeProjectMetrics(p);
    const lead = p.leadOwner ? teamById[p.leadOwner]?.name ?? p.leadOwner : 'Unassigned';
    const team = p.assignedMembers
      .map((id) => teamById[id]?.name ?? id)
      .filter(Boolean)
      .join(', ');
    return {
      'Project ID': p.id,
      'Project / Event Name': p.name,
      'Client Name': p.clientName,
      Company: p.companyName,
      Phone: p.clientPhone,
      Email: p.clientEmail,
      'Event Type': p.eventType,
      City: p.city,
      Venue: p.venue,
      'Start Date': p.startDate,
      'End Date': p.endDate,
      Stage: p.stage,
      'Milestone Progress (%)': m.milestoneProgressPct,
      'Lead Owner': lead,
      'Team Assigned': team || 'Unassigned',
      'Deal Amount (INR)': p.totalAmount,
      'Advance Received (INR)': p.advanceReceived,
      'Pending Balance (INR)': m.pendingBalance,
      'Estimated Cost (INR)': p.estimatedCost,
      'Actual Cost (INR)': p.actualCost,
      'Expected Profit (INR)': m.expectedProfit,
      'Profit Margin (%)': Number(m.profitMarginPct.toFixed(1)),
      'Payment Status': m.paymentStatus,
      Notes: p.travelNotes,
    };
  });

  const activeProjects = projects.filter((p) => p.stage !== 'On Hold');
  const totalRevenue = activeProjects.reduce((s, p) => s + p.totalAmount, 0);
  const totalProfit = activeProjects.reduce(
    (s, p) => s + computeProjectMetrics(p).expectedProfit,
    0,
  );
  const totalPending = projects.reduce(
    (s, p) => s + computeProjectMetrics(p).pendingBalance,
    0,
  );
  const overallMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  const summaryRows = [
    { Metric: 'Report Generated On', Value: getTodayISO() },
    { Metric: 'Total Projects Included', Value: projects.length },
    {
      Metric: 'Ongoing Projects',
      Value: projects.filter((p) => p.stage === 'Ongoing').length,
    },
    {
      Metric: 'Upcoming Projects',
      Value: projects.filter((p) => p.stage === 'Upcoming').length,
    },
    {
      Metric: 'Completed Projects',
      Value: projects.filter((p) => p.stage === 'Completed').length,
    },
    { Metric: 'Total Revenue Booked (INR)', Value: totalRevenue },
    { Metric: 'Total Expected/Actual Profit (INR)', Value: totalProfit },
    { Metric: 'Portfolio Profit Margin (%)', Value: Number(overallMargin.toFixed(1)) },
    { Metric: 'Pending Client Collections (INR)', Value: totalPending },
  ];

  const wb = XLSX.utils.book_new();
  const wsProjects = XLSX.utils.json_to_sheet(projectRows);
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);

  wsProjects['!cols'] = Object.keys(projectRows[0] || {}).map(() => ({ wch: 18 }));
  wsSummary['!cols'] = [{ wch: 34 }, { wch: 20 }];

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');
  XLSX.utils.book_append_sheet(wb, wsProjects, 'Project Operations');

  if (teamMembers.length > 0) {
    const teamRows = teamMembers.map((member) => {
      const memberProjects = projects.filter(
        (p) => p.assignedMembers.includes(member.id) || p.leadOwner === member.id,
      );
      const ledProjects = projects.filter((p) => p.leadOwner === member.id);
      return {
        'Team Member': member.fullName,
        Role: member.role,
        Ongoing: memberProjects.filter((p) => p.stage === 'Ongoing').length,
        Upcoming: memberProjects.filter((p) => p.stage === 'Upcoming').length,
        Completed: memberProjects.filter((p) => p.stage === 'Completed').length,
        'Projects Led': ledProjects.length,
        'Portfolio Value Handled (INR)': memberProjects.reduce((s, p) => s + p.totalAmount, 0),
      };
    });
    const wsTeam = XLSX.utils.json_to_sheet(teamRows);
    wsTeam['!cols'] = [
      { wch: 22 },
      { wch: 28 },
      { wch: 10 },
      { wch: 10 },
      { wch: 12 },
      { wch: 14 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, wsTeam, 'Team Workload');
  }

  XLSX.writeFile(wb, `AtlasTrails_Business_Report_${getTodayISO()}.xlsx`);
}

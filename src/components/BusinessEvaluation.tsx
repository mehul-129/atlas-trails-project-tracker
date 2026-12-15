import { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarRange,
  Crown,
  IndianRupee,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import type { ProjectRecord, TeamMember } from '../types/operations';
import {
  computeProjectMetrics,
  formatCompactINR,
  formatINR,
} from '../utils/formatters';

interface BusinessEvaluationProps {
  projects: ProjectRecord[];
  teamMembers: TeamMember[];
  eventTypes: string[];
  onExportReport: (filteredProjects: ProjectRecord[]) => void;
}

type TimeframeOption = 'all' | 'this_quarter' | 'last_quarter' | 'last_90' | 'custom';
type TrendGranularity = 'monthly' | 'quarterly';

function getQuarterBounds(date: Date, offsetQuarters = 0): { start: string; end: string; label: string } {
  const year = date.getFullYear();
  const currentQ = Math.floor(date.getMonth() / 3); // 0..3
  const targetTotalQ = year * 4 + currentQ + offsetQuarters;
  const tYear = Math.floor(targetTotalQ / 4);
  const tQ = ((targetTotalQ % 4) + 4) % 4;
  const startMonth = tQ * 3;
  const endDate = new Date(tYear, startMonth + 3, 0);
  const startStr = `${tYear}-${String(startMonth + 1).padStart(2, '0')}-01`;
  const endStr = `${tYear}-${String(startMonth + 3).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;
  return { start: startStr, end: endStr, label: `Q${tQ + 1} ${tYear}` };
}

export function BusinessEvaluation({
  projects,
  teamMembers,
  eventTypes,
  onExportReport,
}: BusinessEvaluationProps) {
  const now = new Date();
  const thisQuarter = useMemo(() => getQuarterBounds(now, 0), []);
  const lastQuarter = useMemo(() => getQuarterBounds(now, -1), []);

  const [timeframe, setTimeframe] = useState<TimeframeOption>('all');
  const [customStart, setCustomStart] = useState(lastQuarter.start);
  const [customEnd, setCustomEnd] = useState(thisQuarter.end);
  const [selectedEventType, setSelectedEventType] = useState<string>('ALL');
  const [granularity, setGranularity] = useState<TrendGranularity>('monthly');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const filteredProjects = useMemo(() => {
    const today = new Date();
    const ninetyDaysAgo = new Date(today);
    ninetyDaysAgo.setDate(today.getDate() - 90);
    const ninetyISO = `${ninetyDaysAgo.getFullYear()}-${String(ninetyDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(ninetyDaysAgo.getDate()).padStart(2, '0')}`;

    return projects.filter((p) => {
      if (selectedEventType !== 'ALL' && p.eventType !== selectedEventType) {
        return false;
      }
      if (timeframe === 'all') return true;
      const d = p.startDate || '';
      if (!d) return false;
      if (timeframe === 'this_quarter') {
        return d >= thisQuarter.start && d <= thisQuarter.end;
      }
      if (timeframe === 'last_quarter') {
        return d >= lastQuarter.start && d <= lastQuarter.end;
      }
      if (timeframe === 'last_90') {
        return d >= ninetyISO;
      }
      if (timeframe === 'custom') {
        const afterStart = !customStart || d >= customStart;
        const beforeEnd = !customEnd || d <= customEnd;
        return afterStart && beforeEnd;
      }
      return true;
    });
  }, [projects, selectedEventType, timeframe, customStart, customEnd, thisQuarter, lastQuarter]);

  // Top KPI Aggregates
  const kpis = useMemo(() => {
    let ongoingCount = 0;
    let ongoingValue = 0;
    let upcomingCount = 0;
    let upcomingValue = 0;
    let totalBookedRevenue = 0;
    let totalProfit = 0;
    let totalPending = 0;
    let pendingProjectsCount = 0;

    for (const p of filteredProjects) {
      const m = computeProjectMetrics(p);
      if (p.stage === 'Ongoing') {
        ongoingCount += 1;
        ongoingValue += p.totalAmount;
      }
      if (p.stage === 'Upcoming') {
        upcomingCount += 1;
        upcomingValue += p.totalAmount;
      }
      if (p.stage !== 'On Hold') {
        totalBookedRevenue += p.totalAmount;
        totalProfit += m.expectedProfit;
      }
      if (m.pendingBalance > 0) {
        totalPending += m.pendingBalance;
        pendingProjectsCount += 1;
      }
    }

    const totalMarginPct =
      totalBookedRevenue > 0 ? (totalProfit / totalBookedRevenue) * 100 : 0;

    return {
      ongoingCount,
      ongoingValue,
      upcomingCount,
      upcomingValue,
      totalBookedRevenue,
      totalProfit,
      totalMarginPct,
      totalPending,
      pendingProjectsCount,
    };
  }, [filteredProjects]);

  // 1. Revenue & Profit by Event Type
  const byEventType = useMemo(() => {
    const map = new Map<
      string,
      { type: string; count: number; revenue: number; profit: number }
    >();
    for (const p of filteredProjects) {
      if (p.stage === 'On Hold') continue;
      const m = computeProjectMetrics(p);
      const curr = map.get(p.eventType) ?? {
        type: p.eventType,
        count: 0,
        revenue: 0,
        profit: 0,
      };
      curr.count += 1;
      curr.revenue += p.totalAmount;
      curr.profit += m.expectedProfit;
      map.set(p.eventType, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredProjects]);

  const maxEventRevenue = useMemo(
    () => Math.max(1, ...byEventType.map((d) => d.revenue)),
    [byEventType],
  );

  // 2. Monthly / Quarterly Trend
  const trendData = useMemo(() => {
    const bucket = new Map<
      string,
      { key: string; label: string; revenue: number; profit: number; count: number }
    >();

    for (const p of filteredProjects) {
      if (!p.startDate) continue;
      const [yearStr, monthStr] = p.startDate.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);
      if (!year || !month) continue;
      const m = computeProjectMetrics(p);

      let key = '';
      let label = '';
      if (granularity === 'monthly') {
        key = `${year}-${String(month).padStart(2, '0')}`;
        const dt = new Date(year, month - 1, 1);
        label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      } else {
        const q = Math.floor((month - 1) / 3) + 1;
        key = `${year}-Q${q}`;
        label = `Q${q} '${String(year).slice(-2)}`;
      }

      const curr = bucket.get(key) ?? { key, label, revenue: 0, profit: 0, count: 0 };
      curr.count += 1;
      if (p.stage !== 'On Hold') {
        curr.revenue += p.totalAmount;
        curr.profit += m.expectedProfit;
      }
      bucket.set(key, curr);
    }

    return Array.from(bucket.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [filteredProjects, granularity]);

  const maxTrendRevenue = useMemo(
    () => Math.max(1, ...trendData.map((d) => d.revenue)),
    [trendData],
  );

  // 3. Location Performance
  const byLocation = useMemo(() => {
    const map = new Map<
      string,
      { city: string; count: number; revenue: number; profit: number }
    >();
    for (const p of filteredProjects) {
      const city = p.city.trim() || 'Unspecified';
      const m = computeProjectMetrics(p);
      const curr = map.get(city) ?? { city, count: 0, revenue: 0, profit: 0 };
      curr.count += 1;
      if (p.stage !== 'On Hold') {
        curr.revenue += p.totalAmount;
        curr.profit += m.expectedProfit;
      }
      map.set(city, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredProjects]);

  const maxCityRevenue = useMemo(
    () => Math.max(1, ...byLocation.map((d) => d.revenue)),
    [byLocation],
  );

  // 4. Team Workload & Performance Matrix
  const teamMatrix = useMemo(() => {
    return teamMembers
      .map((member) => {
        let ongoing = 0;
        let upcoming = 0;
        let completed = 0;
        let ledCount = 0;
        let totalValueHandled = 0;
        let totalValueLed = 0;

        for (const p of filteredProjects) {
          const isAssigned = p.assignedMembers.includes(member.id);
          const isLead = p.leadOwner === member.id;
          if (!isAssigned && !isLead) continue;

          if (p.stage === 'Ongoing') ongoing += 1;
          else if (p.stage === 'Upcoming') upcoming += 1;
          else if (p.stage === 'Completed') completed += 1;

          if (isLead) {
            ledCount += 1;
            totalValueLed += p.totalAmount;
          }
          totalValueHandled += p.totalAmount;
        }

        return {
          member,
          ongoing,
          upcoming,
          completed,
          ledCount,
          totalAssigned: ongoing + upcoming + completed,
          totalValueHandled,
          totalValueLed,
        };
      })
      .sort((a, b) => b.totalValueHandled - a.totalValueHandled);
  }, [filteredProjects, teamMembers]);

  const maxMemberValue = useMemo(
    () => Math.max(1, ...teamMatrix.map((t) => t.totalValueHandled)),
    [teamMatrix],
  );

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <section className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8E352E]">
            <CalendarRange className="w-4 h-4 text-[#C45D28]" aria-hidden="true" />
            <span>Evaluation Window</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5ECE0] rounded-lg border border-[#E4D5C3]/70">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'this_quarter', label: thisQuarter.label },
                { id: 'last_quarter', label: lastQuarter.label },
                { id: 'last_90', label: 'Last 90 Days' },
                { id: 'custom', label: 'Custom Range' },
              ] as { id: TimeframeOption; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTimeframe(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  timeframe === opt.id
                    ? 'bg-[#C45D28] text-[#FFFDF9]'
                    : 'text-[#6C5A4E] hover:text-[#2A1F1A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {timeframe === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                aria-label="Start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-xs tabular-nums"
              />
              <span className="text-[#6C5A4E]">to</span>
              <input
                type="date"
                aria-label="End date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-xs tabular-nums"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by event type"
            value={selectedEventType}
            onChange={(e) => setSelectedEventType(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-xs font-medium text-[#2A1F1A] focus:outline-none focus:border-[#C45D28] cursor-pointer"
          >
            <option value="ALL">All Event Types</option>
            {eventTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onExportReport(filteredProjects)}
            className="px-3.5 py-2 rounded-lg border border-[#8E352E] text-[#8E352E] hover:bg-[#8E352E] hover:text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Export Filtered Report (.xlsx)
          </button>
        </div>
      </section>

      {/* Top 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6C5A4E]">
            <span>Ongoing Projects</span>
            <Briefcase className="w-4 h-4 text-[#B4690E]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
            <span className="font-serif text-3xl font-semibold text-[#2A1F1A]">
              {kpis.ongoingCount}
            </span>
            <span className="font-mono text-sm font-semibold text-[#B4690E]">
              {formatINR(kpis.ongoingValue)}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#6C5A4E]">Active pipeline value in execution</p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6C5A4E]">
            <span>Upcoming Projects</span>
            <CalendarRange className="w-4 h-4 text-[#3B5978]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
            <span className="font-serif text-3xl font-semibold text-[#2A1F1A]">
              {kpis.upcomingCount}
            </span>
            <span className="font-mono text-sm font-semibold text-[#3B5978]">
              {formatINR(kpis.upcomingValue)}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#6C5A4E]">Confirmed upcoming departures</p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6C5A4E]">
            <span>Revenue Booked &amp; Margin</span>
            <TrendingUp className="w-4 h-4 text-[#2E6F40]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
            <span className="font-mono text-2xl font-semibold text-[#2A1F1A]">
              {formatCompactINR(kpis.totalBookedRevenue)}
            </span>
            <span className="font-mono text-sm font-semibold text-[#2E6F40]">
              {kpis.totalMarginPct.toFixed(1)}% margin
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#6C5A4E] tabular-nums">
            Net profit: {formatINR(kpis.totalProfit)}
          </p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6C5A4E]">
            <span>Pending Client Collections</span>
            <IndianRupee className="w-4 h-4 text-[#9E2A2B]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
            <span className="font-mono text-2xl font-semibold text-[#9E2A2B]">
              {formatCompactINR(kpis.totalPending)}
            </span>
            <span className="text-xs font-medium text-[#6C5A4E]">
              {kpis.pendingProjectsCount} accounts
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#6C5A4E] tabular-nums">
            {formatINR(kpis.totalPending)} total receivable
          </p>
        </div>
      </section>

      {/* Empty Filter Check */}
      {filteredProjects.length === 0 ? (
        <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-12 text-center">
          <h3 className="font-serif text-xl font-semibold text-[#2A1F1A]">
            No projects match these evaluation filters
          </h3>
          <p className="text-sm text-[#6C5A4E] mt-2">
            Try switching to &ldquo;All Time&rdquo; or clearing the event type filter.
          </p>
        </div>
      ) : (
        <>
          {/* Charts Row 1: Revenue & Profit by Event Type + Monthly/Quarterly Growth */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Revenue & Profit by Event Type */}
            <section className="lg:col-span-6 bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E4D5C3]/70">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-[#2A1F1A]">
                      Revenue &amp; Profit by Event Type
                    </h3>
                    <p className="text-xs text-[#6C5A4E] mt-0.5">
                      Comparing booked revenue against net profit &amp; margin %
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] font-medium text-[#6C5A4E]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#C45D28]" />
                      Revenue
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#2E6F40]" />
                      Profit
                    </span>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  {byEventType.map((item) => {
                    const revWidth = Math.max(4, (item.revenue / maxEventRevenue) * 100);
                    const profWidth = Math.max(
                      item.profit > 0 ? 3 : 0,
                      (Math.max(0, item.profit) / maxEventRevenue) * 100,
                    );
                    const margin = item.revenue > 0 ? (item.profit / item.revenue) * 100 : 0;

                    return (
                      <div key={item.type} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#2A1F1A]">
                            {item.type}{' '}
                            <span className="font-normal text-[#6C5A4E]">({item.count})</span>
                          </span>
                          <span className="font-mono tabular-nums text-[#2A1F1A]">
                            {formatCompactINR(item.revenue)}{' '}
                            <span className="text-[#2E6F40] font-medium">
                              · {formatCompactINR(item.profit)} ({margin.toFixed(0)}%)
                            </span>
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="w-full h-2.5 bg-[#F5ECE0] rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-[#C45D28] rounded-sm transition-all duration-300"
                              style={{ width: `${revWidth}%` }}
                            />
                          </div>
                          <div className="w-full h-2 bg-[#F5ECE0] rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-[#2E6F40] rounded-sm transition-all duration-300"
                              style={{ width: `${profWidth}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Monthly / Quarterly Business Growth */}
            <section className="lg:col-span-6 bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E4D5C3]/70">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-[#2A1F1A]">
                      Business Volume &amp; Revenue Trend
                    </h3>
                    <p className="text-xs text-[#6C5A4E] mt-0.5">
                      Project revenue and volume across time periods
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-[#F5ECE0] rounded-lg border border-[#E4D5C3]/70">
                    <button
                      type="button"
                      onClick={() => setGranularity('monthly')}
                      className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                        granularity === 'monthly'
                          ? 'bg-[#8E352E] text-[#FFFDF9]'
                          : 'text-[#6C5A4E] hover:text-[#2A1F1A]'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setGranularity('quarterly')}
                      className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                        granularity === 'quarterly'
                          ? 'bg-[#8E352E] text-[#FFFDF9]'
                          : 'text-[#6C5A4E] hover:text-[#2A1F1A]'
                      }`}
                    >
                      Quarterly
                    </button>
                  </div>
                </div>

                {trendData.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#6C5A4E]">
                    No dated projects available in this range.
                  </p>
                ) : (
                  <div className="mt-6">
                    {/* Interactive SVG Bar + Volume Chart */}
                    <div className="relative h-56 flex items-end justify-between gap-2 pt-8 pb-2 border-b border-[#E4D5C3]">
                      {trendData.map((d, idx) => {
                        const heightPct = Math.max(8, Math.round((d.revenue / maxTrendRevenue) * 100));
                        const isHovered = hoveredBarIdx === idx;
                        return (
                          <div
                            key={d.key}
                            onMouseEnter={() => setHoveredBarIdx(idx)}
                            onMouseLeave={() => setHoveredBarIdx(null)}
                            className="flex-1 h-full flex flex-col justify-end items-center group relative cursor-pointer"
                          >
                            {isHovered && (
                              <div className="absolute -top-2 z-20 px-2.5 py-1.5 rounded-lg bg-[#2A1F1A] text-[#FFFDF9] text-[11px] whitespace-nowrap shadow-md pointer-events-none tabular-nums">
                                <div className="font-semibold">{d.label}</div>
                                <div className="font-mono">Rev: {formatCompactINR(d.revenue)}</div>
                                <div className="font-mono text-[#E4D5C3]">
                                  {d.count} project{d.count === 1 ? '' : 's'}
                                </div>
                              </div>
                            )}
                            <span className="text-[10px] font-mono text-[#6C5A4E] mb-1 tabular-nums">
                              {d.count}x
                            </span>
                            <div
                              className="w-full max-w-[44px] rounded-t-md transition-all duration-200"
                              style={{
                                height: `${heightPct}%`,
                                backgroundColor: isHovered ? '#8E352E' : '#C45D28',
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2">
                      {trendData.map((d) => (
                        <div
                          key={d.key}
                          className="flex-1 text-center text-[11px] font-medium text-[#6C5A4E] truncate"
                        >
                          {d.label}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Row 2: Location Performance + Team Workload Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Location Performance */}
            <section className="lg:col-span-5 bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#E4D5C3]/70">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#2A1F1A]">
                    Location Performance
                  </h3>
                  <p className="text-xs text-[#6C5A4E] mt-0.5">
                    Top destinations by booked value &amp; volume
                  </p>
                </div>
                <MapPin className="w-4 h-4 text-[#C45D28]" aria-hidden="true" />
              </div>

              <div className="mt-4 space-y-3.5">
                {byLocation.slice(0, 7).map((loc) => {
                  const pct = Math.max(6, (loc.revenue / maxCityRevenue) * 100);
                  return (
                    <div key={loc.city} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#2A1F1A] truncate">
                          {loc.city}
                        </span>
                        <span className="font-mono tabular-nums text-[#6C5A4E] shrink-0">
                          {loc.count} proj ·{' '}
                          <strong className="text-[#2A1F1A]">{formatCompactINR(loc.revenue)}</strong>
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#F5ECE0] rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-[#B4690E] rounded-sm"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Team Workload & Performance Matrix */}
            <section className="lg:col-span-7 bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#E4D5C3]/70">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#2A1F1A]">
                    Team Workload &amp; Value Matrix
                  </h3>
                  <p className="text-xs text-[#6C5A4E] mt-0.5">
                    Ongoing/completed counts &amp; total portfolio value managed per person
                  </p>
                </div>
                <Crown className="w-4 h-4 text-[#8E352E]" aria-hidden="true" />
              </div>

              {teamMatrix.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#6C5A4E]">
                  No team members added yet. Add team members in Team &amp; Data settings to track individual workload.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4D5C3] text-[11px] font-semibold text-[#6C5A4E]">
                        <th className="py-2 pr-3">Team Member</th>
                        <th className="py-2 px-2 text-right">Ongoing</th>
                        <th className="py-2 px-2 text-right">Upcoming</th>
                        <th className="py-2 px-2 text-right">Completed</th>
                        <th className="py-2 px-2 text-right">Led</th>
                        <th className="py-2 pl-3 text-right">Value Handled</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4D5C3]/60 text-xs">
                      {teamMatrix.map((row) => {
                        const barPct = Math.max(
                          row.totalValueHandled > 0 ? 6 : 0,
                          (row.totalValueHandled / maxMemberValue) * 100,
                        );
                        return (
                          <tr key={row.member.id}>
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-semibold text-[#FFFDF9] shrink-0"
                                  style={{ backgroundColor: row.member.badgeColor }}
                                >
                                  {row.member.initials}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-semibold text-[#2A1F1A] truncate">
                                    {row.member.fullName}
                                  </div>
                                  <div className="text-[11px] text-[#6C5A4E] truncate">
                                    {row.member.role}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-[#B4690E]">
                              {row.ongoing}
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums text-[#3B5978]">
                              {row.upcoming}
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums text-[#2E6F40]">
                              {row.completed}
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums font-medium text-[#8E352E]">
                              {row.ledCount}
                            </td>
                            <td className="py-3 pl-3 text-right tabular-nums min-w-[140px]">
                              <div className="font-mono font-semibold text-[#2A1F1A]">
                                {formatINR(row.totalValueHandled)}
                              </div>
                              <div className="mt-1 w-full h-1.5 bg-[#F5ECE0] rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${barPct}%`,
                                    backgroundColor: row.member.badgeColor,
                                  }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

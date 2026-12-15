import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Crown,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MilestoneItem,
  ProjectRecord,
  ProjectStage,
  TeamMember,
  TeamMemberId,
} from '../types/operations';
import {
  computeProjectMetrics,
  createDefaultMilestones,
  formatINR,
  getTodayISO,
} from '../utils/formatters';

interface ProjectDrawerProps {
  isOpen: boolean;
  project: ProjectRecord | null; // null = create mode
  nextProjectId: string;
  currentMemberId: TeamMemberId;
  teamMembers: TeamMember[];
  eventTypes: string[];
  onAddCustomEventType: (newType: string) => void;
  onOpenTeamSettings: () => void;
  onClose: () => void;
  onSave: (record: ProjectRecord, isNew: boolean) => void;
  onDelete: (projectId: string) => void;
}

export function ProjectDrawer({
  isOpen,
  project,
  nextProjectId,
  currentMemberId,
  teamMembers,
  eventTypes,
  onAddCustomEventType,
  onOpenTeamSettings,
  onClose,
  onSave,
  onDelete,
}: ProjectDrawerProps) {
  const isNew = !project;

  const [form, setForm] = useState<ProjectRecord>(() =>
    createInitialForm(
      project,
      nextProjectId,
      currentMemberId,
      teamMembers,
      eventTypes[0] || 'Corporate Events',
    ),
  );
  const [newMilestoneText, setNewMilestoneText] = useState('');
  const [addingCustomType, setAddingCustomType] = useState(false);
  const [customTypeInput, setCustomTypeInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(
        createInitialForm(
          project,
          nextProjectId,
          currentMemberId,
          teamMembers,
          eventTypes[0] || 'Corporate Events',
        ),
      );
      setNewMilestoneText('');
      setAddingCustomType(false);
      setCustomTypeInput('');
      setConfirmDelete(false);
      setFormError('');
    }
  }, [isOpen, project, nextProjectId, currentMemberId, teamMembers, eventTypes]);

  if (!isOpen) return null;

  const liveMetrics = computeProjectMetrics(form);

  const toggleMember = (id: TeamMemberId) => {
    setForm((prev) => {
      const exists = prev.assignedMembers.includes(id);
      if (exists) {
        const remaining = prev.assignedMembers.filter((m) => m !== id);
        const nextLead =
          prev.leadOwner === id ? remaining[0] ?? '' : prev.leadOwner;
        return { ...prev, assignedMembers: remaining, leadOwner: nextLead };
      }
      const nextAssigned = [...prev.assignedMembers, id];
      return {
        ...prev,
        assignedMembers: nextAssigned,
        leadOwner: prev.leadOwner || id,
      };
    });
  };

  const setLeadOwner = (id: TeamMemberId) => {
    setForm((prev) => ({
      ...prev,
      leadOwner: id,
      assignedMembers: prev.assignedMembers.includes(id)
        ? prev.assignedMembers
        : [...prev.assignedMembers, id],
    }));
  };

  const toggleMilestone = (id: string) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) =>
        m.id === id ? { ...m, completed: !m.completed } : m,
      ),
    }));
  };

  const handleAddMilestone = () => {
    const label = newMilestoneText.trim();
    if (!label) return;
    const item: MilestoneItem = {
      id: `ms-${Date.now()}`,
      label,
      completed: false,
    };
    setForm((prev) => ({
      ...prev,
      milestones: [...prev.milestones, item],
    }));
    setNewMilestoneText('');
  };

  const handleRemoveMilestone = (id: string) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((m) => m.id !== id),
    }));
  };

  const handleSaveCustomType = () => {
    const cleaned = customTypeInput.trim();
    if (!cleaned) return;
    onAddCustomEventType(cleaned);
    setForm((prev) => ({ ...prev, eventType: cleaned }));
    setCustomTypeInput('');
    setAddingCustomType(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Please enter a project or event name.');
      return;
    }
    if (!form.clientName.trim()) {
      setFormError('Please enter a client or customer name.');
      return;
    }
    const now = new Date().toISOString();
    onSave(
      {
        ...form,
        name: form.name.trim(),
        clientName: form.clientName.trim(),
        companyName: form.companyName.trim(),
        city: form.city.trim(),
        venue: form.venue.trim(),
        updatedAt: now,
        createdAt: form.createdAt || now,
      },
      isNew,
    );
  };

  const paymentBadgeClass =
    liveMetrics.paymentStatus === 'Paid in Full'
      ? 'text-[#2E6F40] bg-[#2E6F40]/12'
      : liveMetrics.paymentStatus === 'Partially Paid'
        ? 'text-[#B4690E] bg-[#B4690E]/12'
        : 'text-[#9E2A2B] bg-[#9E2A2B]/12';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#2A1F1A]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Add New Project' : `Edit ${form.name}`}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl bg-[#FFFDF9] border-l border-[#E4D5C3] h-full flex flex-col shadow-xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-[#F5ECE0]/80 border-b border-[#E4D5C3] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#6C5A4E]">
              <span className="font-mono font-semibold text-[#8E352E]">{form.id}</span>
              <span aria-hidden="true">·</span>
              <span>{isNew ? 'New Project Entry' : 'Update Operations Record'}</span>
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#2A1F1A] truncate mt-0.5">
              {isNew ? 'Create Project / Event' : form.name || 'Edit Project'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 rounded-lg text-[#6C5A4E] hover:text-[#2A1F1A] hover:bg-[#EDE0CE] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#9E2A2B]/10 border border-[#9E2A2B]/30 text-xs font-medium text-[#9E2A2B]"
            >
              {formError}
            </div>
          )}

          {/* Core Identity */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider">
              1. Project &amp; Client Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Project ID
                </label>
                <input
                  type="text"
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F5ECE0]/50 border border-[#E4D5C3] text-sm font-mono text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Project / Event Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter project or event name"
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Customer / Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.clientName}
                  onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                  placeholder="Contact person full name"
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Company / Organization
                </label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  placeholder="Company or organization"
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Contact Phone
                </label>
                <input
                  type="text"
                  value={form.clientPhone}
                  onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                  placeholder="+91 ..."
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={form.clientEmail}
                  onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
                  placeholder="client@company.com"
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#6C5A4E]">
                    Event / Project Type
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddingCustomType((prev) => !prev)}
                    className="text-[11px] font-medium text-[#C45D28] hover:text-[#8E352E] cursor-pointer"
                  >
                    {addingCustomType ? 'Cancel' : '+ Custom type'}
                  </button>
                </div>
                {addingCustomType ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customTypeInput}
                      onChange={(e) => setCustomTypeInput(e.target.value)}
                      placeholder="New category..."
                      className="flex-1 px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#C45D28] text-sm text-[#2A1F1A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomType}
                      className="px-3 py-2 rounded-lg bg-[#C45D28] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    value={form.eventType}
                    onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                  >
                    {eventTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                    {!eventTypes.includes(form.eventType) && (
                      <option value={form.eventType}>{form.eventType}</option>
                    )}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Current Pipeline Stage
                </label>
                <select
                  value={form.stage}
                  onChange={(e) => setForm({ ...form, stage: e.target.value as ProjectStage })}
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm font-medium text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                >
                  <option value="Upcoming">Upcoming / Lead</option>
                  <option value="Ongoing">Ongoing / Active</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                </select>
              </div>
            </div>
          </div>

          {/* Location & Dates */}
          <div className="pt-5 border-t border-[#E4D5C3]/70 space-y-4">
            <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider">
              2. Destination, Logistics &amp; Timeline
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  City / Destination
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City or region"
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Venue / Property
                </label>
                <input
                  type="text"
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  placeholder="Hotel, camp, or venue name"
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] tabular-nums focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] tabular-nums focus:outline-none focus:border-[#C45D28]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                Travel &amp; On-Site Notes
              </label>
              <textarea
                rows={2}
                value={form.travelNotes}
                onChange={(e) => setForm({ ...form, travelNotes: e.target.value })}
                placeholder="Flight logistics, permits, crew notes, or setup requirements..."
                className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
              />
            </div>
          </div>

          {/* Team Assignment */}
          <div className="pt-5 border-t border-[#E4D5C3]/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider">
                3. Team Assignment (&ldquo;Who is Working on It&rdquo;)
              </h3>
              <button
                type="button"
                onClick={onOpenTeamSettings}
                className="text-xs font-medium text-[#C45D28] hover:text-[#8E352E] underline underline-offset-4 cursor-pointer"
              >
                Manage team members
              </button>
            </div>

            {teamMembers.length === 0 ? (
              <div className="p-4 rounded-lg bg-[#F5ECE0]/55 border border-[#E4D5C3] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#6C5A4E]">
                  No team members configured yet. Projects can be saved unassigned or you can add team members.
                </p>
                <button
                  type="button"
                  onClick={onOpenTeamSettings}
                  className="px-3 py-1.5 rounded-lg bg-[#C45D28] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  + Add Team Member
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {teamMembers.map((member) => {
                  const isAssigned = form.assignedMembers.includes(member.id);
                  const isLead = form.leadOwner === member.id;
                  return (
                    <div
                      key={member.id}
                      className={`rounded-lg border p-2.5 transition-colors ${
                        isAssigned
                          ? 'bg-[#F5ECE0]/70 border-[#C45D28]'
                          : 'bg-[#FFFDF9] border-[#E4D5C3]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleMember(member.id)}
                        className="w-full flex items-center gap-2 text-left cursor-pointer"
                      >
                        <span
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-semibold text-[#FFFDF9] shrink-0"
                          style={{
                            backgroundColor: isAssigned ? member.badgeColor : '#CBB69E',
                          }}
                        >
                          {member.initials}
                        </span>
                        <span className="text-xs font-semibold text-[#2A1F1A] truncate">
                          {member.name}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLeadOwner(member.id)}
                        className={`mt-2 w-full py-1 px-2 rounded text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isLead
                            ? 'bg-[#C45D28] text-[#FFFDF9]'
                            : 'bg-[#EDE0CE]/60 text-[#6C5A4E] hover:text-[#2A1F1A]'
                        }`}
                      >
                        <Crown className="w-3 h-3" aria-hidden="true" />
                        <span>{isLead ? 'Lead Owner' : 'Set Lead'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Milestones */}
          <div className="pt-5 border-t border-[#E4D5C3]/70 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider">
                4. Milestone Checklist
              </h3>
              <span className="font-mono text-xs font-semibold text-[#2A1F1A] tabular-nums">
                {liveMetrics.milestoneCompletedCount}/{liveMetrics.milestoneTotalCount} (
                {liveMetrics.milestoneProgressPct}%)
              </span>
            </div>

            <div className="w-full h-2 bg-[#EDE0CE] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C45D28] rounded-full transition-all duration-200"
                style={{ width: `${liveMetrics.milestoneProgressPct}%` }}
              />
            </div>

            <ul className="space-y-2">
              {form.milestones.map((ms) => (
                <li
                  key={ms.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F5ECE0]/45 border border-[#E4D5C3]/70"
                >
                  <button
                    type="button"
                    onClick={() => toggleMilestone(ms.id)}
                    className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                  >
                    {ms.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#2E6F40] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-[#6C5A4E] shrink-0" />
                    )}
                    <span
                      className={`text-sm ${
                        ms.completed ? 'line-through text-[#6C5A4E]' : 'text-[#2A1F1A]'
                      }`}
                    >
                      {ms.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveMilestone(ms.id)}
                    aria-label={`Remove milestone ${ms.label}`}
                    className="text-[#6C5A4E] hover:text-[#9E2A2B] p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex gap-2">
              <input
                type="text"
                value={newMilestoneText}
                onChange={(e) => setNewMilestoneText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMilestone();
                  }
                }}
                placeholder="Add custom milestone step..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
              />
              <button
                type="button"
                onClick={handleAddMilestone}
                className="px-3.5 py-2 rounded-lg border border-[#E4D5C3] bg-[#F5ECE0] hover:bg-[#EDE0CE] text-xs font-semibold text-[#2A1F1A] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Step</span>
              </button>
            </div>
          </div>

          {/* Financials & Payment Collection */}
          <div className="pt-5 border-t border-[#E4D5C3]/70 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider">
                5. Financials &amp; Payment Collection
              </h3>
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${paymentBadgeClass}`}>
                {liveMetrics.paymentStatus}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Total Deal / Project Amount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={form.totalAmount}
                  onChange={(e) =>
                    setForm({ ...form, totalAmount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm font-mono tabular-nums text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Advance / Payment Received (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={form.advanceReceived}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      advanceReceived: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm font-mono tabular-nums text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Estimated Cost (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={form.estimatedCost}
                  onChange={(e) =>
                    setForm({ ...form, estimatedCost: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm font-mono tabular-nums text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Actual Cost (₹) <span className="text-[11px] font-normal">(if settled/updated)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={form.actualCost}
                  onChange={(e) =>
                    setForm({ ...form, actualCost: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm font-mono tabular-nums text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6C5A4E] mb-1">
                  Balance Due Date
                </label>
                <input
                  type="date"
                  value={form.paymentDueDate || ''}
                  onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#E4D5C3] text-sm tabular-nums text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-[#F5ECE0]/70 border border-[#E4D5C3] tabular-nums">
              <div>
                <div className="text-[11px] text-[#6C5A4E]">Pending Balance</div>
                <div
                  className={`font-mono text-sm font-semibold mt-0.5 ${
                    liveMetrics.pendingBalance > 0 ? 'text-[#9E2A2B]' : 'text-[#2E6F40]'
                  }`}
                >
                  {formatINR(liveMetrics.pendingBalance)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6C5A4E]">
                  {form.actualCost > 0 ? 'Actual Profit' : 'Expected Profit'}
                </div>
                <div
                  className={`font-mono text-sm font-semibold mt-0.5 ${
                    liveMetrics.expectedProfit >= 0 ? 'text-[#2E6F40]' : 'text-[#9E2A2B]'
                  }`}
                >
                  {formatINR(liveMetrics.expectedProfit)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6C5A4E]">Profit Margin</div>
                <div
                  className={`font-mono text-sm font-semibold mt-0.5 ${
                    liveMetrics.profitMarginPct >= 20
                      ? 'text-[#2E6F40]'
                      : liveMetrics.profitMarginPct >= 0
                        ? 'text-[#B4690E]'
                        : 'text-[#9E2A2B]'
                  }`}
                >
                  {liveMetrics.profitMarginPct.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Drawer Footer */}
        <div className="px-6 py-4 bg-[#F5ECE0]/80 border-t border-[#E4D5C3] flex flex-wrap items-center justify-between gap-3">
          {!isNew ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#9E2A2B]">Delete permanently?</span>
                <button
                  type="button"
                  onClick={() => onDelete(form.id)}
                  className="px-3 py-1.5 rounded-md bg-[#9E2A2B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#6C5A4E] hover:text-[#2A1F1A] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#9E2A2B] hover:bg-[#9E2A2B]/10 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Project</span>
              </button>
            )
          ) : (
            <span className="text-xs text-[#6C5A4E]">Saved automatically to workspace</span>
          )}

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E4D5C3] bg-[#FFFDF9] hover:bg-[#EDE0CE] text-sm font-medium text-[#2A1F1A] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2 rounded-lg bg-[#C45D28] hover:bg-[#AD4F1F] text-[#FFFDF9] text-sm font-semibold transition-colors cursor-pointer"
            >
              {isNew ? 'Create Project' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function createInitialForm(
  project: ProjectRecord | null,
  nextProjectId: string,
  currentMemberId: TeamMemberId,
  teamMembers: TeamMember[],
  defaultEventType: string,
): ProjectRecord {
  if (project) {
    return {
      ...project,
      milestones: project.milestones.map((m) => ({ ...m })),
      assignedMembers: [...project.assignedMembers],
    };
  }
  const today = getTodayISO();
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 14);
  const endDefault = new Date();
  endDefault.setDate(endDefault.getDate() + 17);
  const toISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const validMember = teamMembers.find((m) => m.id === currentMemberId);
  const initialAssigned = validMember ? [validMember.id] : [];
  const initialLead = validMember ? validMember.id : '';

  return {
    id: nextProjectId,
    name: '',
    clientName: '',
    companyName: '',
    clientPhone: '',
    clientEmail: '',
    eventType: defaultEventType,
    city: '',
    venue: '',
    travelNotes: '',
    startDate: toISO(nextWeek),
    endDate: toISO(endDefault),
    stage: 'Upcoming',
    milestones: createDefaultMilestones(0),
    assignedMembers: initialAssigned,
    leadOwner: initialLead,
    totalAmount: 0,
    advanceReceived: 0,
    estimatedCost: 0,
    actualCost: 0,
    paymentDueDate: today,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

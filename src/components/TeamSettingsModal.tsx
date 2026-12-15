import React, { useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import type { TeamMember } from '../types/operations';
import { TEAM_BADGE_COLORS, getInitials } from '../utils/formatters';

interface TeamSettingsModalProps {
  isOpen: boolean;
  teamMembers: TeamMember[];
  onClose: () => void;
  onAddTeamMember: (member: TeamMember) => Promise<void>;
  onRemoveTeamMember: (memberId: string) => Promise<void>;
  onClearAllProjects: () => Promise<void>;
}

export function TeamSettingsModal({
  isOpen,
  teamMembers,
  onClose,
  onAddTeamMember,
  onRemoveTeamMember,
  onClearAllProjects,
}: TeamSettingsModalProps) {
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberError, setMemberError] = useState('');
  const [busy, setBusy] = useState(false);

  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullName = memberName.trim();
    if (!fullName) {
      setMemberError('Enter the team member name.');
      return;
    }

    const firstName = fullName.split(/\s+/)[0];
    const member: TeamMember = {
      id: `tm-${Date.now()}`,
      name: firstName,
      fullName,
      role: memberRole.trim() || 'Operations Team',
      initials: getInitials(fullName),
      email: memberEmail.trim(),
      pin: '',
      badgeColor: TEAM_BADGE_COLORS[teamMembers.length % TEAM_BADGE_COLORS.length],
    };

    setBusy(true);
    setMemberError('');
    try {
      await onAddTeamMember(member);
      setMemberName('');
      setMemberRole('');
      setMemberEmail('');
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : 'Unable to add team member.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2A1F1A]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Team directory and workspace settings"
    >
      <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        <div className="px-5 py-4 bg-[#F5ECE0]/80 border-b border-[#E4D5C3] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#2A1F1A]">
              Team Directory &amp; Settings
            </h2>
            <p className="text-xs text-[#6C5A4E]">Saved automatically in this browser</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[#6C5A4E] hover:text-[#2A1F1A] hover:bg-[#EDE0CE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Team Directory */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider">
              Team Members ({teamMembers.length})
            </h3>

            {teamMembers.length === 0 ? (
              <p className="text-xs text-[#6C5A4E] py-2">
                No team members added yet. Add members below to assign project owners and track workload.
              </p>
            ) : (
              <ul className="divide-y divide-[#E4D5C3]/70 border border-[#E4D5C3] rounded-lg overflow-hidden">
                {teamMembers.map((m) => (
                  <li
                    key={m.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-[#FFFDF9]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-semibold text-[#FFFDF9] shrink-0"
                        style={{ backgroundColor: m.badgeColor }}
                      >
                        {m.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#2A1F1A] truncate">
                          {m.fullName}
                        </div>
                        <div className="text-[11px] text-[#6C5A4E] truncate">
                          {m.role}
                          {m.email ? ` · ${m.email}` : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveTeamMember(m.id)}
                      aria-label={`Remove ${m.fullName}`}
                      className="p-1.5 rounded-md text-[#6C5A4E] hover:text-[#9E2A2B] hover:bg-[#9E2A2B]/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form
              onSubmit={handleAddMember}
              className="p-3.5 rounded-lg bg-[#F5ECE0]/55 border border-[#E4D5C3] space-y-2.5"
            >
              <div className="text-xs font-semibold text-[#2A1F1A] flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-[#C45D28]" aria-hidden="true" />
                <span>Add Team Member</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={memberName}
                  onChange={(e) => {
                    setMemberName(e.target.value);
                    if (memberError) setMemberError('');
                  }}
                  placeholder="Full name *"
                  className="px-3 py-1.5 rounded-md bg-[#FFFDF9] border border-[#E4D5C3] text-xs text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
                <input
                  type="text"
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value)}
                  placeholder="Role (e.g. Operations)"
                  className="px-3 py-1.5 rounded-md bg-[#FFFDF9] border border-[#E4D5C3] text-xs text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
                <input
                  type="email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="sm:col-span-2 px-3 py-1.5 rounded-md bg-[#FFFDF9] border border-[#E4D5C3] text-xs text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                />
              </div>
              {memberError && (
                <p className="text-xs font-medium text-[#9E2A2B]">{memberError}</p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-1.5 rounded-md bg-[#C45D28] hover:bg-[#AD4F1F] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Adding...' : 'Add to Team'}
              </button>
            </form>
          </div>

          {/* Clear Projects */}
          <div className="pt-4 border-t border-[#E4D5C3]/70 space-y-2.5">
            <div className="text-xs font-semibold text-[#6C5A4E]">Workspace Data</div>
            <p className="text-xs text-[#6C5A4E]">
              All records are saved locally in your browser storage. Export an Excel report anytime for backup, or clear saved projects below.
            </p>
            {confirmClear ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAllProjects();
                    setConfirmClear(false);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#9E2A2B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  Confirm Clear All Projects
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 text-xs text-[#6C5A4E] hover:text-[#2A1F1A] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E4D5C3] hover:bg-[#9E2A2B]/10 text-xs font-medium text-[#9E2A2B] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All Projects</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

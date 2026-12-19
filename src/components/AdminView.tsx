import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle,
  ChevronLeft,
  Search,
  ShieldAlert,
  UserCog,
} from 'lucide-react';
import {
  AuditLogEntry,
  canModerateTarget,
  ModerationAction,
  PrivateProfile,
  PublicProfile,
  ROLE_LABELS,
  SuspendDuration,
  UserRole,
} from '../shared/types';
import { apiRequest } from '../lib/api';

interface AdminOverview {
  users: PublicProfile[];
  auditLogs: AuditLogEntry[];
  activeRoomsCount: number;
  pendingOrdersCount: number;
}

interface AdminViewProps {
  currentUser: PrivateProfile;
  onBack: () => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

function normalizeInputId(raw: string): string {
  const cleaned = raw.trim();
  if (/^\d+$/.test(cleaned)) return `PP-${cleaned}`;
  return cleaned;
}

export function AdminView({ currentUser, onBack, onToast }: AdminViewProps) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [selectedId, setSelectedId] = useState('');

  // Direct Ban/Suspend/Restore by typing User ID number
  const [idInput, setIdInput] = useState('');
  const [quickAction, setQuickAction] = useState<ModerationAction>('ban');
  const [quickDuration, setQuickDuration] = useState<SuspendDuration>('3d');
  const [quickReason, setQuickReason] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);

  // Table search & selected user actions
  const [searchQuery, setSearchQuery] = useState('');
  const [roleChoice, setRoleChoice] = useState<UserRole>('admin');
  const [modAction, setModAction] = useState<ModerationAction>('suspend');
  const [duration, setDuration] = useState<SuspendDuration>('3d');
  const [reason, setReason] = useState('');

  async function load() {
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview');
      setData(res);
      if (res.users.length > 0 && !selectedId) {
        const pick = res.users.find((u) => u.id !== currentUser.id) ?? res.users[0];
        setSelectedId(pick.id);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Admin access required.', 'err');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matchedByInput = useMemo(() => {
    if (!data || !idInput.trim()) return null;
    const normalized = normalizeInputId(idInput).toLowerCase();
    return data.users.find((u) => u.id.toLowerCase() === normalized) ?? null;
  }, [data, idInput]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.id.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [data, searchQuery]);

  async function handleQuickModerateById(e: React.FormEvent) {
    e.preventDefault();
    const targetId = normalizeInputId(idInput);
    if (!targetId) {
      onToast('Please enter a User ID number (e.g. PP-100002 or 100002).', 'err');
      return;
    }
    setQuickBusy(true);
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(targetId)}/moderate`, {
        method: 'POST',
        body: JSON.stringify({
          action: quickAction,
          reason: quickReason.trim() || `${quickAction} by User ID`,
          duration: quickAction === 'suspend' ? quickDuration : undefined,
        }),
      });
      onToast(
        quickAction === 'ban'
          ? `ID ${targetId} permanently banned and signed out.`
          : quickAction === 'suspend'
            ? `ID ${targetId} suspended (${quickDuration}).`
            : `ID ${targetId} restored to active status.`,
        'ok',
      );
      setIdInput('');
      setQuickReason('');
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed for that ID.', 'err');
    } finally {
      setQuickBusy(false);
    }
  }

  async function handleRoleSave() {
    if (!selectedId) return;
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(selectedId)}/role`, {
        method: 'POST',
        body: JSON.stringify({ role: roleChoice }),
      });
      onToast('Role updated (zero free Coins, VIP, or frames granted).', 'ok');
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Role update failed.', 'err');
    }
  }

  async function handleModerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(selectedId)}/moderate`, {
        method: 'POST',
        body: JSON.stringify({
          action: modAction,
          reason,
          duration: modAction === 'suspend' ? duration : undefined,
        }),
      });
      setReason('');
      onToast('Moderation action applied and recorded in Audit Log.', 'ok');
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'You do not have permission.', 'err');
    }
  }

  if (!data) {
    return (
      <div className="pp-card rounded-3xl p-8 text-center text-sm text-[#c7dbd3]">
        Loading Admin Panel...
      </div>
    );
  }

  const target = data.users.find((u) => u.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-full border border-[#d4af37]/35 bg-[#041d17] text-[#f4d878] flex items-center justify-center shrink-0 hover:bg-[#0c3f32]"
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Admin Panel (Staff Only)</h2>
            <p className="text-xs text-[#c7dbd3] mt-0.5">
              Manager: Assign roles, Ban/Suspend/Restore · Super Admin: Ban/Suspend Admin &amp;
              Users · Admin: Suspend Users only.
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-[#f4d878]">
          <span className="px-3 py-1 rounded-full bg-[#041d17] border border-[#d4af37]/30">
            Rooms: {data.activeRoomsCount}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#041d17] border border-[#d4af37]/30">
            Users: {data.users.length}
          </span>
        </div>
      </div>

      {/* DIRECT BAN / MODERATE BY TYPING USER ID NUMBER */}
      <section className="pp-card-strong rounded-3xl p-5 border-2 border-red-400/35 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <Ban className="w-5 h-5 text-red-400" />
            <span>Quick Ban / Moderate by User ID</span>
          </div>
          <span className="text-[11px] text-[#f4d878] font-mono">
            Enter ID (e.g. PP-100002 or 100002)
          </span>
        </div>

        <form onSubmit={handleQuickModerateById} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <input
                type="text"
                required
                value={idInput}
                onChange={(e) => setIdInput(e.target.value)}
                placeholder="Type User ID number (e.g. 100002)"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#041d17] border border-[#d4af37]/40 text-sm font-mono text-white placeholder:text-white/40 focus:border-[#f4d878] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <select
                value={quickAction}
                onChange={(e) => setQuickAction(e.target.value as ModerationAction)}
                className="w-full min-h-[46px] px-3 rounded-xl bg-[#041d17] border border-[#d4af37]/35 text-sm text-white focus:outline-none"
              >
                <option value="ban">Ban Permanently</option>
                <option value="suspend">Suspend Temporarily</option>
                <option value="restore">Unban / Restore</option>
              </select>
            </div>

            {quickAction === 'suspend' && (
              <div className="sm:col-span-2">
                <select
                  value={quickDuration}
                  onChange={(e) => setQuickDuration(e.target.value as SuspendDuration)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-[#041d17] border border-[#d4af37]/35 text-sm text-white focus:outline-none"
                >
                  <option value="24h">24 Hours</option>
                  <option value="3d">3 Days</option>
                  <option value="7d">7 Days</option>
                  <option value="30d">30 Days</option>
                </select>
              </div>
            )}

            <div className={quickAction === 'suspend' ? 'sm:col-span-2' : 'sm:col-span-4'}>
              <button
                type="submit"
                disabled={quickBusy || !idInput.trim()}
                className={`w-full min-h-[46px] rounded-xl text-sm font-bold transition disabled:opacity-45 ${
                  quickAction === 'ban'
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : quickAction === 'suspend'
                      ? 'bg-amber-500 hover:bg-amber-400 text-[#05261f]'
                      : 'party-btn'
                }`}
              >
                {quickBusy
                  ? 'Working...'
                  : quickAction === 'ban'
                    ? 'Ban ID'
                    : quickAction === 'suspend'
                      ? 'Suspend ID'
                      : 'Restore ID'}
              </button>
            </div>
          </div>

          <input
            type="text"
            value={quickReason}
            onChange={(e) => setQuickReason(e.target.value)}
            placeholder="Reason (optional, saved permanently in Audit Log)"
            className="w-full min-h-[42px] px-4 rounded-xl bg-[#041d17] border border-[#d4af37]/25 text-xs text-white placeholder:text-white/40 focus:border-[#d4af37]/60 focus:outline-none"
          />

          {/* Live Match Preview */}
          {idInput.trim() && (
            <div className="text-xs px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/10">
              {matchedByInput ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-emerald-300">
                    Found: <strong className="text-white">{matchedByInput.displayName}</strong> (
                    <span className="font-mono text-[#f4d878]">{matchedByInput.id}</span>) ·{' '}
                    {ROLE_LABELS[matchedByInput.role]}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                      matchedByInput.moderation.status === 'active'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : matchedByInput.moderation.status === 'suspended'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-red-500/25 text-red-300'
                    }`}
                  >
                    {matchedByInput.moderation.status}
                  </span>
                </div>
              ) : (
                <span className="text-amber-300">
                  No user found matching &ldquo;{normalizeInputId(idInput)}&rdquo;.
                </span>
              )}
            </div>
          )}
        </form>
      </section>

      {/* Users Table + Selected User Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 pp-card rounded-3xl overflow-hidden">
          <div className="p-3 border-b border-[#d4af37]/20 flex items-center gap-2">
            <Search className="w-4 h-4 text-[#f4d878]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search users by name, ID, or role..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-white/45 focus:outline-none"
            />
          </div>
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#d4af37]/25 text-[#c7dbd3]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d4af37]/15">
                {filteredUsers.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => {
                      setSelectedId(u.id);
                      setIdInput(u.id);
                    }}
                    className={`cursor-pointer ${
                      u.id === selectedId ? 'bg-[#0e4a3b]' : 'hover:bg-[#083329]'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <p className="font-bold text-white" dir="auto">
                        {u.displayName}
                      </p>
                      <p className="font-mono text-[11px] text-[#f4d878]">{u.id}</p>
                    </td>
                    <td className="py-3 px-4 text-[#d8e8e2]">{ROLE_LABELS[u.role]}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                          u.moderation.status === 'active'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : u.moderation.status === 'suspended'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-red-500/25 text-red-300'
                        }`}
                      >
                        {u.moderation.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected User Actions */}
        <div className="lg:col-span-5 pp-card-strong rounded-3xl p-5 space-y-4">
          {target && (
            <>
              <div className="flex items-center gap-2 font-bold text-[#f4d878] pb-3 border-b border-[#d4af37]/20">
                <UserCog className="w-5 h-5" />
                <span className="truncate" dir="auto">
                  {target.displayName} ({target.id})
                </span>
              </div>

              {currentUser.role === 'manager' && target.role !== 'manager' && (
                <div className="space-y-2">
                  <label className="block text-xs text-[#d6e6e0]">Assign Role (Manager Only)</label>
                  <div className="flex gap-2">
                    <select
                      value={roleChoice}
                      onChange={(e) => setRoleChoice(e.target.value as UserRole)}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#041d17] border border-[#d4af37]/30 text-xs text-white"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="admin">Admin</option>
                      <option value="user">Member</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleRoleSave}
                      className="min-h-[42px] px-4 rounded-xl gold-btn text-xs font-bold"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleModerate} className="space-y-3 pt-2 border-t border-[#d4af37]/20">
                <label className="block text-xs text-[#d6e6e0]">Moderation Action</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['suspend', 'ban', 'restore'] as ModerationAction[]).map((act) => {
                    const allowed = canModerateTarget(currentUser.role, target.role, act);
                    return (
                      <button
                        key={act}
                        type="button"
                        disabled={!allowed}
                        onClick={() => setModAction(act)}
                        className={`min-h-[40px] rounded-xl text-xs font-bold border flex items-center justify-center gap-1 disabled:opacity-30 ${
                          modAction === act
                            ? 'border-[#f4d878] bg-[#0e4a3b] text-[#f4d878]'
                            : 'border-[#d4af37]/25 bg-[#041d17] text-white'
                        }`}
                      >
                        {act === 'suspend' ? (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        ) : act === 'ban' ? (
                          <Ban className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle className="w-3.5 h-3.5" />
                        )}
                        <span className="capitalize">{act}</span>
                      </button>
                    );
                  })}
                </div>

                {modAction === 'suspend' && (
                  <select
                    value={duration}
                    onChange={(e) => setDuration(e.target.value as SuspendDuration)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#041d17] border border-[#d4af37]/30 text-xs text-white"
                  >
                    <option value="24h">24 Hours</option>
                    <option value="3d">3 Days</option>
                    <option value="7d">7 Days</option>
                    <option value="30d">30 Days</option>
                  </select>
                )}

                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for moderation action"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#041d17] border border-[#d4af37]/30 text-xs text-white"
                />

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl gold-btn text-xs font-bold"
                >
                  Apply Action
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Audit Log */}
      <section className="pp-card rounded-3xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#d4af37]/25 font-bold text-[#f4d878] text-sm">
          Audit Log (All Actions Recorded)
        </div>
        <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-[#d4af37]/15">
              {data.auditLogs.length === 0 ? (
                <tr>
                  <td className="py-8 text-center text-[#b7cfc6]">No moderation actions logged yet.</td>
                </tr>
              ) : (
                data.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[#f4d878]">
                      {log.actorId}
                    </td>
                    <td className="py-2.5 px-4 text-white">{log.details}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#b4ccc2]">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Search,
  RefreshCw,
  Lock,
  CheckCircle2,
  Ban,
  Crown,
  UserCog,
  Briefcase,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn, formatDate } from '@/lib/utils';
import type { UserRole } from '@/types';

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const ROLE_OPTIONS: Array<{
  value: UserRole;
  label: string;
  badgeClass: string;
  description: string;
}> = [
  {
    value: 'super_admin',
    label: 'Super Admin (Owner)',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    description: 'Full control + can change anyone’s role',
  },
  {
    value: 'admin',
    label: 'Admin',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    description: 'Hotel & restaurant admin access',
  },
  {
    value: 'staff',
    label: 'Manager / Staff',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-900',
    description: 'Hotel operations & order management',
  },
  {
    value: 'customer',
    label: 'Customer (User)',
    badgeClass: 'border-[#E8DFD1] bg-[#F4EFE6] text-[#555B56]',
    description: 'Public guest account only (no admin access)',
  },
];

const ROLE_MAP = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r])) as Record<
  UserRole,
  (typeof ROLE_OPTIONS)[number]
>;

export default function AdminRolesPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  // Confirmation modal for high-risk actions (promoting to super_admin or disabling)
  const [confirmState, setConfirmState] = useState<{
    target: ManagedUser;
    nextRole?: UserRole;
    nextActive?: boolean;
    title: string;
    message: string;
    confirmLabel: string;
  } | null>(null);

  // Add User modal
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'staff' as UserRole,
  });
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState('');

  const isSuperAdmin = user?.role === 'super_admin';

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = (await res.json()) as {
        users?: ManagedUser[];
        currentUserId?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error || 'Unable to load users', 'error');
        setUsers([]);
        return;
      }
      setUsers(data.users || []);
      setCurrentUserId(data.currentUserId || '');
    } catch {
      showToast('Network error while loading users', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!authLoading && isSuperAdmin) {
      void loadUsers();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isSuperAdmin, loadUsers]);

  const counts = useMemo(() => {
    const c = { all: users.length, super_admin: 0, admin: 0, staff: 0, customer: 0 };
    for (const u of users) c[u.role] += 1;
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  const applyUpdate = async (
    target: ManagedUser,
    payload: { role?: UserRole; isActive?: boolean }
  ) => {
    setBusyId(target.id);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { user?: ManagedUser; error?: string };
      if (!res.ok || !data.user) {
        showToast(data.error || 'Update failed', 'error');
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === target.id ? data.user! : u)));
      showToast(
        payload.role
          ? `${data.user.email} is now ${ROLE_MAP[data.user.role].label}.`
          : `${data.user.email} ${data.user.isActive ? 'activated' : 'disabled'}.`,
        'success'
      );
    } catch {
      showToast('Network error while updating user', 'error');
    } finally {
      setBusyId(null);
      setConfirmState(null);
    }
  };

  const handleRoleChange = (target: ManagedUser, nextRole: UserRole) => {
    if (nextRole === target.role) return;
    if (nextRole === 'super_admin' || target.role === 'super_admin') {
      setConfirmState({
        target,
        nextRole,
        title:
          nextRole === 'super_admin' ? 'Grant Super Admin Access?' : 'Change Super Admin Role?',
        message:
          nextRole === 'super_admin'
            ? `${target.email} will get FULL Owner access, including the power to manage everyone's roles.`
            : `${target.email} will be changed from Super Admin to ${ROLE_MAP[nextRole].label}.`,
        confirmLabel: 'Confirm Role Change',
      });
      return;
    }
    void applyUpdate(target, { role: nextRole });
  };

  const handleToggleActive = (target: ManagedUser) => {
    const nextActive = !target.isActive;
    setConfirmState({
      target,
      nextActive,
      title: nextActive ? 'Reactivate Account?' : 'Disable Account?',
      message: nextActive
        ? `${target.email} will be able to sign in again.`
        : `${target.email} will immediately be blocked from signing in to both the website and admin portal.`,
      confirmLabel: nextActive ? 'Reactivate' : 'Disable Account',
    });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAddSubmitting(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addForm),
      });
      const data = (await res.json()) as { user?: ManagedUser; error?: string };
      if (!res.ok || !data.user) {
        setAddError(data.error || 'Could not create user');
        return;
      }
      setUsers((prev) => [data.user!, ...prev]);
      showToast(`Created ${data.user.email} as ${ROLE_MAP[data.user.role].label}`, 'success');
      setAddOpen(false);
      setAddForm({ fullName: '', email: '', phone: '', password: '', role: 'staff' });
    } catch {
      setAddError('Network error while creating user');
    } finally {
      setAddSubmitting(false);
    }
  };

  if (!authLoading && !isSuperAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-rose-200 bg-white p-10 text-center shadow-sm">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
          <Lock className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-serif text-3xl font-semibold text-[#14261E]">
          Owner Access Only
        </h1>
        <p className="mt-2 text-sm text-[#666B66]">
          Only a <strong>Super Admin</strong> can add team members or change user roles.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">
            Owner Control · Firebase Auth &amp; Firestore
          </p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">
            Roles &amp; Team Management
          </h1>
          <p className="mt-1 text-sm text-[#666B66]">
            Change any email between Super Admin, Admin, Manager/Staff, or Customer directly — no Firebase Console needed.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => void loadUsers()} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4 mr-1.5', loading && 'animate-spin')} /> Refresh
          </Button>
          <Button size="sm" onClick={() => { setAddError(''); setAddOpen(true); }}>
            <UserPlus className="h-4 w-4 mr-1.5" /> Add User / Staff
          </Button>
        </div>
      </div>

      {/* Role Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Super Admins</span>
            <Crown className="h-4 w-4" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#14261E]">{counts.super_admin}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Admins</span>
            <UserCog className="h-4 w-4" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#14261E]">{counts.admin}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-sky-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Manager / Staff</span>
            <Briefcase className="h-4 w-4" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#14261E]">{counts.staff}</p>
        </div>
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-[#666B66]">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Customers</span>
            <UserIcon className="h-4 w-4" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#14261E]">{counts.customer}</p>
        </div>
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#C8A46B]/40 bg-[#FDFBF7] px-4 py-3 text-xs text-[#555B56]">
        <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0 text-[#A68249]" />
        <span>
          Role updates save instantly to <strong>Firestore</strong> and <strong>Firebase Auth custom claims</strong>. If a user is already signed in on another device, ask them to <strong>Sign Out &amp; Sign In</strong> once so their updated role takes effect.
        </span>
      </div>

      {/* Search + Role Filter Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A68249]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email, name, or phone..."
            className="w-full rounded-xl border border-[#E8DFD1] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#C8A46B]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['all', `All (${counts.all})`],
            ['super_admin', `Super Admin (${counts.super_admin})`],
            ['admin', `Admin (${counts.admin})`],
            ['staff', `Staff (${counts.staff})`],
            ['customer', `Customer (${counts.customer})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setRoleFilter(key)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                roleFilter === key
                  ? 'bg-[#14261E] text-[#DFC496]'
                  : 'border border-[#E8DFD1] bg-white text-[#555B56] hover:bg-[#F4EFE6]'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E8DFD1] bg-[#F4EFE6]/60 text-[11px] uppercase tracking-wider text-[#666B66]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Current Role</th>
                <th className="px-4 py-3">Change Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4EFE6]">
              {filtered.map((u) => {
                const isSelf = u.id === currentUserId || u.id === user?.id;
                const roleMeta = ROLE_MAP[u.role];
                return (
                  <tr key={u.id} className="hover:bg-[#FDFBF7]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#14261E]">
                        {u.fullName}{' '}
                        {isSelf && (
                          <span className="ml-1 rounded-full bg-[#14261E] px-2 py-0.5 text-[10px] font-medium text-[#DFC496]">
                            You
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#666B66]">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                          roleMeta.badgeClass
                        )}
                      >
                        {roleMeta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={isSelf || busyId === u.id}
                        onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                        className="rounded-lg border border-[#E8DFD1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#14261E] outline-none focus:border-[#C8A46B] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        )}
                      >
                        {u.isActive ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Ban className="h-3 w-3" />
                        )}
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#666B66]">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {isSelf ? (
                        <span className="text-[11px] text-[#8C8F8B]">Protected</span>
                      ) : (
                        <Button
                          variant={u.isActive ? 'danger' : 'secondary'}
                          size="sm"
                          disabled={busyId === u.id}
                          onClick={() => handleToggleActive(u)}
                        >
                          {u.isActive ? 'Disable' : 'Activate'}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#666B66]">
                    No matching users found.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#666B66]">
                    Loading users from Firebase...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add New User / Staff Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New User / Team Member"
        subtitle="Creates the account directly in Firebase Auth & assigns their role immediately."
        size="md"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          {addError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {addError}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
              Full Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={addForm.fullName}
              onChange={(e) => setAddForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="e.g. Rajesh Sharma"
              className="w-full rounded-xl border border-[#E8DFD1] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
              Email Address
            </label>
            <input
              type="email"
              required
              value={addForm.email}
              onChange={(e) => setAddForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="e.g. wasimraza78662@gmail.com"
              className="w-full rounded-xl border border-[#E8DFD1] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                Role
              </label>
              <select
                value={addForm.role}
                onChange={(e) => setAddForm((f) => ({ ...f, role: e.target.value as UserRole }))}
                className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                Phone (Optional)
              </label>
              <input
                type="tel"
                value={addForm.phone}
                onChange={(e) => setAddForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+91 98..."
                className="w-full rounded-xl border border-[#E8DFD1] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
              Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={addForm.password}
              onChange={(e) => setAddForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Set a strong initial password"
              className="w-full rounded-xl border border-[#E8DFD1] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addSubmitting}>
              {addSubmitting ? 'Creating...' : 'Create Account'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Modal */}
      <Modal
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        title={confirmState?.title || ''}
        size="sm"
      >
        {confirmState && (
          <div className="space-y-5">
            <p className="text-sm text-[#555B56]">{confirmState.message}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmState(null)}>
                Cancel
              </Button>
              <Button
                variant={confirmState.nextActive === false ? 'danger' : 'primary'}
                disabled={busyId === confirmState.target.id}
                onClick={() =>
                  void applyUpdate(confirmState.target, {
                    role: confirmState.nextRole,
                    isActive: confirmState.nextActive,
                  })
                }
              >
                {confirmState.confirmLabel}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

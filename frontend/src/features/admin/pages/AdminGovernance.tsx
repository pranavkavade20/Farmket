import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  DataTable,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  RoleBadge,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  WorkspacePage,
  type BadgeVariant,
  type ColumnDef,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import type { FarmerProfileData } from '@/features/farmer/services/farmerService';
import { useSEO } from '@/hooks';
import { extractApiErrorMessage, formatDate } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminGovernanceService,
  type AdminAuditLogEntry,
  type AdminGovernanceUser,
} from '../services/adminGovernanceService';

type GovernanceTab = 'verification' | 'users' | 'audit';

type ActionModalState =
  | { type: 'verify'; profile: FarmerProfileData }
  | { type: 'reject'; profile: FarmerProfileData }
  | { type: 'suspend'; targetUser: AdminGovernanceUser }
  | { type: 'reactivate'; targetUser: AdminGovernanceUser }
  | null;

const PAGE_SIZE = 10;

const VERIFICATION_BADGE_MAP: Record<string, { variant: BadgeVariant; label: string }> = {
  verified: { variant: 'success', label: 'Verified Producer' },
  rejected: { variant: 'danger', label: 'Rejected' },
  pending: { variant: 'pending', label: 'Pending Review' },
};

const ACTION_BADGE_MAP: Record<string, { variant: BadgeVariant; label: string }> = {
  'farmer.verify': { variant: 'success', label: 'Farmer Verified' },
  'farmer.reject': { variant: 'danger', label: 'Verification Rejected' },
  'user.suspend': { variant: 'danger', label: 'User Suspended' },
  'user.reactivate': { variant: 'info', label: 'User Reactivated' },
};

const AdminGovernance: React.FC = () => {
  const { user: currentUser } = useAuth();

  useSEO({
    title: 'Governance & Verification | Farmket Admin',
    description:
      'Review farmer verification requests, govern user account access, and inspect immutable audit logs.',
  });

  const [activeTab, setActiveTab] = useState<GovernanceTab>('verification');

  // Farmer Verification Queue state
  const [verifStatusFilter, setVerifStatusFilter] = useState<string>('pending');
  const [verifSearch, setVerifSearch] = useState<string>('');
  const [verifPage, setVerifPage] = useState<number>(1);
  const [verifRefresh, setVerifRefresh] = useState<number>(0);
  const [verifSettledKey, setVerifSettledKey] = useState<string>('');
  const [verifRows, setVerifRows] = useState<FarmerProfileData[]>([]);
  const [verifTotal, setVerifTotal] = useState<number>(0);
  const [verifErrorState, setVerifErrorState] = useState<{ key: string; message: string } | null>(null);

  // User Governance state
  const [userRoleFilter, setUserRoleFilter] = useState<string>('');
  const [userActiveFilter, setUserActiveFilter] = useState<string>('');
  const [userSearch, setUserSearch] = useState<string>('');
  const [userPage, setUserPage] = useState<number>(1);
  const [userRefresh, setUserRefresh] = useState<number>(0);
  const [userSettledKey, setUserSettledKey] = useState<string>('');
  const [userRows, setUserRows] = useState<AdminGovernanceUser[]>([]);
  const [userTotal, setUserTotal] = useState<number>(0);
  const [userErrorState, setUserErrorState] = useState<{ key: string; message: string } | null>(null);

  // Audit Log state
  const [auditActionFilter, setAuditActionFilter] = useState<string>('');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [auditPage, setAuditPage] = useState<number>(1);
  const [auditRefresh, setAuditRefresh] = useState<number>(0);
  const [auditSettledKey, setAuditSettledKey] = useState<string>('');
  const [auditRows, setAuditRows] = useState<AdminAuditLogEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [auditErrorState, setAuditErrorState] = useState<{ key: string; message: string } | null>(null);

  // Shared modal state
  const [actionModal, setActionModal] = useState<ActionModalState>(null);
  const [reasonInput, setReasonInput] = useState<string>('');
  const [actionSubmitting, setActionSubmitting] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const verifKey = `${verifStatusFilter}:${verifSearch.trim()}:${verifPage}:${verifRefresh}`;
  const verifLoading = verifSettledKey !== verifKey;
  const verifError = verifErrorState?.key === verifKey ? verifErrorState.message : null;

  const userKey = `${userRoleFilter}:${userActiveFilter}:${userSearch.trim()}:${userPage}:${userRefresh}`;
  const userLoading = userSettledKey !== userKey;
  const userError = userErrorState?.key === userKey ? userErrorState.message : null;

  const auditKey = `${auditActionFilter}:${auditSearch.trim()}:${auditPage}:${auditRefresh}`;
  const auditLoading = auditSettledKey !== auditKey;
  const auditError = auditErrorState?.key === auditKey ? auditErrorState.message : null;

  const loadVerificationQueue = useCallback(() => {
    setVerifRefresh((c) => c + 1);
  }, []);

  const loadUsers = useCallback(() => {
    setUserRefresh((c) => c + 1);
  }, []);

  const loadAuditLogs = useCallback(() => {
    setAuditRefresh((c) => c + 1);
  }, []);

  useEffect(() => {
    if (activeTab !== 'verification') return;
    let cancelled = false;
    adminGovernanceService
      .getVerificationQueue({
        verification_status: verifStatusFilter || undefined,
        search: verifSearch.trim() || undefined,
        page: verifPage,
      })
      .then((data) => {
        if (cancelled) return;
        setVerifRows(data.results ?? []);
        setVerifTotal(data.count ?? 0);
        setVerifErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setVerifErrorState({
          key: verifKey,
          message: extractApiErrorMessage(err, 'Failed to load farmer verification queue.'),
        });
      })
      .finally(() => {
        if (!cancelled) setVerifSettledKey(verifKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, verifKey, verifStatusFilter, verifSearch, verifPage]);

  useEffect(() => {
    if (activeTab !== 'users') return;
    let cancelled = false;
    adminGovernanceService
      .getUsers({
        user_type: userRoleFilter || undefined,
        is_active: userActiveFilter || undefined,
        search: userSearch.trim() || undefined,
        page: userPage,
      })
      .then((data) => {
        if (cancelled) return;
        setUserRows(data.results ?? []);
        setUserTotal(data.count ?? 0);
        setUserErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setUserErrorState({
          key: userKey,
          message: extractApiErrorMessage(err, 'Failed to load platform users.'),
        });
      })
      .finally(() => {
        if (!cancelled) setUserSettledKey(userKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, userKey, userRoleFilter, userActiveFilter, userSearch, userPage]);

  useEffect(() => {
    if (activeTab !== 'audit') return;
    let cancelled = false;
    adminGovernanceService
      .getAuditLogs({
        action: auditActionFilter || undefined,
        search: auditSearch.trim() || undefined,
        page: auditPage,
      })
      .then((data) => {
        if (cancelled) return;
        setAuditRows(data.results ?? []);
        setAuditTotal(data.count ?? 0);
        setAuditErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setAuditErrorState({
          key: auditKey,
          message: extractApiErrorMessage(err, 'Failed to load admin audit logs.'),
        });
      })
      .finally(() => {
        if (!cancelled) setAuditSettledKey(auditKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, auditKey, auditActionFilter, auditSearch, auditPage]);

  const openModal = (nextModal: ActionModalState) => {
    setActionModal(nextModal);
    setReasonInput('');
    setActionError(null);
  };

  const closeModal = () => {
    if (actionSubmitting) return;
    setActionModal(null);
    setReasonInput('');
    setActionError(null);
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;

    const trimmed = reasonInput.trim();
    const requiresReason = actionModal.type === 'reject' || actionModal.type === 'suspend';
    if (requiresReason && trimmed.length < 5) {
      setActionError('Please enter a clear reason of at least 5 characters.');
      return;
    }

    setActionSubmitting(true);
    setActionError(null);
    try {
      if (actionModal.type === 'verify') {
        await adminGovernanceService.verifyFarmer(actionModal.profile.id, trimmed);
        toast.success(`Verified "${actionModal.profile.farm_name || actionModal.profile.user.username}".`);
        await loadVerificationQueue();
      } else if (actionModal.type === 'reject') {
        await adminGovernanceService.rejectFarmer(actionModal.profile.id, trimmed);
        toast.success(
          `Updated verification to rejected for "${actionModal.profile.farm_name || actionModal.profile.user.username}".`
        );
        await loadVerificationQueue();
      } else if (actionModal.type === 'suspend') {
        await adminGovernanceService.suspendUser(actionModal.targetUser.id, trimmed);
        toast.success(`Suspended user "${actionModal.targetUser.username}" and revoked sessions.`);
        await loadUsers();
      } else if (actionModal.type === 'reactivate') {
        await adminGovernanceService.reactivateUser(actionModal.targetUser.id, trimmed);
        toast.success(`Reactivated user "${actionModal.targetUser.username}".`);
        await loadUsers();
      }
      setActionModal(null);
      setReasonInput('');
    } catch (err) {
      setActionError(extractApiErrorMessage(err, 'Governance action could not be completed.'));
    } finally {
      setActionSubmitting(false);
    }
  };

  const verificationColumns = useMemo<ColumnDef<FarmerProfileData>[]>(
    () => [
      {
        key: 'farm_name',
        header: 'Farm & Producer',
        render: (row) => (
          <div className="min-w-0">
            <div className="type-label text-on-surface truncate">
              {row.farm_name || 'Unnamed Farm'}
            </div>
            <div className="type-caption text-on-surface-variant truncate">
              @{row.user.username} · {row.user.email}
            </div>
          </div>
        ),
      },
      {
        key: 'location',
        header: 'Location & Acreage',
        render: (row) => (
          <div className="type-body-small text-on-surface">
            <div>{row.location || '—'}</div>
            <div className="type-caption text-on-surface-variant">
              {row.farm_size} acres
              {row.organic_certified ? ' · Self-Declared Organic' : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'email_status',
        header: 'Email Status',
        render: (row) => (
          <Badge variant={row.user.is_verified ? 'info' : 'pending'} size="sm">
            {row.user.is_verified ? 'Email Verified' : 'Email Unverified'}
          </Badge>
        ),
      },
      {
        key: 'verification_status',
        header: 'Producer Verification',
        render: (row) => {
          const meta = VERIFICATION_BADGE_MAP[row.verification_status ?? 'pending'];
          return (
            <div className="space-y-1">
              <Badge variant={meta.variant} size="sm">
                {meta.label}
              </Badge>
              {row.verification_notes ? (
                <p className="type-caption text-on-surface-variant m-0 line-clamp-2 max-w-[240px]">
                  {row.verification_notes}
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <div className="flex items-center justify-end gap-2">
            {row.verification_status !== 'verified' && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => openModal({ type: 'verify', profile: row })}
              >
                {row.verification_status === 'rejected' ? 'Re-Verify' : 'Verify'}
              </Button>
            )}
            {row.verification_status !== 'rejected' && (
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => openModal({ type: 'reject', profile: row })}
              >
                {row.verification_status === 'verified' ? 'Revoke' : 'Reject'}
              </Button>
            )}
          </div>
        ),
      },
    ],
    []
  );

  const userColumns = useMemo<ColumnDef<AdminGovernanceUser>[]>(
    () => [
      {
        key: 'user',
        header: 'Account',
        render: (row) => (
          <div className="min-w-0">
            <div className="type-label text-on-surface truncate">
              {row.full_name || row.username}
            </div>
            <div className="type-caption text-on-surface-variant truncate">
              @{row.username} · {row.email}
            </div>
          </div>
        ),
      },
      {
        key: 'role',
        header: 'Role',
        render: (row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <RoleBadge role={row.user_type} size="sm" />
            {row.is_superuser && (
              <Badge variant="warning" size="sm">
                Superuser
              </Badge>
            )}
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Account Status',
        render: (row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={row.is_active ? 'success' : 'danger'} size="sm">
              {row.is_active ? 'Active' : 'Suspended'}
            </Badge>
            <Badge variant={row.is_verified ? 'info' : 'neutral'} size="sm">
              {row.is_verified ? 'Email Verified' : 'Email Unverified'}
            </Badge>
          </div>
        ),
      },
      {
        key: 'farmer_verification',
        header: 'Producer Trust',
        render: (row) => {
          if (row.user_type !== 'farmer' || !row.farmer_profile_summary) {
            return <span className="type-caption text-on-surface-variant">—</span>;
          }
          const meta = VERIFICATION_BADGE_MAP[row.farmer_profile_summary.verification_status];
          return (
            <Badge variant={meta.variant} size="sm">
              {meta.label}
            </Badge>
          );
        },
      },
      {
        key: 'actions',
        header: 'Governance',
        align: 'right',
        render: (row) => {
          const isSelf = currentUser?.id === row.id;
          const isProtected = row.is_superuser || isSelf;
          return (
            <div className="flex items-center justify-end gap-2">
              {row.is_active ? (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={isProtected}
                  title={
                    isSelf
                      ? 'You cannot suspend your own account'
                      : row.is_superuser
                      ? 'Superuser accounts are protected'
                      : undefined
                  }
                  onClick={() => openModal({ type: 'suspend', targetUser: row })}
                >
                  Suspend
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="tonal"
                  disabled={row.is_superuser}
                  onClick={() => openModal({ type: 'reactivate', targetUser: row })}
                >
                  Reactivate
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [currentUser?.id]
  );

  const auditColumns = useMemo<ColumnDef<AdminAuditLogEntry>[]>(
    () => [
      {
        key: 'created_at',
        header: 'Timestamp',
        render: (row) => (
          <span className="type-caption text-on-surface-variant whitespace-nowrap">
            {formatDate(row.created_at)}
          </span>
        ),
      },
      {
        key: 'action',
        header: 'Action',
        render: (row) => {
          const meta = ACTION_BADGE_MAP[row.action] ?? {
            variant: 'neutral' as BadgeVariant,
            label: row.action,
          };
          return (
            <Badge variant={meta.variant} size="sm">
              {meta.label}
            </Badge>
          );
        },
      },
      {
        key: 'actor',
        header: 'Admin Actor',
        render: (row) => (
          <div className="min-w-0">
            <div className="type-body-small text-on-surface truncate">
              {row.actor_username || 'system'}
            </div>
            <div className="type-caption text-on-surface-variant truncate">
              {row.actor_email || '—'}
            </div>
          </div>
        ),
      },
      {
        key: 'target',
        header: 'Target',
        render: (row) => (
          <div>
            <div className="type-label text-on-surface">{row.target_label || `#${row.target_id}`}</div>
            <div className="type-caption text-on-surface-variant">
              {row.target_type} #{row.target_id}
            </div>
          </div>
        ),
      },
      {
        key: 'reason',
        header: 'Reason / Notes',
        render: (row) => (
          <p className="type-body-small text-on-surface-variant m-0 max-w-[280px] break-words">
            {row.reason || '—'}
          </p>
        ),
      },
      {
        key: 'ip',
        header: 'IP',
        render: (row) => (
          <span className="type-caption text-on-surface-variant tabular-nums">
            {row.ip_address || '—'}
          </span>
        ),
      },
    ],
    []
  );

  const modalTitle =
    actionModal?.type === 'verify'
      ? 'Approve Farmer Verification'
      : actionModal?.type === 'reject'
      ? 'Reject / Revoke Farmer Verification'
      : actionModal?.type === 'suspend'
      ? 'Suspend User Account'
      : actionModal?.type === 'reactivate'
      ? 'Reactivate User Account'
      : '';

  return (
    <WorkspacePage gap="md">
      <AdminAnalyticsNav />

      <PageHeader
        title="Governance & Farmer Verification"
        description="Approve verified Farmket producers, manage user access, and review immutable administrative audit records."
        badge={
          <Badge variant="brand" size="sm" icon={<AppIcon name="shield-check" size="xs" />}>
            Web Admin Portal
          </Badge>
        }
        backLink={{ to: '/dashboard/admin/executive', label: 'Executive Overview' }}
      />

      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as GovernanceTab)}>
        <TabsList aria-label="Governance sections">
          <TabsTrigger value="verification">
            <span className="inline-flex items-center gap-2">
              <AppIcon name="shield-check" size="sm" />
              Farmer Verification
            </span>
          </TabsTrigger>
          <TabsTrigger value="users">
            <span className="inline-flex items-center gap-2">
              <AppIcon name="users" size="sm" />
              User Accounts
            </span>
          </TabsTrigger>
          <TabsTrigger value="audit">
            <span className="inline-flex items-center gap-2">
              <AppIcon name="clipboard" size="sm" />
              Immutable Audit Logs
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="verification" className="pt-[var(--space-4)]">
          {verifError ? (
            <ErrorState description={verifError} onRetry={() => void loadVerificationQueue()} />
          ) : (
            <DataTable
              columns={verificationColumns}
              data={verifRows}
              isLoading={verifLoading}
              toolbar={
                <div className="flex flex-col min-[600px]:flex-row gap-[var(--space-3)] items-stretch min-[600px]:items-center justify-between">
                  <div className="flex-1 min-w-0 max-w-md">
                    <Input
                      value={verifSearch}
                      onChange={(e) => {
                        setVerifPage(1);
                        setVerifSearch(e.target.value);
                      }}
                      placeholder="Search farm, username, email, or location..."
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Filter farmer verification status"
                      value={verifStatusFilter}
                      onChange={(e) => {
                        setVerifPage(1);
                        setVerifStatusFilter(e.target.value);
                      }}
                      options={[
                        { label: 'Pending Review', value: 'pending' },
                        { label: 'Verified Producers', value: 'verified' },
                        { label: 'Rejected', value: 'rejected' },
                        { label: 'All Farmers', value: '' },
                      ]}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadVerificationQueue()}
                    >
                      Refresh
                    </Button>
                  </div>
                </div>
              }
              pagination={{
                currentPage: verifPage,
                totalCount: verifTotal,
                pageSize: PAGE_SIZE,
                totalPages: Math.max(1, Math.ceil(verifTotal / PAGE_SIZE)),
                onPageChange: setVerifPage,
              }}
              emptyState={{
                title: 'No farmer verification profiles found',
                description:
                  verifStatusFilter === 'pending'
                    ? 'All pending farmer verification applications have been reviewed.'
                    : 'Try adjusting your search query or verification filter.',
              }}
              renderMobileCard={(row) => {
                const meta = VERIFICATION_BADGE_MAP[row.verification_status ?? 'pending'];
                return (
                  <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="type-label text-on-surface">{row.farm_name || 'Unnamed Farm'}</div>
                        <div className="type-caption text-on-surface-variant">
                          @{row.user.username} · {row.location}
                        </div>
                      </div>
                      <Badge variant={meta.variant} size="sm">
                        {meta.label}
                      </Badge>
                    </div>
                    {row.verification_notes ? (
                      <p className="type-caption text-on-surface-variant m-0">{row.verification_notes}</p>
                    ) : null}
                    <div className="flex gap-2">
                      {row.verification_status !== 'verified' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => openModal({ type: 'verify', profile: row })}
                        >
                          {row.verification_status === 'rejected' ? 'Re-Verify' : 'Verify'}
                        </Button>
                      )}
                      {row.verification_status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => openModal({ type: 'reject', profile: row })}
                        >
                          {row.verification_status === 'verified' ? 'Revoke' : 'Reject'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="users" className="pt-[var(--space-4)]">
          {userError ? (
            <ErrorState description={userError} onRetry={() => void loadUsers()} />
          ) : (
            <DataTable
              columns={userColumns}
              data={userRows}
              isLoading={userLoading}
              toolbar={
                <div className="flex flex-col min-[840px]:flex-row gap-[var(--space-3)] items-stretch min-[840px]:items-center justify-between">
                  <div className="flex-1 min-w-0 max-w-md">
                    <Input
                      value={userSearch}
                      onChange={(e) => {
                        setUserPage(1);
                        setUserSearch(e.target.value);
                      }}
                      placeholder="Search username, email, or name..."
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      aria-label="Filter role"
                      value={userRoleFilter}
                      onChange={(e) => {
                        setUserPage(1);
                        setUserRoleFilter(e.target.value);
                      }}
                      options={[
                        { label: 'All Roles', value: '' },
                        { label: 'Farmers', value: 'farmer' },
                        { label: 'Buyers', value: 'buyer' },
                        { label: 'Admins', value: 'admin' },
                      ]}
                    />
                    <Select
                      aria-label="Filter active status"
                      value={userActiveFilter}
                      onChange={(e) => {
                        setUserPage(1);
                        setUserActiveFilter(e.target.value);
                      }}
                      options={[
                        { label: 'All Statuses', value: '' },
                        { label: 'Active Only', value: 'true' },
                        { label: 'Suspended Only', value: 'false' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={() => void loadUsers()}>
                      Refresh
                    </Button>
                  </div>
                </div>
              }
              pagination={{
                currentPage: userPage,
                totalCount: userTotal,
                pageSize: PAGE_SIZE,
                totalPages: Math.max(1, Math.ceil(userTotal / PAGE_SIZE)),
                onPageChange: setUserPage,
              }}
              emptyState={{
                title: 'No user accounts matched',
                description: 'Adjust role, active status, or search filters to locate accounts.',
              }}
              renderMobileCard={(row) => {
                const isSelf = currentUser?.id === row.id;
                return (
                  <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="type-label text-on-surface">{row.full_name || row.username}</div>
                        <div className="type-caption text-on-surface-variant">{row.email}</div>
                      </div>
                      <Badge variant={row.is_active ? 'success' : 'danger'} size="sm">
                        {row.is_active ? 'Active' : 'Suspended'}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <RoleBadge role={row.user_type} size="sm" />
                      {row.is_active ? (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={row.is_superuser || isSelf}
                          onClick={() => openModal({ type: 'suspend', targetUser: row })}
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="tonal"
                          disabled={row.is_superuser}
                          onClick={() => openModal({ type: 'reactivate', targetUser: row })}
                        >
                          Reactivate
                        </Button>
                      )}
                    </div>
                  </div>
                );
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="audit" className="pt-[var(--space-4)] space-y-4">
          <Alert variant="info" title="Append-Only Governance Ledger">
            Audit records are write-once and cannot be edited or deleted through APIs, admin views,
            or ORM queries.
          </Alert>

          {auditError ? (
            <ErrorState description={auditError} onRetry={() => void loadAuditLogs()} />
          ) : (
            <DataTable
              columns={auditColumns}
              data={auditRows}
              isLoading={auditLoading}
              toolbar={
                <div className="flex flex-col min-[600px]:flex-row gap-[var(--space-3)] items-stretch min-[600px]:items-center justify-between">
                  <div className="flex-1 min-w-0 max-w-md">
                    <Input
                      value={auditSearch}
                      onChange={(e) => {
                        setAuditPage(1);
                        setAuditSearch(e.target.value);
                      }}
                      placeholder="Search actor, target, reason, or action..."
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Filter audit action"
                      value={auditActionFilter}
                      onChange={(e) => {
                        setAuditPage(1);
                        setAuditActionFilter(e.target.value);
                      }}
                      options={[
                        { label: 'All Actions', value: '' },
                        { label: 'Farmer Verified', value: 'farmer.verify' },
                        { label: 'Verification Rejected', value: 'farmer.reject' },
                        { label: 'User Suspended', value: 'user.suspend' },
                        { label: 'User Reactivated', value: 'user.reactivate' },
                      ]}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadAuditLogs()}
                    >
                      Refresh
                    </Button>
                  </div>
                </div>
              }
              pagination={{
                currentPage: auditPage,
                totalCount: auditTotal,
                pageSize: PAGE_SIZE,
                totalPages: Math.max(1, Math.ceil(auditTotal / PAGE_SIZE)),
                onPageChange: setAuditPage,
              }}
              emptyState={{
                title: 'No audit events recorded yet',
                description: 'Administrative actions will appear here chronologically.',
              }}
            />
          )}
        </TabsContent>
      </Tabs>

      <Modal
        isOpen={Boolean(actionModal)}
        onClose={closeModal}
        title={modalTitle}
        description={
          actionModal?.type === 'suspend'
            ? `Suspending @${actionModal.targetUser.username} immediately invalidates all REST JWTs, WebSockets, and Mobile push tokens while preserving historical orders.`
            : actionModal?.type === 'reactivate'
            ? `Reactivating @${actionModal.targetUser.username} allows fresh logins; old revoked tokens and push tokens remain inactive.`
            : actionModal?.type === 'reject'
            ? `Provide a clear rejection reason visible only to "${actionModal.profile.farm_name || actionModal.profile.user.username}" and Admins.`
            : actionModal?.type === 'verify'
            ? `Approving "${actionModal.profile.farm_name || actionModal.profile.user.username}" grants the public Verified Farmket Producer badge.`
            : undefined
        }
        size="md"
      >
        <form onSubmit={handleConfirmAction} className="space-y-4">
          {actionError && <Alert variant="danger">{actionError}</Alert>}

          <Textarea
            label={
              actionModal?.type === 'reject' || actionModal?.type === 'suspend'
                ? 'Reason (Required, min 5 characters)'
                : 'Notes / Reason (Optional)'
            }
            rows={3}
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            placeholder={
              actionModal?.type === 'suspend'
                ? 'Describe policy violation or safety reason...'
                : actionModal?.type === 'reject'
                ? 'Explain what documents or farm details are missing...'
                : 'Optional audit notes...'
            }
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" disabled={actionSubmitting} onClick={closeModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={
                actionModal?.type === 'reject' || actionModal?.type === 'suspend'
                  ? 'danger'
                  : 'primary'
              }
              isLoading={actionSubmitting}
              disabled={actionSubmitting}
            >
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </WorkspacePage>
  );
};

export default AdminGovernance;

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
import { translateActive, useI18n } from '@/i18n/I18nContext';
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

const VERIFICATION_BADGE_MAP: Record<string, { variant: BadgeVariant; labelKey: string }> = {
  verified: { variant: 'success', labelKey: 'adminGovernance.verifVerified' },
  rejected: { variant: 'danger', labelKey: 'adminGovernance.verifRejected' },
  pending: { variant: 'pending', labelKey: 'adminGovernance.verifPending' },
};

const ACTION_BADGE_MAP: Record<string, { variant: BadgeVariant; labelKey: string }> = {
  'farmer.verify': { variant: 'success', labelKey: 'adminGovernance.actionFarmerVerify' },
  'farmer.reject': { variant: 'danger', labelKey: 'adminGovernance.actionFarmerReject' },
  'user.suspend': { variant: 'danger', labelKey: 'adminGovernance.actionUserSuspend' },
  'user.reactivate': { variant: 'info', labelKey: 'adminGovernance.actionUserReactivate' },
};

const AdminGovernance: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { t, locale } = useI18n();

  useSEO({
    title: t('adminGovernance.seoTitle'),
    description: t('adminGovernance.seoDesc'),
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
          message: extractApiErrorMessage(err, translateActive('adminGovernance.loadVerifError')),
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
          message: extractApiErrorMessage(err, translateActive('adminGovernance.loadUsersError')),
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
          message: extractApiErrorMessage(err, translateActive('adminGovernance.loadAuditError')),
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
      setActionError(t('adminGovernance.reasonMinError'));
      return;
    }

    setActionSubmitting(true);
    setActionError(null);
    try {
      if (actionModal.type === 'verify') {
        await adminGovernanceService.verifyFarmer(actionModal.profile.id, trimmed);
        toast.success(
          t('adminGovernance.toastVerified', {
            name: actionModal.profile.farm_name || actionModal.profile.user.username,
          })
        );
        await loadVerificationQueue();
      } else if (actionModal.type === 'reject') {
        await adminGovernanceService.rejectFarmer(actionModal.profile.id, trimmed);
        toast.success(
          t('adminGovernance.toastRejected', {
            name: actionModal.profile.farm_name || actionModal.profile.user.username,
          })
        );
        await loadVerificationQueue();
      } else if (actionModal.type === 'suspend') {
        await adminGovernanceService.suspendUser(actionModal.targetUser.id, trimmed);
        toast.success(
          t('adminGovernance.toastSuspended', { name: actionModal.targetUser.username })
        );
        await loadUsers();
      } else if (actionModal.type === 'reactivate') {
        await adminGovernanceService.reactivateUser(actionModal.targetUser.id, trimmed);
        toast.success(
          t('adminGovernance.toastReactivated', { name: actionModal.targetUser.username })
        );
        await loadUsers();
      }
      setActionModal(null);
      setReasonInput('');
    } catch (err) {
      setActionError(extractApiErrorMessage(err, t('adminGovernance.actionFailedError')));
    } finally {
      setActionSubmitting(false);
    }
  };

  const verificationColumns = useMemo<ColumnDef<FarmerProfileData>[]>(
    () => [
      {
        key: 'farm_name',
        header: t('adminGovernance.colFarmProducer'),
        render: (row) => (
          <div className="min-w-0">
            <div className="type-label text-on-surface truncate">
              {row.farm_name || t('adminGovernance.unnamedFarm')}
            </div>
            <div className="type-caption text-on-surface-variant truncate">
              @{row.user.username} · {row.user.email}
            </div>
          </div>
        ),
      },
      {
        key: 'location',
        header: t('adminGovernance.colLocationAcreage'),
        render: (row) => (
          <div className="type-body-small text-on-surface">
            <div>{row.location || '—'}</div>
            <div className="type-caption text-on-surface-variant">
              {t('adminGovernance.acresMeta', { size: row.farm_size })}
              {row.organic_certified ? t('adminGovernance.selfDeclaredOrganic') : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'email_status',
        header: t('adminGovernance.colEmailStatus'),
        render: (row) => (
          <Badge variant={row.user.is_verified ? 'info' : 'pending'} size="sm">
            {row.user.is_verified
              ? t('adminGovernance.emailVerified')
              : t('adminGovernance.emailUnverified')}
          </Badge>
        ),
      },
      {
        key: 'verification_status',
        header: t('adminGovernance.colProducerVerif'),
        render: (row) => {
          const meta = VERIFICATION_BADGE_MAP[row.verification_status ?? 'pending'];
          return (
            <div className="space-y-1">
              <Badge variant={meta.variant} size="sm">
                {t(meta.labelKey)}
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
        header: t('adminGovernance.colActions'),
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
                {row.verification_status === 'rejected'
                  ? t('adminGovernance.btnReVerify')
                  : t('adminGovernance.btnVerify')}
              </Button>
            )}
            {row.verification_status !== 'rejected' && (
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => openModal({ type: 'reject', profile: row })}
              >
                {row.verification_status === 'verified'
                  ? t('adminGovernance.btnRevoke')
                  : t('adminGovernance.btnReject')}
              </Button>
            )}
          </div>
        ),
      },
    ],
    [t]
  );

  const userColumns = useMemo<ColumnDef<AdminGovernanceUser>[]>(
    () => [
      {
        key: 'user',
        header: t('adminGovernance.colAccount'),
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
        header: t('adminGovernance.colRole'),
        render: (row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <RoleBadge role={row.user_type} size="sm" />
            {row.is_superuser && (
              <Badge variant="warning" size="sm">
                {t('adminGovernance.superuserBadge')}
              </Badge>
            )}
          </div>
        ),
      },
      {
        key: 'status',
        header: t('adminGovernance.colAccountStatus'),
        render: (row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={row.is_active ? 'success' : 'danger'} size="sm">
              {row.is_active ? t('adminGovernance.statusActive') : t('adminGovernance.statusSuspended')}
            </Badge>
            <Badge variant={row.is_verified ? 'info' : 'neutral'} size="sm">
              {row.is_verified
                ? t('adminGovernance.emailVerified')
                : t('adminGovernance.emailUnverified')}
            </Badge>
          </div>
        ),
      },
      {
        key: 'farmer_verification',
        header: t('adminGovernance.colProducerTrust'),
        render: (row) => {
          if (row.user_type !== 'farmer' || !row.farmer_profile_summary) {
            return <span className="type-caption text-on-surface-variant">—</span>;
          }
          const meta = VERIFICATION_BADGE_MAP[row.farmer_profile_summary.verification_status];
          return (
            <Badge variant={meta.variant} size="sm">
              {t(meta.labelKey)}
            </Badge>
          );
        },
      },
      {
        key: 'actions',
        header: t('adminGovernance.colGovernance'),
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
                      ? t('adminGovernance.tooltipSelfSuspend')
                      : row.is_superuser
                      ? t('adminGovernance.tooltipSuperuserProtected')
                      : undefined
                  }
                  onClick={() => openModal({ type: 'suspend', targetUser: row })}
                >
                  {t('adminGovernance.btnSuspend')}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="tonal"
                  disabled={row.is_superuser}
                  onClick={() => openModal({ type: 'reactivate', targetUser: row })}
                >
                  {t('adminGovernance.btnReactivate')}
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [currentUser?.id, t]
  );

  const auditColumns = useMemo<ColumnDef<AdminAuditLogEntry>[]>(
    () => [
      {
        key: 'created_at',
        header: t('adminGovernance.colTimestamp'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant whitespace-nowrap">
            {formatDate(row.created_at, undefined, locale)}
          </span>
        ),
      },
      {
        key: 'action',
        header: t('adminGovernance.colAction'),
        render: (row) => {
          const meta = ACTION_BADGE_MAP[row.action] ?? {
            variant: 'neutral' as BadgeVariant,
            labelKey: '',
          };
          return (
            <Badge variant={meta.variant} size="sm">
              {meta.labelKey ? t(meta.labelKey) : row.action}
            </Badge>
          );
        },
      },
      {
        key: 'actor',
        header: t('adminGovernance.colActor'),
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
        header: t('adminGovernance.colTarget'),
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
        header: t('adminGovernance.colReasonNotes'),
        render: (row) => (
          <p className="type-body-small text-on-surface-variant m-0 max-w-[280px] break-words">
            {row.reason || '—'}
          </p>
        ),
      },
      {
        key: 'ip',
        header: t('adminGovernance.colIp'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant tabular-nums">
            {row.ip_address || '—'}
          </span>
        ),
      },
    ],
    [t, locale]
  );

  const modalTitle =
    actionModal?.type === 'verify'
      ? t('adminGovernance.modalVerifyTitle')
      : actionModal?.type === 'reject'
      ? t('adminGovernance.modalRejectTitle')
      : actionModal?.type === 'suspend'
      ? t('adminGovernance.modalSuspendTitle')
      : actionModal?.type === 'reactivate'
      ? t('adminGovernance.modalReactivateTitle')
      : '';

  return (
    <WorkspacePage gap="md">
      <AdminAnalyticsNav />

      <PageHeader
        title={t('adminGovernance.title')}
        description={t('adminGovernance.description')}
        badge={
          <Badge variant="brand" size="sm" icon={<AppIcon name="shield-check" size="xs" />}>
            {t('adminGovernance.portalBadge')}
          </Badge>
        }
        backLink={{ to: '/dashboard/admin/executive', label: t('adminDashboard.title') }}
      />

      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as GovernanceTab)}>
        <TabsList aria-label={t('adminGovernance.tabsAria')}>
          <TabsTrigger value="verification">
            <span className="inline-flex items-center gap-2">
              <AppIcon name="shield-check" size="sm" />
              {t('adminGovernance.tabVerification')}
            </span>
          </TabsTrigger>
          <TabsTrigger value="users">
            <span className="inline-flex items-center gap-2">
              <AppIcon name="users" size="sm" />
              {t('adminGovernance.tabUsers')}
            </span>
          </TabsTrigger>
          <TabsTrigger value="audit">
            <span className="inline-flex items-center gap-2">
              <AppIcon name="clipboard" size="sm" />
              {t('adminGovernance.tabAudit')}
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
                      placeholder={t('adminGovernance.searchVerifPlaceholder')}
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label={t('adminGovernance.filterVerifAria')}
                      value={verifStatusFilter}
                      onChange={(e) => {
                        setVerifPage(1);
                        setVerifStatusFilter(e.target.value);
                      }}
                      options={[
                        { label: t('adminGovernance.verifPending'), value: 'pending' },
                        { label: t('adminGovernance.verifVerified'), value: 'verified' },
                        { label: t('adminGovernance.verifRejected'), value: 'rejected' },
                        { label: t('adminGovernance.optAllFarmers'), value: '' },
                      ]}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadVerificationQueue()}
                    >
                      {t('common.refresh')}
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
                title: t('adminGovernance.emptyVerifTitle'),
                description:
                  verifStatusFilter === 'pending'
                    ? t('adminGovernance.emptyVerifPendingDesc')
                    : t('adminGovernance.emptyVerifFilterDesc'),
              }}
              renderMobileCard={(row) => {
                const meta = VERIFICATION_BADGE_MAP[row.verification_status ?? 'pending'];
                return (
                  <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="type-label text-on-surface">
                          {row.farm_name || t('adminGovernance.unnamedFarm')}
                        </div>
                        <div className="type-caption text-on-surface-variant">
                          @{row.user.username} · {row.location}
                        </div>
                      </div>
                      <Badge variant={meta.variant} size="sm">
                        {t(meta.labelKey)}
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
                          {row.verification_status === 'rejected'
                            ? t('adminGovernance.btnReVerify')
                            : t('adminGovernance.btnVerify')}
                        </Button>
                      )}
                      {row.verification_status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => openModal({ type: 'reject', profile: row })}
                        >
                          {row.verification_status === 'verified'
                            ? t('adminGovernance.btnRevoke')
                            : t('adminGovernance.btnReject')}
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
                      placeholder={t('adminGovernance.searchUsersPlaceholder')}
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      aria-label={t('adminGovernance.filterRoleAria')}
                      value={userRoleFilter}
                      onChange={(e) => {
                        setUserPage(1);
                        setUserRoleFilter(e.target.value);
                      }}
                      options={[
                        { label: t('adminGovernance.optAllRoles'), value: '' },
                        { label: t('adminDashboard.seriesFarmers'), value: 'farmer' },
                        { label: t('adminDashboard.seriesBuyers'), value: 'buyer' },
                        { label: t('adminGovernance.optAdmins'), value: 'admin' },
                      ]}
                    />
                    <Select
                      aria-label={t('adminGovernance.filterActiveAria')}
                      value={userActiveFilter}
                      onChange={(e) => {
                        setUserPage(1);
                        setUserActiveFilter(e.target.value);
                      }}
                      options={[
                        { label: t('adminGovernance.optAllStatuses'), value: '' },
                        { label: t('adminGovernance.optActiveOnly'), value: 'true' },
                        { label: t('adminGovernance.optSuspendedOnly'), value: 'false' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={() => void loadUsers()}>
                      {t('common.refresh')}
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
                title: t('adminGovernance.emptyUsersTitle'),
                description: t('adminGovernance.emptyUsersDesc'),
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
                        {row.is_active
                          ? t('adminGovernance.statusActive')
                          : t('adminGovernance.statusSuspended')}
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
                          {t('adminGovernance.btnSuspend')}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="tonal"
                          disabled={row.is_superuser}
                          onClick={() => openModal({ type: 'reactivate', targetUser: row })}
                        >
                          {t('adminGovernance.btnReactivate')}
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
          <Alert variant="info" title={t('adminGovernance.auditAlertTitle')}>
            {t('adminGovernance.auditAlertBody')}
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
                      placeholder={t('adminGovernance.searchAuditPlaceholder')}
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label={t('adminGovernance.filterAuditAria')}
                      value={auditActionFilter}
                      onChange={(e) => {
                        setAuditPage(1);
                        setAuditActionFilter(e.target.value);
                      }}
                      options={[
                        { label: t('adminGovernance.optAllActions'), value: '' },
                        { label: t('adminGovernance.actionFarmerVerify'), value: 'farmer.verify' },
                        { label: t('adminGovernance.actionFarmerReject'), value: 'farmer.reject' },
                        { label: t('adminGovernance.actionUserSuspend'), value: 'user.suspend' },
                        { label: t('adminGovernance.actionUserReactivate'), value: 'user.reactivate' },
                      ]}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadAuditLogs()}
                    >
                      {t('common.refresh')}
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
                title: t('adminGovernance.emptyAuditTitle'),
                description: t('adminGovernance.emptyAuditDesc'),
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
            ? t('adminGovernance.modalSuspendDesc', { username: actionModal.targetUser.username })
            : actionModal?.type === 'reactivate'
            ? t('adminGovernance.modalReactivateDesc', { username: actionModal.targetUser.username })
            : actionModal?.type === 'reject'
            ? t('adminGovernance.modalRejectDesc', {
                name: actionModal.profile.farm_name || actionModal.profile.user.username,
              })
            : actionModal?.type === 'verify'
            ? t('adminGovernance.modalVerifyDesc', {
                name: actionModal.profile.farm_name || actionModal.profile.user.username,
              })
            : undefined
        }
        size="md"
      >
        <form onSubmit={handleConfirmAction} className="space-y-4">
          {actionError && <Alert variant="danger">{actionError}</Alert>}

          <Textarea
            label={
              actionModal?.type === 'reject' || actionModal?.type === 'suspend'
                ? t('adminGovernance.reasonRequiredLabel')
                : t('adminGovernance.reasonOptionalLabel')
            }
            rows={3}
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            placeholder={
              actionModal?.type === 'suspend'
                ? t('adminGovernance.placeholderSuspend')
                : actionModal?.type === 'reject'
                ? t('adminGovernance.placeholderReject')
                : t('adminGovernance.placeholderOptional')
            }
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" disabled={actionSubmitting} onClick={closeModal}>
              {t('common.cancel')}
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
              {t('common.confirm')}
            </Button>
          </div>
        </form>
      </Modal>
    </WorkspacePage>
  );
};

export default AdminGovernance;

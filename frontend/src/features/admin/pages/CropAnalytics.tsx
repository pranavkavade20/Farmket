import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  PageHeader,
  Badge,
  Icon,
  PageSkeleton,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  CropStageBadge,
  type CropStage,
} from '@/components/ui';
import {
  KPICard,
  AdminChartTooltip,
  AdminAnalyticsNav,
} from '../components';
import {
  adminAnalyticsService,
  type AdminCropData,
} from '../services/adminAnalyticsService';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';

export const CropAnalytics: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<AdminCropData | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs] = useState(() => Date.now());

  useEffect(() => {
    let isMounted = true;
    adminAnalyticsService
      .getCropAnalytics()
      .then((res) => {
        if (isMounted) setData(res);
      })
      .catch((err) => {
        console.error('Failed to load crop analytics:', err);
        if (isMounted) toast.error('Failed to load crop analytics data');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return <PageSkeleton />;
  }

  const topCrops = data?.top_crops || [];
  const upcomingHarvests = data?.upcoming_harvests || [];

  const topCropLeader = topCrops[0]?.name || 'Produce';
  const topCropCount = topCrops[0]?.count || 0;
  const distinctCropsCount = topCrops.length;
  const scheduledHarvestsCount = upcomingHarvests.length;
  const totalTracked = data?.total_tracked_crops ?? scheduledHarvestsCount + topCropCount;

  const getDaysUntil = (dateStr: string) => {
    try {
      const target = new Date(dateStr).getTime();
      const diffDays = Math.ceil((target - nowMs) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return 'Harvesting now';
      if (diffDays === 0) return 'Due today';
      if (diffDays === 1) return 'Tomorrow';
      return `In ${diffDays} days`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="w-full space-y-6 pb-12">
      {/* ── Page Header ── */}
      <PageHeader
        title="Crop Intelligence & Harvest Forecast"
        description="Monitor agricultural production cycles, cultivate variety volume rankings, and track real-time harvest readiness timelines."
        badge={<Badge variant="brand">Agronomic Radar</Badge>}
        backLink={{
          to: '/dashboard/admin/executive',
          label: 'Executive Hub',
        }}
      />

      {/* ── Cockpit Sub-Navigation ── */}
      <AdminAnalyticsNav />

      {/* ── Top Metric Bento (4 KPIs) ── */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title="Top Cultivated Variety"
          value={topCropLeader}
          icon={<Icon name="eco" size="sm" />}
          deltaLabel={`${topCropCount} active listings`}
          description="Most prominent crop across regions"
          variant="brand"
          delay={0}
        />
        <KPICard
          title="Tracked Crop Cycles"
          value={totalTracked.toLocaleString('en-IN')}
          icon={<Icon name="layers" size="sm" />}
          description="Total agricultural batches logged"
          variant="emerald"
          delay={0.05}
        />
        <KPICard
          title="Scheduled Harvests"
          value={scheduledHarvestsCount.toLocaleString('en-IN')}
          icon={<Icon name="calendar_month" size="sm" />}
          description="Batches ripening in next 30 days"
          variant="info"
          delay={0.1}
        />
        <KPICard
          title="Crop Varieties"
          value={distinctCropsCount.toLocaleString('en-IN')}
          icon={<Icon name="eco" size="sm" />}
          description="Distinct listed produce species"
          variant="purple"
          delay={0.15}
        />
      </div>

      {/* ── Visualizations (Top Crops Bar + Harvest Pipeline Overview) ── */}
      <div className="grid grid-cols-1 min-[1200px]:grid-cols-12 gap-4 min-[600px]:gap-6">
        {/* Left: Top Cultivated Produce Horizontal Bar Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
          className="min-[1200px]:col-span-7 rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6 flex flex-col justify-between min-w-0"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Icon name="trending_up" size="md" className="text-primary shrink-0" />
              <h3 className="[font:var(--type-subtitle)] text-on-surface">
                Top Cultivated Produce Varieties
              </h3>
            </div>
            <p className="[font:var(--type-caption)] text-on-surface-variant mb-4">
              Ranked distribution of listings and production volume by crop name.
            </p>

            <div className="h-72 w-full min-w-0">
              {topCrops.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topCrops}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      vertical={true}
                      stroke="var(--color-outline-variant)"
                      strokeOpacity={0.5}
                    />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={8}
                      tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                      allowDecimals={false}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={8}
                      tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface)' }}
                      tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
                      width={96}
                    />
                    <Tooltip
                      content={<AdminChartTooltip suffix=" listings" />}
                      cursor={{ fill: 'var(--color-surface-variant)', opacity: 0.4 }}
                    />
                    <Bar
                      dataKey="count"
                      name="Listings"
                      fill="var(--color-primary)"
                      isAnimationActive={!prefersReducedMotion}
                      animationDuration={350}
                      radius={[0, 6, 6, 0]}
                      barSize={22}
                    >
                      {topCrops.map((_, index) => (
                        <Cell
                          key={`cell-crop-${index}`}
                          fill="var(--color-primary)"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center [font:var(--type-caption)] text-on-surface-variant">
                  No crops logged in the system.
                </div>
              )}
            </div>

            {/* Quick Rank Chips */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 min-[600px]:grid-cols-3 gap-2 mt-4">
              {topCrops.slice(0, 3).map((c, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant [font:var(--type-caption)]"
                >
                  <span className="font-medium text-on-surface truncate">
                    #{i + 1} {c.name}
                  </span>
                  <span className="font-medium text-primary shrink-0 tabular-nums">
                    {c.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-outline-variant [font:var(--type-caption)] text-on-surface-variant flex flex-wrap items-center justify-between gap-2">
            <span>Production Dominance</span>
            <span className="font-medium text-on-surface tabular-nums">
              {topCropLeader} ({((topCropCount / (totalTracked || 1)) * 100).toFixed(0)}% Share)
            </span>
          </div>
        </motion.div>

        {/* Right: Agronomic Pipeline & Readiness Card */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay: 0.08 }}
          className="min-[1200px]:col-span-5 rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6 flex flex-col justify-between min-w-0"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Icon name="calendar_month" size="md" className="text-primary shrink-0" />
              <h3 className="[font:var(--type-subtitle)] text-on-surface">
                Ripening &amp; Harvest Radar
              </h3>
            </div>
            <p className="[font:var(--type-caption)] text-on-surface-variant mb-4">
              Next scheduled harvest dates across verified regional producers.
            </p>

            <div className="space-y-3">
              {upcomingHarvests.length > 0 ? (
                upcomingHarvests.slice(0, 4).map((harvest, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-[var(--radius-chip)] border border-outline-variant bg-surface-container flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="[font:var(--type-caption)] font-medium text-on-surface truncate">
                          {harvest.product}
                        </p>
                        {harvest.organic && (
                          <Badge variant="success" size="sm">
                            Organic
                          </Badge>
                        )}
                      </div>
                      <p className="[font:var(--type-caption)] text-on-surface-variant truncate flex items-center gap-1 mt-0.5">
                        <Icon name="person" size="sm" className="shrink-0" />
                        {harvest.farmer}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <Badge
                        variant="warning"
                        size="sm"
                        icon={<Icon name="schedule" size="sm" />}
                      >
                        {getDaysUntil(harvest.expected_date)}
                      </Badge>
                      <p className="[font:var(--type-caption)] text-on-surface-variant mt-1 tabular-nums">
                        {harvest.expected_date}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-on-surface-variant [font:var(--type-caption)]">
                  <Icon name="calendar_month" size="md" className="h-8 w-8 mx-auto mb-2 text-primary opacity-60" />
                  No upcoming harvest events logged in this period.
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-outline-variant [font:var(--type-caption)] text-on-surface-variant flex items-center justify-between">
            <span>Forecast Window</span>
            <span className="font-medium text-on-surface flex items-center gap-1">
              <Icon name="auto_awesome" size="sm" className="text-primary" /> Next 30 Calendar Days
            </span>
          </div>
        </motion.div>
      </div>

      {/* ── Scheduled Harvest Pipeline Table ── */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay: 0.14 }}
        className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Icon name="calendar_month" size="md" className="text-primary shrink-0" />
            <h3 className="[font:var(--type-subtitle)] text-on-surface">
              Detailed Harvest Forecast Pipeline
            </h3>
          </div>
          <span className="[font:var(--type-caption)] font-medium text-on-surface-variant tabular-nums">
            {upcomingHarvests.length} Batches Ripening
          </span>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-3 min-[840px]:px-[var(--space-4)] whitespace-nowrap">
                Crop / Produce
              </TableHead>
              <TableHead className="hidden min-[840px]:table-cell px-3 min-[840px]:px-[var(--space-4)] whitespace-nowrap">
                Farmer / Producer
              </TableHead>
              <TableHead className="hidden min-[600px]:table-cell px-3 min-[840px]:px-[var(--space-4)] whitespace-nowrap">
                Cultivation Stage
              </TableHead>
              <TableHead className="px-3 min-[840px]:px-[var(--space-4)] text-right whitespace-nowrap">
                <span className="min-[600px]:hidden">Harvest</span>
                <span className="hidden min-[600px]:inline">Expected Harvest</span>
              </TableHead>
              <TableHead className="hidden min-[1200px]:table-cell px-3 min-[840px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Est. Yield
              </TableHead>
              <TableHead className="hidden min-[600px]:table-cell px-3 min-[840px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Certification
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {upcomingHarvests.length > 0 ? (
              upcomingHarvests.map((row, idx) => {
                const stage = (row.stage || 'GROWING') as CropStage;

                return (
                  <TableRow key={idx}>
                    <TableCell className="px-3 min-[840px]:px-[var(--space-4)] [font:var(--type-label)] text-on-surface min-w-0">
                      <span className="block truncate max-w-[160px] min-[600px]:max-w-[210px] min-[840px]:max-w-none">
                        {row.product}
                      </span>
                      <span className="min-[840px]:hidden block [font:var(--type-caption)] font-normal text-on-surface-variant truncate mt-0.5">
                        {row.farmer}
                      </span>
                      <div className="min-[600px]:hidden mt-1.5 flex flex-wrap items-center gap-1.5">
                        <CropStageBadge stage={stage} />
                      </div>
                    </TableCell>
                    <TableCell className="hidden min-[840px]:table-cell px-3 min-[840px]:px-[var(--space-4)] text-on-surface-variant font-medium whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Icon name="person" size="sm" className="text-primary shrink-0" />
                        <span>{row.farmer}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden min-[600px]:table-cell px-3 min-[840px]:px-[var(--space-4)] whitespace-nowrap">
                      <CropStageBadge stage={stage} />
                    </TableCell>
                    <TableCell className="px-3 min-[840px]:px-[var(--space-4)] text-right whitespace-nowrap tabular-nums">
                      <div className="[font:var(--type-caption)] font-medium text-on-surface">
                        {row.expected_date}
                      </div>
                      <div className="[font:var(--type-caption)] text-warning font-medium">
                        {getDaysUntil(row.expected_date)}
                      </div>
                    </TableCell>
                    <TableCell className="hidden min-[1200px]:table-cell px-3 min-[840px]:px-[var(--space-4)] text-right [font:var(--type-label)] text-on-surface whitespace-nowrap tabular-nums">
                      {row.expected_quantity
                        ? `${row.expected_quantity.toLocaleString('en-IN')} kg`
                        : '—'}
                    </TableCell>
                    <TableCell className="hidden min-[600px]:table-cell px-3 min-[840px]:px-[var(--space-4)] text-right whitespace-nowrap">
                      <Badge
                        variant={row.organic ? 'success' : 'outline'}
                        size="sm"
                      >
                        {row.organic ? 'Organic' : 'Standard'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center py-8 text-on-surface-variant [font:var(--type-caption)]"
                >
                  No upcoming harvests logged in the crop growth database.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </motion.div>
    </div>
  );
};

export default CropAnalytics;

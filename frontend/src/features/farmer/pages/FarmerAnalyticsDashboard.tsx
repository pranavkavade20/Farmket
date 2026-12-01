import HarvestCountdownCard from '../../products/components/HarvestCountdownCard';

export default function FarmerAnalyticsDashboard() {
  return (
    <div className="p-4 min-[600px]:p-6 min-[840px]:p-8 max-w-7xl mx-auto">
      <h1 className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface mb-6 min-[600px]:mb-8">
        Harvest Analytics Dashboard
      </h1>

      <div className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-4 min-[600px]:gap-6 mb-8">
        <div className="bg-surface p-5 min-[600px]:p-6 rounded-[var(--radius-card)] border border-outline-variant">
          <h3 className="[font:var(--type-label)] text-on-surface-variant mb-1">Total Active Crops</h3>
          <p className="[font:var(--type-headline)] font-medium text-on-surface tabular-nums">12</p>
        </div>
        <div className="bg-surface p-5 min-[600px]:p-6 rounded-[var(--radius-card)] border border-outline-variant">
          <h3 className="[font:var(--type-label)] text-on-surface-variant mb-1">Nearing Harvest</h3>
          <p className="[font:var(--type-headline)] font-medium text-warning tabular-nums">3</p>
        </div>
        <div className="bg-surface p-5 min-[600px]:p-6 rounded-[var(--radius-card)] border border-outline-variant">
          <h3 className="[font:var(--type-label)] text-on-surface-variant mb-1">Harvested This Season</h3>
          <p className="[font:var(--type-headline)] font-medium text-success tabular-nums">45</p>
        </div>
      </div>

      <h2 className="[font:var(--type-title)] text-on-surface mb-4">Upcoming Harvests</h2>
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-4 min-[600px]:gap-6">
        <HarvestCountdownCard expectedDate="2026-06-15" />
        <HarvestCountdownCard expectedDate="2026-06-20" />
        <HarvestCountdownCard expectedDate="2026-07-01" />
      </div>
    </div>
  );
}

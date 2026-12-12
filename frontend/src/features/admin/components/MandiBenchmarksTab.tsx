import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Alert,
  Badge,
  Button,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '@/components/ui';
import { extractApiErrorMessage, formatCurrencyINR } from '@/lib/utils';
import {
  adminModerationService,
  type MandiBenchmarkItem,
} from '../services/adminModerationService';

export const MandiBenchmarksTab: React.FC = () => {
  const [rows, setRows] = useState<MandiBenchmarkItem[]>([]);
  const [settledQuery, setSettledQuery] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const requestKey = `${search.trim()}|${reloadTick}`;
  const loading = settledQuery !== requestKey;

  // Quick manual entry form
  const [commodity, setCommodity] = useState('');
  const [marketName, setMarketName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [minPrice, setMinPrice] = useState('');
  const [modalPrice, setModalPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [referenceDate, setReferenceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sourceLabel, setSourceLabel] = useState('Reference Local Benchmark');
  const [saving, setSaving] = useState(false);

  // Bulk CSV paste/import
  const [csvContent, setCsvContent] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);

  const loadRows = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    adminModerationService
      .listMandiBenchmarks(search.trim() ? { search: search.trim() } : undefined)
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res.results ?? []);
        setRows(list);
        setError(null);
        setSettledQuery(requestKey);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load local mandi reference rates.'));
        setSettledQuery(requestKey);
      });
    return () => {
      active = false;
    };
  }, [requestKey, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commodity.trim() || !marketName.trim() || !modalPrice) {
      toast.error('Commodity name, market name, and modal price are required.');
      return;
    }
    setSaving(true);
    try {
      await adminModerationService.createMandiBenchmark({
        commodity_name: commodity.trim(),
        market_name: marketName.trim(),
        unit,
        min_price: minPrice || modalPrice,
        modal_price: modalPrice,
        max_price: maxPrice || modalPrice,
        reference_date: referenceDate,
        source_label: sourceLabel.trim() || 'Reference Local Benchmark',
      });
      toast.success(`Added benchmark for ${commodity.trim()}`);
      setCommodity('');
      setMinPrice('');
      setModalPrice('');
      setMaxPrice('');
      await loadRows();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not add mandi benchmark.'));
    } finally {
      setSaving(false);
    }
  };

  const handleImportCsv = async () => {
    if (!csvContent.trim()) {
      toast.error('Paste CSV rows with header columns before importing.');
      return;
    }
    setImportingCsv(true);
    try {
      const res = await adminModerationService.importMandiCsv(csvContent);
      toast.success(`Imported ${res.imported} new and updated ${res.updated} benchmark row(s).`);
      setCsvContent('');
      await loadRows();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'CSV import failed.'));
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      <Alert variant="info" title="Curated Local Mandi Reference Rates">
        Benchmarks are manually curated or imported via CSV (never an external live market feed) and matched strictly against identical product units.
      </Alert>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleCreate}
          className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 space-y-3"
        >
          <h3 className="type-subtitle text-on-surface">Add Reference Benchmark</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Commodity Name"
              placeholder="e.g., Red Tomato"
              value={commodity}
              onChange={(e) => setCommodity(e.target.value)}
            />
            <Input
              label="Market / APMC"
              placeholder="e.g., Pune APMC"
              value={marketName}
              onChange={(e) => setMarketName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Select
              label="Unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'g', label: 'g' },
                { value: 'l', label: 'l' },
                { value: 'unit', label: 'unit' },
                { value: 'dozen', label: 'dozen' },
              ]}
            />
            <Input
              label="Min ₹"
              type="number"
              step="0.01"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
            <Input
              label="Modal ₹ *"
              type="number"
              step="0.01"
              value={modalPrice}
              onChange={(e) => setModalPrice(e.target.value)}
            />
            <Input
              label="Max ₹"
              type="number"
              step="0.01"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Reference Date"
              type="date"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
            />
            <Input
              label="Source Label"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary" size="sm" isLoading={saving}>
            Save Benchmark
          </Button>
        </form>

        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 space-y-3">
          <h3 className="type-subtitle text-on-surface">Bulk Import via CSV</h3>
          <p className="type-caption text-on-surface-variant m-0">
            Required columns: commodity_name,market_name,unit,min_price,modal_price,max_price,reference_date
          </p>
          <Textarea
            rows={5}
            value={csvContent}
            onChange={(e) => setCsvContent(e.target.value)}
            placeholder={'commodity_name,market_name,unit,min_price,modal_price,max_price,reference_date\nTomato,Pune APMC,kg,30,40,48,2026-04-12'}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={importingCsv}
            onClick={() => void handleImportCsv()}
          >
            Import CSV Rows
          </Button>
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface overflow-hidden">
        <div className="p-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter commodities or APMC markets..."
            className="max-w-sm"
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => void loadRows()}>
            Refresh
          </Button>
        </div>
        {error && <Alert variant="danger" title={error} />}
        {loading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <p className="p-6 type-body text-on-surface-variant text-center">
            No reference mandi benchmarks recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-outline-variant">
            {rows.map((bm) => (
              <div
                key={bm.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="type-label text-on-surface">
                    {bm.commodity_name} · <span className="text-on-surface-variant">{bm.market_name}</span>
                  </p>
                  <p className="type-caption text-on-surface-variant">
                    {bm.source_label} · {bm.reference_date}
                  </p>
                </div>
                <div className="flex items-center gap-2 tabular-nums">
                  <Badge variant="neutral" size="sm">
                    Modal {formatCurrencyINR(bm.modal_price)}/{bm.unit}
                  </Badge>
                  <span className="type-caption text-on-surface-variant">
                    ({formatCurrencyINR(bm.min_price)}–{formatCurrencyINR(bm.max_price)})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

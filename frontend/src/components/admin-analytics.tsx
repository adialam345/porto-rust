import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Globe,
  Monitor,
  RefreshCw,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';

interface VisitRecord {
  id: number;
  path: string;
  ipAddress: string;
  country: string;
  city: string;
  referrer: string;
  userAgent: string;
  browser: string;
  os: string;
  deviceType: string;
  isBot: boolean;
  visitedAt: string;
}

interface DailyStat {
  date: string;
  views: number;
  uniqueVisitors: number;
}

interface CountStat {
  label: string;
  count: number;
}

interface AnalyticsSummary {
  totalViews: number;
  uniqueVisitors: number;
  todayViews: number;
  botViews: number;
  topCountry: string;
  topCity: string;
  daily: DailyStat[];
  topCountries: CountStat[];
  topCities: CountStat[];
  topReferrers: CountStat[];
  topBrowsers: CountStat[];
  topDevices: CountStat[];
  recentVisitors: VisitRecord[];
}

type RangeKey = 'today' | '7d' | '30d' | 'all';

function formatVisitTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const regionNames =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['id'], { type: 'region' })
    : null;

function formatCountryLabel(code: string): string {
  if (!code || code === '-' || code === 'Unknown') return code || 'Unknown';
  if (/^[A-Z]{2}$/.test(code) && regionNames) {
    try {
      const name = regionNames.of(code);
      if (name && name !== code) return `${name} (${code})`;
    } catch {
      // Fallback to raw code
    }
  }
  return code;
}

function formatReferrerLabel(ref: string): string {
  if (!ref || ref === 'Direct') return 'Direct';
  try {
    const url = new URL(ref);
    const path = url.pathname && url.pathname !== '/' ? url.pathname : '';
    return `${url.hostname}${path}`.slice(0, 60);
  } catch {
    return ref.slice(0, 60);
  }
}

function BreakdownCard({
  title,
  items,
  total,
  formatLabel = formatReferrerLabel,
}: {
  title: string;
  items: CountStat[];
  total: number;
  formatLabel?: (label: string) => string;
}) {
  return (
    <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-5">
      <h3 className="text-sm font-bold text-white mb-4">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-neutral-500">Belum ada data kunjungan.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-neutral-200 truncate" title={item.label}>
                    {formatLabel(item.label)}
                  </span>
                  <span className="text-neutral-400 font-mono shrink-0">
                    {item.count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400/80 transition-all duration-300"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminAnalytics({
  showToast,
}: {
  showToast: (msg: string) => void;
}) {
  const [range, setRange] = useState<RangeKey>('7d');
  const [includeBots, setIncludeBots] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/analytics?range=${range}&includeBots=${includeBots}`
      );
      if (res.ok) {
        const json: AnalyticsSummary = await res.json();
        setData(json);
      }
    } catch {
      showToastRef.current('Gagal memuat data analytics.');
    } finally {
      setLoading(false);
    }
  }, [range, includeBots]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleClear = async () => {
    if (!confirm('Hapus seluruh riwayat log kunjungan website?')) return;
    try {
      const res = await fetch('/api/analytics', { method: 'DELETE' });
      if (res.ok) {
        showToast('Log analytics berhasil dikosongkan.');
        loadAnalytics();
      }
    } catch {
      showToast('Gagal menghapus log analytics.');
    }
  };

  const maxDailyViews = Math.max(
    1,
    ...(data?.daily.map((d) => d.views) ?? [1])
  );

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Visitor Analytics</h2>
          <p className="text-xs text-neutral-400">
            Pantau pengunjung live dari server Rust secara async tanpa memperlambat halaman publik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '30d', label: '30 Hari' },
              { id: 'all', label: 'Semua' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
                range === r.id
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/5 border border-white/10 text-neutral-400 hover:text-white'
              }`}
            >
              {r.label}
            </button>
          ))}

          <button
            onClick={() => setIncludeBots((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-all ${
              includeBots
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            {includeBots ? 'Bot Ditampilkan' : 'Sembunyikan Bot'}
          </button>

          <button
            onClick={loadAnalytics}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/5 border border-white/10 text-neutral-300 hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={handleClear}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20"
          >
            <Trash2 className="w-3.5 h-3.5" /> Reset Log
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span>Total Kunjungan</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono">
            {data?.totalViews ?? 0}
          </p>
        </div>

        <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span>Unique Visitors</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono">
            {data?.uniqueVisitors ?? 0}
          </p>
        </div>

        <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span>Hari Ini</span>
            <Monitor className="w-4 h-4 text-purple-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono">
            {data?.todayViews ?? 0}
          </p>
        </div>

        <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span>Lokasi Teratas</span>
            <Globe className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-lg sm:text-xl font-bold font-mono truncate" title={formatCountryLabel(data?.topCountry || '-')}>
            {data?.topCity && data.topCity !== '-' && data.topCity !== 'Unknown'
              ? `${data.topCity}, ${data.topCountry}`
              : formatCountryLabel(data?.topCountry || '-')}
          </p>
          <p className="text-[11px] text-neutral-500 mt-1">
            Bot terdeteksi: {data?.botViews ?? 0}
          </p>
        </div>
      </div>

      {/* Daily Chart */}
      <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white">Tren Kunjungan Harian</h3>
          <span className="text-[11px] text-neutral-500 font-mono">
            {data?.daily.length ?? 0} hari tercatat
          </span>
        </div>

        {!data || data.daily.length === 0 ? (
          <div className="py-10 text-center text-xs text-neutral-500">
            Belum ada kunjungan pada rentang waktu ini.
          </div>
        ) : (
          <div className="flex items-end gap-2 h-40 overflow-x-auto pb-2">
            {data.daily.map((d) => {
              const heightPct = Math.max(8, Math.round((d.views / maxDailyViews) * 100));
              return (
                <div
                  key={d.date}
                  className="flex-1 min-w-[34px] flex flex-col items-center gap-1.5 group"
                  title={`${d.date}: ${d.views} views (${d.uniqueVisitors} unique)`}
                >
                  <span className="text-[10px] font-mono text-neutral-400 group-hover:text-white">
                    {d.views}
                  </span>
                  <div className="w-full max-w-[36px] h-24 bg-white/5 rounded-lg flex items-end overflow-hidden">
                    <div
                      className="w-full bg-gradient-to-t from-emerald-500 to-teal-300 rounded-t-lg transition-all duration-300"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500 whitespace-nowrap">
                    {d.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Breakdowns */}
      <div className="grid sm:grid-cols-2 gap-4">
        <BreakdownCard
          title="Negara"
          items={data?.topCountries ?? []}
          total={data?.totalViews ?? 0}
          formatLabel={formatCountryLabel}
        />
        <BreakdownCard
          title="Kota"
          items={data?.topCities ?? []}
          total={data?.totalViews ?? 0}
        />
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <BreakdownCard
          title="Asal Trafik (Referrer)"
          items={data?.topReferrers ?? []}
          total={data?.totalViews ?? 0}
        />
        <BreakdownCard
          title="Browser"
          items={data?.topBrowsers ?? []}
          total={data?.totalViews ?? 0}
        />
        <BreakdownCard
          title="Perangkat"
          items={data?.topDevices ?? []}
          total={data?.totalViews ?? 0}
        />
      </div>

      {/* Recent Visitors Table */}
      <div className="bg-neutral-900/60 border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Daftar Pengunjung Terbaru (100 Terakhir)
          </h3>
          <span className="text-[11px] text-neutral-500 font-mono">
            IP Lengkap · Live Server Logs
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-black/40 text-neutral-400 uppercase font-mono text-[11px]">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Negara &amp; Kota</th>
                <th className="px-4 py-3">Perangkat / OS / Browser</th>
                <th className="px-4 py-3">Referrer</th>
                <th className="px-4 py-3">Tipe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {!data || data.recentVisitors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                    Belum ada riwayat pengunjung.
                  </td>
                </tr>
              ) : (
                data.recentVisitors.map((v) => (
                  <tr
                    key={v.id}
                    className="hover:bg-white/[0.03] transition-colors"
                    title={v.userAgent}
                  >
                    <td className="px-4 py-3 text-neutral-300 whitespace-nowrap font-mono">
                      {formatVisitTime(v.visitedAt)}
                    </td>
                    <td className="px-4 py-3 text-white font-mono whitespace-nowrap">
                      {v.ipAddress}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-neutral-200">
                          {formatCountryLabel(v.country || 'Unknown')}
                        </span>
                        {v.city && v.city !== 'Unknown' && (
                          <span className="text-neutral-300 font-medium">{v.city}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-neutral-300 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {v.deviceType === 'Mobile' ? (
                          <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                        ) : v.isBot ? (
                          <Bot className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Monitor className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        {v.deviceType} · {v.os} · {v.browser}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-400 max-w-[220px] truncate">
                      {formatReferrerLabel(v.referrer)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {v.isBot ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono">
                          Bot
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono">
                          Human
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

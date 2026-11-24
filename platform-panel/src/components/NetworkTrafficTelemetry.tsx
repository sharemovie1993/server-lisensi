import { useState, useEffect, useMemo, useRef } from 'react';
import apiClient from '../api/apiClient';
import { 
  Activity, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Wifi, 
  Shield, 
  RefreshCw, 
  Radio, 
  CheckCircle2,
  SlidersHorizontal,
  Zap,
  Calendar,
  Clock,
  TrendingUp,
  BarChart3
} from 'lucide-react';

export interface InterfaceStats {
  interface: string;
  type: 'ethernet' | 'wireguard' | 'other';
  tx_kbps: number;
  rx_kbps: number;
  tx_mbps: number;
  rx_mbps: number;
  tx_pps: number;
  rx_pps: number;
  peak_tx_kbps: number;
  peak_rx_kbps: number;
  total_tx_bytes: number;
  total_rx_bytes: number;
  total_tx_mb: number;
  total_rx_mb: number;
  total_tx_gb: number;
  total_rx_gb: number;
  updated_at: string;
  history: Array<{
    time: string;
    tx_kbps: number;
    rx_kbps: number;
    tx_mbps: number;
    rx_mbps: number;
  }>;
}

export interface NetworkTelemetryData {
  interfaces: InterfaceStats[];
  summary: {
    activeInterfaces: string[];
    totalTxKbps: number;
    totalRxKbps: number;
    totalTxMbps: number;
    totalRxMbps: number;
    primaryEth: string;
    primaryVpn: string;
  };
}

export interface HistoricalTelemetryData {
  interface: string;
  range: '1h' | '24h' | '7d' | '30d';
  startTime: string;
  endTime: string;
  summary: {
    totalTxBytes: number;
    totalRxBytes: number;
    totalTxMb: number;
    totalRxMb: number;
    totalTxGb: number;
    totalRxGb: number;
    avgTxKbps: number;
    avgRxKbps: number;
    avgTxMbps: number;
    avgRxMbps: number;
    peakTxKbps: number;
    peakRxKbps: number;
    peakTxMbps: number;
    peakRxMbps: number;
    peakTxTime: string;
    peakRxTime: string;
    sampleCount: number;
  };
  chartPoints: Array<{
    time: string;
    date?: string;
    tx_kbps: number;
    rx_kbps: number;
    tx_mbps: number;
    rx_mbps: number;
  }>;
}

type TimeRangeMode = 'live' | '1h' | '24h' | '7d' | '30d';

interface Props {
  initialInterface?: string;
  compact?: boolean;
}

export default function NetworkTrafficTelemetry({ initialInterface, compact = false }: Props) {
  const [data, setData] = useState<NetworkTelemetryData | null>(null);
  const [selectedIface, setSelectedIface] = useState<string>(initialInterface || 'eth0');
  const [rangeMode, setRangeMode] = useState<TimeRangeMode>('live');
  const [historyData, setHistoryData] = useState<HistoricalTelemetryData | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLive, setIsLive] = useState(true);
  const isFetchingRef = useRef(false);

  // Poll live telemetry every 2 seconds when in 'live' mode
  useEffect(() => {
    let timer: any;

    const fetchLiveTelemetry = async () => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      try {
        const res = await apiClient.get('/api/admin/system/network-telemetry');
        if (res.data?.success && res.data?.data) {
          setData(res.data.data);
          const ifaces = res.data.data.summary?.activeInterfaces || [];
          if (ifaces.length > 0 && !ifaces.includes(selectedIface)) {
            setSelectedIface(res.data.data.summary?.primaryEth || ifaces[0]);
          }
        }
      } catch (err) {
        console.warn('[Telemetry Poll Warning]', err);
      } finally {
        isFetchingRef.current = false;
      }
    };

    fetchLiveTelemetry();

    if (rangeMode === 'live' && isLive) {
      timer = setInterval(fetchLiveTelemetry, 2000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [rangeMode, isLive, selectedIface]);

  // Fetch historical telemetry when switching to historical range
  useEffect(() => {
    if (rangeMode === 'live') {
      setHistoryData(null);
      return;
    }

    let isMounted = true;
    const fetchHistory = async () => {
      setIsLoadingHistory(true);
      try {
        const res = await apiClient.get(
          `/api/admin/system/network-telemetry/history?interface=${selectedIface}&range=${rangeMode}`
        );
        if (isMounted && res.data?.success && res.data?.data) {
          setHistoryData(res.data.data);
        }
      } catch (err) {
        console.warn('[Telemetry History Error]', err);
      } finally {
        if (isMounted) setIsLoadingHistory(false);
      }
    };

    fetchHistory();

    return () => {
      isMounted = false;
    };
  }, [rangeMode, selectedIface]);

  const activeLiveStats = useMemo<InterfaceStats | null>(() => {
    if (!data?.interfaces || data.interfaces.length === 0) return null;
    return data.interfaces.find((i) => i.interface === selectedIface) || data.interfaces[0];
  }, [data, selectedIface]);

  const formatSpeed = (kbps: number) => {
    if (!kbps || kbps < 0.05) return '0.0 KB/s';
    if (kbps >= 1024) {
      return (kbps / 1024).toFixed(2) + ' MB/s';
    }
    return kbps.toFixed(1) + ' KB/s';
  };

  const formatTotalData = (gb: number, mb: number) => {
    if (gb >= 1) {
      return `${gb.toFixed(2)} GB`;
    }
    return `${mb.toFixed(1)} MB`;
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (rangeMode === 'live') {
        const res = await apiClient.get('/api/admin/system/network-telemetry');
        if (res.data?.success && res.data?.data) {
          setData(res.data.data);
        }
      } else {
        const res = await apiClient.get(
          `/api/admin/system/network-telemetry/history?interface=${selectedIface}&range=${rangeMode}`
        );
        if (res.data?.success && res.data?.data) {
          setHistoryData(res.data.data);
        }
      }
    } finally {
      setTimeout(() => setIsRefreshing(false), 400);
    }
  };

  // SVG Waveform generator (supports both Live and Historical data points)
  const chartPoints = useMemo(() => {
    if (rangeMode !== 'live' && historyData?.chartPoints) {
      return historyData.chartPoints;
    }
    return activeLiveStats?.history || [];
  }, [rangeMode, historyData, activeLiveStats]);

  const svgWidth = 640;
  const svgHeight = 180;

  const { txPath, txArea, rxPath, rxArea, maxScale, startTime, endTime } = useMemo(() => {
    if (chartPoints.length < 2) {
      return {
        txPath: '',
        txArea: '',
        rxPath: '',
        rxArea: '',
        maxScale: 10,
        startTime: '—',
        endTime: rangeMode === 'live' ? 'Sekarang' : 'Selesai'
      };
    }

    const peakInPoints = Math.max(
      10,
      ...chartPoints.map((p) => Math.max(p.tx_kbps || 0, p.rx_kbps || 0))
    );
    const maxVal = Math.ceil(peakInPoints * 1.15); // 15% headroom

    const step = svgWidth / Math.max(1, chartPoints.length - 1);

    const txPts = chartPoints.map((p, idx) => {
      const x = (idx * step).toFixed(1);
      const y = (svgHeight - 10 - ((p.tx_kbps || 0) / maxVal) * (svgHeight - 30)).toFixed(1);
      return `${x},${y}`;
    });

    const rxPts = chartPoints.map((p, idx) => {
      const x = (idx * step).toFixed(1);
      const y = (svgHeight - 10 - ((p.rx_kbps || 0) / maxVal) * (svgHeight - 30)).toFixed(1);
      return `${x},${y}`;
    });

    const txLine = 'M ' + txPts.join(' L ');
    const txA = txLine + ` L ${svgWidth},${svgHeight} L 0,${svgHeight} Z`;

    const rxLine = 'M ' + rxPts.join(' L ');
    const rxA = rxLine + ` L ${svgWidth},${svgHeight} L 0,${svgHeight} Z`;

    return {
      txPath: txLine,
      txArea: txA,
      rxPath: rxLine,
      rxArea: rxA,
      maxScale: maxVal,
      startTime: chartPoints[0]?.time || '',
      endTime: chartPoints[chartPoints.length - 1]?.time || (rangeMode === 'live' ? 'Sekarang' : 'Selesai')
    };
  }, [chartPoints, rangeMode]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${rangeMode === 'live' ? 'bg-emerald-400 animate-ping' : 'bg-indigo-400'}`}></span>
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${rangeMode === 'live' ? 'bg-emerald-500' : 'bg-indigo-500'}`}></span>
            </span>
            <h3 className="text-white text-base sm:text-lg font-bold tracking-tight">
              Live Network & VPN Traffic Telemetry (HQ)
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-extrabold text-indigo-400 uppercase tracking-wider">
              {rangeMode === 'live' ? 'Kernel 2s' : `Analisa ${rangeMode.toUpperCase()}`}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Monitoring transmisi data interface fisik (Internet VPS) dan tunnel VPN WireGuard secara real-time & analisa histori.
          </p>
        </div>

        {/* CONTROLS: INTERFACE TABS & RANGE SELECTOR */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Interface Tabs */}
          <div className="inline-flex p-1 bg-slate-950 border border-slate-800 rounded-xl">
            {data?.summary?.activeInterfaces?.map((iface) => {
              const isWg = iface.startsWith('wg');
              const isSelected = selectedIface === iface;
              return (
                <button
                  key={iface}
                  onClick={() => setSelectedIface(iface)}
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  {isWg ? (
                    <Shield className="w-3.5 h-3.5 text-purple-400" />
                  ) : (
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{iface}</span>
                  {isWg ? (
                    <span className="text-[9px] px-1 py-0.2 bg-purple-500/20 text-purple-300 rounded font-mono">
                      VPN
                    </span>
                  ) : (
                    <span className="text-[9px] px-1 py-0.2 bg-emerald-500/20 text-emerald-300 rounded font-mono">
                      ETH
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Time Range Selector */}
          <div className="inline-flex p-1 bg-slate-950 border border-slate-800 rounded-xl text-xs font-medium">
            <button
              onClick={() => setRangeMode('live')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center space-x-1 transition cursor-pointer ${
                rangeMode === 'live'
                  ? 'bg-emerald-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="w-3 h-3 text-emerald-300" />
              <span>Live 2s</span>
            </button>
            <button
              onClick={() => setRangeMode('1h')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center space-x-1 transition cursor-pointer ${
                rangeMode === '1h'
                  ? 'bg-indigo-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clock className="w-3 h-3 text-indigo-300" />
              <span>1 Jam</span>
            </button>
            <button
              onClick={() => setRangeMode('24h')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center space-x-1 transition cursor-pointer ${
                rangeMode === '24h'
                  ? 'bg-indigo-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Calendar className="w-3 h-3 text-sky-300" />
              <span>24 Jam</span>
            </button>
            <button
              onClick={() => setRangeMode('7d')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center space-x-1 transition cursor-pointer ${
                rangeMode === '7d'
                  ? 'bg-indigo-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <TrendingUp className="w-3 h-3 text-purple-300" />
              <span>7 Hari</span>
            </button>
            <button
              onClick={() => setRangeMode('30d')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center space-x-1 transition cursor-pointer ${
                rangeMode === '30d'
                  ? 'bg-indigo-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3 h-3 text-amber-300" />
              <span>30 Hari</span>
            </button>
          </div>

          {/* Refresh Button */}
          <button
            onClick={handleManualRefresh}
            title="Segarkan data seketika"
            className="p-2 bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white rounded-xl transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing || isLoadingHistory ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* METRICS & WAVEFORM GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* SPEED & QUOTA CARDS (TX & RX) */}
        <div className="lg:col-span-4 flex flex-col justify-between space-y-4">
          {/* OUTBOUND (TX) CARD */}
          <div className="relative overflow-hidden p-5 rounded-2xl bg-slate-950/80 border border-slate-800/90 shadow-md">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-emerald-500/10 to-transparent rounded-bl-full pointer-events-none" />
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-emerald-400">
                <ArrowUpRight className="w-4 h-4" />
                <span>
                  {rangeMode === 'live' ? 'OUTBOUND (TX / TRAFIK KELUAR)' : `OUTBOUND (${rangeMode.toUpperCase()})`}
                </span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-400">
                {rangeMode === 'live'
                  ? `${activeLiveStats?.tx_pps || 0} pkt/s`
                  : `Avg: ${(historyData?.summary?.avgTxMbps || 0).toFixed(2)} Mbps`}
              </span>
            </div>

            <div className="mt-3 flex items-baseline space-x-3">
              <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {rangeMode === 'live'
                  ? formatSpeed(activeLiveStats?.tx_kbps || 0)
                  : `${(historyData?.summary?.totalTxGb || 0).toFixed(2)} GB`}
              </span>
              <span className="text-xs font-semibold text-emerald-400 font-mono">
                {rangeMode === 'live'
                  ? `${(activeLiveStats?.tx_mbps || 0).toFixed(2)} Mbps`
                  : `Total Keluar`}
              </span>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-850 flex items-center justify-between text-[11px] text-slate-400">
              <div>
                <span>Peak: </span>
                <strong className="text-slate-200 font-mono">
                  {rangeMode === 'live'
                    ? formatSpeed(activeLiveStats?.peak_tx_kbps || 0)
                    : formatSpeed(historyData?.summary?.peakTxKbps || 0)}
                </strong>
                {rangeMode !== 'live' && historyData?.summary?.peakTxTime && (
                  <span className="text-[10px] text-slate-500 ml-1">({historyData.summary.peakTxTime})</span>
                )}
              </div>
              <div>
                <span>{rangeMode === 'live' ? 'Total OS Tx: ' : 'Periode Tx: '}</span>
                <strong className="text-emerald-400 font-mono">
                  {rangeMode === 'live'
                    ? formatTotalData(activeLiveStats?.total_tx_gb || 0, activeLiveStats?.total_tx_mb || 0)
                    : `${(historyData?.summary?.totalTxGb || 0).toFixed(2)} GB`}
                </strong>
              </div>
            </div>
          </div>

          {/* INBOUND (RX) CARD */}
          <div className="relative overflow-hidden p-5 rounded-2xl bg-slate-950/80 border border-slate-800/90 shadow-md">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-sky-500/10 to-transparent rounded-bl-full pointer-events-none" />
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-sky-400">
                <ArrowDownLeft className="w-4 h-4" />
                <span>
                  {rangeMode === 'live' ? 'INBOUND (RX / TRAFIK MASUK)' : `INBOUND (${rangeMode.toUpperCase()})`}
                </span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-400">
                {rangeMode === 'live'
                  ? `${activeLiveStats?.rx_pps || 0} pkt/s`
                  : `Avg: ${(historyData?.summary?.avgRxMbps || 0).toFixed(2)} Mbps`}
              </span>
            </div>

            <div className="mt-3 flex items-baseline space-x-3">
              <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {rangeMode === 'live'
                  ? formatSpeed(activeLiveStats?.rx_kbps || 0)
                  : `${(historyData?.summary?.totalRxGb || 0).toFixed(2)} GB`}
              </span>
              <span className="text-xs font-semibold text-sky-400 font-mono">
                {rangeMode === 'live'
                  ? `${(activeLiveStats?.rx_mbps || 0).toFixed(2)} Mbps`
                  : `Total Masuk`}
              </span>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-850 flex items-center justify-between text-[11px] text-slate-400">
              <div>
                <span>Peak: </span>
                <strong className="text-slate-200 font-mono">
                  {rangeMode === 'live'
                    ? formatSpeed(activeLiveStats?.peak_rx_kbps || 0)
                    : formatSpeed(historyData?.summary?.peakRxKbps || 0)}
                </strong>
                {rangeMode !== 'live' && historyData?.summary?.peakRxTime && (
                  <span className="text-[10px] text-slate-500 ml-1">({historyData.summary.peakRxTime})</span>
                )}
              </div>
              <div>
                <span>{rangeMode === 'live' ? 'Total OS Rx: ' : 'Periode Rx: '}</span>
                <strong className="text-sky-400 font-mono">
                  {rangeMode === 'live'
                    ? formatTotalData(activeLiveStats?.total_rx_gb || 0, activeLiveStats?.total_rx_mb || 0)
                    : `${(historyData?.summary?.totalRxGb || 0).toFixed(2)} GB`}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* REAL-TIME / HISTORICAL WAVEFORM CHART */}
        <div className="lg:col-span-8 bg-slate-950/90 border border-slate-800/90 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-4 text-xs font-semibold">
              <span className="flex items-center space-x-1.5 text-emerald-400">
                <span className="w-3 h-0.5 bg-emerald-400 rounded-full"></span>
                <span>Outbound (Tx)</span>
              </span>
              <span className="flex items-center space-x-1.5 text-sky-400">
                <span className="w-3 h-0.5 bg-sky-400 rounded-full"></span>
                <span>Inbound (Rx)</span>
              </span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              Skala Puncak Grafik:{' '}
              <strong className="text-indigo-300">{formatSpeed(maxScale)}</strong>
            </div>
          </div>

          {/* SVG Waveform Area */}
          <div className="relative w-full h-44 my-auto flex items-center justify-center">
            {isLoadingHistory ? (
              <div className="flex flex-col items-center justify-center text-slate-400 text-xs space-y-2">
                <RefreshCw className="w-5 h-5 animate-spin text-indigo-400" />
                <span>Memuat histori telemetri ({rangeMode})...</span>
              </div>
            ) : chartPoints.length >= 2 ? (
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-full overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  {/* Tx Gradient */}
                  <linearGradient id="txWaveGradHist" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                  {/* Rx Gradient */}
                  <linearGradient id="rxWaveGradHist" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Grid Lines */}
                <line x1="0" y1={svgHeight * 0.25} x2={svgWidth} y2={svgHeight * 0.25} stroke="#334155" strokeDasharray="3 3" opacity="0.3" />
                <line x1="0" y1={svgHeight * 0.5} x2={svgWidth} y2={svgHeight * 0.5} stroke="#334155" strokeDasharray="3 3" opacity="0.3" />
                <line x1="0" y1={svgHeight * 0.75} x2={svgWidth} y2={svgHeight * 0.75} stroke="#334155" strokeDasharray="3 3" opacity="0.3" />
                <line x1="0" y1={svgHeight - 1} x2={svgWidth} y2={svgHeight - 1} stroke="#1e293b" />

                {/* Inbound Area & Line */}
                {rxArea && <path d={rxArea} fill="url(#rxWaveGradHist)" />}
                {rxPath && <path d={rxPath} fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}

                {/* Outbound Area & Line */}
                {txArea && <path d={txArea} fill="url(#txWaveGradHist)" />}
                {txPath && <path d={txPath} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-500 text-xs space-y-1">
                <Activity className="w-5 h-5 animate-pulse text-indigo-400" />
                <span>Mengumpulkan sampel telemetri kernel...</span>
              </div>
            )}
          </div>

          {/* Time Labels */}
          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono mt-2 pt-2 border-t border-slate-900">
            <span>{startTime}</span>
            <span className="text-slate-400 font-medium">
              {rangeMode === 'live'
                ? 'Real-Time Waveform (Interval 2 Detik)'
                : `Grafik Histori Analisis (${rangeMode.toUpperCase()} - ${chartPoints.length} Titik Data)`}
            </span>
            <span>{endTime}</span>
          </div>
        </div>
      </div>

      {/* QUICK FOOTER STATS */}
      {!compact && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
          <div className="p-3 bg-slate-950/60 border border-slate-850 rounded-xl flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Interface Terpilih:
            </span>
            <strong className="text-white font-mono">{selectedIface}</strong>
          </div>
          <div className="p-3 bg-slate-950/60 border border-slate-850 rounded-xl flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-purple-400" />
              Tipe Jaringan:
            </span>
            <strong className="text-purple-300 font-mono capitalize">
              {selectedIface.startsWith('wg') ? 'WireGuard VPN' : 'Ethernet Internet'}
            </strong>
          </div>
          <div className="p-3 bg-slate-950/60 border border-slate-850 rounded-xl flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
              {rangeMode === 'live' ? 'Current Throughput:' : 'Total Kuota Periode:'}
            </span>
            <strong className="text-sky-300 font-mono">
              {rangeMode === 'live'
                ? formatSpeed((activeLiveStats?.tx_kbps || 0) + (activeLiveStats?.rx_kbps || 0))
                : `${((historyData?.summary?.totalTxGb || 0) + (historyData?.summary?.totalRxGb || 0)).toFixed(2)} GB`}
            </strong>
          </div>
          <div className="p-3 bg-slate-950/60 border border-slate-850 rounded-xl flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Penyimpanan Database:
            </span>
            <strong className="text-emerald-400 font-mono">AKTIF (PostgreSQL)</strong>
          </div>
        </div>
      )}
    </div>
  );
}

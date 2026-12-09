import React, { useEffect, useMemo, useState } from 'react';
import apiClient from '../api/apiClient';
import {
  GraduationCap,
  Search,
  Plus,
  Trash2,
  Edit3,
  RefreshCw,
  Upload,
  ChevronDown,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Globe,
  Building2,
  BookOpen,
  Copy,
  Check,
  FileJson,
} from 'lucide-react';

interface PtnProdiItem {
  id: string;
  ptnId: string;
  nama: string;
  jenjang: string;
  akreditasi?: string | null;
  dayaTampung?: number | null;
  isActive: boolean;
}

interface PtnKatalogItem {
  id: string;
  nama: string;
  singkatan?: string | null;
  jenis: string;
  kota?: string | null;
  provinsi?: string | null;
  akreditasi?: string | null;
  website?: string | null;
  catatan?: string | null;
  isActive: boolean;
  prodi: PtnProdiItem[];
}

const JENIS_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'PTN', label: 'PTN' },
  { value: 'POLITEKNIK', label: 'Politeknik' },
  { value: 'PTKIN', label: 'PTKIN' },
  { value: 'KEDINASAN', label: 'Kedinasan' },
  { value: 'PTS', label: 'PTS' },
  { value: 'SEKOLAH_LANJUTAN', label: 'SMA/SMK/Lanjutan' },
];

const JENJANG_OPTIONS = ['S1', 'D4', 'D3', 'D2', 'D1', 'PROFESI', 'S2', 'SMA', 'SMK'];

const AKREDITASI_OPTIONS = ['', 'UNGGUL', 'BAIK_SEKALI', 'BAIK', 'A', 'B', 'C'];

const SAMPLE_JSON = JSON.stringify(
  [
    {
      nama: 'Universitas Negeri Malang',
      singkatan: 'UM',
      jenis: 'PTN',
      kota: 'Malang',
      provinsi: 'Jawa Timur',
      akreditasi: 'UNGGUL',
      prodi: [
        { nama: 'Teknik Informatika', jenjang: 'S1', dayaTampung: 80 },
        { nama: 'Pendidikan Teknik Elektro', jenjang: 'S1', dayaTampung: 60 },
      ],
    },
    {
      nama: 'Universitas Pasundan',
      singkatan: 'UNPAS',
      jenis: 'PTS',
      kota: 'Bandung',
      provinsi: 'Jawa Barat',
      akreditasi: 'UNGGUL',
      prodi: [
        { nama: 'Teknik Informatika', jenjang: 'S1' },
        { nama: 'Teknik Industri', jenjang: 'S1' },
      ],
    },
  ],
  null,
  2
);

function getJenisBadgeStyle(jenis: string) {
  switch (jenis) {
    case 'PTN':
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
    case 'POLITEKNIK':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
    case 'PTKIN':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'KEDINASAN':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'PTS':
      return 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30';
    default:
      return 'bg-slate-700/40 text-slate-300 border-slate-600/40';
  }
}

/**
 * Parse flat CSV:
 * nama,singkatan,jenis,kota,provinsi,akreditasi,prodi_nama,jenjang,daya_tampung
 * Grouping rows by `nama` into Bulk Import payload.
 */
function parseCsvToCatalogItems(csvText: string) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstLower = lines[0].toLowerCase();
  const hasHeader = firstLower.includes('nama') && (firstLower.includes('jenis') || firstLower.includes('prodi'));
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const map = new Map<string, any>();

  for (const line of dataLines) {
    // Support comma or semicolon delimiter
    const delimiter = line.includes(';') && !line.includes(',') ? ';' : ',';
    const cols = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    const nama = cols[0];
    if (!nama) continue;

    const singkatan = cols[1] || null;
    const jenis = (cols[2] || 'PTN').toUpperCase();
    const kota = cols[3] || null;
    const provinsi = cols[4] || null;
    const akreditasi = cols[5] || null;
    const prodiNama = cols[6] || '';
    const jenjang = (cols[7] || 'S1').toUpperCase();
    const dayaTampung = cols[8] ? Number(cols[8]) : null;

    if (!map.has(nama)) {
      map.set(nama, {
        nama,
        singkatan,
        jenis,
        kota,
        provinsi,
        akreditasi,
        prodi: [],
      });
    }

    if (prodiNama) {
      map.get(nama).prodi.push({
        nama: prodiNama,
        jenjang,
        dayaTampung: Number.isFinite(dayaTampung) ? dayaTampung : null,
      });
    }
  }

  return Array.from(map.values());
}

export default function PtnCatalogManager() {
  const [items, setItems] = useState<PtnKatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [jenisFilter, setJenisFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState<{
    totalKampus: number;
    ptnPoli: number;
    ptsLain: number;
    totalProdi: number;
    byJenis: Record<string, number>;
  }>({ totalKampus: 0, ptnPoli: 0, ptsLain: 0, totalProdi: 0, byJenis: {} });
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  // Create / Edit PTN modal
  const [showPtnModal, setShowPtnModal] = useState(false);
  const [editingPtn, setEditingPtn] = useState<PtnKatalogItem | null>(null);
  const [savingPtn, setSavingPtn] = useState(false);
  const [ptnForm, setPtnForm] = useState({
    nama: '',
    singkatan: '',
    jenis: 'PTN',
    kota: '',
    provinsi: '',
    akreditasi: '',
    website: '',
    catatan: '',
  });

  // Inline Add Prodi per PTN
  const [prodiDrafts, setProdiDrafts] = useState<
    Record<string, { nama: string; jenjang: string; akreditasi: string; dayaTampung: string }>
  >({});
  const [savingProdiFor, setSavingProdiFor] = useState<string | null>(null);

  // Bulk Import modal
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkRaw, setBulkRaw] = useState('');
  const [bulkFormat, setBulkFormat] = useState<'json' | 'csv'>('json');
  const [importingBulk, setImportingBulk] = useState(false);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const fetchCatalog = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/catalog/ptn', {
        params: {
          include_prodi: 'true',
          page: targetPage,
          limit: 50,
          jenis: jenisFilter !== 'ALL' ? jenisFilter : undefined,
          search: debouncedSearch.trim() || undefined,
        },
      });
      setItems(Array.isArray(res.data?.data) ? res.data.data : []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
      if (res.data?.summary) {
        setSummary(res.data.summary);
      }
    } catch (err: any) {
      showMessage('error', err?.response?.data?.message || 'Gagal memuat katalog PTN/PTS.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog(page);
  }, [page, jenisFilter, debouncedSearch]);

  const filteredItems = items;

  const stats = useMemo(
    () => ({
      totalKampus: summary.totalKampus || items.length,
      ptnPoli: summary.ptnPoli || 0,
      ptsLain: summary.ptsLain || 0,
      totalProdi: summary.totalProdi || 0,
    }),
    [summary, items.length]
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSeedNational = async () => {
    setSeeding(true);
    try {
      const res = await apiClient.post('/api/admin/catalog/ptn/seed-national');
      showMessage('success', res.data?.message || 'Preset nasional berhasil disinkronkan.');
      await fetchCatalog();
    } catch (err: any) {
      showMessage('error', err?.response?.data?.message || 'Gagal sinkronisasi preset nasional.');
    } finally {
      setSeeding(false);
    }
  };

  const openCreatePtn = () => {
    setEditingPtn(null);
    setPtnForm({
      nama: '',
      singkatan: '',
      jenis: 'PTN',
      kota: '',
      provinsi: '',
      akreditasi: '',
      website: '',
      catatan: '',
    });
    setShowPtnModal(true);
  };

  const openEditPtn = (ptn: PtnKatalogItem) => {
    setEditingPtn(ptn);
    setPtnForm({
      nama: ptn.nama || '',
      singkatan: ptn.singkatan || '',
      jenis: ptn.jenis || 'PTN',
      kota: ptn.kota || '',
      provinsi: ptn.provinsi || '',
      akreditasi: ptn.akreditasi || '',
      website: ptn.website || '',
      catatan: ptn.catatan || '',
    });
    setShowPtnModal(true);
  };

  const handleSavePtn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ptnForm.nama.trim()) return;
    setSavingPtn(true);
    try {
      if (editingPtn) {
        await apiClient.put(`/api/admin/catalog/ptn/${editingPtn.id}`, ptnForm);
        showMessage('success', `Data ${ptnForm.nama} berhasil diperbarui.`);
      } else {
        await apiClient.post('/api/admin/catalog/ptn', ptnForm);
        showMessage('success', `${ptnForm.nama} berhasil ditambahkan ke katalog pusat.`);
      }
      setShowPtnModal(false);
      await fetchCatalog();
    } catch (err: any) {
      showMessage('error', err?.response?.data?.message || 'Gagal menyimpan Perguruan Tinggi.');
    } finally {
      setSavingPtn(false);
    }
  };

  const handleDeletePtn = async (ptn: PtnKatalogItem) => {
    if (!window.confirm(`Hapus "${ptn.nama}" beserta seluruh Program Studi-nya dari Server Lisensi?`)) return;
    try {
      await apiClient.delete(`/api/admin/catalog/ptn/${ptn.id}`);
      showMessage('success', `${ptn.nama} berhasil dihapus.`);
      await fetchCatalog();
    } catch (err: any) {
      showMessage('error', err?.response?.data?.message || 'Gagal menghapus Perguruan Tinggi.');
    }
  };

  const getProdiDraft = (ptnId: string) =>
    prodiDrafts[ptnId] || { nama: '', jenjang: 'S1', akreditasi: '', dayaTampung: '' };

  const updateProdiDraft = (
    ptnId: string,
    patch: Partial<{ nama: string; jenjang: string; akreditasi: string; dayaTampung: string }>
  ) => {
    setProdiDrafts((prev) => ({
      ...prev,
      [ptnId]: { ...getProdiDraft(ptnId), ...patch },
    }));
  };

  const handleAddProdi = async (ptnId: string) => {
    const draft = getProdiDraft(ptnId);
    if (!draft.nama.trim()) return;
    setSavingProdiFor(ptnId);
    try {
      await apiClient.post(`/api/admin/catalog/ptn/${ptnId}/prodi`, {
        nama: draft.nama.trim(),
        jenjang: draft.jenjang || 'S1',
        akreditasi: draft.akreditasi || null,
        dayaTampung: draft.dayaTampung ? Number(draft.dayaTampung) : null,
      });
      updateProdiDraft(ptnId, { nama: '', dayaTampung: '' });
      showMessage('success', `Program Studi "${draft.nama.trim()}" berhasil disimpan.`);
      await fetchCatalog();
    } catch (err: any) {
      showMessage('error', err?.response?.data?.message || 'Gagal menambah Program Studi.');
    } finally {
      setSavingProdiFor(null);
    }
  };

  const handleDeleteProdi = async (prodi: PtnProdiItem) => {
    if (!window.confirm(`Hapus Program Studi "${prodi.jenjang} - ${prodi.nama}"?`)) return;
    try {
      await apiClient.delete(`/api/admin/catalog/prodi/${prodi.id}`);
      showMessage('success', `Prodi "${prodi.nama}" dihapus.`);
      await fetchCatalog();
    } catch (err: any) {
      showMessage('error', err?.response?.data?.message || 'Gagal menghapus Program Studi.');
    }
  };

  const handleBulkFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.csv')) {
      setBulkFormat('csv');
    } else if (file.name.toLowerCase().endsWith('.json')) {
      setBulkFormat('json');
    }
    const reader = new FileReader();
    reader.onload = () => {
      setBulkRaw(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleBulkImportSubmit = async () => {
    if (!bulkRaw.trim()) return;
    setImportingBulk(true);
    try {
      let payloadItems: any[] = [];
      if (bulkFormat === 'json') {
        const parsed = JSON.parse(bulkRaw);
        payloadItems = Array.isArray(parsed) ? parsed : parsed?.items;
        if (!Array.isArray(payloadItems) || payloadItems.length === 0) {
          throw new Error('JSON harus berupa array objek kampus atau { "items": [...] }.');
        }
      } else {
        payloadItems = parseCsvToCatalogItems(bulkRaw);
        if (payloadItems.length === 0) {
          throw new Error('Tidak ada baris valid yang ditemukan pada CSV.');
        }
      }

      const res = await apiClient.post('/api/admin/catalog/ptn/bulk-import', { items: payloadItems });
      showMessage('success', res.data?.message || `Bulk import ${payloadItems.length} kampus selesai.`);
      setShowBulkModal(false);
      setBulkRaw('');
      await fetchCatalog();
    } catch (err: any) {
      showMessage('error', err?.response?.data?.message || err?.message || 'Gagal melakukan bulk import.');
    } finally {
      setImportingBulk(false);
    }
  };

  const publicEndpointUrl = `${window.location.origin}/api/catalog/ptn`;

  const handleCopyEndpoint = () => {
    navigator.clipboard?.writeText(publicEndpointUrl);
    setCopiedEndpoint(true);
    window.setTimeout(() => setCopiedEndpoint(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white tracking-tight">Katalog Master PTN / PTS & Prodi</h1>
              <p className="text-slate-400 text-sm">
                Staging pusat referensi Perguruan Tinggi untuk sinkronisasi otomatis ke seluruh sekolah Absenta.
              </p>
            </div>
          </div>

          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">Endpoint Publik:</span>
            <code className="text-indigo-300 font-mono">{publicEndpointUrl}</code>
            <button
              onClick={handleCopyEndpoint}
              className="ml-1 p-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition"
              title="Salin URL endpoint"
            >
              {copiedEndpoint ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleSeedNational}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 text-sm font-semibold transition disabled:opacity-50"
          >
            <Sparkles className={`w-4 h-4 ${seeding ? 'animate-spin' : ''}`} />
            {seeding ? 'Menyinkronkan...' : 'Sinkron Preset Nasional'}
          </button>

          <button
            onClick={() => setShowBulkModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-semibold transition"
          >
            <Upload className="w-4 h-4" />
            Bulk Import JSON / CSV
          </button>

          <button
            onClick={openCreatePtn}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/20 transition"
          >
            <Plus className="w-4 h-4" />
            Tambah Kampus
          </button>

          <button
            onClick={() => fetchCatalog(page)}
            disabled={loading}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition"
            title="Muat Ulang"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* TOAST */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-sm font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.text}</span>
          </div>
          <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Total Kampus</span>
            <Building2 className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-white">{stats.totalKampus.toLocaleString('id-ID')}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>PTN & Politeknik</span>
            <GraduationCap className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-cyan-300">{stats.ptnPoli.toLocaleString('id-ID')}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>PTS / PTKIN / Kedinasan</span>
            <Globe className="w-4 h-4 text-fuchsia-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-fuchsia-300">{stats.ptsLain.toLocaleString('id-ID')}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Total Program Studi</span>
            <BookOpen className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-300">{stats.totalProdi.toLocaleString('id-ID')}</div>
        </div>
      </div>

      {/* SEARCH & FILTER */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama kampus, singkatan, kota, atau prodi..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {JENIS_OPTIONS.map((opt) => {
            const active = jenisFilter === opt.value;
            const count =
              opt.value === 'ALL'
                ? summary.totalKampus
                : summary.byJenis?.[opt.value] || 0;
            return (
              <button
                key={opt.value}
                onClick={() => {
                  setJenisFilter(opt.value);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span>{opt.label}</span>
                {count > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'}`}>
                    {count.toLocaleString('id-ID')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* LIST KAMPUS */}
      <div className="space-y-3">
        {loading && items.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
            Memuat katalog PTN/PTS...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-3">
            <GraduationCap className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-slate-300 font-semibold">Belum ada kampus yang sesuai filter.</p>
            <p className="text-slate-500 text-xs">
              Klik "Sinkron Preset Nasional", "Bulk Import JSON / CSV", atau "Tambah Kampus" untuk mengisi data.
            </p>
          </div>
        ) : (
          filteredItems.map((ptn) => {
            const isOpen = !!expandedIds[ptn.id];
            const draft = getProdiDraft(ptn.id);
            return (
              <div
                key={ptn.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden transition hover:border-slate-700"
              >
                {/* ROW HEADER */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleExpand(ptn.id)}
                    className="flex items-start sm:items-center gap-3 text-left flex-1 min-w-0"
                  >
                    <div className="mt-0.5 sm:mt-0 text-slate-400">
                      {isOpen ? <ChevronDown className="w-5 h-5 text-indigo-400" /> : <ChevronRight className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-white font-bold text-base truncate">{ptn.nama}</span>
                        {ptn.singkatan && (
                          <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-extrabold">
                            {ptn.singkatan}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${getJenisBadgeStyle(ptn.jenis)}`}>
                          {ptn.jenis}
                        </span>
                        {ptn.akreditasi && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-bold">
                            Akreditasi: {ptn.akreditasi}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span>
                          {[ptn.kota, ptn.provinsi].filter(Boolean).join(', ') || 'Lokasi belum diisi'}
                        </span>
                        <span>•</span>
                        <span className="text-emerald-400 font-semibold">{ptn.prodi?.length || 0} Program Studi</span>
                        {ptn.website && (
                          <>
                            <span>•</span>
                            <span className="text-indigo-400 truncate max-w-xs">{ptn.website}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                    <button
                      onClick={() => openEditPtn(ptn)}
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                      title="Edit Kampus"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeletePtn(ptn)}
                      className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition"
                      title="Hapus Kampus"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* EXPANDED PRODI AREA */}
                {isOpen && (
                  <div className="border-t border-slate-800 bg-slate-950/60 p-4 space-y-4">
                    {/* EXISTING PRODI LIST */}
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                        Daftar Program Studi ({ptn.prodi?.length || 0})
                      </div>
                      {ptn.prodi && ptn.prodi.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {ptn.prodi.map((pr) => (
                            <div
                              key={pr.id}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200"
                            >
                              <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold text-[10px]">
                                {pr.jenjang}
                              </span>
                              <span className="font-medium">{pr.nama}</span>
                              {pr.dayaTampung ? (
                                <span className="text-slate-400 text-[11px]">(Kuota: {pr.dayaTampung})</span>
                              ) : null}
                              <button
                                onClick={() => handleDeleteProdi(pr)}
                                className="ml-0.5 text-slate-500 hover:text-rose-400 transition"
                                title="Hapus Prodi"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Belum ada Program Studi terdaftar untuk kampus ini.</p>
                      )}
                    </div>

                    {/* INLINE ADD PRODI FORM */}
                    <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                      <select
                        value={draft.jenjang}
                        onChange={(e) => updateProdiDraft(ptn.id, { jenjang: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:border-indigo-500 focus:outline-none"
                      >
                        {JENJANG_OPTIONS.map((j) => (
                          <option key={j} value={j}>
                            {j}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={draft.nama}
                        onChange={(e) => updateProdiDraft(ptn.id, { nama: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddProdi(ptn.id);
                          }
                        }}
                        placeholder="Nama Program Studi (mis. Teknik Informatika)"
                        className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />

                      <input
                        type="number"
                        value={draft.dayaTampung}
                        onChange={(e) => updateProdiDraft(ptn.id, { dayaTampung: e.target.value })}
                        placeholder="Kuota (opsional)"
                        className="w-36 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />

                      <button
                        type="button"
                        disabled={savingProdiFor === ptn.id || !draft.nama.trim()}
                        onClick={() => handleAddProdi(ptn.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {savingProdiFor === ptn.id ? 'Menyimpan...' : 'Tambah Prodi'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* PAGINATION */}
      {pagination.totalPages > 1 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            Menampilkan halaman <span className="text-white font-bold">{pagination.page}</span> dari{' '}
            <span className="text-white font-bold">{pagination.totalPages}</span> ({pagination.total.toLocaleString('id-ID')} kampus sesuai filter)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold disabled:opacity-40 transition"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-40 transition"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}

      {/* MODAL CREATE / EDIT KAMPUS */}
      {showPtnModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingPtn ? 'Edit Perguruan Tinggi' : 'Tambah Perguruan Tinggi Baru'}
              </h2>
              <button
                onClick={() => setShowPtnModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePtn} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Nama Lengkap Kampus *</label>
                <input
                  type="text"
                  required
                  value={ptnForm.nama}
                  onChange={(e) => setPtnForm((p) => ({ ...p, nama: e.target.value }))}
                  placeholder="Contoh: Institut Teknologi Bandung"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Singkatan</label>
                  <input
                    type="text"
                    value={ptnForm.singkatan}
                    onChange={(e) => setPtnForm((p) => ({ ...p, singkatan: e.target.value }))}
                    placeholder="ITB / POLBAN / BINUS"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Jenis Institusi *</label>
                  <select
                    value={ptnForm.jenis}
                    onChange={(e) => setPtnForm((p) => ({ ...p, jenis: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {JENIS_OPTIONS.filter((o) => o.value !== 'ALL').map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Kota / Kabupaten</label>
                  <input
                    type="text"
                    value={ptnForm.kota}
                    onChange={(e) => setPtnForm((p) => ({ ...p, kota: e.target.value }))}
                    placeholder="Bandung"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Provinsi</label>
                  <input
                    type="text"
                    value={ptnForm.provinsi}
                    onChange={(e) => setPtnForm((p) => ({ ...p, provinsi: e.target.value }))}
                    placeholder="Jawa Barat"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Akreditasi</label>
                  <select
                    value={ptnForm.akreditasi}
                    onChange={(e) => setPtnForm((p) => ({ ...p, akreditasi: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {AKREDITASI_OPTIONS.map((a) => (
                      <option key={a} value={a}>
                        {a || '-- Belum Diisi --'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Website (Opsional)</label>
                  <input
                    type="text"
                    value={ptnForm.website}
                    onChange={(e) => setPtnForm((p) => ({ ...p, website: e.target.value }))}
                    placeholder="https://itb.ac.id"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPtnModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPtn}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
                >
                  {savingPtn ? 'Menyimpan...' : editingPtn ? 'Simpan Perubahan' : 'Tambahkan Kampus'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL BULK IMPORT JSON / CSV */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileJson className="w-5 h-5 text-indigo-400" />
                <h2 className="text-lg font-bold text-white">Bulk Import PTN / PTS & Prodi</h2>
              </div>
              <button
                onClick={() => setShowBulkModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkFormat('json')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      bulkFormat === 'json'
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    Format JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkFormat('csv')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      bulkFormat === 'csv'
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    Format CSV
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (bulkFormat === 'json') {
                        setBulkRaw(SAMPLE_JSON);
                      } else {
                        setBulkRaw(
                          'nama,singkatan,jenis,kota,provinsi,akreditasi,prodi_nama,jenjang,daya_tampung\n' +
                            'Universitas Negeri Malang,UM,PTN,Malang,Jawa Timur,UNGGUL,Teknik Informatika,S1,80\n' +
                            'Universitas Negeri Malang,UM,PTN,Malang,Jawa Timur,UNGGUL,Pendidikan Teknik Elektro,S1,60\n' +
                            'Universitas Pasundan,UNPAS,PTS,Bandung,Jawa Barat,UNGGUL,Teknik Informatika,S1,120'
                        );
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                  >
                    Muat Contoh
                  </button>

                  <label className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer">
                    Pilih File (.json/.csv)
                    <input type="file" accept=".json,.csv,.txt" onChange={handleBulkFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {bulkFormat === 'csv' && (
                <div className="text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-xl p-3">
                  Urutan kolom CSV:{' '}
                  <code className="text-indigo-300">
                    nama,singkatan,jenis,kota,provinsi,akreditasi,prodi_nama,jenjang,daya_tampung
                  </code>
                  <div className="mt-1 text-slate-500">
                    Baris dengan nama kampus sama akan otomatis digabung beserta seluruh Program Studi-nya (idempoten).
                  </div>
                </div>
              )}

              <textarea
                rows={12}
                value={bulkRaw}
                onChange={(e) => setBulkRaw(e.target.value)}
                placeholder={
                  bulkFormat === 'json'
                    ? 'Tempel array JSON kampus & prodi di sini...'
                    : 'Tempel baris CSV di sini...'
                }
                className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="px-6 py-4 border-t border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importingBulk || !bulkRaw.trim()}
                onClick={handleBulkImportSubmit}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                {importingBulk ? 'Mengimpor...' : 'Import ke Katalog Pusat'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

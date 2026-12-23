import React, { useEffect, useMemo, useState } from 'react';
import apiClient from '../api/apiClient';
import { MarketplaceImageDropzone, MarketplaceTextDropArea } from './CatalogDropWidgets';
import {
  Package,
  Search,
  Plus,
  Trash2,
  Edit3,
  RefreshCw,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Globe,
  Copy,
  Check,
  FileJson,
  Image as ImageIcon,
  ToggleLeft,
  ToggleRight,
  Layers,
  Tag,
  ExternalLink,
} from 'lucide-react';

interface SarprasCatalogVariantItem {
  id: string;
  catalog_id: string;
  brand: string;
  seri: string;
  spesifikasi?: string | null;
  image_url?: string | null;
  product_url?: string | null;
  harga_online?: number | null;
  harga_estimasi?: number | null;
  is_active: boolean;
}

interface SarprasCatalogItem {
  id: string;
  nama: string;
  brand: string;
  jurusan_scope: string;
  category_name: string;
  is_loanable: boolean;
  deskripsi?: string | null;
  image_url?: string | null;
  product_url?: string | null;
  harga_online?: number | null;
  harga_estimasi?: number | null;
  is_active: boolean;
  variants?: SarprasCatalogVariantItem[];
  created_at?: string;
  updated_at?: string;
}

const formatRupiah = (val?: number | null): string => {
  if (!val || val <= 0) return '-';
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`;
};

const parseDraggedPrice = (raw: string): string => {
  const digits = (raw || '').replace(/[^\d]/g, '');
  return digits ? String(Number(digits)) : '';
};

interface JurusanPreset {
  code: string;
  label: string;
}

const DEFAULT_JURUSAN_PRESETS: JurusanPreset[] = [
  { code: 'UMUM', label: 'Umum / Sekolah' },
  { code: 'TKJ', label: 'TKJ (Komputer & Jaringan)' },
  { code: 'RPL', label: 'RPL / PPLG' },
  { code: 'DKV', label: 'DKV / Multimedia' },
  { code: 'TKR', label: 'TKRO (Kendaraan Ringan)' },
  { code: 'TBSM', label: 'TBSM (Sepeda Motor)' },
  { code: 'TP', label: 'TP (Teknik Pemesinan)' },
  { code: 'LAS', label: 'TPFL / Pengelasan' },
  { code: 'TITL', label: 'TITL (Tenaga Listrik)' },
  { code: 'TAV', label: 'TAV / Elektronika' },
  { code: 'AKL', label: 'AKL (Akuntansi)' },
  { code: 'MPLB', label: 'MPLB / Perkantoran' },
  { code: 'BDP', label: 'BDP / Pemasaran' },
  { code: 'KULINER', label: 'Kuliner / Tata Boga' },
  { code: 'BUSANA', label: 'Busana / Garmen' },
  { code: 'HOTEL', label: 'Perhotelan' },
  { code: 'KESEHATAN', label: 'Keperawatan & Farmasi' },
];

const DEFAULT_CATEGORIES = [
  'Meubelair & Kelas',
  'Elektronik & IT',
  'Lab & Bengkel',
  'Kantor & TU',
  'Olahraga & UKS',
  'Keamanan & Gedung',
];

const SAMPLE_BULK_JSON = JSON.stringify(
  [
    {
      nama: 'Smartboard Interactive Flat Panel 65 Inch',
      brand: 'ViewSonic',
      jurusan_scope: 'UMUM',
      category_name: 'Elektronik & IT',
      is_loanable: false,
      deskripsi: 'Papan tulis interaktif layar sentuh 4K untuk ruang kelas pintar.',
      image_url: '',
    },
    {
      nama: 'Oscilloscope Digital 2 Channel 100MHz',
      brand: 'Rigol',
      jurusan_scope: 'TAV',
      category_name: 'Lab & Bengkel',
      is_loanable: true,
      deskripsi: 'Alat ukur gelombang sinyal elektronik untuk praktikum TAV / TEI.',
      image_url: '',
    },
  ],
  null,
  2
);

export default function SarprasCatalogManager() {
  const [items, setItems] = useState<SarprasCatalogItem[]>([]);
  const [jurusanPresets, setJurusanPresets] = useState<JurusanPreset[]>(DEFAULT_JURUSAN_PRESETS);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedJurusan, setSelectedJurusan] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal Create / Edit
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SarprasCatalogItem | null>(null);
  const [form, setForm] = useState({
    nama: '',
    brand: 'Standar',
    jurusan_scope: 'UMUM',
    category_name: 'Lab & Bengkel',
    is_loanable: true,
    deskripsi: '',
    image_url: '',
    product_url: '',
    harga_online: '',
    is_active: true,
  });

  // Modal Bulk Import
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkJson, setBulkJson] = useState(SAMPLE_BULK_JSON);
  const [importingBulk, setImportingBulk] = useState(false);

  // Modal Variant Manager (Merek -> Seri)
  const [variantModalItemId, setVariantModalItemId] = useState<string | null>(null);
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [variantSaving, setVariantSaving] = useState(false);
  const [variantForm, setVariantForm] = useState({
    brand: '',
    seri: '',
    spesifikasi: '',
    image_url: '',
    product_url: '',
    harga_online: '',
    is_active: true,
  });

  const activeVariantParent = useMemo(
    () => (variantModalItemId ? items.find((i) => i.id === variantModalItemId) || null : null),
    [items, variantModalItemId]
  );

  const groupedVariantsByBrand = useMemo(() => {
    const list = activeVariantParent?.variants || [];
    const map = new Map<string, SarprasCatalogVariantItem[]>();
    for (const v of list) {
      const b = v.brand || 'Standar';
      const arr = map.get(b) || [];
      arr.push(v);
      map.set(b, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [activeVariantParent]);

  const publicEndpointUrl = `${window.location.origin}/api/catalog/sarpras`;

  const fetchCatalog = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/admin/catalog/sarpras', {
        params: { include_inactive: 'true' },
      });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setItems(res.data.data);
        if (Array.isArray(res.data.jurusan_presets) && res.data.jurusan_presets.length > 0) {
          setJurusanPresets(res.data.jurusan_presets);
        }
      }
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || 'Gagal memuat Katalog Aset Sarpras.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCatalog();
  }, []);

  // Daftar jurusan gabungan (preset baku + jurusan custom yang mungkin sudah ada di DB)
  const jurusanSidebarList = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const it of items) {
      const code = (it.jurusan_scope || 'UMUM').toUpperCase();
      countMap.set(code, (countMap.get(code) || 0) + 1);
    }

    const list: Array<{ code: string; label: string; count: number }> = [];
    const seen = new Set<string>();

    for (const preset of jurusanPresets) {
      seen.add(preset.code);
      list.push({
        code: preset.code,
        label: preset.label,
        count: countMap.get(preset.code) || 0,
      });
    }
    for (const [code, count] of countMap.entries()) {
      if (!seen.has(code)) {
        list.push({ code, label: `Jurusan ${code}`, count });
      }
    }
    return list;
  }, [items, jurusanPresets]);

  // Item di dalam konsentrasi jurusan terpilih
  const jurusanScopedItems = useMemo(() => {
    if (selectedJurusan === 'ALL') return items;
    return items.filter((it) => (it.jurusan_scope || 'UMUM').toUpperCase() === selectedJurusan);
  }, [items, selectedJurusan]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of jurusanScopedItems) {
      const cat = it.category_name || 'Umum';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [jurusanScopedItems]);

  // Reset sub-kategori saat ganti jurusan
  useEffect(() => {
    setSelectedCategory('ALL');
  }, [selectedJurusan]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jurusanScopedItems.filter((it) => {
      const matchCat = selectedCategory === 'ALL' || it.category_name === selectedCategory;
      const matchSearch =
        !q ||
        it.nama.toLowerCase().includes(q) ||
        (it.brand || '').toLowerCase().includes(q) ||
        (it.jurusan_scope || '').toLowerCase().includes(q) ||
        (it.category_name || '').toLowerCase().includes(q) ||
        (it.deskripsi || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [jurusanScopedItems, selectedCategory, search]);

  const activeJurusanLabel = useMemo(() => {
    if (selectedJurusan === 'ALL') return 'Semua Jurusan & Umum';
    return jurusanSidebarList.find((j) => j.code === selectedJurusan)?.label || selectedJurusan;
  }, [selectedJurusan, jurusanSidebarList]);

  const stats = useMemo(() => {
    const total = jurusanScopedItems.length;
    const active = jurusanScopedItems.filter((i) => i.is_active).length;
    const loanable = jurusanScopedItems.filter((i) => i.is_loanable).length;
    const withImage = jurusanScopedItems.filter((i) => Boolean(i.image_url?.trim())).length;
    return { total, active, loanable, withImage };
  }, [jurusanScopedItems]);

  const handleCopyEndpoint = async () => {
    try {
      const targetUrl =
        selectedJurusan !== 'ALL'
          ? `${publicEndpointUrl}?jurusan=${encodeURIComponent(selectedJurusan)}`
          : publicEndpointUrl;
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleSeedDefault = async () => {
    setSeeding(true);
    setBanner(null);
    try {
      const res = await apiClient.post('/api/admin/catalog/sarpras/seed-default');
      setBanner({
        type: 'success',
        message: res.data?.message || 'Katalog standar per jurusan berhasil disinkronkan.',
      });
      await fetchCatalog();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || 'Gagal menjalankan seed katalog standar.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const openCreateModal = () => {
    const defaultJurusan = selectedJurusan !== 'ALL' ? selectedJurusan : 'UMUM';
    setEditingItem(null);
    setForm({
      nama: '',
      brand: 'Standar',
      jurusan_scope: defaultJurusan,
      category_name:
        selectedCategory !== 'ALL'
          ? selectedCategory
          : defaultJurusan === 'UMUM'
            ? 'Meubelair & Kelas'
            : 'Lab & Bengkel',
      is_loanable: true,
      deskripsi: '',
      image_url: '',
      product_url: '',
      harga_online: '',
      is_active: true,
    });
    setEditorOpen(true);
  };

  const openEditModal = (item: SarprasCatalogItem) => {
    setEditingItem(item);
    setForm({
      nama: item.nama,
      brand: item.brand || 'Standar',
      jurusan_scope: (item.jurusan_scope || 'UMUM').toUpperCase(),
      category_name: item.category_name,
      is_loanable: item.is_loanable,
      deskripsi: item.deskripsi || '',
      image_url: item.image_url || '',
      product_url: item.product_url || '',
      harga_online: item.harga_online ? String(item.harga_online) : '',
      is_active: item.is_active,
    });
    setEditorOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim() || !form.category_name.trim()) {
      setBanner({ type: 'error', message: 'Nama barang dan kategori wajib diisi.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      if (editingItem) {
        await apiClient.put(`/api/admin/catalog/sarpras/${editingItem.id}`, form);
        setBanner({ type: 'success', message: `Item "${form.nama}" berhasil diperbarui.` });
      } else {
        await apiClient.post('/api/admin/catalog/sarpras', form);
        setBanner({
          type: 'success',
          message: `Item "${form.nama}" berhasil ditambahkan ke konsentrasi ${form.jurusan_scope}.`,
        });
      }
      setEditorOpen(false);
      await fetchCatalog();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || 'Gagal menyimpan item katalog.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: SarprasCatalogItem) => {
    try {
      await apiClient.put(`/api/admin/catalog/sarpras/${item.id}`, {
        is_active: !item.is_active,
      });
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, is_active: !x.is_active } : x))
      );
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || 'Gagal mengubah status aktif item.',
      });
    }
  };

  const openVariantManager = (item: SarprasCatalogItem) => {
    setVariantModalItemId(item.id);
    setEditingVariantId(null);
    setVariantForm({
      brand: item.brand && item.brand !== 'Standar' ? item.brand.split('/')[0].trim() : '',
      seri: '',
      spesifikasi: '',
      image_url: '',
      product_url: item.product_url || '',
      harga_online: item.harga_online ? String(item.harga_online) : '',
      is_active: true,
    });
  };

  const handleSaveVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVariantParent || !variantForm.brand.trim() || !variantForm.seri.trim()) return;
    setVariantSaving(true);
    setBanner(null);
    try {
      if (editingVariantId) {
        await apiClient.put(`/api/admin/catalog/sarpras/variants/${editingVariantId}`, variantForm);
        setBanner({ type: 'success', message: `Varian ${variantForm.brand} ${variantForm.seri} diperbarui.` });
      } else {
        await apiClient.post(`/api/admin/catalog/sarpras/${activeVariantParent.id}/variants`, variantForm);
        setBanner({ type: 'success', message: `Varian ${variantForm.brand} ${variantForm.seri} ditambahkan.` });
      }
      setEditingVariantId(null);
      setVariantForm((prev) => ({ ...prev, seri: '', spesifikasi: '', image_url: '', product_url: '', harga_online: '', is_active: true }));
      await fetchCatalog();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || 'Gagal menyimpan varian.',
      });
    } finally {
      setVariantSaving(false);
    }
  };

  const handleDeleteVariant = async (variant: SarprasCatalogVariantItem) => {
    if (!window.confirm(`Hapus varian "${variant.brand} — ${variant.seri}"?`)) return;
    try {
      await apiClient.delete(`/api/admin/catalog/sarpras/variants/${variant.id}`);
      await fetchCatalog();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || 'Gagal menghapus varian.',
      });
    }
  };

  const handleDeleteItem = async (item: SarprasCatalogItem) => {
    if (!window.confirm(`Hapus "${item.nama}" (${item.brand}) dari Katalog Sarpras Pusat?`)) return;
    try {
      await apiClient.delete(`/api/admin/catalog/sarpras/${item.id}`);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setBanner({ type: 'success', message: `Item "${item.nama}" dihapus dari katalog pusat.` });
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || 'Gagal menghapus item katalog.',
      });
    }
  };

  const handleBulkImport = async () => {
    setImportingBulk(true);
    setBanner(null);
    try {
      const parsed = JSON.parse(bulkJson);
      const list = Array.isArray(parsed) ? parsed : parsed?.items;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('Format JSON harus berupa array item katalog.');
      }
      const res = await apiClient.post('/api/admin/catalog/sarpras/bulk-import', {
        items: list,
        default_jurusan_scope: selectedJurusan !== 'ALL' ? selectedJurusan : 'UMUM',
      });
      setBanner({
        type: 'success',
        message: res.data?.message || 'Bulk import katalog sarpras berhasil.',
      });
      setBulkOpen(false);
      await fetchCatalog();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || err?.message || 'Gagal memproses bulk import JSON.',
      });
    } finally {
      setImportingBulk(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-xs font-semibold mb-2">
            <Globe className="w-3.5 h-3.5" />
            <span>Central Reference Data Hub • Konsentrasi per Jurusan</span>
          </div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Package className="w-7 h-7 text-indigo-400" />
            <span>Katalog Aset Sarpras Nasional</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Pilih konsentrasi jurusan di sebelah kiri untuk fokus mengelola daftar aset bengkel/lab per kompetensi keahlian.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSeedDefault()}
            disabled={seeding}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Sparkles className={`w-4 h-4 text-amber-400 ${seeding ? 'animate-spin' : ''}`} />
            <span>{seeding ? 'Menyinkronkan...' : 'Seed Katalog per Jurusan'}</span>
          </button>
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4 text-cyan-400" />
            <span>Bulk Import JSON</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-indigo-500/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>
              {selectedJurusan === 'ALL' ? 'Tambah Aset Katalog' : `Tambah Aset ${selectedJurusan}`}
            </span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            banner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.message}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Master-Detail Layout: Panel Konsentrasi Jurusan (Kiri) + Workspace Aset (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar Konsentrasi Jurusan */}
        <div className="lg:col-span-3 rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2 lg:sticky lg:top-4">
          <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
              <Layers className="w-4 h-4 text-indigo-400" />
              <span>Konsentrasi Jurusan</span>
            </div>
            <span className="text-[11px] font-bold text-slate-400">{items.length}</span>
          </div>

          <div className="space-y-1 max-h-[65vh] overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => setSelectedJurusan('ALL')}
              className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors text-left ${
                selectedJurusan === 'ALL'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="truncate">Semua Jurusan &amp; Umum</span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  selectedJurusan === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {items.length}
              </span>
            </button>

            {jurusanSidebarList.map((j) => {
              const active = selectedJurusan === j.code;
              return (
                <button
                  key={j.code}
                  type="button"
                  onClick={() => setSelectedJurusan(j.code)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors text-left ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{j.code}</div>
                    <div
                      className={`text-[10px] truncate ${
                        active ? 'text-white/80' : 'text-slate-400'
                      }`}
                    >
                      {j.label}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : j.count > 0
                          ? 'bg-indigo-500/15 text-indigo-300'
                          : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {j.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Kanan: Fokus Aset Jurusan Terpilih */}
        <div className="lg:col-span-9 space-y-4">
          {/* Active Focus Strip + Endpoint */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                Fokus Pengelolaan Saat Ini
              </div>
              <div className="text-lg font-extrabold text-white mt-0.5">{activeJurusanLabel}</div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">GET</span>
                <code className="text-indigo-300 max-w-[220px] truncate">
                  {selectedJurusan !== 'ALL'
                    ? `/api/catalog/sarpras?jurusan=${selectedJurusan}`
                    : '/api/catalog/sarpras'}
                </code>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyEndpoint()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Disalin' : 'Salin URL'}</span>
              </button>
            </div>
          </div>

          {/* KPI Cards (Scoped ke Jurusan Terpilih) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">Aset di Fokus Ini</div>
              <div className="text-xl font-extrabold text-white mt-0.5">{stats.total}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">Tayang Aktif</div>
              <div className="text-xl font-extrabold text-emerald-400 mt-0.5">{stats.active}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">Bisa Dipinjam</div>
              <div className="text-xl font-extrabold text-indigo-400 mt-0.5">{stats.loanable}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">Berfoto Produk</div>
              <div className="text-xl font-extrabold text-amber-400 mt-0.5">{stats.withImage}</div>
            </div>
          </div>

          {/* Search & Sub-Kategori Bar */}
          <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Cari aset di ${activeJurusanLabel}...`}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={() => void fetchCatalog()}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>
            </div>

            {categoryCounts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    selectedCategory === 'ALL'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Semua Kategori ({jurusanScopedItems.length})
                </button>
                {categoryCounts.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      selectedCategory === cat
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Catalog Grid */}
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">Memuat katalog aset sarpras...</div>
          ) : filteredItems.length === 0 ? (
            <div className="py-14 text-center rounded-2xl bg-slate-900 border border-dashed border-slate-800 space-y-3 px-6">
              <Package className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Belum ada aset di konsentrasi <strong>{activeJurusanLabel}</strong>
                {search ? ` dengan kata kunci "${search}"` : ''}.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Aset Pertama untuk {selectedJurusan === 'ALL' ? 'Katalog' : selectedJurusan}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-slate-900 border overflow-hidden flex flex-col justify-between transition-all ${
                    item.is_active ? 'border-slate-800 hover:border-indigo-500/50' : 'border-slate-800/60 opacity-60'
                  }`}
                >
                  <div>
                    <div className="relative h-28 bg-slate-950 flex items-center justify-center overflow-hidden border-b border-slate-800">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.nama}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-slate-600">
                          <ImageIcon className="w-7 h-7" />
                          <span className="text-[10px]">Belum ada foto</span>
                        </div>
                      )}
                      <div className="absolute top-2 left-2 flex items-center gap-1">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-extrabold">
                          {item.jurusan_scope || 'UMUM'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-semibold">
                          {item.category_name}
                        </span>
                      </div>
                      <span
                        className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          item.is_loanable
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {item.is_loanable ? 'Dipinjam' : 'Tetap'}
                      </span>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug">{item.nama}</h3>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-400 font-medium truncate">
                          Merk: {item.brand || 'Standar'}
                        </span>
                        {(item.variants?.length || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold shrink-0">
                            <Tag className="w-2.5 h-2.5" />
                            {item.variants!.length} Varian
                          </span>
                        )}
                      </div>
                      {item.deskripsi && (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{item.deskripsi}</p>
                      )}
                      {(item.harga_online && item.harga_online > 0) || item.product_url ? (
                        <div className="pt-1.5 flex items-center justify-between gap-2 text-[11px] border-t border-slate-800/70 flex-wrap">
                          {item.harga_online && item.harga_online > 0 ? (
                            <>
                              <span className="text-slate-400">
                                Online: <strong className="text-slate-200">{formatRupiah(item.harga_online)}</strong>
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                                Absenta +30%: {formatRupiah(item.harga_estimasi || Math.round(item.harga_online * 1.3))}
                              </span>
                            </>
                          ) : null}
                          {item.product_url && (
                            <a
                              href={item.product_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-400 hover:text-sky-300"
                              title="Buka halaman sumber marketplace (internal HQ)"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Link Sumber
                            </a>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(item)}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        item.is_active ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                      title="Ubah status tayang"
                    >
                      {item.is_active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                      <span>{item.is_active ? 'Aktif' : 'Nonaktif'}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openVariantManager(item)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-amber-600/20 text-slate-300 hover:text-amber-300 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                        title="Kelola Varian Merek & Seri"
                      >
                        <Tag className="w-3 h-3" />
                        <span>Varian</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-300 transition-colors"
                        title="Edit item"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteItem(item)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-slate-300 hover:text-rose-300 transition-colors"
                        title="Hapus item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal Create / Edit */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingItem ? 'Edit Item Katalog Sarpras' : `Tambah Aset Katalog (${form.jurusan_scope})`}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveItem(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Nama Aset / Barang *</label>
                <input
                  type="text"
                  required
                  value={form.nama}
                  onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
                  placeholder="Contoh: Router MikroTik RB951Ui-2HnD"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Konsentrasi Jurusan *</label>
                  <input
                    type="text"
                    required
                    list="sarpras-jurusan-presets"
                    value={form.jurusan_scope}
                    onChange={(e) => setForm((p) => ({ ...p, jurusan_scope: e.target.value.toUpperCase() }))}
                    placeholder="UMUM / TKJ / TKR..."
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white uppercase focus:outline-none focus:border-indigo-500"
                  />
                  <datalist id="sarpras-jurusan-presets">
                    {jurusanPresets.map((j) => (
                      <option key={j.code} value={j.code}>
                        {j.label}
                      </option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Brand / Merk</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                    placeholder="MikroTik / Tekiro"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Kategori *</label>
                  <input
                    type="text"
                    required
                    list="sarpras-cat-presets"
                    value={form.category_name}
                    onChange={(e) => setForm((p) => ({ ...p, category_name: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                  <datalist id="sarpras-cat-presets">
                    {DEFAULT_CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Harga Online + Preview Otomatis Markup +30% Absenta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Harga Online / Marketplace (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.harga_online}
                    onChange={(e) => setForm((p) => ({ ...p, harga_online: parseDraggedPrice(e.target.value) }))}
                    onDrop={(e) => {
                      const txt = e.dataTransfer.getData('text/plain');
                      if (txt) {
                        e.preventDefault();
                        setForm((p) => ({ ...p, harga_online: parseDraggedPrice(txt) }));
                      }
                    }}
                    placeholder="Ketik atau drag harga (mis. 1250000)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex flex-col justify-center px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Harga Tayang di Absenta (+30%)
                  </span>
                  <span className="text-base font-black text-emerald-300 mt-0.5">
                    {form.harga_online && Number(form.harga_online) > 0
                      ? formatRupiah(Math.round(Number(form.harga_online) * 1.3))
                      : 'Belum diisi'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Link Produk Marketplace (Internal HQ — tidak tampil ke sekolah)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={form.product_url}
                    onChange={(e) => setForm((p) => ({ ...p, product_url: e.target.value }))}
                    onDrop={(e) => {
                      const uri = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
                      if (uri && /^https?:\/\//i.test(uri.trim())) {
                        e.preventDefault();
                        setForm((p) => ({ ...p, product_url: uri.trim().split(/\r?\n/)[0] }));
                      }
                    }}
                    placeholder="Tempel atau drag link Tokopedia / Shopee / SIPLah..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  {form.product_url.trim() && (
                    <a
                      href={form.product_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-bold inline-flex items-center gap-1 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Buka
                    </a>
                  )}
                </div>
              </div>

              <MarketplaceImageDropzone
                label="Foto Produk (Drag dari Marketplace / Paste / Upload)"
                value={form.image_url}
                onChange={(url) => setForm((p) => ({ ...p, image_url: url }))}
              />

              <MarketplaceTextDropArea
                label="Deskripsi & Spesifikasi Produk"
                value={form.deskripsi}
                onChange={(val) => setForm((p) => ({ ...p, deskripsi: val }))}
                placeholder="Blok & drag teks deskripsi/spesifikasi langsung dari Tokopedia/Shopee/SIPLah ke sini, atau ketik manual..."
                rows={4}
              />

              <div className="flex items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_loanable}
                    onChange={(e) => setForm((p) => ({ ...p, is_loanable: e.target.checked }))}
                    className="rounded border-slate-600 bg-slate-950 text-indigo-600"
                  />
                  <span>Bisa Dipinjam (Peminjaman Sarpras)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                    className="rounded border-slate-600 bg-slate-950 text-emerald-600"
                  />
                  <span>Aktif di Katalog</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan ke Katalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kelola Varian (Merek -> Seri) */}
      {activeVariantParent && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Tag className="w-4 h-4 text-amber-400" />
                  <span>Kelola Varian Merek &amp; Seri</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Produk Induk: <strong className="text-white">{activeVariantParent.nama}</strong> ({activeVariantParent.jurusan_scope})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVariantModalItemId(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {/* Form Tambah / Edit Varian */}
              <form
                onSubmit={(e) => void handleSaveVariant(e)}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                    {editingVariantId ? 'Edit Varian Terpilih' : 'Tambah Varian Baru (Merek → Seri)'}
                  </span>
                  {editingVariantId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVariantId(null);
                        setVariantForm({ brand: '', seri: '', spesifikasi: '', image_url: '', product_url: '', harga_online: '', is_active: true });
                      }}
                      className="text-[11px] text-slate-400 hover:text-white"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">Merek (Brand) *</label>
                    <input
                      type="text"
                      required
                      list="variant-brand-list"
                      value={variantForm.brand}
                      onChange={(e) => setVariantForm((p) => ({ ...p, brand: e.target.value }))}
                      placeholder="Contoh: Epson / MikroTik / Lakoni"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <datalist id="variant-brand-list">
                      {groupedVariantsByBrand.map(([brand]) => (
                        <option key={brand} value={brand} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">Seri / Tipe *</label>
                    <input
                      type="text"
                      required
                      value={variantForm.seri}
                      onChange={(e) => setVariantForm((p) => ({ ...p, seri: e.target.value }))}
                      placeholder="Contoh: EB-X500 / RB951Ui-2HnD / Falcon 160e"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Harga Online Seri (Rp) — <span className="font-normal text-slate-400">bisa drag dari marketplace</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={variantForm.harga_online}
                      onChange={(e) => setVariantForm((p) => ({ ...p, harga_online: parseDraggedPrice(e.target.value) }))}
                      onDrop={(e) => {
                        const txt = e.dataTransfer.getData('text/plain');
                        if (txt) {
                          e.preventDefault();
                          setVariantForm((p) => ({ ...p, harga_online: parseDraggedPrice(txt) }));
                        }
                      }}
                      placeholder="Contoh: 4500000 (kosong = ikut harga produk induk)"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="flex flex-col justify-center px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <span className="text-[10px] font-bold text-emerald-400">Harga Tayang Absenta (+30%)</span>
                    <span className="text-sm font-black text-emerald-300">
                      {variantForm.harga_online && Number(variantForm.harga_online) > 0
                        ? formatRupiah(Math.round(Number(variantForm.harga_online) * 1.3))
                        : activeVariantParent.harga_estimasi
                          ? `${formatRupiah(activeVariantParent.harga_estimasi)} (ikut induk)`
                          : 'Belum diisi'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Link Produk Seri (Internal HQ — bisa drag URL dari browser)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={variantForm.product_url}
                      onChange={(e) => setVariantForm((p) => ({ ...p, product_url: e.target.value }))}
                      onDrop={(e) => {
                        const uri = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
                        if (uri && /^https?:\/\//i.test(uri.trim())) {
                          e.preventDefault();
                          setVariantForm((p) => ({ ...p, product_url: uri.trim().split(/\r?\n/)[0] }));
                        }
                      }}
                      placeholder="https://tokopedia.com/... atau https://shopee.co.id/..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    {variantForm.product_url.trim() && (
                      <a
                        href={variantForm.product_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Buka
                      </a>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <MarketplaceImageDropzone
                    label="Foto Varian Seri (Drag dari Marketplace / Paste / Upload)"
                    value={variantForm.image_url}
                    onChange={(url) => setVariantForm((p) => ({ ...p, image_url: url }))}
                    compact={true}
                  />
                  <MarketplaceTextDropArea
                    label="Spesifikasi Seri"
                    value={variantForm.spesifikasi}
                    onChange={(val) => setVariantForm((p) => ({ ...p, spesifikasi: val }))}
                    placeholder="Blok & drag spesifikasi seri dari marketplace ke sini (mis. 3600 Lumens, XGA, HDMI)..."
                    rows={2}
                    compactSingleLine={true}
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={variantForm.is_active}
                      onChange={(e) => setVariantForm((p) => ({ ...p, is_active: e.target.checked }))}
                    />
                    <span>Varian Aktif</span>
                  </label>
                  <button
                    type="submit"
                    disabled={variantSaving}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {variantSaving ? 'Menyimpan...' : editingVariantId ? 'Perbarui Varian' : '+ Tambah Varian'}
                  </button>
                </div>
              </form>

              {/* Daftar Varian Dikelompokkan per Merek */}
              {groupedVariantsByBrand.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-800">
                  Belum ada varian Merek &amp; Seri pada produk ini. Tambahkan melalui form di atas.
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedVariantsByBrand.map(([brand, list]) => (
                    <div key={brand} className="rounded-xl border border-slate-800 overflow-hidden">
                      <div className="px-4 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-extrabold text-indigo-300">Merek: {brand}</span>
                        <span className="text-[11px] text-slate-400">{list.length} seri</span>
                      </div>
                      <div className="divide-y divide-slate-800">
                        {list.map((v) => (
                          <div key={v.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {v.image_url ? (
                                <img src={v.image_url} alt={v.seri} className="w-10 h-10 rounded-lg object-cover border border-slate-700 shrink-0" />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                                  <Tag className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white flex items-center gap-2">
                                  <span>{v.seri}</span>
                                  {!v.is_active && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[9px]">Nonaktif</span>
                                  )}
                                </div>
                                {v.spesifikasi && (
                                  <p className="text-[11px] text-slate-400 truncate">{v.spesifikasi}</p>
                                )}
                                {(v.harga_online || v.harga_estimasi || v.product_url) && (
                                  <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                                    {v.harga_online ? (
                                      <span>Online: <strong className="text-slate-200">{formatRupiah(v.harga_online)}</strong></span>
                                    ) : null}
                                    {v.harga_estimasi ? (
                                      <span className="text-emerald-400 font-bold">Absenta (+30%): {formatRupiah(v.harga_estimasi)}</span>
                                    ) : null}
                                    {v.product_url ? (
                                      <a
                                        href={v.product_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-0.5 text-sky-400 hover:text-sky-300 font-bold"
                                      >
                                        <ExternalLink className="w-2.5 h-2.5" />
                                        Link
                                      </a>
                                    ) : null}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingVariantId(v.id);
                                  setVariantForm({
                                    brand: v.brand,
                                    seri: v.seri,
                                    spesifikasi: v.spesifikasi || '',
                                    image_url: v.image_url || '',
                                    product_url: v.product_url || '',
                                    harga_online: v.harga_online ? String(v.harga_online) : '',
                                    is_active: v.is_active,
                                  });
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-300"
                                title="Edit varian"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteVariant(v)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-slate-300 hover:text-rose-300"
                                title="Hapus varian"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Bulk Import JSON */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FileJson className="w-5 h-5 text-cyan-400" />
                <span>
                  Bulk Import Katalog ({selectedJurusan === 'ALL' ? 'Multi-Jurusan' : `Default: ${selectedJurusan}`})
                </span>
              </h3>
              <button type="button" onClick={() => setBulkOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-400">
                Tempel array JSON berisi <code>nama</code>, <code>brand</code>, <code>jurusan_scope</code> (opsional — otomatis ikut{' '}
                <strong>{selectedJurusan === 'ALL' ? 'UMUM' : selectedJurusan}</strong> jika dikosongkan),{' '}
                <code>category_name</code>, <code>is_loanable</code>, <code>deskripsi</code>, dan <code>image_url</code>.
              </p>
              <textarea
                rows={12}
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-emerald-300 focus:outline-none focus:border-cyan-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={importingBulk}
                  onClick={() => void handleBulkImport()}
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {importingBulk ? 'Mengimpor...' : 'Jalankan Bulk Import'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

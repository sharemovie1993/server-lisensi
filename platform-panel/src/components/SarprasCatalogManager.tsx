import React, { useEffect, useMemo, useState } from 'react';
import apiClient from '../api/apiClient';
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
} from 'lucide-react';

interface SarprasCatalogItem {
  id: string;
  nama: string;
  brand: string;
  category_name: string;
  is_loanable: boolean;
  deskripsi?: string | null;
  image_url?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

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
      category_name: 'Elektronik & IT',
      is_loanable: false,
      deskripsi: 'Papan tulis interaktif layar sentuh 4K untuk ruang kelas pintar.',
      image_url: '',
    },
    {
      nama: 'Oscilloscope Digital 2 Channel 100MHz',
      brand: 'Rigol',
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
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal Create / Edit
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SarprasCatalogItem | null>(null);
  const [form, setForm] = useState({
    nama: '',
    brand: 'Standar',
    category_name: 'Elektronik & IT',
    is_loanable: true,
    deskripsi: '',
    image_url: '',
    is_active: true,
  });

  // Modal Bulk Import
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkJson, setBulkJson] = useState(SAMPLE_BULK_JSON);
  const [importingBulk, setImportingBulk] = useState(false);

  const publicEndpointUrl = `${window.location.origin}/api/catalog/sarpras`;

  const fetchCatalog = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/admin/catalog/sarpras', {
        params: { include_inactive: 'true' },
      });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setItems(res.data.data);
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

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      const cat = it.category_name || 'Umum';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      const matchCat = selectedCategory === 'ALL' || it.category_name === selectedCategory;
      const matchSearch =
        !q ||
        it.nama.toLowerCase().includes(q) ||
        (it.brand || '').toLowerCase().includes(q) ||
        (it.category_name || '').toLowerCase().includes(q) ||
        (it.deskripsi || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, selectedCategory, search]);

  const stats = useMemo(() => {
    const total = items.length;
    const active = items.filter((i) => i.is_active).length;
    const loanable = items.filter((i) => i.is_loanable).length;
    const withImage = items.filter((i) => Boolean(i.image_url?.trim())).length;
    return { total, active, loanable, withImage };
  }, [items]);

  const handleCopyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(publicEndpointUrl);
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
        message: res.data?.message || 'Katalog standar nasional berhasil disinkronkan.',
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
    setEditingItem(null);
    setForm({
      nama: '',
      brand: 'Standar',
      category_name: selectedCategory !== 'ALL' ? selectedCategory : 'Elektronik & IT',
      is_loanable: true,
      deskripsi: '',
      image_url: '',
      is_active: true,
    });
    setEditorOpen(true);
  };

  const openEditModal = (item: SarprasCatalogItem) => {
    setEditingItem(item);
    setForm({
      nama: item.nama,
      brand: item.brand || 'Standar',
      category_name: item.category_name,
      is_loanable: item.is_loanable,
      deskripsi: item.deskripsi || '',
      image_url: item.image_url || '',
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
        setBanner({ type: 'success', message: `Item "${form.nama}" berhasil ditambahkan ke Katalog Pusat.` });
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
      const res = await apiClient.post('/api/admin/catalog/sarpras/bulk-import', { items: list });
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
            <span>Central Reference Data Hub • SSOT Nasional</span>
          </div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Package className="w-7 h-7 text-indigo-400" />
            <span>Katalog Aset Sarpras Nasional</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Kelola katalog barang & foto produk terpusat untuk fitur Marketplace Inventaris di seluruh node sekolah Absenta.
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
            <span>{seeding ? 'Menyinkronkan...' : 'Seed Katalog Standar'}</span>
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
            <span>Tambah Aset Katalog</span>
          </button>
        </div>
      </div>

      {/* Endpoint Info Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs">
        <div className="flex items-center gap-2 text-slate-300 min-w-0">
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold shrink-0">GET</span>
          <code className="text-indigo-300 truncate">{publicEndpointUrl}</code>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyEndpoint()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold shrink-0 self-start sm:self-auto"
        >
          {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedUrl ? 'Disalin' : 'Salin Endpoint'}</span>
        </button>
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">Total Item Katalog</div>
          <div className="text-2xl font-extrabold text-white mt-1">{stats.total}</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">Tayang Aktif</div>
          <div className="text-2xl font-extrabold text-emerald-400 mt-1">{stats.active}</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">Bisa Dipinjam</div>
          <div className="text-2xl font-extrabold text-indigo-400 mt-1">{stats.loanable}</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">Memiliki Foto Produk</div>
          <div className="text-2xl font-extrabold text-amber-400 mt-1">{stats.withImage}</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang, merk, kategori, atau deskripsi..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={() => void fetchCatalog()}
            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Semua ({items.length})
          </button>
          {categoryCounts.map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {cat} ({count})
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Grid */}
      {loading ? (
        <div className="py-16 text-center text-slate-400 text-sm">Memuat katalog aset sarpras...</div>
      ) : filteredItems.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-slate-900 border border-dashed border-slate-800 space-y-3">
          <Package className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-400">
            {items.length === 0
              ? 'Belum ada item di Katalog Sarpras Pusat. Klik "Seed Katalog Standar" untuk mengisi 66+ aset baku.'
              : 'Tidak ada item yang cocok dengan filter pencarian.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl bg-slate-900 border overflow-hidden flex flex-col justify-between transition-all ${
                item.is_active ? 'border-slate-800 hover:border-indigo-500/50' : 'border-slate-800/60 opacity-60'
              }`}
            >
              <div>
                <div className="relative h-32 bg-slate-950 flex items-center justify-center overflow-hidden border-b border-slate-800">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.nama}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-600">
                      <ImageIcon className="w-8 h-8" />
                      <span className="text-[10px]">Belum ada foto</span>
                    </div>
                  )}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/85 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold">
                    {item.category_name}
                  </span>
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      item.is_loanable
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800/90 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {item.is_loanable ? 'Bisa Dipinjam' : 'Tetap'}
                  </span>
                </div>

                <div className="p-4 space-y-1.5">
                  <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug">{item.nama}</h3>
                  <div className="text-xs text-slate-400 font-medium">Merk: {item.brand || 'Standar'}</div>
                  {item.deskripsi && (
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{item.deskripsi}</p>
                  )}
                </div>
              </div>

              <div className="px-4 py-3 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between gap-2">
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

      {/* Modal Create / Edit */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingItem ? 'Edit Item Katalog Sarpras' : 'Tambah Item Katalog Sarpras'}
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
                  placeholder="Contoh: LCD Proyektor Epson EB-X500"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Brand / Merk</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                    placeholder="Epson / Chitose / Standar"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                  <datalist id="sarpras-cat-presets">
                    {DEFAULT_CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">URL Foto Produk (Opsional)</label>
                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) => setForm((p) => ({ ...p, image_url: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
                {form.image_url.trim() && (
                  <div className="mt-2 h-24 w-36 rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
                    <img src={form.image_url} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Deskripsi Singkat</label>
                <textarea
                  rows={3}
                  value={form.deskripsi}
                  onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
                  placeholder="Spesifikasi singkat barang..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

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

      {/* Modal Bulk Import JSON */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FileJson className="w-5 h-5 text-cyan-400" />
                <span>Bulk Import Katalog Sarpras (JSON)</span>
              </h3>
              <button type="button" onClick={() => setBulkOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-400">
                Tempel array JSON berisi objek <code>nama</code>, <code>brand</code>, <code>category_name</code>,{' '}
                <code>is_loanable</code>, <code>deskripsi</code>, dan <code>image_url</code>. Item dengan kombinasi nama &amp; merk yang sama akan otomatis diperbarui.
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

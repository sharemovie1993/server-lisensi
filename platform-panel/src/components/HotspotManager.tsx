import React, { useEffect, useState } from 'react';
import apiClient from '../api/apiClient';
import { Wifi, Plus, Edit2, Trash2, Users, Receipt, Package, ExternalLink, RefreshCw, CheckCircle, XCircle, Palette, Copy } from 'lucide-react';

interface HotspotTenant {
  id: string;
  slug: string;
  brandName: string;
  tagline: string | null;
  logoUrl: string | null;
  primaryColor: string;
  supportPhone: string | null;
  isActive: boolean;
}

interface HotspotPackage {
  id: string;
  tenantId: string | null;
  tenant?: HotspotTenant;
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  rateLimit: string;
  sharedUsers: number;
  isActive: boolean;
  sortOrder: number;
}

interface HotspotMember {
  id: string;
  tenantName: string;
  username: string;
  fullName: string;
  phone: string | null;
  status: string;
  expiresAt: string | null;
  createdAt: string;
}

interface HotspotOrder {
  id: string;
  tenantName: string;
  merchantRef: string;
  memberUsername: string;
  memberName: string;
  packageName: string;
  amount: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export default function HotspotManager() {
  const [subTab, setSubTab] = useState<'packages' | 'orders' | 'members' | 'tenants'>('packages');
  const [tenants, setTenants] = useState<HotspotTenant[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [packages, setPackages] = useState<HotspotPackage[]>([]);
  const [members, setMembers] = useState<HotspotMember[]>([]);
  const [orders, setOrders] = useState<HotspotOrder[]>([]);
  const [stats, setStats] = useState({ totalMembers: 0, activeMembers: 0, paidOrdersCount: 0, totalRevenue: 0 });
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    tenantId: '',
    name: '',
    description: '',
    price: 3000,
    durationHours: 24,
    rateLimit: '5M/5M',
    sharedUsers: 1,
    isActive: true,
    sortOrder: 1
  });

  const [showTenantModal, setShowTenantModal] = useState(false);
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [tenantForm, setTenantForm] = useState({
    slug: '',
    brandName: '',
    tagline: '',
    logoUrl: '',
    primaryColor: '#1d4ed8',
    supportPhone: '',
    isActive: true
  });
  const [saving, setSaving] = useState(false);

  const loadAll = async (tId = selectedTenantId) => {
    setLoading(true);
    try {
      const q = tId ? `?tenantId=${encodeURIComponent(tId)}` : '';
      const [tenRes, pkgRes, ovRes] = await Promise.all([
        apiClient.get('/api/admin/hotspot/tenants'),
        apiClient.get(`/api/admin/hotspot/packages${q}`),
        apiClient.get(`/api/admin/hotspot/overview${q}`)
      ]);
      setTenants(tenRes.data?.data || []);
      setPackages(pkgRes.data?.data || []);
      setMembers(ovRes.data?.members || []);
      setOrders(ovRes.data?.orders || []);
      if (ovRes.data?.stats) setStats(ovRes.data.stats);
    } catch (err) {
      console.error('Gagal memuat data hotspot:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(selectedTenantId);
  }, [selectedTenantId]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      tenantId: selectedTenantId || tenants[0]?.id || '',
      name: '',
      description: '',
      price: 5000,
      durationHours: 24,
      rateLimit: '5M/5M',
      sharedUsers: 1,
      isActive: true,
      sortOrder: packages.length + 1
    });
    setShowModal(true);
  };

  const openEdit = (p: HotspotPackage) => {
    setEditingId(p.id);
    setForm({
      tenantId: p.tenantId || tenants[0]?.id || '',
      name: p.name,
      description: p.description || '',
      price: p.price,
      durationHours: Math.max(1, Math.round((p.durationMinutes / 60) * 100) / 100),
      rateLimit: p.rateLimit,
      sharedUsers: p.sharedUsers,
      isActive: p.isActive,
      sortOrder: p.sortOrder
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        tenantId: form.tenantId || undefined,
        name: form.name,
        description: form.description,
        price: Number(form.price),
        durationMinutes: Math.max(1, Math.round(Number(form.durationHours) * 60)),
        rateLimit: form.rateLimit,
        sharedUsers: Number(form.sharedUsers),
        isActive: form.isActive,
        sortOrder: Number(form.sortOrder)
      };
      if (editingId) {
        await apiClient.put(`/api/admin/hotspot/packages/${editingId}`, payload);
      } else {
        await apiClient.post('/api/admin/hotspot/packages', payload);
      }
      setShowModal(false);
      await loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Gagal menyimpan paket.');
    } finally {
      setSaving(false);
    }
  };

  const openAddTenant = () => {
    setEditingTenantId(null);
    setTenantForm({
      slug: '',
      brandName: '',
      tagline: '',
      logoUrl: '',
      primaryColor: '#1d4ed8',
      supportPhone: '',
      isActive: true
    });
    setShowTenantModal(true);
  };

  const openEditTenant = (t: HotspotTenant) => {
    setEditingTenantId(t.id);
    setTenantForm({
      slug: t.slug,
      brandName: t.brandName,
      tagline: t.tagline || '',
      logoUrl: t.logoUrl || '',
      primaryColor: t.primaryColor || '#1d4ed8',
      supportPhone: t.supportPhone || '',
      isActive: t.isActive
    });
    setShowTenantModal(true);
  };

  const handleSaveTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingTenantId) {
        await apiClient.put(`/api/admin/hotspot/tenants/${editingTenantId}`, tenantForm);
      } else {
        await apiClient.post('/api/admin/hotspot/tenants', tenantForm);
      }
      setShowTenantModal(false);
      await loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Gagal menyimpan tenant.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: HotspotPackage) => {
    try {
      await apiClient.put(`/api/admin/hotspot/packages/${p.id}`, { isActive: !p.isActive });
      await loadAll();
    } catch {
      alert('Gagal mengubah status paket.');
    }
  };

  const handleDelete = async (p: HotspotPackage) => {
    if (!confirm(`Hapus / nonaktifkan paket "${p.name}"?`)) return;
    try {
      await apiClient.delete(`/api/admin/hotspot/packages/${p.id}`);
      await loadAll();
    } catch {
      alert('Gagal menghapus paket.');
    }
  };

  const copyPortalUrl = (slug: string) => {
    const url = slug === 'default'
      ? `${window.location.origin}/hotspot-portal`
      : `${window.location.origin}/h/${slug}`;
    navigator.clipboard.writeText(url);
    alert(`Link portal disalin:\n${url}`);
  };

  const formatDuration = (mins: number) => {
    if (mins >= 1440 && mins % 1440 === 0) return `${mins / 1440} Hari`;
    if (mins >= 60 && mins % 60 === 0) return `${mins / 60} Jam`;
    return `${mins} Menit`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Wifi className="w-7 h-7 text-indigo-400" />
            Hotspot WiFi Billing (Multi-Tenant)
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Kelola branding mitra/sekolah, paket WiFi QRIS, member, dan transaksi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedTenantId}
            onChange={(e) => setSelectedTenantId(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-700"
          >
            <option value="">Semua Tenant</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>{t.brandName} ({t.slug})</option>
            ))}
          </select>
          <a
            href="/hotspot-portal"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
          >
            <ExternalLink className="w-4 h-4" />
            Portal
          </a>
          <button
            onClick={() => loadAll()}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {subTab === 'tenants' ? (
            <button
              onClick={openAddTenant}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Tenant
            </button>
          ) : (
            <button
              onClick={openAdd}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Paket
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Total Member</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.totalMembers}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Member Aktif</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{stats.activeMembers}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Order Lunas</div>
          <div className="text-2xl font-bold text-indigo-400 mt-1">{stats.paidOrdersCount}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Total Pendapatan</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">
            Rp {Number(stats.totalRevenue || 0).toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setSubTab('packages')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
            subTab === 'packages' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Package className="w-4 h-4" /> Paket WiFi ({packages.length})
        </button>
        <button
          onClick={() => setSubTab('orders')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
            subTab === 'orders' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Receipt className="w-4 h-4" /> Transaksi QRIS ({orders.length})
        </button>
        <button
          onClick={() => setSubTab('members')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
            subTab === 'members' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" /> Member ({members.length})
        </button>
        <button
          onClick={() => setSubTab('tenants')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
            subTab === 'tenants' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Palette className="w-4 h-4" /> Tenant &amp; Branding ({tenants.length})
        </button>
      </div>

      {/* Packages Table */}
      {subTab === 'packages' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Nama Paket</th>
                <th className="px-4 py-3">Tenant</th>
                <th className="px-4 py-3">Harga</th>
                <th className="px-4 py-3">Durasi</th>
                <th className="px-4 py-3">Speed</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {packages.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{p.name}</div>
                    {p.description && <div className="text-xs text-slate-400">{p.description}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">{p.tenant?.brandName || 'Default'}</td>
                  <td className="px-4 py-3 font-bold text-indigo-400">
                    Rp {Number(p.price).toLocaleString('id-ID')}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{formatDuration(p.durationMinutes)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-300">{p.rateLimit}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(p)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        p.isActive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-700 text-slate-400'
                      }`}
                    >
                      {p.isActive ? <CheckCircle className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {p.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(p)} className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Orders Table */}
      {subTab === 'orders' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Ref Order</th>
                <th className="px-4 py-3">Tenant</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Paket</th>
                <th className="px-4 py-3">Total Bayar</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-xs text-slate-300">{o.merchantRef}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{o.tenantName}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{o.memberUsername}</div>
                    <div className="text-xs text-slate-400">{o.memberName}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{o.packageName}</td>
                  <td className="px-4 py-3 font-bold text-indigo-400">
                    Rp {Number(o.amount).toLocaleString('id-ID')}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      o.status === 'PAID'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : o.status === 'UNPAID'
                        ? 'bg-amber-500/15 text-amber-400'
                        : 'bg-rose-500/15 text-rose-400'
                    }`}>
                      {o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {new Date(o.createdAt).toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Members Table */}
      {subTab === 'members' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Username / No. HP</th>
                <th className="px-4 py-3">Tenant</th>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Berlaku Hingga</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {members.map((m) => {
                const active = m.status === 'active' && m.expiresAt && new Date(m.expiresAt) > new Date();
                return (
                  <tr key={m.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-white">{m.username}</td>
                    <td className="px-4 py-3 text-xs text-slate-300">{m.tenantName}</td>
                    <td className="px-4 py-3 text-slate-300">{m.fullName}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-700 text-slate-400'
                      }`}>
                        {active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      {m.expiresAt ? new Date(m.expiresAt).toLocaleString('id-ID') : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tenants & Branding Table */}
      {subTab === 'tenants' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Slug / URL</th>
                <th className="px-4 py-3">Warna</th>
                <th className="px-4 py-3">WA Support</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {tenants.map((t) => (
                <tr key={t.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{t.brandName}</div>
                    {t.tagline && <div className="text-xs text-slate-400">{t.tagline}</div>}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-indigo-400">
                    {t.slug === 'default' ? '/hotspot-portal' : `/h/${t.slug}`}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-2 text-xs font-mono text-slate-300">
                      <span className="w-4 h-4 rounded-full border border-slate-600" style={{ background: t.primaryColor }} />
                      {t.primaryColor}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">{t.supportPhone || '-'}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      onClick={() => copyPortalUrl(t.slug)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-400"
                      title="Copy Link Portal"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEditTenant(t)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                      title="Edit Branding"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Add / Edit Package */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">
              {editingId ? 'Edit Paket WiFi' : 'Tambah Paket WiFi'}
            </h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Tenant</label>
                <select
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                  value={form.tenantId}
                  onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>{t.brandName} ({t.slug})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Nama Paket</label>
                <input
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Deskripsi</label>
                <input
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min={1000}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Durasi (Jam)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.5}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                    value={form.durationHours}
                    onChange={(e) => setForm({ ...form, durationHours: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">MikroTik Rate Limit</label>
                  <input
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                    value={form.rateLimit}
                    onChange={(e) => setForm({ ...form, rateLimit: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Max Perangkat</label>
                  <input
                    type="number"
                    min={1}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                    value={form.sharedUsers}
                    onChange={(e) => setForm({ ...form, sharedUsers: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm font-semibold">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold">
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add / Edit Tenant Branding */}
      {showTenantModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">
              {editingTenantId ? 'Edit Tenant & Branding' : 'Tambah Tenant Baru'}
            </h2>
            <form onSubmit={handleSaveTenant} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Slug URL (huruf kecil/angka/strip)</label>
                <input
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                  value={tenantForm.slug}
                  disabled={Boolean(editingTenantId)}
                  onChange={(e) => setTenantForm({ ...tenantForm, slug: e.target.value })}
                  placeholder="contoh: smkn1pld"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Nama Brand</label>
                <input
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                  value={tenantForm.brandName}
                  onChange={(e) => setTenantForm({ ...tenantForm, brandName: e.target.value })}
                  placeholder="Contoh: TJKT Net SMKN 1 Panjalu"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Tagline</label>
                <input
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                  value={tenantForm.tagline}
                  onChange={(e) => setTenantForm({ ...tenantForm, tagline: e.target.value })}
                  placeholder="Contoh: WiFi Sekolah Cepat & Terjangkau"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Warna Tema</label>
                  <input
                    type="color"
                    className="w-full h-10 p-1 rounded-xl bg-slate-950 border border-slate-700"
                    value={tenantForm.primaryColor}
                    onChange={(e) => setTenantForm({ ...tenantForm, primaryColor: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">No. WA Support</label>
                  <input
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                    value={tenantForm.supportPhone}
                    onChange={(e) => setTenantForm({ ...tenantForm, supportPhone: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">URL Logo (opsional)</label>
                <input
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                  value={tenantForm.logoUrl}
                  onChange={(e) => setTenantForm({ ...tenantForm, logoUrl: e.target.value })}
                  placeholder="https://.../logo.png"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTenantModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm font-semibold">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold">
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

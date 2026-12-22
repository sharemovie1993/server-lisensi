import React, { useEffect, useState, useCallback } from 'react';
import {
  UserCheck,
  Plus,
  Search,
  KeyRound,
  Trash2,
  RefreshCw,
  X,
  Building2,
  Mail,
  Phone,
  AlertCircle,
} from 'lucide-react';
import apiClient from '../api/apiClient';

interface LinkedLicense {
  id: string;
  licenseKey: string;
  productId: string;
  customDomain: string | null;
  status: string;
  isActive: number;
  expiresAt: string;
}

interface MemberAccount {
  id: string;
  email: string;
  name: string;
  schoolName: string;
  npsn: string | null;
  phone: string | null;
  role: string;
  isVerified: boolean;
  createdAt: string;
  licenses: LinkedLicense[];
}

export default function ClientAccountsManager() {
  const [members, setMembers] = useState<MemberAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Create form modal
  const [showCreate, setShowCreate] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [npsn, setNpsn] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/admin/members', {
        params: search.trim() ? { search: search.trim() } : undefined,
      });
      setMembers(res.data?.data || []);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Gagal memuat daftar akun client.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.post('/api/admin/members', {
        schoolName,
        npsn,
        phone,
        email,
        password,
        licenseKey,
      });
      setShowCreate(false);
      setSchoolName('');
      setNpsn('');
      setPhone('');
      setEmail('');
      setPassword('');
      setLicenseKey('');
      loadMembers();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal membuat akun client.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (m: MemberAccount) => {
    const newPass = prompt(`Masukkan kata sandi baru (min. 6 karakter) untuk ${m.email}:`);
    if (!newPass || newPass.trim().length < 6) return;
    try {
      await apiClient.put(`/api/admin/members/${m.id}/reset-password`, { newPassword: newPass.trim() });
      alert(`Kata sandi ${m.email} berhasil diperbarui!`);
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal mereset kata sandi.');
    }
  };

  const handleDelete = async (m: MemberAccount) => {
    if (!confirm(`Hapus akun login ${m.email}?\n(Lisensi & invoice sekolah tetap aman, hanya akun login portal yang dihapus.)`)) {
      return;
    }
    try {
      await apiClient.delete(`/api/admin/members/${m.id}`);
      loadMembers();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menghapus akun client.');
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-teal-400" />
            Akun Client Portal (EduHosta &amp; Member)
          </h1>
          <p className="text-slate-400 text-xs mt-1">
            Buat, reset sandi, dan pantau tautan layanan untuk akun login sekolah di portal client.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadMembers}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition"
            title="Muat Ulang"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-lg transition"
          >
            <Plus className="w-4 h-4" />
            Buat Akun Client
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 px-4 py-3 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama sekolah, email, NPSN, atau nomor WA..."
          className="flex-1 bg-transparent text-white placeholder-slate-500 text-xs focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 uppercase font-bold border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Sekolah / Instansi</th>
                <th className="py-3.5 px-4">Kontak Login</th>
                <th className="py-3.5 px-4">Layanan Tertaut</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    {loading ? 'Memuat data akun...' : 'Belum ada akun client terdaftar.'}
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-teal-400" />
                        {m.schoolName || m.name}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        NPSN: {m.npsn || '-'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-slate-200">
                        <Mail className="w-3 h-3 text-slate-500" />
                        {m.email}
                      </div>
                      {m.phone && (
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          <Phone className="w-3 h-3 text-slate-500" />
                          {m.phone}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {m.licenses.length === 0 ? (
                        <span className="text-slate-500 text-[11px]">Belum ada layanan tertaut</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {m.licenses.map((lic) => (
                            <span
                              key={lic.id}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                                lic.productId === 'web-sekolah'
                                  ? 'bg-teal-500/15 text-teal-300 border-teal-500/30'
                                  : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                              }`}
                            >
                              {lic.productId}: {lic.licenseKey}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleResetPassword(m)}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
                          title="Reset Kata Sandi"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Reset Sandi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          className="p-1.5 hover:bg-rose-950/50 text-slate-400 hover:text-rose-400 rounded-lg transition"
                          title="Hapus Akun"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Client Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Buat Akun Client Portal</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Nama Sekolah / Instansi</label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="SMKN 1 Plered"
                  className="w-full h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">NPSN (Opsional)</label>
                  <input
                    type="text"
                    value={npsn}
                    onChange={(e) => setNpsn(e.target.value)}
                    placeholder="202xxxxx"
                    className="w-full h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">No. WhatsApp</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Email Login</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@sekolah.sch.id"
                  className="w-full h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Kata Sandi Awal (min. 6)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Tautkan Kode Lisensi (Opsional)</label>
                <input
                  type="text"
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value)}
                  placeholder="misal: WEBS-XXXX-XXXX"
                  className="w-full h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

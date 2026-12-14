import React, { useState, useEffect } from 'react';
import apiClient from '../api/apiClient';
import { Settings, Save, Power, RefreshCw } from 'lucide-react';

export default function SystemSettings() {
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(false);

  // General Settings inputs
  const [mainDomain, setMainDomain] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [waSessionName, setWaSessionName] = useState('');
  const [ownerWaNumber, setOwnerWaNumber] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [bankAccountInfo, setBankAccountInfo] = useState('');
  const [isPkp, setIsPkp] = useState(false);
  const [ppnRate, setPpnRate] = useState('11');
  const [invoiceSignerName, setInvoiceSignerName] = useState('Finance Department');
  const [invoiceSignerRole, setInvoiceSignerRole] = useState('PT Baraya Teknologi Indonesia');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/admin/settings');
      setSettings(res.data?.data || {});
      setMainDomain(res.data?.data?.mainDomain || '');
      setSupportEmail(res.data?.data?.supportEmail || '');
      setWaSessionName(res.data?.data?.waSessionName || '');
      setOwnerWaNumber(res.data?.data?.OWNER_WA_NUMBER || '');
      setContactPhone(res.data?.data?.contact_phone || '');
      setBillingEmail(res.data?.data?.billing_email || '');
      setBankAccountInfo(res.data?.data?.bank_account_info || '');
      setIsPkp(res.data?.data?.is_pkp === '1' || res.data?.data?.is_pkp === 'true');
      setPpnRate(res.data?.data?.ppn_rate || '11');
      setInvoiceSignerName(res.data?.data?.invoice_signer_name || 'Finance Department');
      setInvoiceSignerRole(res.data?.data?.invoice_signer_role || 'PT Baraya Teknologi Indonesia');
    } catch (e) {
      console.error('Failed to load settings data', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/api/admin/settings', {
        mainDomain,
        supportEmail,
        waSessionName,
        OWNER_WA_NUMBER: ownerWaNumber,
        contact_phone: contactPhone,
        billing_email: billingEmail,
        bank_account_info: bankAccountInfo,
        is_pkp: isPkp ? '1' : '0',
        ppn_rate: ppnRate || '11',
        invoice_signer_name: invoiceSignerName || 'Finance Department',
        invoice_signer_role: invoiceSignerRole || 'PT Baraya Teknologi Indonesia',
      });
      alert('Pengaturan umum berhasil disimpan.');
      loadData();
    } catch (e) {
      alert('Gagal menyimpan pengaturan umum.');
    }
  };

  const handleForceRestart = async () => {
    if (!confirm('Peringatan: Lakukan force restart pada Server Lisensi sekarang?')) return;
    try {
      await apiClient.post('/api/admin/settings/force-restart');
      alert('Perintah restart telah dikirim.');
    } catch (e) {
      alert('Gagal mengirimkan perintah restart.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto text-left space-y-6">
      {/* General Settings */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
        <div className="flex justify-between items-center pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-white text-lg font-bold">Pengaturan Umum Server</h3>
            <p className="text-slate-500 text-xs">Atur domain platform dan WhatsApp Session</p>
          </div>
          <button
            onClick={loadData}
            className="p-2 bg-slate-800 border border-slate-700 hover:bg-slate-750 text-slate-300 rounded-xl transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Domain Utama Platform</label>
            <input
              type="text"
              required
              placeholder="Contoh: cakola.id"
              value={mainDomain}
              onChange={(e) => setMainDomain(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Email Dukungan Bantuan</label>
            <input
              type="email"
              required
              placeholder="Contoh: support@cakola.id"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nama Sesi WhatsApp Gateway</label>
            <input
              type="text"
              required
              placeholder="Contoh: cakola-whatsapp-session"
              value={waSessionName}
              onChange={(e) => setWaSessionName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nomor WhatsApp Owner (Notifikasi Order/Lunas)</label>
            <input
              type="text"
              required
              placeholder="Contoh: 6287779937341"
              value={ownerWaNumber}
              onChange={(e) => setOwnerWaNumber(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nomor WhatsApp Admin (Notifikasi ke Client)</label>
            <input
              type="text"
              required
              placeholder="Contoh: 087779937341"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Email Billing Invoice</label>
            <input
              type="email"
              required
              placeholder="Contoh: billing@absenta.id"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Informasi Rekening Bank Transfer Manual</label>
            <input
              type="text"
              required
              placeholder="Contoh: BNI: 1234567890 a/n Baraya Teknologi"
              value={bankAccountInfo}
              onChange={(e) => setBankAccountInfo(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Toggle PKP / PPN Invoice */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">Status Perusahaan PKP (PPN Invoice)</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {isPkp
                    ? `Aktif (PKP) — Invoice menampilkan rincian PPN (${ppnRate || 11}%)`
                    : 'Nonaktif (Non-PKP) — Baris PPN disembunyikan dari seluruh invoice'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPkp(!isPkp)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  isPkp ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    isPkp ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            {isPkp && (
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Tarif PPN (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={ppnRate}
                  onChange={(e) => setPpnRate(e.target.value)}
                  className="w-32 px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nama Penandatangan TTE Invoice</label>
              <input
                type="text"
                placeholder="Contoh: Asep Suryadi"
                value={invoiceSignerName}
                onChange={(e) => setInvoiceSignerName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Jabatan Penandatangan TTE</label>
              <input
                type="text"
                placeholder="Contoh: Direktur / PT Baraya Teknologi Indonesia"
                value={invoiceSignerRole}
                onChange={(e) => setInvoiceSignerRole(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/20 transition w-full"
          >
            <Save className="w-4 h-4" />
            Simpan Pengaturan
          </button>
        </form>

        <div className="pt-6 border-t border-slate-800 space-y-4">
          <h4 className="text-white text-sm font-bold">Tindakan Sistem Darurat</h4>
          <button
            onClick={handleForceRestart}
            className="px-4 py-2.5 bg-rose-600/10 border border-rose-500/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition w-full"
          >
            <Power className="w-4 h-4" />
            Restart Paksa Server Lisensi
          </button>
        </div>
      </div>
    </div>
  );
}

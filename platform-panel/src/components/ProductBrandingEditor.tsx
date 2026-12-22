import React, { useState } from 'react';
import { Palette, Sparkles, RotateCcw, Upload } from 'lucide-react';
import apiClient from '../api/apiClient';
import type { ProductBranding } from '../types/product';

export const EDUHOSTA_PRESET: ProductBranding = {
  brandName: 'EDUHOSTA',
  legalName: 'EduHosta Cloud Services',
  tagline: 'Managed School Web Hosting & Cloud Portal',
  email: 'billing@eduhosta.id',
  website: 'https://eduhosta.id',
  primaryColor: '#0f766e',
  accentColor: '#14b8a6',
  logoUrl: '',
  signerName: 'Billing & Finance Department',
  signerRole: 'EduHosta Cloud Services',
  paymentGatewayNote: 'Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).',
  taxStatusNote: '',
  npwp: '',
  suketUrl: '',
  isPkp: null,
  ppnRate: 11,
  footerNote: '',
  defaultProductDesc:
    'Layanan Managed Cloud Web Hosting untuk website resmi sekolah, termasuk sertifikat SSL/HTTPS, backup otomatis, optimasi performa, integrasi portal, dan pemeliharaan server.',
};

export const EMPTY_BRANDING: ProductBranding = {
  brandName: '',
  legalName: '',
  tagline: '',
  email: '',
  website: '',
  primaryColor: '#1e40af',
  accentColor: '#0ea5e9',
  logoUrl: '',
  signerName: '',
  signerRole: '',
  paymentGatewayNote: '',
  taxStatusNote: '',
  npwp: '',
  suketUrl: '',
  isPkp: null,
  ppnRate: 11,
  footerNote: '',
  defaultProductDesc: '',
};

interface ProductBrandingEditorProps {
  productPrefix: string;
  useCustomBranding: boolean;
  branding: ProductBranding;
  onToggleCustom: (enabled: boolean) => void;
  onChangeBranding: (updater: (prev: ProductBranding) => ProductBranding) => void;
  onApplyEduHostaPreset: () => void;
  onResetBranding: () => void;
}

export default function ProductBrandingEditor({
  productPrefix,
  useCustomBranding,
  branding,
  onToggleCustom,
  onChangeBranding,
  onApplyEduHostaPreset,
  onResetBranding,
}: ProductBrandingEditorProps) {
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingSuket, setIsUploadingSuket] = useState(false);

  const handleSuketFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran file maksimal 5MB');
      return;
    }
    setIsUploadingSuket(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64Data = reader.result as string;
          const res = await apiClient.post('/api/admin/upload-product-image', {
            fileName: file.name,
            base64Data,
          });
          if (res.data?.success && res.data?.imageUrl) {
            onChangeBranding((prev) => ({ ...prev, suketUrl: res.data.imageUrl }));
          } else {
            alert(res.data?.message || 'Gagal mengunggah file Suket');
          }
        } catch (err: any) {
          alert(err.response?.data?.message || 'Gagal mengunggah file Suket');
        } finally {
          setIsUploadingSuket(false);
        }
      };
      reader.onerror = () => {
        alert('Gagal membaca file Suket');
        setIsUploadingSuket(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setIsUploadingSuket(false);
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran file maksimal 5MB');
      return;
    }
    setIsUploadingLogo(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64Data = reader.result as string;
          const res = await apiClient.post('/api/admin/upload-product-image', {
            fileName: file.name,
            base64Data,
          });
          if (res.data?.success && res.data?.imageUrl) {
            onChangeBranding((prev) => ({ ...prev, logoUrl: res.data.imageUrl }));
          } else {
            alert(res.data?.message || 'Gagal mengunggah logo brand');
          }
        } catch (err: any) {
          alert(err.response?.data?.message || 'Gagal mengunggah logo brand');
        } finally {
          setIsUploadingLogo(false);
        }
      };
      reader.onerror = () => {
        alert('Gagal membaca file logo');
        setIsUploadingLogo(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setIsUploadingLogo(false);
    }
  };

  return (
    <div className="pt-4 border-t border-slate-800 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-teal-400" />
            Persona &amp; Branding Invoice (Multi-Brand)
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Opsional. Jika nonaktif, invoice memakai identitas default <strong>Baraya Teknologi</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onApplyEduHostaPreset}
            className="px-3 py-1.5 bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/40 text-teal-300 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Preset EduHosta
          </button>
          {useCustomBranding && (
            <button
              type="button"
              onClick={onResetBranding}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
              title="Kembalikan ke Default Baraya Teknologi"
            >
              <RotateCcw className="w-3 h-3" />
              Default
            </button>
          )}
        </div>
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer select-none bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5">
        <input
          type="checkbox"
          checked={useCustomBranding}
          onChange={(e) => onToggleCustom(e.target.checked)}
          className="w-4 h-4 rounded accent-teal-500"
        />
        <span className="text-xs font-semibold text-slate-200">
          Gunakan persona brand invoice khusus untuk produk ini
        </span>
      </label>

      {useCustomBranding && (
        <div className="space-y-4 bg-slate-950/60 border border-slate-800 rounded-xl p-4">
          <div
            className="rounded-xl p-4 text-white flex items-center justify-between shadow-md"
            style={{
              background: `linear-gradient(135deg, ${branding.primaryColor || '#0f766e'} 0%, ${branding.accentColor || '#14b8a6'} 100%)`,
            }}
          >
            <div className="min-w-0">
              <div className="text-sm font-black tracking-wide truncate">
                {branding.brandName || 'NAMA BRAND'}
              </div>
              <div className="text-[10px] text-white/90 truncate mt-0.5">
                {[branding.tagline || branding.legalName || 'Tagline Layanan', branding.email || 'billing@domain.id']
                  .filter(Boolean)
                  .join(' • ')}
              </div>
            </div>
            <div className="text-right shrink-0 ml-3">
              <div className="text-xs font-extrabold">INVOICE</div>
              <div className="text-[10px] font-mono text-white/80">INV-{productPrefix || 'EDH'}-0001</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Nama Brand (Header)</label>
              <input
                type="text"
                placeholder="misal: EDUHOSTA"
                value={branding.brandName || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, brandName: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Nama Entitas / Legal</label>
              <input
                type="text"
                placeholder="misal: EduHosta Cloud Services"
                value={branding.legalName || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, legalName: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Tagline Kop Invoice</label>
              <input
                type="text"
                placeholder="misal: Managed School Web Hosting & Cloud Portal"
                value={branding.tagline || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, tagline: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Email Billing</label>
              <input
                type="email"
                placeholder="billing@eduhosta.id"
                value={branding.email || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Website</label>
              <input
                type="text"
                placeholder="https://eduhosta.id"
                value={branding.website || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, website: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Warna Utama (Hex)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={branding.primaryColor || '#0f766e'}
                  onChange={(e) => onChangeBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                  className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer p-1"
                />
                <input
                  type="text"
                  value={branding.primaryColor || ''}
                  onChange={(e) => onChangeBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                  placeholder="#0f766e"
                  className="flex-1 h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Warna Aksen (Hex)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={branding.accentColor || '#14b8a6'}
                  onChange={(e) => onChangeBranding((prev) => ({ ...prev, accentColor: e.target.value }))}
                  className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer p-1"
                />
                <input
                  type="text"
                  value={branding.accentColor || ''}
                  onChange={(e) => onChangeBranding((prev) => ({ ...prev, accentColor: e.target.value }))}
                  placeholder="#14b8a6"
                  className="flex-1 h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Penandatangan TTE</label>
              <input
                type="text"
                placeholder="Billing & Finance Department"
                value={branding.signerName || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, signerName: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Jabatan / Divisi TTE</label>
              <input
                type="text"
                placeholder="EduHosta Cloud Services"
                value={branding.signerRole || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, signerRole: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Logo / Stempel Digital (Opsional)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="URL gambar logo/stempel PNG (kosongkan jika tanpa stempel)"
                  value={branding.logoUrl || ''}
                  onChange={(e) => onChangeBranding((prev) => ({ ...prev, logoUrl: e.target.value }))}
                  className="flex-1 h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
                />
                <label className="h-10 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {isUploadingLogo ? 'Upload...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={handleLogoFileChange} className="hidden" />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Catatan Payment Gateway (SPJ)</label>
              <input
                type="text"
                placeholder="Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup)."
                value={branding.paymentGatewayNote || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, paymentGatewayNote: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Status PKP (Pajak PPN)</label>
              <select
                value={branding.isPkp === true ? 'pkp' : branding.isPkp === false ? 'non_pkp' : 'global'}
                onChange={(e) => {
                  const v = e.target.value;
                  onChangeBranding((prev) => ({
                    ...prev,
                    isPkp: v === 'pkp' ? true : v === 'non_pkp' ? false : null,
                  }));
                }}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              >
                <option value="global">Ikuti Global (Konfigurasi Sistem)</option>
                <option value="non_pkp">Non-PKP (Tanpa PPN)</option>
                <option value="pkp">PKP (Pungut PPN Otomatis)</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Tarif PPN (%) — Saat PKP</label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                placeholder="11"
                value={branding.ppnRate ?? 11}
                onChange={(e) =>
                  onChangeBranding((prev) => ({
                    ...prev,
                    ppnRate: e.target.value === '' ? null : Number(e.target.value),
                  }))
                }
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">NPWP Penyedia (Opsional)</label>
              <input
                type="text"
                placeholder="00.000.000.0-000.000"
                value={branding.npwp || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, npwp: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Catatan Pajak Kustom (Opsional)</label>
              <input
                type="text"
                placeholder="Kosongkan agar otomatis mengikuti toggle PKP / Non-PKP"
                value={branding.taxStatusNote || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, taxStatusNote: e.target.value }))}
                className="w-full h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">
                Lampiran Suket PP 55/2022 UMKM (Upload PNG/JPG untuk Hal. 2 PDF Invoice, atau PDF)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="URL file Suket PP 55/2022 (PNG/JPG otomatis masuk Halaman 2 PDF Invoice)"
                  value={branding.suketUrl || ''}
                  onChange={(e) => onChangeBranding((prev) => ({ ...prev, suketUrl: e.target.value }))}
                  className="flex-1 h-10 px-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
                />
                <label className="h-10 px-3 bg-teal-700 hover:bg-teal-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {isUploadingSuket ? 'Upload...' : 'Upload Suket'}
                  <input type="file" accept="image/*,.pdf,application/pdf" onChange={handleSuketFileChange} className="hidden" />
                </label>
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                Tip: Upload hasil screenshot/export <strong>PNG/JPG</strong> Suket PP 55/2022 agar otomatis tergabung menjadi <strong>Halaman 2</strong> di dalam file PDF Invoice SPJ.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 text-[11px] font-bold uppercase mb-1">Deskripsi Layanan Default (Tabel Item Invoice)</label>
              <textarea
                rows={2}
                placeholder="Layanan Managed Cloud Web Hosting untuk website resmi sekolah..."
                value={branding.defaultProductDesc || ''}
                onChange={(e) => onChangeBranding((prev) => ({ ...prev, defaultProductDesc: e.target.value }))}
                className="w-full p-3 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

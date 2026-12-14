import React, { useState, useEffect, useMemo } from 'react';
import apiClient from '../api/apiClient';
import {
  FileSignature,
  Printer,
  Save,
  Trash2,
  Building2,
  Calendar,
  CheckCircle2,
  Plus,
  RefreshCw,
  Calculator,
} from 'lucide-react';

interface ContractDraft {
  id: string;
  contractNumber: string;
  signDate: string;
  signCity: string;
  // Pihak Pertama (PT Baraya Teknologi Indonesia)
  providerCompany: string;
  providerRepName: string;
  providerRepRole: string;
  providerAddress: string;
  providerEmail: string;
  // Pihak Kedua (Sekolah)
  schoolName: string;
  schoolAddress: string;
  principalName: string;
  principalNip: string;
  principalRole: string;
  tenantSlug: string;
  // Durasi & Biaya
  durationValue: number;
  durationUnit: 'YEAR' | 'MONTH';
  startDate: string;
  packageName: string;
  billingScheme: 'MONTHLY' | 'SEMESTER' | 'YEARLY' | 'LUMPSUM';
  feePerPeriod: number;
  totalContractValue: number;
  paymentNotes: string;
  // Ruang Lingkup Terima Beres
  scopes: string[];
  updatedAt: string;
}

const MODULE_SCOPE_CATALOG = [
  { id: 'ABSENSI', label: 'Presensi Digital', group: 'app' },
  { id: 'AKADEMIK', label: 'Akademik & Rapor', group: 'app' },
  { id: 'CBT', label: 'CBT Ujian Online', group: 'app' },
  { id: 'HUBIN', label: 'Hubin & PKL', group: 'app' },
  { id: 'SARPRAS', label: 'Sarpras & Aset', group: 'app' },
  { id: 'BPBK', label: 'BP/BK & Konseling', group: 'app' },
  { id: 'KOPERASI', label: 'Koperasi & POS Kantin', group: 'app' },
  { id: 'WHATSAPP', label: 'WhatsApp Gateway', group: 'app' },
  { id: 'VPS', label: 'Managed Server / VPS Cloud', group: 'infra' },
  { id: 'ONBOARDING', label: 'Setup, Migrasi Data & Pelatihan', group: 'service' },
  { id: 'SLA', label: 'Backup Harian & SLA Uptime 99%', group: 'service' },
];

function buildScopesFromModules(selectedIds: string[]): string[] {
  const appLabels = MODULE_SCOPE_CATALOG
    .filter((m) => m.group === 'app' && selectedIds.includes(m.id))
    .map((m) => m.label);
  const lines: string[] = [];
  if (appLabels.length > 0) {
    lines.push(`Lisensi Ekosistem Platform Cakola / Absenta meliputi modul: ${appLabels.join(', ')}.`);
  }
  if (selectedIds.includes('VPS')) {
    lines.push('Penyediaan & Pengelolaan Infrastruktur Server Cloud / VPS Dedicated (Managed Hosting, SSL/HTTPS, & Domain Sekolah).');
  }
  if (selectedIds.includes('ONBOARDING')) {
    lines.push('Setup Awal, Migrasi Data Master Siswa/GTK/Rombel, serta Pelatihan Operator dan Guru (Full Onboarding & Pendampingan).');
  }
  if (selectedIds.includes('SLA')) {
    lines.push('Pemeliharaan Sistem, Backup Data Harian Otomatis, Pembaruan Fitur Berkala, & Dukungan Teknis Prioritas (SLA Uptime 99%).');
  }
  return lines;
}

function getPeriodCount(durationValue: number, durationUnit: 'YEAR' | 'MONTH', billingScheme: 'MONTHLY' | 'SEMESTER' | 'YEARLY' | 'LUMPSUM'): number {
  const totalMonths = Math.max(1, durationUnit === 'YEAR' ? durationValue * 12 : durationValue);
  switch (billingScheme) {
    case 'MONTHLY':
      return totalMonths;
    case 'SEMESTER':
      return Math.max(1, Math.round((totalMonths / 6) * 100) / 100);
    case 'YEARLY':
      return Math.max(1, Math.round((totalMonths / 12) * 100) / 100);
    case 'LUMPSUM':
      return 1;
  }
}

const DEFAULT_SELECTED_MODULES = ['ABSENSI', 'AKADEMIK', 'CBT', 'HUBIN', 'SARPRAS', 'BPBK', 'WHATSAPP', 'VPS', 'ONBOARDING', 'SLA'];
const DEFAULT_SCOPES = buildScopesFromModules(DEFAULT_SELECTED_MODULES);

const STORAGE_KEY = 'absenta_school_contracts_v1';

function formatIdDate(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function addDurationToDate(startStr: string, val: number, unit: 'YEAR' | 'MONTH'): string {
  if (!startStr) return '';
  const d = new Date(`${startStr}T00:00:00`);
  if (isNaN(d.getTime())) return '';
  const safeVal = Math.max(1, Number(val) || 1);
  if (unit === 'YEAR') {
    d.setFullYear(d.getFullYear() + safeVal);
  } else {
    d.setMonth(d.getMonth() + safeVal);
  }
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function formatRupiah(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Number(n) || 0));
}

function terbilang(n: number): string {
  const angka = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
  const num = Math.floor(Math.abs(n));
  if (num === 0) return 'Nol';
  if (num < 12) return angka[num];
  if (num < 20) return `${terbilang(num - 10)} Belas`;
  if (num < 100) return `${terbilang(Math.floor(num / 10))} Puluh ${terbilang(num % 10)}`.trim();
  if (num < 200) return `Seratus ${terbilang(num - 100)}`.trim();
  if (num < 1000) return `${terbilang(Math.floor(num / 100))} Ratus ${terbilang(num % 100)}`.trim();
  if (num < 2000) return `Seribu ${terbilang(num - 1000)}`.trim();
  if (num < 1_000_000) return `${terbilang(Math.floor(num / 1000))} Ribu ${terbilang(num % 1000)}`.trim();
  if (num < 1_000_000_000) return `${terbilang(Math.floor(num / 1_000_000))} Juta ${terbilang(num % 1_000_000)}`.trim();
  if (num < 1_000_000_000_000) return `${terbilang(Math.floor(num / 1_000_000_000))} Miliar ${terbilang(num % 1_000_000_000)}`.trim();
  return String(num);
}

function createDefaultDraft(): ContractDraft {
  const today = new Date().toISOString().slice(0, 10);
  const ym = today.slice(0, 7).replace('-', '/');
  return {
    id: `draft-${Date.now()}`,
    contractNumber: `PKS/BTI-ABS/${ym}/001`,
    signDate: today,
    signCity: 'Purwakarta',
    providerCompany: 'PT Baraya Teknologi Indonesia',
    providerRepName: 'Asep Suryadi',
    providerRepRole: 'Direktur',
    providerAddress: 'Purwakarta, Jawa Barat',
    providerEmail: 'barayatekindo@gmail.com',
    schoolName: 'SMKN 1 Plered',
    schoolAddress: 'Jl. Raya Plered, Purwakarta, Jawa Barat',
    principalName: 'Kepala Sekolah',
    principalNip: '-',
    principalRole: 'Kepala Sekolah',
    tenantSlug: '',
    durationValue: 1,
    durationUnit: 'YEAR',
    startDate: today,
    packageName: 'Ekosistem Platform Cakola/Absenta Enterprise (Full Managed Service & Cloud)',
    billingScheme: 'SEMESTER',
    feePerPeriod: 6000000,
    totalContractValue: 12000000,
    paymentNotes: 'Pembayaran termin dilakukan di awal periode melalui transfer resmi / Virtual Account ke rekening PT Baraya Teknologi Indonesia.',
    scopes: [...DEFAULT_SCOPES],
    updatedAt: new Date().toISOString(),
  };
}

export default function SchoolContractManager() {
  const [form, setForm] = useState<ContractDraft>(() => createDefaultDraft());
  const [drafts, setDrafts] = useState<ContractDraft[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [tenants, setTenants] = useState<any[]>([]);
  const [selectedModules, setSelectedModules] = useState<string[]>(DEFAULT_SELECTED_MODULES);
  const [newScopeInput, setNewScopeInput] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    apiClient
      .get('/api/admin/tenants')
      .then((res) => {
        const list = res.data?.data || res.data || [];
        const clean = Array.isArray(list)
          ? list.filter((t: any) => {
              const slug = String(t.requestedSlug || '').toLowerCase();
              return (t.productId || 'cakola') === 'cakola' && slug && slug !== 'dev' && t.status !== 'merged';
            })
          : [];
        setTenants(clean);
      })
      .catch(() => setTenants([]));
  }, []);

  const endDate = useMemo(
    () => addDurationToDate(form.startDate, form.durationValue, form.durationUnit),
    [form.startDate, form.durationValue, form.durationUnit]
  );

  const durationLabel = useMemo(() => {
    const unitText = form.durationUnit === 'YEAR' ? 'Tahun' : 'Bulan';
    const monthsTotal = form.durationUnit === 'YEAR' ? form.durationValue * 12 : form.durationValue;
    return `${form.durationValue} (${terbilang(form.durationValue)}) ${unitText}${form.durationUnit === 'YEAR' ? ` (${monthsTotal} Bulan)` : ''}`;
  }, [form.durationValue, form.durationUnit]);

  const schemeLabel = useMemo(() => {
    switch (form.billingScheme) {
      case 'MONTHLY': return 'Per Bulan';
      case 'SEMESTER': return 'Per Semester (6 Bulan)';
      case 'YEARLY': return 'Per Tahun';
      case 'LUMPSUM': return 'Sekaligus (Lump Sum)';
    }
  }, [form.billingScheme]);

  const periodCount = useMemo(
    () => getPeriodCount(form.durationValue, form.durationUnit, form.billingScheme),
    [form.durationValue, form.durationUnit, form.billingScheme]
  );

  const updateDuration = (val: number, unit: 'YEAR' | 'MONTH') => {
    const safeVal = Math.max(1, val);
    const nextCount = getPeriodCount(safeVal, unit, form.billingScheme);
    setForm((prev) => ({
      ...prev,
      durationValue: safeVal,
      durationUnit: unit,
      totalContractValue: Math.round(prev.feePerPeriod * nextCount),
    }));
  };

  const handleToggleModule = (modId: string) => {
    const next = selectedModules.includes(modId)
      ? selectedModules.filter((id) => id !== modId)
      : [...selectedModules, modId];
    setSelectedModules(next);
    setForm((prev) => ({ ...prev, scopes: buildScopesFromModules(next) }));
  };

  const applyContractPreset = (preset: 'FULL_VPS' | 'SAAS_ONLY' | 'CBT_ONLY') => {
    if (preset === 'FULL_VPS') {
      const mods = ['ABSENSI', 'AKADEMIK', 'CBT', 'HUBIN', 'SARPRAS', 'BPBK', 'WHATSAPP', 'VPS', 'ONBOARDING', 'SLA'];
      const fee = form.billingScheme === 'MONTHLY' ? 3500000 : form.billingScheme === 'SEMESTER' ? 18000000 : 35000000;
      setSelectedModules(mods);
      setForm((prev) => ({
        ...prev,
        packageName: 'Ekosistem Platform Cakola/Absenta Enterprise (Full Managed Service & Cloud)',
        feePerPeriod: fee,
        totalContractValue: Math.round(fee * periodCount),
        scopes: buildScopesFromModules(mods),
      }));
    } else if (preset === 'SAAS_ONLY') {
      const mods = ['ABSENSI', 'AKADEMIK', 'CBT', 'HUBIN', 'SARPRAS', 'BPBK', 'WHATSAPP', 'ONBOARDING', 'SLA'];
      const fee = form.billingScheme === 'MONTHLY' ? 1500000 : form.billingScheme === 'SEMESTER' ? 7500000 : 14400000;
      setSelectedModules(mods);
      setForm((prev) => ({
        ...prev,
        packageName: 'Ekosistem Platform Cakola/Absenta SaaS (Semua Modul Sekolah)',
        feePerPeriod: fee,
        totalContractValue: Math.round(fee * periodCount),
        scopes: buildScopesFromModules(mods),
      }));
    } else {
      const mods = ['CBT', 'ONBOARDING', 'SLA'];
      const fee = form.billingScheme === 'MONTHLY' ? 850000 : form.billingScheme === 'SEMESTER' ? 4500000 : 8160000;
      setSelectedModules(mods);
      setForm((prev) => ({
        ...prev,
        packageName: 'Modul Ujian Online (CBT Native) — Managed Service',
        feePerPeriod: fee,
        totalContractValue: Math.round(fee * periodCount),
        scopes: buildScopesFromModules(mods),
      }));
    }
  };

  const persistDrafts = (next: ContractDraft[]) => {
    setDrafts(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const handleSaveDraft = () => {
    const updated: ContractDraft = { ...form, updatedAt: new Date().toISOString() };
    const existsIdx = drafts.findIndex((d) => d.id === updated.id);
    const next = existsIdx >= 0
      ? drafts.map((d, i) => (i === existsIdx ? updated : d))
      : [updated, ...drafts];
    persistDrafts(next);
    setForm(updated);
    setSavedNotice('Draft kontrak tersimpan di browser.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleDeleteDraft = (id: string) => {
    if (!confirm('Hapus draft kontrak ini?')) return;
    persistDrafts(drafts.filter((d) => d.id !== id));
  };

  const handleSelectTenant = (tenantId: string) => {
    const found = tenants.find((t) => t.id === tenantId);
    if (!found) return;
    const cleanName = String(found.schoolName || found.name || '').split('|')[0].trim();
    const slug = found.requestedSlug || '';
    setForm((prev) => ({
      ...prev,
      schoolName: cleanName || prev.schoolName,
      tenantSlug: slug,
      principalName: found.principalName || prev.principalName,
      principalNip: found.principalNip || prev.principalNip,
      schoolAddress: found.schoolAddress || prev.schoolAddress,
    }));
  };

  const handleAddScope = () => {
    const txt = newScopeInput.trim();
    if (!txt) return;
    setForm((prev) => ({ ...prev, scopes: [...prev.scopes, txt] }));
    setNewScopeInput('');
  };

  const handleRemoveScope = (idx: number) => {
    setForm((prev) => ({ ...prev, scopes: prev.scopes.filter((_, i) => i !== idx) }));
  };

  const handlePrintContract = () => {
    const esc = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const signDayName = (() => {
      const d = new Date(`${form.signDate}T00:00:00`);
      return isNaN(d.getTime()) ? '' : d.toLocaleDateString('id-ID', { weekday: 'long' });
    })();

    const scopeHtml = form.scopes
      .map((s, i) => `<li>${esc(s)}</li>`)
      .join('');

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Kontrak Kerja Sama - ${esc(form.schoolName)} (${esc(form.contractNumber)})</title>
  <style>
    @page { size: A4; margin: 18mm 20mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 11.5pt;
      line-height: 1.55;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #ffffff;
    }
    .kop {
      border-bottom: 3px double #0f172a;
      padding-bottom: 10px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .kop-title { font-family: Arial, sans-serif; font-size: 16pt; font-weight: 800; letter-spacing: 0.5px; color: #1e3a8a; margin: 0; }
    .kop-sub { font-family: Arial, sans-serif; font-size: 9pt; color: #475569; margin: 2px 0 0; }
    .doc-title { text-align: center; margin: 14px 0 16px; }
    .doc-title h2 { font-size: 13pt; font-weight: bold; text-decoration: underline; margin: 0 0 4px; text-transform: uppercase; }
    .doc-title p { font-size: 11pt; margin: 0; font-weight: bold; }
    .parties { margin: 10px 0 14px; }
    .party-table { width: 100%; border-collapse: collapse; margin: 6px 0 10px; }
    .party-table td { padding: 2px 4px; vertical-align: top; }
    .party-table td:first-child { width: 155px; }
    .party-table td:nth-child(2) { width: 14px; }
    .pasal { margin-top: 10px; }
    .pasal-title { text-align: center; font-weight: bold; margin: 14px 0 4px; text-transform: uppercase; page-break-after: avoid; break-after: avoid; }
    ol, ul { margin: 4px 0 6px 20px; padding-left: 8px; }
    li { margin-bottom: 4px; text-align: justify; }
    p { margin: 4px 0 6px; text-align: justify; }
    .summary-box {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      padding: 10px 14px;
      border-radius: 6px;
      margin: 8px 0;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sign-grid {
      display: flex;
      justify-content: space-between;
      margin-top: 28px;
      page-break-inside: avoid;
      gap: 24px;
    }
    .sign-col { width: 46%; text-align: center; }
    .sign-space { height: 74px; display: flex; align-items: center; justify-content: center; }
    .materai {
      border: 1px dashed #94a3b8;
      color: #64748b;
      font-size: 8.5pt;
      padding: 6px 12px;
      display: inline-block;
    }
    .no-print {
      position: fixed; top: 14px; right: 14px; z-index: 99;
      background: #1e40af; color: #fff; border: none; padding: 10px 16px;
      border-radius: 8px; font-family: Arial, sans-serif; font-size: 13px; font-weight: bold;
      cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()">Cetak / Simpan PDF</button>

  <div class="kop">
    <div>
      <p class="kop-title">${esc(form.providerCompany).toUpperCase()}</p>
      <p class="kop-sub">${esc(form.providerAddress)} &bull; Email: ${esc(form.providerEmail)} &bull; https://absenta.id</p>
    </div>
    <div style="font-family:Arial,sans-serif;font-size:8.5pt;color:#64748b;text-align:right;">
      DOKUMEN RESMI PKS<br/>EKOSISTEM PLATFORM DIGITAL
    </div>
  </div>

  <div class="doc-title">
    <h2>PERJANJIAN KERJA SAMA LAYANAN TERKELOLA EKOSISTEM PLATFORM DIGITAL SEKOLAH</h2>
    <p>Nomor: ${esc(form.contractNumber)}</p>
  </div>

  <p>
    Pada hari ini <strong>${esc(signDayName)}</strong>, tanggal <strong>${esc(formatIdDate(form.signDate))}</strong>,
    bertempat di <strong>${esc(form.signCity)}</strong>, kami yang bertanda tangan di bawah ini:
  </p>

  <div class="parties">
    <table class="party-table">
      <tr><td><strong>Nama</strong></td><td>:</td><td>${esc(form.providerRepName)}</td></tr>
      <tr><td><strong>Jabatan</strong></td><td>:</td><td>${esc(form.providerRepRole)} ${esc(form.providerCompany)}</td></tr>
      <tr><td><strong>Alamat</strong></td><td>:</td><td>${esc(form.providerAddress)}</td></tr>
    </table>
    <p>Dalam hal ini bertindak untuk dan atas nama <strong>${esc(form.providerCompany)}</strong>, selanjutnya disebut sebagai <strong>PIHAK PERTAMA</strong> (Penyedia Layanan).</p>

    <table class="party-table">
      <tr><td><strong>Nama</strong></td><td>:</td><td>${esc(form.principalName)}</td></tr>
      <tr><td><strong>NIP / Jabatan</strong></td><td>:</td><td>${esc(form.principalNip)} / ${esc(form.principalRole)}</td></tr>
      <tr><td><strong>Lembaga / Sekolah</strong></td><td>:</td><td>${esc(form.schoolName)}</td></tr>
      <tr><td><strong>Alamat</strong></td><td>:</td><td>${esc(form.schoolAddress)}</td></tr>
    </table>
    <p>Dalam hal ini bertindak untuk dan atas nama <strong>${esc(form.schoolName)}</strong>, selanjutnya disebut sebagai <strong>PIHAK KEDUA</strong> (Pengguna Layanan).</p>
  </div>

  <p>
    PIHAK PERTAMA dan PIHAK KEDUA (selanjutnya secara bersama-sama disebut <strong>PARA PIHAK</strong>) sepakat untuk mengadakan
    Perjanjian Kerja Sama sewa berlangganan ekosistem platform digital pendidikan dengan model layanan terkelola penuh (<strong>Managed Service</strong>),
    dengan ketentuan dan syarat-syarat sebagai berikut:
  </p>

  <div class="pasal">
    <div class="pasal-title">Pasal 1<br/>Objek &amp; Ruang Lingkup Layanan Terkelola</div>
    <p>PIHAK PERTAMA menyediakan hak pakai berlangganan dan pengelolaan menyeluruh untuk paket <strong>${esc(form.packageName)}</strong>${form.tenantSlug ? ` (Portal: <code>${esc(form.tenantSlug)}.absenta.id</code>)` : ''} kepada PIHAK KEDUA dengan ruang lingkup sebagai berikut:</p>
    <ol>${scopeHtml}</ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 2<br/>Jangka Waktu &amp; Perpanjangan Kontrak</div>
    <ol>
      <li>Perjanjian Kerja Sama ini berlaku selama <strong>${esc(durationLabel)}</strong>, terhitung mulai tanggal <strong>${esc(formatIdDate(form.startDate))}</strong> sampai dengan tanggal <strong>${esc(formatIdDate(endDate))}</strong>.</li>
      <li>Perpanjangan jangka waktu kontrak dapat dilakukan berdasarkan kesepakatan tertulis PARA PIHAK paling lambat 30 (tiga puluh) hari kalender sebelum masa kontrak berakhir.</li>
    </ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 3<br/>Biaya Layanan, Perpajakan &amp; Tata Cara Pembayaran</div>
    <div class="summary-box">
      <div><strong>Skema Pembayaran:</strong> ${esc(schemeLabel)}</div>
      <div><strong>Biaya per Termin:</strong> ${esc(formatRupiah(form.feePerPeriod))} <em>(${esc(terbilang(form.feePerPeriod))} Rupiah)</em></div>
      <div><strong>Total Nilai Kontrak (${esc(durationLabel)}):</strong> ${esc(formatRupiah(form.totalContractValue))} <em>(${esc(terbilang(form.totalContractValue))} Rupiah)</em></div>
    </div>
    <ol>
      <li>${esc(form.paymentNotes)}</li>
      <li>Setiap pembayaran disertai dengan penerbitan Invoice Elektronik resmi dan Bukti Lunas terverifikasi dari PIHAK PERTAMA untuk keperluan administrasi dan pelaporan SPJ PIHAK KEDUA.</li>
      <li>Kewajiban perpajakan (PPN/PPh) yang timbul atas transaksi ini dilaksanakan sesuai dengan peraturan perundang-undangan perpajakan yang berlaku di Negara Kesatuan Republik Indonesia.</li>
      <li>Apabila terjadi keterlambatan pembayaran melampaui batas toleransi 14 (empat belas) hari kalender setelah tanggal jatuh tempo, PIHAK PERTAMA berhak melakukan pembatasan akses sementara hingga kewajiban diselesaikan, tanpa menghapus data milik PIHAK KEDUA.</li>
    </ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 4<br/>Tingkat Layanan (SLA) &amp; Dukungan Teknis</div>
    <ol>
      <li>PIHAK PERTAMA menjamin tingkat ketersediaan layanan sistem (<em>Service Level Agreement / Uptime</em>) minimal sebesar <strong>99% (sembilan puluh sembilan persen)</strong> setiap bulan, di luar jadwal pemeliharaan terencana yang diinformasikan sebelumnya dan kejadian Force Majeure.</li>
      <li>PIHAK PERTAMA menyediakan layanan dukungan teknis (<em>Helpdesk</em>) pada hari dan jam kerja, serta dukungan prioritas pada saat pelaksanaan kegiatan strategis sekolah seperti Ujian Online (CBT) dan pengolahan Rapor.</li>
      <li>Pemeliharaan infrastruktur server, pembaruan keamanan, dan pencadangan data (<em>automated daily backup</em>) dilakukan secara berkala oleh PIHAK PERTAMA.</li>
    </ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 5<br/>Hak dan Kewajiban Para Pihak</div>
    <ol>
      <li><strong>PIHAK PERTAMA</strong> berkewajiban menjaga ketersediaan sistem, keamanan infrastruktur, serta memberikan pelatihan awal dan pendampingan operasional kepada operator yang ditunjuk PIHAK KEDUA.</li>
      <li><strong>PIHAK PERTAMA</strong> berhak menerima pembayaran biaya layanan sesuai termin yang disepakati pada Pasal 3 serta melakukan pembaruan versi platform secara berkala demi peningkatan kualitas layanan.</li>
      <li><strong>PIHAK KEDUA</strong> berhak menggunakan seluruh fitur dan modul dalam paket layanan secara penuh tanpa harus mengelola infrastruktur server atau lisensi teknis secara mandiri.</li>
      <li><strong>PIHAK KEDUA</strong> berkewajiban menyediakan data awal sekolah yang valid, menjaga kerahasiaan akun administrator sekolah, serta menunjuk minimal 1 (satu) orang operator sebagai koordinator teknis di sekolah.</li>
    </ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 6<br/>Kepemilikan Data, Kerahasiaan &amp; Perlindungan Data Pribadi</div>
    <ol>
      <li>Seluruh data akademik, data siswa, pendidik, tenaga kependidikan, presensi, nilai ujian, dan dokumen operasional yang tersimpan di dalam platform adalah <strong>milik penuh PIHAK KEDUA</strong>.</li>
      <li>PARA PIHAK sepakat menjaga kerahasiaan seluruh informasi dan data pribadi sesuai dengan ketentuan <strong>Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</strong>.</li>
      <li>PIHAK PERTAMA dilarang menyebarluaskan, memanfaatkan untuk kepentingan komersial lain, atau memperjualbelikan data PIHAK KEDUA kepada pihak ketiga mana pun tanpa persetujuan tertulis dari PIHAK KEDUA.</li>
      <li>PIHAK KEDUA berhak mengunduh atau meminta salinan ekspor seluruh data sekolah dalam format standar apabila kerja sama ini berakhir.</li>
    </ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 7<br/>Hak Kekayaan Intelektual (HAKI)</div>
    <p>
      Seluruh hak cipta, kode sumber (<em>source code</em>), desain antarmuka, basis data sistem, dan merek dagang Platform Cakola / Absenta beserta seluruh modul turunannya tetap merupakan milik eksklusif <strong>PIHAK PERTAMA</strong>. Perjanjian ini memberikan hak guna pakai berlangganan yang bersifat non-eksklusif dan tidak dapat dipindahtangankan kepada pihak lain selama masa kontrak aktif.
    </p>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 8<br/>Pengakhiran Kontrak &amp; Retensi Data</div>
    <ol>
      <li>Masing-masing pihak dapat mengajukan pengakhiran kontrak lebih awal dengan menyampaikan pemberitahuan tertulis paling lambat 30 (tiga puluh) hari kalender sebelumnya, disertai penyelesaian seluruh kewajiban pembayaran layanan yang telah berjalan.</li>
      <li>Setelah masa kontrak berakhir dan tidak diperpanjang, PIHAK PERTAMA menyimpan cadangan data PIHAK KEDUA selama masa retensi 30 (tiga puluh) hari kalender untuk keperluan ekspor data sebelum dilakukan penghapusan permanen dari server produksi.</li>
    </ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 9<br/>Keadaan Kahar (Force Majeure) &amp; Penyelesaian Perselisihan</div>
    <ol>
      <li>Tidak satu pihak pun bertanggung jawab atas keterlambatan atau kegagalan pelaksanaan kewajiban yang disebabkan oleh <em>Force Majeure</em> (bencana alam, kebakaran, pemadaman listrik/jaringan telekomunikasi nasional, huru-hara, atau kebijakan pemerintah).</li>
      <li>Apabila terjadi perselisihan dalam penafsiran atau pelaksanaan perjanjian ini, PARA PIHAK sepakat menyelesaikannya secara musyawarah untuk mufakat. Apabila musyawarah tidak mencapai kata sepakat dalam waktu 30 (tiga puluh) hari, PARA PIHAK sepakat menyelesaikannya melalui jalur hukum di Pengadilan Negeri setempat.</li>
    </ol>
  </div>

  <div class="pasal">
    <div class="pasal-title">Pasal 10<br/>Penutup</div>
    <p>
      Segala hal yang belum diatur atau memerlukan perubahan dalam Perjanjian Kerja Sama ini akan dituangkan dalam bentuk <strong>Adendum</strong> tertulis yang ditandatangani oleh PARA PIHAK dan merupakan bagian yang tidak terpisahkan dari perjanjian ini. Demikian Perjanjian Kerja Sama ini dibuat dalam rangkap 2 (dua) bermeterai cukup yang masing-masing mempunyai kekuatan hukum yang sama.
    </p>
  </div>

  <div class="sign-grid">
    <div class="sign-col">
      <div><strong>PIHAK PERTAMA</strong></div>
      <div>${esc(form.providerCompany)}</div>
      <div class="sign-space"><span class="materai">Materai Rp 10.000</span></div>
      <div><strong><u>${esc(form.providerRepName)}</u></strong></div>
      <div>${esc(form.providerRepRole)}</div>
    </div>
    <div class="sign-col">
      <div><strong>PIHAK KEDUA</strong></div>
      <div>${esc(form.schoolName)}</div>
      <div class="sign-space"><span class="materai">Materai Rp 10.000</span></div>
      <div><strong><u>${esc(form.principalName)}</u></strong></div>
      <div>${esc(form.principalRole)}${form.principalNip && form.principalNip !== '-' ? `<br/>NIP. ${esc(form.principalNip)}` : ''}</div>
    </div>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=960,height=800');
    if (!win) {
      alert('Popup diblokir browser. Izinkan popup untuk mencetak dokumen kontrak.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-white text-2xl font-bold flex items-center gap-2">
            <FileSignature className="w-6 h-6 text-indigo-400" />
            <span>Dokumen Kontrak Kerja Sama Sekolah (PKS)</span>
          </h2>
          <p className="text-slate-400 text-sm">
            Buat &amp; cetak kontrak resmi sewa langganan layanan terkelola (Managed Service) ekosistem platform dengan durasi tahun/bulan custom.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setForm(createDefaultDraft())}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Baru</span>
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="px-3.5 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Draft</span>
          </button>
          <button
            type="button"
            onClick={handlePrintContract}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-indigo-600/20 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF (A4)</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* KOLOM KIRI: FORM KONFIGURASI KONTRAK */}
        <div className="xl:col-span-6 space-y-5">
          {/* 1. Identitas Kontrak & Durasi Custom */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-white font-bold text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-400" />
              <span>1. Nomor, Tanggal &amp; Durasi Kontrak (Custom Tahun/Bulan)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-400 font-semibold mb-1">Nomor Kontrak (PKS)</label>
                <input
                  type="text"
                  value={form.contractNumber}
                  onChange={(e) => setForm({ ...form, contractNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Kota TTD</label>
                <input
                  type="text"
                  value={form.signCity}
                  onChange={(e) => setForm({ ...form, signCity: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Tanggal Penandatanganan</label>
                <input
                  type="date"
                  value={form.signDate}
                  onChange={(e) => setForm({ ...form, signDate: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Tanggal Mulai Berlaku</label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
            </div>

            {/* Preset & Custom Lama Tahun/Bulan */}
            <div className="text-xs space-y-2">
              <label className="block text-slate-400 font-semibold">Lama Kontrak (Pilih Cepat / Custom)</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '6 Bulan', val: 6, unit: 'MONTH' as const },
                  { label: '1 Tahun', val: 1, unit: 'YEAR' as const },
                  { label: '2 Tahun', val: 2, unit: 'YEAR' as const },
                  { label: '3 Tahun', val: 3, unit: 'YEAR' as const },
                  { label: '5 Tahun', val: 5, unit: 'YEAR' as const },
                ].map((preset) => {
                  const active = form.durationValue === preset.val && form.durationUnit === preset.unit;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => updateDuration(preset.val, preset.unit)}
                      className={`px-3 py-1.5 rounded-lg font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-slate-500 mb-1">Angka Durasi Custom</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={form.durationValue}
                    onChange={(e) => updateDuration(Math.max(1, Number(e.target.value) || 1), form.durationUnit)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Satuan Durasi</label>
                  <select
                    value={form.durationUnit}
                    onChange={(e) => updateDuration(form.durationValue, e.target.value as 'YEAR' | 'MONTH')}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  >
                    <option value="YEAR">Tahun</option>
                    <option value="MONTH">Bulan</option>
                  </select>
                </div>
              </div>
              <p className="text-[11px] text-emerald-400">
                Periode aktif: <strong>{formatIdDate(form.startDate)}</strong> s/d <strong>{formatIdDate(endDate)}</strong> ({durationLabel})
              </p>
            </div>
          </div>

          {/* 2. Data Sekolah (Pihak Kedua) & Penyedia (Pihak Pertama) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
            <h3 className="text-white font-bold text-sm flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>2. Identitas Sekolah (Pihak Kedua) &amp; Penyedia (Pihak Pertama)</span>
            </h3>

            {tenants.length > 0 && (
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Isi Otomatis dari Tenant Terdaftar (Opsional)</label>
                <select
                  defaultValue=""
                  onChange={(e) => handleSelectTenant(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-emerald-300"
                >
                  <option value="">-- Pilih Tenant Sekolah untuk Auto-Fill --</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {String(t.schoolName || '').split('|')[0].trim()} ({t.requestedSlug}.absenta.id)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Nama Sekolah / Lembaga</label>
                <input
                  type="text"
                  value={form.schoolName}
                  onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Subdomain / Portal (Opsional)</label>
                <input
                  type="text"
                  value={form.tenantSlug}
                  onChange={(e) => setForm({ ...form, tenantSlug: e.target.value })}
                  placeholder="misal: smkn1pld"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">Alamat Lengkap Sekolah</label>
              <input
                type="text"
                value={form.schoolAddress}
                onChange={(e) => setForm({ ...form, schoolAddress: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Nama Kepala Sekolah</label>
                <input
                  type="text"
                  value={form.principalName}
                  onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">NIP (Jika Ada)</label>
                <input
                  type="text"
                  value={form.principalNip}
                  onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Jabatan Penandatangan</label>
                <input
                  type="text"
                  value={form.principalRole}
                  onChange={(e) => setForm({ ...form, principalRole: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Perusahaan Penyedia (Pihak 1)</label>
                <input
                  type="text"
                  value={form.providerCompany}
                  onChange={(e) => setForm({ ...form, providerCompany: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Nama &amp; Jabatan Pihak 1</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.providerRepName}
                    onChange={(e) => setForm({ ...form, providerRepName: e.target.value })}
                    className="w-2/3 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  />
                  <input
                    type="text"
                    value={form.providerRepRole}
                    onChange={(e) => setForm({ ...form, providerRepRole: e.target.value })}
                    className="w-1/3 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Kalkulator Nilai Kontrak & Ruang Lingkup Layanan */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-white font-bold text-sm flex items-center gap-2">
                <Calculator className="w-4 h-4 text-amber-400" />
                <span>3. Kalkulator Nilai Kontrak &amp; Ruang Lingkup Layanan</span>
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyContractPreset('FULL_VPS')}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-600/30 font-semibold cursor-pointer"
                >
                  Preset: Full + VPS
                </button>
                <button
                  type="button"
                  onClick={() => applyContractPreset('SAAS_ONLY')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/30 font-semibold cursor-pointer"
                >
                  Preset: SaaS Sekolah
                </button>
                <button
                  type="button"
                  onClick={() => applyContractPreset('CBT_ONLY')}
                  className="px-2.5 py-1 rounded-lg bg-amber-600/20 border border-amber-500/30 text-amber-300 hover:bg-amber-600/30 font-semibold cursor-pointer"
                >
                  Preset: CBT Only
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">Nama Paket Layanan</label>
              <input
                type="text"
                value={form.packageName}
                onChange={(e) => setForm({ ...form, packageName: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Skema Termin</label>
                <select
                  value={form.billingScheme}
                  onChange={(e) => {
                    const nextScheme = e.target.value as 'MONTHLY' | 'SEMESTER' | 'YEARLY' | 'LUMPSUM';
                    const nextCount = getPeriodCount(form.durationValue, form.durationUnit, nextScheme);
                    setForm((prev) => ({
                      ...prev,
                      billingScheme: nextScheme,
                      totalContractValue: Math.round(prev.feePerPeriod * nextCount),
                    }));
                  }}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                >
                  <option value="MONTHLY">Per Bulan</option>
                  <option value="SEMESTER">Per Semester (6 Bln)</option>
                  <option value="YEARLY">Per Tahun</option>
                  <option value="LUMPSUM">Sekaligus (Lump Sum)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Biaya per Termin (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.feePerPeriod ? String(form.feePerPeriod) : ''}
                  onChange={(e) => {
                    const clean = Number(e.target.value.replace(/\D/g, '')) || 0;
                    setForm((prev) => ({
                      ...prev,
                      feePerPeriod: clean,
                      totalContractValue: Math.round(clean * periodCount),
                    }));
                  }}
                  placeholder="5000000"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Total Nilai Kontrak (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.totalContractValue ? String(form.totalContractValue) : ''}
                  onChange={(e) => {
                    const cleanTotal = Number(e.target.value.replace(/\D/g, '')) || 0;
                    setForm((prev) => ({
                      ...prev,
                      totalContractValue: cleanTotal,
                      feePerPeriod: periodCount > 0 ? Math.round(cleanTotal / periodCount) : cleanTotal,
                    }));
                  }}
                  placeholder="60000000"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-emerald-300 font-mono font-bold"
                />
              </div>
            </div>

            <div className="px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]">
              <span className="text-slate-400">
                Kalkulasi Otomatis: <strong className="text-white">{periodCount}× termin</strong> &times;{' '}
                <strong className="text-white">{formatRupiah(form.feePerPeriod)}</strong>
              </span>
              <span className="text-emerald-400 font-bold">
                Total: {formatRupiah(form.totalContractValue)} ({terbilang(form.totalContractValue)} Rupiah)
              </span>
            </div>

            {/* Checklist Modul & Layanan */}
            <div className="space-y-2">
              <label className="block text-slate-400 font-semibold">Pilih Modul &amp; Cakupan Layanan (Otomatis Menyusun Pasal 1)</label>
              <div className="flex flex-wrap gap-1.5">
                {MODULE_SCOPE_CATALOG.map((m) => {
                  const checked = selectedModules.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleToggleModule(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        checked
                          ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}{m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-slate-400 font-semibold">Poin Layanan Terkelola (Pasal 1)</label>
              {form.scopes.map((sc, idx) => (
                <div key={idx} className="flex items-start gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                  <span className="text-slate-500 font-mono">{idx + 1}.</span>
                  <span className="flex-1 text-slate-200">{sc}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveScope(idx)}
                    className="text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newScopeInput}
                  onChange={(e) => setNewScopeInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddScope())}
                  placeholder="Tambah poin ruang lingkup layanan..."
                  className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                />
                <button
                  type="button"
                  onClick={handleAddScope}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: LIVE PREVIEW KONTRAK + DRAFT TERSIMPAN */}
        <div className="xl:col-span-6 space-y-5 xl:sticky xl:top-6 xl:self-start">
          <div className="bg-white text-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-300 space-y-4 text-xs leading-relaxed">
            <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-end">
              <div>
                <div className="text-base font-extrabold text-blue-900 tracking-wide uppercase">
                  {form.providerCompany}
                </div>
                <div className="text-[11px] text-slate-600">
                  {form.providerAddress} &bull; {form.providerEmail}
                </div>
              </div>
              <div className="text-[10px] font-bold text-slate-500 text-right">
                PRATINJAU KONTRAK (A4)
              </div>
            </div>

            <div className="text-center space-y-0.5 py-1">
              <div className="font-bold text-sm underline uppercase">
                PERJANJIAN KERJA SAMA LAYANAN TERKELOLA EKOSISTEM PLATFORM DIGITAL SEKOLAH
              </div>
              <div className="font-semibold text-slate-700">Nomor: {form.contractNumber}</div>
            </div>

            <p className="text-slate-700">
              Pada tanggal <strong>{formatIdDate(form.signDate)}</strong> di <strong>{form.signCity}</strong>, antara{' '}
              <strong>{form.providerRepName}</strong> ({form.providerRepRole} {form.providerCompany}) sebagai{' '}
              <strong>PIHAK PERTAMA</strong> dan <strong>{form.principalName}</strong> ({form.principalRole}{' '}
              {form.schoolName}) sebagai <strong>PIHAK KEDUA</strong>, sepakat mengikat kerja sama sewa langganan
              layanan terkelola (Managed Service) ekosistem platform:
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <div><strong>Paket:</strong> {form.packageName}</div>
              <div>
                <strong>Durasi Kontrak:</strong> {durationLabel} ({formatIdDate(form.startDate)} s/d {formatIdDate(endDate)})
              </div>
              <div>
                <strong>Biaya Termin ({schemeLabel}):</strong> {formatRupiah(form.feePerPeriod)}
              </div>
              <div>
                <strong>Total Nilai Kontrak:</strong> {formatRupiah(form.totalContractValue)} <em>({terbilang(form.totalContractValue)} Rupiah)</em>
              </div>
            </div>

            <div>
              <div className="font-bold text-slate-800 mb-1">Ruang Lingkup Layanan Terkelola (Pasal 1):</div>
              <ol className="list-decimal pl-5 space-y-1 text-slate-700">
                {form.scopes.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-[11px] text-slate-700">
              <div className="font-bold text-slate-800">Struktur Klausul Lengkap dalam Dokumen Cetak (10 Pasal):</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5">
                <div>• Pasal 1: Objek &amp; Ruang Lingkup</div>
                <div>• Pasal 6: Kepemilikan Data &amp; UU PDP</div>
                <div>• Pasal 2: Jangka Waktu &amp; Perpanjangan</div>
                <div>• Pasal 7: Hak Kekayaan Intelektual</div>
                <div>• Pasal 3: Biaya, Pajak &amp; SPJ</div>
                <div>• Pasal 8: Terminasi &amp; Retensi 30 Hari</div>
                <div>• Pasal 4: SLA 99% &amp; Dukungan Teknis</div>
                <div>• Pasal 9: Force Majeure &amp; Perselisihan</div>
                <div>• Pasal 5: Hak &amp; Kewajiban Para Pihak</div>
                <div>• Pasal 10: Adendum &amp; Penutup</div>
              </div>
              <div className="text-[10px] text-slate-500 italic pt-1 border-t border-slate-200">
                Dilengkapi Kop Surat resmi, Terbilang otomatis, &amp; blok Tanda Tangan + Materai Rp 10.000.
              </div>
            </div>
          </div>

          {/* Daftar Draft Tersimpan */}
          {drafts.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h4 className="text-white font-bold text-xs uppercase tracking-wider">
                Draft Kontrak Tersimpan ({drafts.length})
              </h4>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setForm(d)}
                      className="text-left flex-1 hover:text-indigo-300 transition cursor-pointer"
                    >
                      <div className="font-bold text-white">{d.schoolName}</div>
                      <div className="text-[11px] text-slate-400">
                        {d.contractNumber} &bull; {d.durationValue} {d.durationUnit === 'YEAR' ? 'Tahun' : 'Bulan'} &bull; {formatRupiah(d.totalContractValue)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(d.id)}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                      title="Hapus Draft"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

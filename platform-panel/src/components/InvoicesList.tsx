import React, { useState, useEffect } from 'react';
import apiClient from '../api/apiClient';
import { DollarSign, CheckCircle2, ShieldAlert, CreditCard, RefreshCw, Eye, X, ExternalLink, Calendar, Info, Printer, Plus, Trash2, Search, Pencil } from 'lucide-react';

interface Invoice {
  id: string;
  invoice_number: string;
  license_id: string;
  school_name: string;
  product_id: string;
  plan_title: string;
  amount: number;
  subtotal_amount?: number | null;
  status: string;
  payment_method: string;
  paid_at: string | null;
  created_at: string;
  payment_instructions?: any;
  payment_proof?: string | null;
  expired_time?: string;
  items_json?: any;
}

export default function InvoicesList() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('all');
  const [selectedTenantFilter, setSelectedTenantFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  // Edit Invoice Modal State
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editSchoolName, setEditSchoolName] = useState('');
  const [editPlanTitle, setEditPlanTitle] = useState('');
  const [editAmount, setEditAmount] = useState<number>(0);
  const [editNotes, setEditNotes] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('09:00');
  const [editPaymentMethod, setEditPaymentMethod] = useState('flexible');
  const [editIsCustom, setEditIsCustom] = useState(false);
  const [editCustomItems, setEditCustomItems] = useState<
    Array<{ name: string; description: string; duration: string; capacity: string; qty: number; unit: string; unitPrice: number }>
  >([]);

  // Create Manual Invoice Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [invoiceMode, setInvoiceMode] = useState<'catalog' | 'custom'>('catalog');
  const [customItems, setCustomItems] = useState<
    Array<{
      name: string;
      description: string;
      duration: string;
      capacity: string;
      qty: number;
      unit: string;
      unitPrice: number;
    }>
  >([{ name: '', description: '', duration: 'Sekali Bayar', capacity: '-', qty: 1, unit: 'Paket', unitPrice: 150000 }]);
  const [newLicenseId, setNewLicenseId] = useState('');
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newProductId, setNewProductId] = useState('vps-server');
  const [newPlanId, setNewPlanId] = useState('');
  const [newBillingCycle, setNewBillingCycle] = useState<'MONTHLY' | 'YEARLY' | 'ONETIME'>('MONTHLY');
  const [newAmount, setNewAmount] = useState<number>(3500000);
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newInvoiceDate, setNewInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newInvoiceTime, setNewInvoiceTime] = useState('09:00');
  const [newPaymentMethod, setNewPaymentMethod] = useState('manual');
  const [paymentChannels, setPaymentChannels] = useState<any[]>([]);
  const [gatewayMode, setGatewayMode] = useState<string>('');
  const [newMarkAsPaid, setNewMarkAsPaid] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [invoicesRes, productsRes, plansRes, tenantsRes] = await Promise.all([
        apiClient.get('/api/admin/invoices'),
        apiClient.get('/api/admin/products'),
        apiClient.get('/api/admin/plans'),
        apiClient.get('/api/admin/tenants').catch(() => ({ data: { data: [] } }))
      ]);
      setInvoices(invoicesRes.data?.data || invoicesRes.data || []);
      setProducts(productsRes.data?.data || []);
      setPlans(plansRes.data?.data || []);
      setTenants(tenantsRes.data?.data || tenantsRes.data || []);
    } catch (e) {
      console.error('Failed to load invoices', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const channelProdId = invoiceMode === 'custom' ? 'custom' : newProductId;
    if (!isCreateOpen || !channelProdId) return;
    let active = true;
    apiClient
      .get(`/api/license/payment-channels?product_id=${encodeURIComponent(channelProdId)}`)
      .then((res) => {
        if (!active) return;
        setPaymentChannels(Array.isArray(res.data?.data) ? res.data.data : []);
        setGatewayMode(res.data?.payment_mode || '');
      })
      .catch(() => {
        if (!active) return;
        setPaymentChannels([]);
        setGatewayMode('');
      });
    return () => {
      active = false;
    };
  }, [isCreateOpen, newProductId, invoiceMode]);

  const handleApprovePayment = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin memproses persetujuan pembayaran tagihan ini secara manual?')) return;
    try {
      const res = await apiClient.post(`/api/admin/invoices/pay/${id}`);
      alert(res.data?.message || 'Invoice ditandai lunas.');
      loadData();
    } catch (e) {
      alert('Gagal menyetujui pembayaran.');
    }
  };

  const matchesModalProduct = (p: any, prodId: string) => {
    const pid = p.productId || p.product_id;
    if (prodId === 'web-sekolah') {
      return (
        pid === 'web-sekolah' ||
        p.moduleId === 'WEB_SEKOLAH' ||
        p.module_id === 'WEB_SEKOLAH' ||
        p.serviceCode === 'WEB_SEKOLAH' ||
        p.service_code === 'WEB_SEKOLAH'
      );
    }
    return pid === prodId;
  };

  const resolvePreferredCycle = (
    p: any,
    fallbackCycle: 'MONTHLY' | 'YEARLY' | 'ONETIME'
  ): 'MONTHLY' | 'YEARLY' | 'ONETIME' => {
    const bp = String(p?.billingPeriod || p?.billing_period || '').toUpperCase();
    if (bp === 'YEAR' || (!p?.priceMonthly && Number(p?.priceYearly || 0) > 0)) return 'YEARLY';
    if (bp === 'ONETIME' || (!p?.priceMonthly && !p?.priceYearly && Number(p?.priceOnetime || 0) > 0)) {
      return 'ONETIME';
    }
    return fallbackCycle;
  };

  const filteredModalPlans = plans.filter((p) => matchesModalProduct(p, newProductId));

  const applyPlanAmount = (planObj: any, cycle: 'MONTHLY' | 'YEARLY' | 'ONETIME') => {
    if (!planObj) return;
    if (cycle === 'YEARLY') {
      setNewAmount(Number(planObj.priceYearly || planObj.priceMonthly * 12 || 0));
    } else if (cycle === 'ONETIME') {
      setNewAmount(Number(planObj.priceOnetime || planObj.priceYearly || planObj.priceMonthly || 0));
    } else {
      setNewAmount(Number(planObj.priceMonthly || planObj.priceYearly || 0));
    }
  };

  const openCreateModal = () => {
    const defaultProd = products.some((p) => p.id === 'vps-server') ? 'vps-server' : (products[0]?.id || 'vps-server');
    setInvoiceMode('catalog');
    setCustomItems([
      { name: '', description: '', duration: 'Sekali Bayar', capacity: '-', qty: 1, unit: 'Paket', unitPrice: 150000 },
    ]);
    setNewProductId(defaultProd);
    const matchingPlans = plans.filter((p) => (p.productId || p.product_id) === defaultProd);
    const preferred = matchingPlans.find((p) => p.id === 'VPS-PRO') || matchingPlans[0];
    setNewPlanId(preferred?.id || '');
    setNewBillingCycle('MONTHLY');
    if (preferred) applyPlanAmount(preferred, 'MONTHLY');
    setNewLicenseId('');
    setNewSchoolName('');
    setNewPhone('');
    setNewNotes('');
    setNewInvoiceDate(new Date().toISOString().slice(0, 10));
    setNewInvoiceTime('09:00');
    setNewPaymentMethod('manual');
    setNewMarkAsPaid(false);
    setIsCreateOpen(true);
  };

  const customGrandTotal = customItems.reduce(
    (sum, it) => sum + Math.max(1, Number(it.qty || 1)) * Math.max(0, Number(it.unitPrice || 0)),
    0
  );

  const handleCreateManualInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchoolName.trim()) {
      alert('Nama Klien / Sekolah wajib diisi.');
      return;
    }
    const isCustom = invoiceMode === 'custom';
    const validCustomItems = customItems.filter((it) => it.name.trim() && Number(it.unitPrice) > 0);
    if (isCustom) {
      if (validCustomItems.length === 0) {
        alert('Isi minimal 1 item produk manual dengan nama dan harga lebih dari 0.');
        return;
      }
    } else if (!newAmount || newAmount <= 0) {
      alert('Nominal tagihan harus lebih dari 0.');
      return;
    }
    setCreating(true);
    try {
      const res = await apiClient.post('/api/admin/invoices', {
        licenseId: isCustom ? undefined : (newLicenseId || undefined),
        schoolName: newSchoolName.trim(),
        productId: isCustom ? 'custom' : newProductId,
        isCustomProduct: isCustom,
        customItems: isCustom ? validCustomItems : undefined,
        planId: isCustom ? undefined : (newPlanId || undefined),
        billingCycle: isCustom ? 'ONETIME' : newBillingCycle,
        amount: isCustom ? customGrandTotal : Number(newAmount),
        customerPhone: newPhone.trim() || undefined,
        notes: newNotes.trim() || undefined,
        invoiceDate: newInvoiceDate || undefined,
        invoiceTime: newInvoiceTime || undefined,
        paymentMethod: newPaymentMethod || 'manual',
        markAsPaid: newMarkAsPaid,
      });
      setIsCreateOpen(false);
      await loadData();
      if (res.data?.data) {
        setSelectedInvoice(res.data.data);
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Gagal menerbitkan invoice manual.');
    } finally {
      setCreating(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const openEditModal = (inv: Invoice) => {
    setEditingInvoice(inv);
    let notesStr = '';
    let basePriceFromPi = 0;
    try {
      const pi = typeof inv.payment_instructions === 'string' ? JSON.parse(inv.payment_instructions) : inv.payment_instructions;
      if (pi?.notes) notesStr = String(pi.notes);
      if (pi?.base_price) basePriceFromPi = Number(pi.base_price) || 0;
    } catch {}
    const cleanBaseAmount = Math.max(0, Number(inv.subtotal_amount || basePriceFromPi || inv.amount || 0));
    setEditSchoolName(String(inv.school_name || '').split('|')[0].trim());
    setEditPlanTitle(inv.plan_title || '');
    setEditAmount(cleanBaseAmount);
    setEditNotes(notesStr);

    const createdDt = inv.created_at ? new Date(inv.created_at) : new Date();
    const wibDt = new Date(createdDt.getTime() + 7 * 3600000);
    setEditDate(wibDt.toISOString().slice(0, 10));
    setEditTime(wibDt.toISOString().slice(11, 16));
    setEditPaymentMethod(inv.payment_method || 'flexible');

    const isCust = inv.product_id === 'custom' || String(inv.invoice_number || '').startsWith('INV-MAN-');
    setEditIsCustom(isCust);

    let parsedItems: any[] = [];
    try {
      const raw = typeof inv.items_json === 'string' ? JSON.parse(inv.items_json) : inv.items_json;
      if (raw?.customMode && Array.isArray(raw.items) && raw.items.length > 0) {
        parsedItems = raw.items.map((it: any) => ({
          name: String(it.name || ''),
          description: String(it.description || ''),
          duration: String(it.duration || 'Sekali Bayar'),
          capacity: String(it.capacity || '-'),
          qty: Math.max(1, Number(it.qty || 1)),
          unit: String(it.unit || 'Paket'),
          unitPrice: Math.max(0, Number(it.unitPrice || it.totalPrice || 0)),
        }));
      }
    } catch {}

    if (isCust && parsedItems.length === 0) {
      parsedItems = [
        {
          name: inv.plan_title || 'Layanan Khusus',
          description: notesStr,
          duration: 'Sekali Bayar',
          capacity: '-',
          qty: 1,
          unit: 'Paket',
          unitPrice: cleanBaseAmount,
        },
      ];
    }
    setEditCustomItems(parsedItems);
  };

  const editCustomGrandTotal = editCustomItems.reduce(
    (sum, it) => sum + Math.max(1, Number(it.qty || 1)) * Math.max(0, Number(it.unitPrice || 0)),
    0
  );

  const handleSaveEditInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;
    setSavingEdit(true);
    try {
      const isPaid = editingInvoice.status.toLowerCase() === 'paid';
      const payload: any = {
        schoolName: editSchoolName.trim(),
        notes: editNotes.trim(),
        invoiceDate: editDate || undefined,
        invoiceTime: editTime || undefined,
      };
      if (!isPaid) {
        payload.paymentMethod = editPaymentMethod;
        if (editIsCustom) {
          payload.isCustomProduct = true;
          payload.customItems = editCustomItems.filter((it) => it.name.trim() && Number(it.unitPrice) > 0);
        } else {
          payload.planTitle = editPlanTitle.trim();
          payload.amount = Number(editAmount);
        }
      }
      const res = await apiClient.put(`/api/admin/invoices/${editingInvoice.id}`, payload);
      setEditingInvoice(null);
      await loadData();
      if (res.data?.data) {
        setSelectedInvoice(res.data.data);
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Gagal menyimpan perubahan invoice.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteInvoice = async (inv: Invoice) => {
    if (!confirm(`Yakin ingin menghapus invoice ${inv.invoice_number} (${inv.school_name})?`)) return;
    setDeletingId(inv.id);
    try {
      await apiClient.delete(`/api/admin/invoices/${inv.id}`);
      if (selectedInvoice?.id === inv.id) setSelectedInvoice(null);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Gagal menghapus invoice.');
    } finally {
      setDeletingId(null);
    }
  };

  const getInvoiceTenantKey = (inv: Invoice) => {
    const raw = String(inv.school_name || '').trim();
    const parts = raw.split('|');
    if (parts.length > 1 && parts[1].trim()) {
      return parts[1].trim().toLowerCase();
    }
    return parts[0].trim().toLowerCase();
  };

  const tenantFilterOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const inv of invoices) {
      const normalProd = (inv.product_id === 'platform-absenta' || inv.product_id === 'absenta') ? 'cakola' : inv.product_id;
      if (selectedProductId !== 'all' && normalProd !== selectedProductId) continue;
      const key = getInvoiceTenantKey(inv);
      if (!key || map.has(key)) continue;
      const raw = String(inv.school_name || '').trim();
      const parts = raw.split('|');
      const label = parts.length > 1 && parts[1].trim()
        ? `${parts[0].trim()} (${parts[1].trim().toLowerCase()})`
        : parts[0].trim();
      map.set(key, label);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [invoices, selectedProductId]);

  const filteredInvoices = invoices.filter(inv => {
    // Normalisasi alias lama: platform-absenta dan absenta → cakola
    const normalId = (inv.product_id === 'platform-absenta' || inv.product_id === 'absenta')
      ? 'cakola' : inv.product_id;
    if (selectedProductId !== 'all' && normalId !== selectedProductId) return false;
    if (selectedTenantFilter !== 'all' && getInvoiceTenantKey(inv) !== selectedTenantFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${inv.invoice_number} ${inv.school_name} ${inv.plan_title}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 text-left">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-white text-2xl font-bold">Tagihan & Keuangan (Invoices)</h2>
          <p className="text-slate-400 text-sm">Riwayat tagihan lisensi, status pembayaran, dan penerbitan invoice manual.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-indigo-600/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Invoice Manual</span>
          </button>
          <button
            onClick={loadData}
            className="p-2.5 bg-slate-800 border border-slate-700 hover:bg-slate-755 text-slate-300 rounded-xl transition"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* FILTER BY PRODUCT, TENANT & SEARCH */}
      <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl flex flex-col sm:flex-row gap-3 justify-between items-center">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari no. invoice / sekolah / paket..."
            className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <div className="w-full sm:w-72">
            <select
              value={selectedTenantFilter}
              onChange={(e) => setSelectedTenantFilter(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-emerald-400 font-bold text-sm focus:border-indigo-500 focus:outline-none cursor-pointer"
            >
              <option value="all">🏫 Semua Tenant / Sekolah</option>
              {tenantFilterOptions.map(([key, label]) => (
                <option key={key} value={key}>
                  🏫 {label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-72">
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                setSelectedTenantFilter('all');
              }}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-850 rounded-xl text-indigo-400 font-bold text-sm focus:border-indigo-500 focus:outline-none cursor-pointer"
            >
              <option value="all">🌐 Semua Produk / Aplikasi</option>
              {products.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  📦 {pkg.name} ({pkg.id})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <th className="px-6 py-4">Nomor Invoice / Sekolah</th>
                <th className="px-6 py-4">Paket / Produk</th>
                <th className="px-6 py-4">Total Biaya</th>
                <th className="px-6 py-4">Metode Bayar</th>
                <th className="px-6 py-4">Tanggal Bayar</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300 text-sm">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                    {loading ? 'Memuat data...' : 'Tidak ada tagihan terdaftar.'}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-850/50 transition">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-white">{inv.invoice_number}</div>
                      <div className="text-slate-500 text-xs mt-0.5">{inv.school_name || inv.license_id}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-300">{inv.plan_title}</div>
                      <div className="text-indigo-400 text-xs font-mono mt-0.5 uppercase">{inv.product_id}</div>
                    </td>
                    <td className="px-6 py-4 font-bold text-white">{formatCurrency(inv.amount)}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-xs text-slate-400 font-medium">
                        <CreditCard className="w-3 h-3" />
                        {inv.payment_method || 'Gateway'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {inv.paid_at 
                        ? new Date(inv.paid_at).toLocaleDateString('id-ID', { dateStyle: 'medium' }) 
                        : 'Belum dibayar'}
                    </td>
                    <td className="px-6 py-4">
                      {(() => {
                        const statusLower = inv.status.toLowerCase();
                        const isFlexibleUnpaid =
                          statusLower !== 'paid' &&
                          statusLower !== 'lunas' &&
                          (String(inv.payment_method || '').toLowerCase() === 'flexible' || inv.expired_time === '0');
                        if (statusLower === 'paid' || statusLower === 'lunas') {
                          return (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Lunas
                            </span>
                          );
                        } else if (!isFlexibleUnpaid && (statusLower === 'expired' || statusLower === 'cancelled')) {
                          return (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-xs font-semibold text-rose-450 opacity-60">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              Kedaluwarsa
                            </span>
                          );
                        } else {
                          return (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-semibold text-amber-400">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              Pending
                            </span>
                          );
                        }
                      })()}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2 flex justify-end items-center">
                      <button
                        onClick={() => setSelectedInvoice(inv)}
                        className="p-1.5 bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 rounded-lg hover:bg-indigo-600 hover:text-white transition flex items-center gap-1.5 text-xs font-semibold"
                        title="Lihat Detail Invoice"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Lihat Detail</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(inv)}
                        className="p-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg hover:bg-amber-500 hover:text-white transition"
                        title="Edit Invoice"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <a
                        href={`/api/license/print-invoice/${inv.invoice_number}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 bg-slate-800 border border-slate-700 text-slate-350 rounded-lg hover:bg-slate-700 hover:text-white transition"
                        title="Cetak / Unduh PDF Invoice"
                      >
                        <Printer className="w-4 h-4" />
                      </a>
                      {inv.status !== 'paid' && inv.status !== 'PAID' && (inv.payment_method?.toLowerCase() === 'manual') && (
                        <button
                          onClick={() => handleApprovePayment(inv.id)}
                          className="px-2.5 py-1.5 bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 rounded-lg hover:bg-emerald-600 hover:text-white transition text-xs font-semibold"
                        >
                          Setujui Manual
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteInvoice(inv)}
                        disabled={deletingId === inv.id}
                        className="p-1.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg hover:bg-rose-600 hover:text-white transition disabled:opacity-50"
                        title="Hapus Invoice"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in text-left">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 relative">
            <button 
              onClick={() => setSelectedInvoice(null)}
              className="absolute top-4 right-4 p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-white rounded-lg transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex justify-between items-start pt-2">
              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wide">Rincian Tagihan</span>
                <h3 className="text-white text-lg font-bold">{selectedInvoice.invoice_number}</h3>
              </div>
              
              {(() => {
                const statusLower = selectedInvoice.status.toLowerCase();
                if (statusLower === 'paid' || statusLower === 'lunas') {
                  return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Lunas
                    </span>
                  );
                } else if (statusLower === 'expired' || statusLower === 'cancelled') {
                  return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-400 opacity-70">
                      <ShieldAlert className="w-4 h-4 text-rose-550" /> Kedaluwarsa
                    </span>
                  );
                } else {
                  return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-bold text-amber-400">
                      <ShieldAlert className="w-4 h-4 text-amber-500" /> Pending
                    </span>
                  );
                }
              })()}
            </div>

            <div className="bg-slate-955 p-4 rounded-xl border border-slate-850 space-y-3 bg-slate-950">
              <div className="grid grid-cols-2 gap-4 text-xs font-mono text-slate-400">
                <div>
                  <span className="text-slate-500 block text-[9.5px] uppercase font-sans font-bold">Sekolah / Tenant</span>
                  <span className="text-white text-sm font-semibold font-sans mt-0.5 block">{selectedInvoice.school_name}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9.5px] uppercase font-sans font-bold">Metode Pembayaran</span>
                  <span className="text-slate-200 mt-0.5 block font-sans font-medium">{selectedInvoice.payment_method || 'Virtual Account / Transfer'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9.5px] uppercase font-sans font-bold">Produk / Paket</span>
                  <span className="text-indigo-400 mt-0.5 block font-semibold">{selectedInvoice.plan_title} ({selectedInvoice.product_id?.toUpperCase()})</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9.5px] uppercase font-sans font-bold">Total Pembayaran</span>
                  <span className="text-emerald-400 text-sm font-bold block mt-0.5">{formatCurrency(selectedInvoice.amount)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9.5px] uppercase font-sans font-bold">Tanggal Tagihan</span>
                  <span className="text-slate-300 mt-0.5 block">{new Date(selectedInvoice.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </div>
                {selectedInvoice.paid_at && (
                  <div>
                    <span className="text-slate-500 block text-[9.5px] uppercase font-sans font-bold">Tanggal Pembayaran</span>
                    <span className="text-slate-300 mt-0.5 block">{new Date(selectedInvoice.paid_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Instruction or Proof Section */}
            {selectedInvoice.status !== 'paid' && selectedInvoice.status !== 'PAID' ? (
              <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-3 text-xs">
                <span className="text-white font-bold block flex items-center gap-1.5 text-indigo-400">
                  <Info className="w-4 h-4" /> Petunjuk Pembayaran
                </span>
                
                {(() => {
                  let payInfo: any = null;
                  if (selectedInvoice.payment_instructions) {
                    try {
                      payInfo = typeof selectedInvoice.payment_instructions === 'string'
                        ? JSON.parse(selectedInvoice.payment_instructions)
                        : selectedInvoice.payment_instructions;
                    } catch (e) {
                      console.warn('Failed to parse payment instructions JSON', e);
                    }
                  }

                  const isManual = selectedInvoice.payment_method?.toLowerCase() === 'manual';

                  if (isManual) {
                    return (
                      <div className="space-y-3 text-left">
                        <p className="text-slate-400 leading-relaxed font-sans">
                          Silakan lakukan transfer manual sebesar <strong className="text-white font-mono">{formatCurrency(selectedInvoice.amount)}</strong> ke rekening pengelola berikut:
                        </p>
                        {payInfo ? (
                          <div className="p-3 bg-slate-950 rounded-lg border border-slate-850 space-y-1 font-mono text-[11.5px] text-slate-300">
                            {payInfo.bank_name && <div>Bank: <strong className="text-white">{payInfo.bank_name}</strong></div>}
                            {payInfo.account_number && (
                              <div className="flex justify-between items-center">
                                <span>No. Rekening: <strong className="text-emerald-400 font-bold select-all">{payInfo.account_number}</strong></span>
                              </div>
                            )}
                            {payInfo.account_holder && <div>Atas Nama: <strong className="text-white">{payInfo.account_holder}</strong></div>}
                          </div>
                        ) : (
                          <div className="p-3 bg-slate-950 rounded-lg border border-slate-850 text-slate-500 italic">
                            Detail rekening transfer tidak terlampir. Silakan hubungi admin.
                          </div>
                        )}
                        <p className="text-slate-500 text-[10.5px]">
                          Setelah transfer, kirimkan bukti pembayaran kepada operator/admin agar dapat disetujui secara manual.
                        </p>
                      </div>
                    );
                  }

                  if (payInfo) {
                    return (
                      <div className="space-y-3 text-left">
                        {payInfo.checkout_url && (
                          <div className="p-3 bg-indigo-950/40 rounded-lg border border-indigo-500/30 space-y-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 block">
                              Link Pembayaran Payment Gateway (Tripay)
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={payInfo.checkout_url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                              >
                                Buka Halaman Pembayaran
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(payInfo.checkout_url);
                                  alert('Link pembayaran berhasil disalin!');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Salin Link Bayar
                              </button>
                            </div>
                          </div>
                        )}

                        {payInfo.qr_url ? (
                          <div className="text-center py-2 bg-slate-950 rounded-lg border border-slate-850">
                            <span className="text-[10px] text-slate-500 block mb-1">SCAN QR CODE</span>
                            <img src={payInfo.qr_url} alt="QR Code" className="max-w-[150px] mx-auto rounded border border-white p-1 bg-white" />
                          </div>
                        ) : payInfo.pay_code ? (
                          <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-850 text-center font-mono">
                            <span className="text-[9.5px] text-slate-500 block font-sans">KODE BAYAR / VIRTUAL ACCOUNT</span>
                            <span className="text-emerald-400 text-lg font-bold select-all tracking-wide mt-0.5 block">{payInfo.pay_code}</span>
                          </div>
                        ) : null}

                        {payInfo.instructions && payInfo.instructions.length > 0 && (
                          <div className="max-h-[150px] overflow-y-auto border border-slate-850 p-2.5 rounded-lg bg-slate-950 font-sans text-slate-450 leading-relaxed space-y-2">
                            {payInfo.instructions.map((inst: any, idx: number) => (
                              <div key={idx}>
                                <strong className="text-indigo-400 block mb-0.5">{idx + 1}. {inst.title}</strong>
                                <ol className="list-decimal pl-4 text-slate-400 space-y-0.5">
                                  {inst.steps.map((step: string, sIdx: number) => (
                                    <li key={sIdx} dangerouslySetInnerHTML={{ __html: step }}></li>
                                  ))}
                                </ol>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <p className="text-slate-400 leading-relaxed font-sans">
                      Lakukan pembayaran sesuai instruksi metode {selectedInvoice.payment_method || 'Gateway'}. Klik tombol di bawah untuk melunasi secara manual.
                    </p>
                  );
                })()}
              </div>
            ) : (
              selectedInvoice.payment_proof && (
                <div className="space-y-2">
                  <span className="text-slate-505 text-[10px] uppercase font-bold tracking-wide block">Bukti Pembayaran</span>
                  <a 
                    href={selectedInvoice.payment_proof} 
                    target="_blank" 
                    rel="noreferrer"
                    className="px-4 py-2.5 bg-indigo-650/15 border border-indigo-500/25 hover:bg-indigo-650/30 text-indigo-300 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>Buka Bukti Transfer Pembayaran</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )
            )}

            <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const invNo = selectedInvoice.invoice_number;
                  const prodId = String(selectedInvoice.product_id || (selectedInvoice as any).productId || '').toLowerCase();
                  const isEduHosta = prodId === 'web-sekolah' || String(invNo).startsWith('INV-EDH-');
                  const isCustomManual = prodId === 'custom' || String(invNo).startsWith('INV-MAN-');
                  const baseUrl = isEduHosta ? 'https://eduhosta.id' : isCustomManual ? 'https://barayateknologi.id' : 'https://api.absenta.id';
                  const payLink = `${baseUrl}/pay/${encodeURIComponent(invNo)}`;
                  navigator.clipboard?.writeText(payLink);
                  alert(`Link pembayaran disalin:\n${payLink}`);
                }}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>🔗 Salin Link Bayar Saja</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const invNo = selectedInvoice.invoice_number;
                  const school = (selectedInvoice.school_name || 'Bapak/Ibu Bendahara').split('|')[0].trim();
                  const amt = `Rp ${Number(selectedInvoice.amount || 0).toLocaleString('id-ID')}`;
                  const prodId = String(selectedInvoice.product_id || (selectedInvoice as any).productId || '').toLowerCase();
                  const isEduHosta = prodId === 'web-sekolah' || String(invNo).startsWith('INV-EDH-');
                  const isCustomManual = prodId === 'custom' || String(invNo).startsWith('INV-MAN-');
                  const baseUrl = isEduHosta ? 'https://eduhosta.id' : isCustomManual ? 'https://barayateknologi.id' : 'https://api.absenta.id';
                  const brandTitle = isEduHosta ? 'EDUHOSTA — Managed School Web Hosting' : 'Baraya Teknologi';
                  const payLink = `${baseUrl}/pay/${encodeURIComponent(invNo)}`;
                  const pdfLink = `${baseUrl}/api/license/print-invoice/${encodeURIComponent(invNo)}`;
                  const msg =
                    `Halo Bapak/Ibu *${school}*,\n\n` +
                    `Berikut tagihan resmi layanan *${selectedInvoice.plan_title || 'Web Hosting Sekolah'}* dari *${brandTitle}*:\n` +
                    `• No. Invoice: *${invNo}*\n` +
                    `• Total Tagihan: *${amt}*\n` +
                    `• Status: *${selectedInvoice.status === 'paid' ? 'LUNAS' : 'BELUM BAYAR'}*\n\n` +
                    `💳 *Bayar Online (Virtual Account BRI/BNI/Mandiri/BCA & QRIS — Tanpa Login):*\n${payLink}\n\n` +
                    `📄 *Unduh PDF Invoice SPJ:*\n${pdfLink}\n\n` +
                    `_Pembayaran diproses otomatis melalui Payment Gateway TriPay (PT Trijaya Digital Grup). Jika nomor VA sebelumnya kedaluwarsa, silakan klik link bayar di atas untuk menerbitkan nomor VA baru._`;
                  navigator.clipboard?.writeText(msg);
                  alert('Teks pesan WA tagihan & link bayar berhasil disalin! Siap paste ke WhatsApp.');
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>📋 Salin Pesan WA + Link Bayar</span>
              </button>
              <a
                href={`/api/license/print-invoice/${selectedInvoice.invoice_number}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / PDF</span>
              </a>
              {selectedInvoice.status !== 'paid' && selectedInvoice.status !== 'PAID' && (() => {
                const isExpired = selectedInvoice.status.toLowerCase() === 'expired' || selectedInvoice.status.toLowerCase() === 'cancelled';
                return (
                  <button
                    onClick={() => {
                      handleApprovePayment(selectedInvoice.id);
                      setSelectedInvoice(null);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold shadow-lg transition ${
                      isExpired 
                        ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20' 
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                    }`}
                  >
                    {isExpired ? 'Setujui & Aktifkan Ulang (Paksa)' : 'Setujui & Lunasi Sekarang'}
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="px-4 py-2 bg-slate-800 border border-slate-700 hover:bg-slate-750 text-slate-300 rounded-xl text-xs font-semibold transition"
              >
                Tutup
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL EDIT INVOICE */}
      {editingInvoice && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 text-left">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setEditingInvoice(null)}
              className="absolute top-4 right-4 p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-white rounded-lg transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h3 className="text-white text-lg font-bold">Edit Invoice — {editingInvoice.invoice_number}</h3>
              <p className="text-slate-400 text-xs">
                {editingInvoice.status.toLowerCase() === 'paid'
                  ? 'Invoice sudah lunas — hanya nama klien, tanggal, dan catatan yang dapat diperbarui.'
                  : 'Ubah rincian klien, item produk/jasa, nominal, tanggal, atau metode pembayaran.'}
              </p>
            </div>

            <form onSubmit={handleSaveEditInvoice} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Nama Klien / Lembaga / Event *</label>
                <input
                  type="text"
                  required
                  value={editSchoolName}
                  onChange={(e) => setEditSchoolName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-amber-500 outline-none"
                />
              </div>

              {editingInvoice.status.toLowerCase() !== 'paid' && (
                editIsCustom ? (
                  <div className="space-y-3 p-3.5 rounded-xl bg-slate-950/70 border border-amber-500/25">
                    <div className="flex items-center justify-between">
                      <span className="text-amber-300 font-bold text-xs">Daftar Item Produk / Jasa</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditCustomItems((prev) => [
                            ...prev,
                            { name: '', description: '', duration: 'Sekali Bayar', capacity: '-', qty: 1, unit: 'Paket', unitPrice: 0 },
                          ])
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300 font-bold flex items-center gap-1 transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Tambah Item
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {editCustomItems.map((item, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-400">Item #{idx + 1}</span>
                            {editCustomItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setEditCustomItems((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-rose-400 hover:text-rose-300 flex items-center gap-1 text-[11px]"
                              >
                                <Trash2 className="w-3 h-3" /> Hapus
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              value={item.name}
                              onChange={(e) =>
                                setEditCustomItems((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                              }
                              placeholder="Nama Produk / Jasa *"
                              className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-amber-500 outline-none"
                            />
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) =>
                                setEditCustomItems((prev) => prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))
                              }
                              placeholder="Deskripsi singkat"
                              className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-amber-500 outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <input
                              type="text"
                              value={item.duration}
                              onChange={(e) =>
                                setEditCustomItems((prev) => prev.map((r, i) => (i === idx ? { ...r, duration: e.target.value } : r)))
                              }
                              placeholder="Durasi"
                              className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-amber-500 outline-none"
                            />
                            <input
                              type="text"
                              value={item.capacity}
                              onChange={(e) =>
                                setEditCustomItems((prev) => prev.map((r, i) => (i === idx ? { ...r, capacity: e.target.value } : r)))
                              }
                              placeholder="Spesifikasi"
                              className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-amber-500 outline-none"
                            />
                            <input
                              type="number"
                              min={1}
                              value={item.qty}
                              onChange={(e) =>
                                setEditCustomItems((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, qty: Math.max(1, Number(e.target.value) || 1) } : r))
                                )
                              }
                              placeholder="Qty"
                              className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono focus:border-amber-500 outline-none"
                            />
                            <input
                              type="text"
                              value={item.unit}
                              onChange={(e) =>
                                setEditCustomItems((prev) => prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r)))
                              }
                              placeholder="Satuan"
                              className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-amber-500 outline-none"
                            />
                            <input
                              type="number"
                              min={0}
                              required
                              value={item.unitPrice}
                              onChange={(e) =>
                                setEditCustomItems((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, unitPrice: Math.max(0, Number(e.target.value) || 0) } : r))
                                )
                              }
                              placeholder="Harga (Rp)"
                              className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-amber-300 font-mono font-bold focus:border-amber-500 outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                      <span className="text-slate-400 font-semibold">Total Tagihan Baru:</span>
                      <span className="text-base font-black text-amber-400 font-mono">
                        Rp {editCustomGrandTotal.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Nama Paket / Produk</label>
                      <input
                        type="text"
                        required
                        value={editPlanTitle}
                        onChange={(e) => setEditPlanTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-amber-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Nominal Tagihan (Rp)</label>
                      <input
                        type="number"
                        min={1000}
                        required
                        value={editAmount}
                        onChange={(e) => setEditAmount(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono focus:border-amber-500 outline-none"
                      />
                    </div>
                  </div>
                )
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Tanggal Invoice</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Waktu / Jam (WIB)</label>
                  <input
                    type="time"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Catatan / Keterangan (Opsional)</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-amber-500 outline-none"
                />
              </div>

              {editingInvoice.status.toLowerCase() !== 'paid' && (
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Metode Pembayaran</label>
                  <select
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-amber-500 outline-none"
                  >
                    <option value="flexible">🔗 Link Pembayaran Fleksibel (Klien Pilih Sendiri VA / QRIS)</option>
                    <option value="manual">Manual / Tunai / Transfer Langsung (manual)</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingInvoice(null)}
                  className="px-4 py-2 bg-slate-800 border border-slate-700 hover:bg-slate-750 text-slate-300 rounded-xl font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-xl font-bold shadow-lg transition cursor-pointer"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL BUAT INVOICE MANUAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 text-left">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="absolute top-4 right-4 p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-white rounded-lg transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h3 className="text-white text-lg font-bold">Buat Invoice Manual</h3>
              <p className="text-slate-400 text-xs">Terbitkan tagihan resmi &amp; PDF invoice (TTE) untuk produk katalog maupun produk/jasa manual bebas.</p>
            </div>

            {/* Mode Switcher: Katalog vs Produk Manual */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setInvoiceMode('catalog')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition ${
                  invoiceMode === 'catalog'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Produk Katalog (Lisensi / VPS)
              </button>
              <button
                type="button"
                onClick={() => {
                  setInvoiceMode('custom');
                  setNewPaymentMethod('flexible');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition ${
                  invoiceMode === 'custom'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Produk Manual / Custom (Bebas)
              </button>
            </div>

            <form onSubmit={handleCreateManualInvoice} className="space-y-3.5 text-xs">
              {invoiceMode === 'catalog' && (
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Target Lisensi Utama Tenant (Opsional — Injek ke Tenant)
                </label>
                <select
                  value={newLicenseId}
                  onChange={(e) => {
                    const lid = e.target.value;
                    setNewLicenseId(lid);
                    const found = tenants.find((t) => t.id === lid);
                    if (found) {
                      const baseName = String(found.schoolName || found.name || '').split('|')[0].trim();
                      const slug = found.requestedSlug || found.domain_or_slug || '';
                      setNewSchoolName(slug ? `${baseName} | ${slug}` : baseName);
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                >
                  <option value="">-- Buat Lisensi Mandiri Baru (Non-Tenant / VPS Terpisah) --</option>
                  {(() => {
                    const isDevLicense = (t: any) => {
                      const slug = String(t.requestedSlug || t.domain_or_slug || '').trim().toLowerCase();
                      const dom = String(t.custom_domain || '').trim().toLowerCase();
                      const host = String(t.hostname || '').trim().toLowerCase();
                      const name = String(t.schoolName || t.name || '').trim().toLowerCase();
                      return (
                        slug === 'dev' ||
                        slug.startsWith('dev.') ||
                        slug.startsWith('dev-') ||
                        dom.startsWith('dev.') ||
                        host.startsWith('dev.') ||
                        host.includes('server-dev') ||
                        name.includes('portal dev') ||
                        name.includes('server dev')
                      );
                    };

                    const visibleTenants = tenants.filter((t) => {
                      const st = String(t.status || t.license_details?.status || '').toLowerCase();
                      return !isDevLicense(t) && st !== 'merged';
                    });
                    const cakolaList = visibleTenants.filter((t) => (t.productId || 'cakola') === 'cakola');
                    const parents = cakolaList.filter((t) => !t.hostLicenseKey);
                    const rawChildrenByHost = new Map<string, any[]>();

                    for (const t of cakolaList) {
                      if (!t.hostLicenseKey) continue;
                      const list = rawChildrenByHost.get(t.hostLicenseKey) || [];
                      list.push(t);
                      rawChildrenByHost.set(t.hostLicenseKey, list);
                    }

                    // Deduplikasi child per (hostLicenseKey + slug): pilih 1 lisensi utama terbaik per tenant
                    const scoreLicense = (t: any) => {
                      const st = String(t.status || t.license_details?.status || '').toLowerCase();
                      const isAct = st === 'active' ? 1000 : 0;
                      const modsCount = Array.isArray(t.modules) ? t.modules.length * 50 : 0;
                      const notTrial = t.is_trial === false ? 20 : 0;
                      return isAct + modsCount + notTrial;
                    };

                    const childrenByHost = new Map<string, any[]>();
                    const orphanTenants: any[] = [];

                    for (const [hostKey, list] of rawChildrenByHost.entries()) {
                      const bySlug = new Map<string, any>();
                      for (const item of list) {
                        const slugKey = String(
                          item.requestedSlug || item.domain_or_slug || item.custom_domain || item.id
                        ).trim().toLowerCase();
                        const prev = bySlug.get(slugKey);
                        if (!prev || scoreLicense(item) > scoreLicense(prev)) {
                          bySlug.set(slugKey, item);
                        }
                      }
                      childrenByHost.set(hostKey, Array.from(bySlug.values()));
                    }

                    const parentKeys = new Set(parents.map((p) => p.licenseKey || p.license_key).filter(Boolean));
                    for (const [hostKey, list] of childrenByHost.entries()) {
                      if (!parentKeys.has(hostKey)) {
                        orphanTenants.push(...list);
                      }
                    }

                    const otherProducts = visibleTenants.filter(
                      (t) => (t.productId || 'cakola') !== 'cakola' && t.productId !== 'undangan-digital'
                    );

                    const formatDomain = (t: any) => {
                      const slug = t.requestedSlug || t.domain_or_slug || '';
                      return t.custom_domain || (slug ? `${slug}.absenta.id` : '') || t.hostname || '';
                    };

                    const formatStatus = (t: any) => {
                      const st = String(t.status || t.license_details?.status || '').toLowerCase();
                      return st === 'active' ? 'AKTIF' : st ? st.toUpperCase() : 'PENDING';
                    };

                    return (
                      <>
                        {parents.map((parent) => {
                          const pKey = parent.licenseKey || parent.license_key || '';
                          const pDomain = formatDomain(parent);
                          const pName = String(parent.schoolName || parent.name || 'Server').split('|')[0].trim();
                          const kids = childrenByHost.get(pKey) || [];
                          return (
                            <optgroup
                              key={parent.id}
                              label={`🖥️ SERVER: ${pDomain ? `${pDomain} — ` : ''}${pName} (${pKey}) [${kids.length} Tenant]`}
                            >
                              <option value={parent.id}>
                                ★ [SERVER UTAMA | {formatStatus(parent)}] {pDomain ? `${pDomain} — ` : ''}{pName} ({pKey})
                              </option>
                              {kids.map((child) => {
                                const cKey = child.licenseKey || child.license_key || '';
                                const cDomain = formatDomain(child);
                                const cName = String(child.schoolName || child.name || 'Tenant').split('|')[0].trim();
                                return (
                                  <option key={child.id} value={child.id}>
                                    &nbsp;&nbsp;↳ [TENANT | {formatStatus(child)}] {cDomain ? `${cDomain} — ` : ''}{cName} ({cKey})
                                  </option>
                                );
                              })}
                            </optgroup>
                          );
                        })}

                        {orphanTenants.length > 0 && (
                          <optgroup label="🏫 Tenant Cakola (Tanpa Host Terdaftar)">
                            {orphanTenants.map((t) => {
                              const k = t.licenseKey || t.license_key || '';
                              const dom = formatDomain(t);
                              const nm = String(t.schoolName || t.name || 'Tenant').split('|')[0].trim();
                              return (
                                <option key={t.id} value={t.id}>
                                  [TENANT | {formatStatus(t)}] {dom ? `${dom} — ` : ''}{nm} ({k})
                                </option>
                              );
                            })}
                          </optgroup>
                        )}

                        {otherProducts.length > 0 && (
                          <optgroup label="📦 Produk Lain (VPS / Tunnel / Lainnya)">
                            {otherProducts.map((t) => {
                              const k = t.licenseKey || t.license_key || '';
                              const dom = formatDomain(t);
                              const nm = String(t.schoolName || t.name || 'Klien').split('|')[0].trim();
                              return (
                                <option key={t.id} value={t.id}>
                                  [{String(t.productId || 'LAIN').toUpperCase()} | {formatStatus(t)}] {dom ? `${dom} — ` : ''}{nm} ({k})
                                </option>
                              );
                            })}
                          </optgroup>
                        )}
                      </>
                    );
                  })()}
                </select>
                {newLicenseId && (
                  <p className="mt-1 text-[11px] text-emerald-400">
                    Invoice &amp; langganan (jika ditandai Lunas) akan langsung di-injek ke lisensi tenant ini dan otomatis terbaca saat Sync Lisensi di Absenta.
                  </p>
                )}
              </div>
              )}

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Nama Klien / Lembaga / Event *</label>
                <input
                  type="text"
                  required
                  value={newSchoolName}
                  onChange={(e) => setNewSchoolName(e.target.value)}
                  placeholder="Contoh: SMKN 1 Plered / LKBB White Tiger 2026"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                />
              </div>

              {invoiceMode === 'custom' ? (
                <div className="space-y-3 p-3.5 rounded-xl bg-slate-950/70 border border-emerald-500/25">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-emerald-300 font-bold text-xs">Daftar Item Produk / Jasa Manual</span>
                      <p className="text-[11px] text-slate-400">Bebas tambah 1 atau beberapa baris item — langsung tampil rapi di PDF Invoice.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomItems((prev) => [
                          ...prev,
                          { name: '', description: '', duration: 'Sekali Bayar', capacity: '-', qty: 1, unit: 'Paket', unitPrice: 0 },
                        ])
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 font-bold flex items-center gap-1 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Item
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {customItems.map((item, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-400">Item #{idx + 1}</span>
                          {customItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setCustomItems((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-rose-400 hover:text-rose-300 flex items-center gap-1 text-[11px]"
                            >
                              <Trash2 className="w-3 h-3" /> Hapus
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={item.name}
                            onChange={(e) =>
                              setCustomItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                              )
                            }
                            placeholder="Nama Produk / Jasa * (mis. Sewa WiFi Event)"
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 outline-none"
                          />
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) =>
                              setCustomItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                              )
                            }
                            placeholder="Deskripsi singkat (opsional)"
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          <input
                            type="text"
                            value={item.duration}
                            onChange={(e) =>
                              setCustomItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, duration: e.target.value } : row))
                              )
                            }
                            placeholder="Durasi (mis. 1 Hari)"
                            className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 outline-none"
                          />
                          <input
                            type="text"
                            value={item.capacity}
                            onChange={(e) =>
                              setCustomItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, capacity: e.target.value } : row))
                              )
                            }
                            placeholder="Kapasitas / Spek"
                            className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 outline-none"
                          />
                          <input
                            type="number"
                            min={1}
                            value={item.qty}
                            onChange={(e) =>
                              setCustomItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, qty: Math.max(1, Number(e.target.value) || 1) } : row))
                              )
                            }
                            placeholder="Qty"
                            className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono focus:border-emerald-500 outline-none"
                          />
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) =>
                              setCustomItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, unit: e.target.value } : row))
                              )
                            }
                            placeholder="Satuan (Paket/Unit)"
                            className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 outline-none"
                          />
                          <input
                            type="number"
                            min={0}
                            required
                            value={item.unitPrice}
                            onChange={(e) =>
                              setCustomItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, unitPrice: Math.max(0, Number(e.target.value) || 0) } : row))
                              )
                            }
                            placeholder="Harga Satuan (Rp)"
                            className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-emerald-300 font-mono font-bold focus:border-emerald-500 outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                    <span className="text-slate-400 font-semibold">Subtotal Tagihan:</span>
                    <span className="text-base font-black text-emerald-400 font-mono">
                      Rp {customGrandTotal.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              ) : (
              <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Lini Produk *</label>
                  <select
                    value={newProductId}
                    onChange={(e) => {
                      const prodId = e.target.value;
                      setNewProductId(prodId);
                      const matching = plans.filter((p) => matchesModalProduct(p, prodId));
                      const first = matching[0];
                      setNewPlanId(first?.id || '');
                      if (first) {
                        const targetCycle = resolvePreferredCycle(first, newBillingCycle);
                        setNewBillingCycle(targetCycle);
                        applyPlanAmount(first, targetCycle);
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Siklus Tagihan</label>
                  <select
                    value={newBillingCycle}
                    onChange={(e) => {
                      const cyc = e.target.value as 'MONTHLY' | 'YEARLY' | 'ONETIME';
                      setNewBillingCycle(cyc);
                      const curPlan = filteredModalPlans.find((p) => p.id === newPlanId);
                      if (curPlan) applyPlanAmount(curPlan, cyc);
                    }}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                  >
                    <option value="MONTHLY">Bulanan (30 Hari)</option>
                    <option value="YEARLY">Tahunan (365 Hari)</option>
                    <option value="ONETIME">Sekali Bayar / Setup</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Pilih Paket</label>
                <select
                  value={newPlanId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setNewPlanId(pid);
                    const pObj = filteredModalPlans.find((p) => p.id === pid);
                    if (pObj) {
                      const targetCycle = resolvePreferredCycle(pObj, newBillingCycle);
                      setNewBillingCycle(targetCycle);
                      applyPlanAmount(pObj, targetCycle);
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                >
                  {filteredModalPlans.length === 0 ? (
                    <option value="">-- Paket Kustom --</option>
                  ) : (
                    filteredModalPlans.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Nominal Tagihan (Rp) *</label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={newAmount}
                    onChange={(e) => setNewAmount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">No. WhatsApp Klien (Opsional)</label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0812..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
              </>
              )}

              {invoiceMode === 'custom' && (
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">No. WhatsApp Klien (Opsional)</label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0812..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-emerald-500 outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Tanggal Invoice</label>
                  <input
                    type="date"
                    value={newInvoiceDate}
                    onChange={(e) => setNewInvoiceDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Waktu / Jam (WIB)</label>
                  <input
                    type="time"
                    value={newInvoiceTime}
                    onChange={(e) => setNewInvoiceTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Catatan / Keterangan (Opsional)</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Misal: Upgrade Dedicated Compute CBT"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Metode Pembayaran {gatewayMode ? <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 ml-1">Gateway Produk: {gatewayMode}</span> : null}
                </label>
                <select
                  value={newPaymentMethod}
                  onChange={(e) => setNewPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                >
                  <option value="flexible">🔗 Link Pembayaran Fleksibel (Klien Pilih Sendiri VA / QRIS)</option>
                  <option value="manual">Manual / Tunai / Transfer Langsung (manual)</option>
                  {paymentChannels
                    .filter((ch) => String(ch.code || '').toLowerCase() !== 'manual')
                    .map((ch) => (
                      <option key={ch.code} value={ch.code}>
                        [{ch.group || 'Gateway'}] {ch.name} ({ch.code})
                      </option>
                    ))}
                </select>
                {!newMarkAsPaid && newPaymentMethod.toLowerCase() === 'flexible' ? (
                  <p className="mt-1 text-[11px] text-emerald-400">
                    Invoice langsung diterbitkan berupa Link Pembayaran. Klien bebas memilih sendiri bank VA (BRI/BNI/BCA/Mandiri/BSI/Permata) atau QRIS saat membuka link — tidak cepat kedaluwarsa.
                  </p>
                ) : !newMarkAsPaid && newPaymentMethod.toLowerCase() !== 'manual' ? (
                  <p className="mt-1 text-[11px] text-amber-300">
                    Transaksi VA/QRIS akan langsung dibuat di Tripay ({gatewayMode || 'Gateway Aktif'}), menghasilkan Link Pembayaran &amp; VA/QR, dan otomatis lunas via webhook saat dibayar.
                  </p>
                ) : paymentChannels.length > 0 ? (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Pilih channel VA/QRIS pada dropdown di atas agar invoice langsung terintegrasi dengan Payment Gateway Tripay.
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Channel Payment Gateway Tripay untuk lini produk ini belum tersedia/belum dikonfigurasi.
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-slate-300">
                <input
                  type="checkbox"
                  checked={newMarkAsPaid}
                  onChange={(e) => setNewMarkAsPaid(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-emerald-500"
                />
                <span>Langsung tandai lunas (<strong className="text-emerald-400">PAID</strong>)</span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 bg-slate-800 border border-slate-700 hover:bg-slate-750 text-slate-300 rounded-xl font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/20 transition cursor-pointer"
                >
                  {creating ? 'Menerbitkan...' : 'Terbitkan Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

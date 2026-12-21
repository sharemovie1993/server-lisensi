const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const { seedHardware } = require('../scripts/seed_hardware_plans');
const { seedSettings } = require('../scripts/seed-settings');
const { seedSkkni } = require('../scripts/seed_skkni');

const products = [
  {
    "id": "cakola",
    "name": "Platform Cakola",
    "prefix": "ABS"
  },
  {
    "id": "absenta",
    "name": "Platform Absenta",
    "prefix": "ABST"
  },
  {
    "id": "easy-tunnel",
    "name": "Easy Tunnel",
    "prefix": "ET"
  },
  {
    "id": "gform-orkestrator",
    "name": "GForm Orkestrator",
    "prefix": "GF"
  },
  {
    "id": "project-yatim",
    "name": "Project Yatim",
    "prefix": "YT"
  },
  {
    "id": "privateer",
    "name": "Privateer Sessions",
    "prefix": "PVT"
  },
  {
    "id": "vpn-tunnel",
    "name": "VPN Tunnel",
    "prefix": "VPN"
  },
  {
    "id": "rekber",
    "name": "Rekening Bersama & Multi-Tenant Payment Gateway",
    "prefix": "RKB"
  },
  {
    "id": "undangan-digital",
    "name": "Undangan Digital Multi-Event & Print Kit",
    "prefix": "UND"
  },
  {
    "id": "hardware",
    "name": "Hardware & Perangkat Pendukung",
    "prefix": "HW"
  },
  {
    "id": "hotspot",
    "name": "Hotspot WiFi Billing",
    "prefix": "HSP"
  },
  {
    "id": "vps-server",
    "name": "Layanan VPS Server",
    "prefix": "VPSV"
  },
  {
    "id": "web-sekolah",
    "name": "Web Sekolah Terintegrasi (Hosting + Domain)",
    "prefix": "WEBS"
  }
];


const plans = [
  {
    "id": "UND-BASIC",
    "productId": "undangan-digital",
    "name": "Paket Hemat (Khitan & Ultah)",
    "type": "SOFTWARE_ONETIME",
    "priceMonthly": 49000,
    "priceYearly": 49000,
    "priceOnetime": 49000,
    "deviceLimit": 1,
    "billingPeriod": "onetime",
    "isActive": true,
    "featuresJson": [
      "1 Acara Aktif",
      "Pilihan Tema Standar",
      "Buku Tamu & RSVP",
      "Amplop Digital",
      "Masa Aktif 3 Bulan"
    ]
  },
  {
    "id": "UND-GOLD",
    "productId": "undangan-digital",
    "name": "Paket Wedding Gold (All Features)",
    "type": "SOFTWARE_ONETIME",
    "priceMonthly": 99000,
    "priceYearly": 99000,
    "priceOnetime": 99000,
    "deviceLimit": 1,
    "billingPeriod": "onetime",
    "isActive": true,
    "featuresJson": [
      "Semua Fitur Wedding Lengkap",
      "Semua Tema Luxury (Gold, Sage, Navy)",
      "Buku Tamu & RSVP Realtime",
      "Amplop Digital + QRIS",
      "Piringan Musik Melayang",
      "Tanpa Watermark",
      "Masa Aktif 1 Tahun"
    ]
  },
  {
    "id": "UND-PLATINUM",
    "productId": "undangan-digital",
    "name": "Paket Platinum + Print-Ready Kit",
    "type": "SOFTWARE_ONETIME",
    "priceMonthly": 149000,
    "priceYearly": 149000,
    "priceOnetime": 149000,
    "deviceLimit": 1,
    "billingPeriod": "onetime",
    "isActive": true,
    "featuresJson": [
      "Semua Fitur Paket Gold",
      "Generator Cetak PDF HD (300 DPI A5/4R/Bifold)",
      "Generator Label Stiker Tamu No. 103 & 121",
      "Kartu Souvenir & Voucher Siap Cetak",
      "QR Scanner Check-in Resepsi",
      "Kirim WhatsApp Blast Assistant",
      "Masa Aktif Selamanya"
    ]
  },
  {
    "id": "UND-RESELLER-5",
    "productId": "undangan-digital",
    "name": "Paket Reseller Starter (5 Slot)",
    "type": "SOFTWARE_ONETIME",
    "priceMonthly": 225000,
    "priceYearly": 225000,
    "priceOnetime": 225000,
    "deviceLimit": 5,
    "billingPeriod": "onetime",
    "isActive": true,
    "featuresJson": [
      "Kuota 5 Undangan Aktif",
      "Fitur Platinum Lengkap di Semua Slot",
      "Unduh Print Kit 300 DPI Sepuasnya",
      "White-Label Studio & Bebas Watermark"
    ]
  },
  {
    "id": "UND-RESELLER",
    "productId": "undangan-digital",
    "name": "Paket Reseller / Percetakan (10 Slot)",
    "type": "SOFTWARE_ONETIME",
    "priceMonthly": 450000,
    "priceYearly": 450000,
    "priceOnetime": 450000,
    "deviceLimit": 10,
    "billingPeriod": "onetime",
    "isActive": true,
    "featuresJson": [
      "Kuota 10 Undangan Aktif",
      "Fitur Platinum Lengkap di Semua Slot",
      "Download Print Kit Sepuasnya",
      "Dukungan Custom Domain / Subdomain",
      "Dashboard Manajemen Vendor"
    ]
  },
  {
    "id": "UND-RESELLER-25",
    "productId": "undangan-digital",
    "name": "Paket Reseller Pro (25 Slot)",
    "type": "SOFTWARE_ONETIME",
    "priceMonthly": 875000,
    "priceYearly": 875000,
    "priceOnetime": 875000,
    "deviceLimit": 25,
    "billingPeriod": "onetime",
    "isActive": true,
    "featuresJson": [
      "Kuota 25 Undangan Aktif",
      "Modal Super Hemat: Rp 35.000 / Acara",
      "Fitur Platinum Lengkap di Semua Slot",
      "Unduh Print Kit HD 300 DPI Sepuasnya",
      "Prioritas Render Print Studio"
    ]
  },
  {
    "id": "UND-RESELLER-50",
    "productId": "undangan-digital",
    "name": "Paket Vendor & Percetakan (50 Slot)",
    "type": "SOFTWARE_ONETIME",
    "priceMonthly": 1250000,
    "priceYearly": 1250000,
    "priceOnetime": 1250000,
    "deviceLimit": 50,
    "billingPeriod": "onetime",
    "isActive": true,
    "featuresJson": [
      "Kuota 50 Undangan Aktif",
      "Modal Grosir: Rp 25.000 / Acara",
      "Fitur Platinum Lengkap di Semua Slot",
      "Unduh Print Kit HD Sepuasnya",
      "Akses VIP Reseller & Jalur Support Khusus"
    ]
  },
  {
    "id": "rekber-custom-billing",
    "productId": "rekber",
    "name": "Custom Dynamic Invoicing & Payment Gateway",
    "type": "PHYSICAL_SERVICE",
    "priceMonthly": 0,
    "priceYearly": 0,
    "priceOnetime": 0,
    "deviceLimit": 99999,
    "featuresJson": [
      "Dynamic Custom Invoicing",
      "Virtual Account Bank Integration",
      "QRIS Real-Time Scan",
      "Multi-Tenant Open API & Webhook Forwarder"
    ],
    "billingPeriod": "ONETIME",
    "isActive": true
  },
  {
    "id": "FREE_LICENSE_SERVER_ACTIVATION",
    "productId": "cakola",
    "name": "Free Lisensi - Aktivasi Server",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 9999,
    "featuresJson": [
      "Akses Seluruh Modul (PAKET LENGKAP)",
      "Dukungan Integrasi Server Lokal",
      "Lisensi Server Mandiri (On-Premise)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "CORE"
  },
  {
    "id": "INVENTORY_SEKOLAH_LARGE_BULANAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Large) - Bulanan",
    "priceMonthly": 200000,
    "priceYearly": 1920000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Large) - Tahunan",
    "priceMonthly": 160000,
    "priceYearly": 1920000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Enterprise) - Bulanan",
    "priceMonthly": 350000,
    "priceYearly": 3360000,
    "deviceLimit": 0,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Enterprise) - Tahunan",
    "priceMonthly": 280000,
    "priceYearly": 3360000,
    "deviceLimit": 0,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_MICRO_BULANAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Micro) - Bulanan",
    "priceMonthly": 20000,
    "priceYearly": 192000,
    "deviceLimit": 100,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Micro) - Tahunan",
    "priceMonthly": 16000,
    "priceYearly": 192000,
    "deviceLimit": 100,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_SMALL_BULANAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Small) - Bulanan",
    "priceMonthly": 40000,
    "priceYearly": 384000,
    "deviceLimit": 300,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Small) - Tahunan",
    "priceMonthly": 32000,
    "priceYearly": 384000,
    "deviceLimit": 300,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Medium) - Bulanan",
    "priceMonthly": 75000,
    "priceYearly": 720000,
    "deviceLimit": 600,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Medium) - Tahunan",
    "priceMonthly": 60000,
    "priceYearly": 720000,
    "deviceLimit": 600,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_LARGE_BULANAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Large) - Bulanan",
    "priceMonthly": 150000,
    "priceYearly": 1440000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Large) - Tahunan",
    "priceMonthly": 120000,
    "priceYearly": 1440000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Enterprise) - Bulanan",
    "priceMonthly": 250000,
    "priceYearly": 2400000,
    "deviceLimit": 0,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "HUBUNGAN_INDUSTRI_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Hubungan Industri (Enterprise) - Tahunan",
    "priceMonthly": 200000,
    "priceYearly": 2400000,
    "deviceLimit": 0,
    "featuresJson": [
      "Manajemen Mitra Industri (DU/DI)",
      "Penempatan & Monitoring PKL Siswa",
      "Jurnal PKL Digital (Input di Lokasi)",
      "Absensi PKL Berbasis Geofencing",
      "Laporan Evaluasi Pembimbing Industri"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "HUBIN",
    "serviceCode": "HUBIN"
  },
  {
    "id": "WHATSAPP_SERVICE_MICRO_BULANAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Micro) - Bulanan",
    "priceMonthly": 20000,
    "priceYearly": 192000,
    "deviceLimit": 100,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "WHATSAPP_SERVICE_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Micro) - Tahunan",
    "priceMonthly": 16000,
    "priceYearly": 192000,
    "deviceLimit": 100,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "WHATSAPP_SERVICE_SMALL_BULANAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Small) - Bulanan",
    "priceMonthly": 40000,
    "priceYearly": 384000,
    "deviceLimit": 300,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "WHATSAPP_SERVICE_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Small) - Tahunan",
    "priceMonthly": 32000,
    "priceYearly": 384000,
    "deviceLimit": 300,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "WHATSAPP_SERVICE_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Medium) - Bulanan",
    "priceMonthly": 75000,
    "priceYearly": 720000,
    "deviceLimit": 600,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "ACADEMIC_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Academic Core (Small) - Tahunan",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 300,
    "featuresJson": [],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CORE",
    "serviceCode": "CORE"
  },
  {
    "id": "ACADEMIC_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Academic Core (Medium) - Tahunan",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 600,
    "featuresJson": [],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CORE",
    "serviceCode": "CORE"
  },
  {
    "id": "ACADEMIC_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Academic Core (Large) - Tahunan",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 1200,
    "featuresJson": [],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CORE",
    "serviceCode": "CORE"
  },
  {
    "id": "ACADEMIC_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Academic Core (Enterprise) - Tahunan",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 0,
    "featuresJson": [],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CORE",
    "serviceCode": "CORE"
  },
  {
    "id": "KOPERASI_SEKOLAH_MICRO_BULANAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Micro) - Bulanan",
    "priceMonthly": 300000,
    "priceYearly": 2880000,
    "deviceLimit": 200,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Micro) - Tahunan",
    "priceMonthly": 240000,
    "priceYearly": 2880000,
    "deviceLimit": 200,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_SMALL_BULANAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Small) - Bulanan",
    "priceMonthly": 500000,
    "priceYearly": 4800000,
    "deviceLimit": 500,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Small) - Tahunan",
    "priceMonthly": 400000,
    "priceYearly": 4800000,
    "deviceLimit": 500,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Medium) - Bulanan",
    "priceMonthly": 850000,
    "priceYearly": 8160000,
    "deviceLimit": 1000,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Medium) - Tahunan",
    "priceMonthly": 680000,
    "priceYearly": 8160000,
    "deviceLimit": 1000,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_LARGE_BULANAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Large) - Bulanan",
    "priceMonthly": 1750000,
    "priceYearly": 16800000,
    "deviceLimit": 1500,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Large) - Tahunan",
    "priceMonthly": 1400000,
    "priceYearly": 16800000,
    "deviceLimit": 1500,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Enterprise) - Bulanan",
    "priceMonthly": 2500000,
    "priceYearly": 24000000,
    "deviceLimit": 2500,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "KOPERASI_SEKOLAH_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Koperasi Sekolah (Enterprise) - Tahunan",
    "priceMonthly": 2000000,
    "priceYearly": 24000000,
    "deviceLimit": 2500,
    "featuresJson": [
      "Manajemen Anggota & Tabungan Siswa",
      "Sistem Pinjaman & Angsuran Otomatis",
      "Kasir / POS (Point of Sale) Koperasi",
      "Laporan Keuangan & SHU (Sisa Hasil Usaha)",
      "Manajemen Stok & Inventaris Toko",
      "PPOB (Pulsa, Listrik, Paket Data)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "KOPERASI",
    "serviceCode": "KOPERASI"
  },
  {
    "id": "INVENTORY_SEKOLAH_MICRO_BULANAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Micro) - Bulanan",
    "priceMonthly": 25000,
    "priceYearly": 240000,
    "deviceLimit": 100,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Micro) - Tahunan",
    "priceMonthly": 20000,
    "priceYearly": 240000,
    "deviceLimit": 100,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_SMALL_BULANAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Small) - Bulanan",
    "priceMonthly": 50000,
    "priceYearly": 480000,
    "deviceLimit": 300,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Small) - Tahunan",
    "priceMonthly": 40000,
    "priceYearly": 480000,
    "deviceLimit": 300,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Medium) - Bulanan",
    "priceMonthly": 100000,
    "priceYearly": 960000,
    "deviceLimit": 600,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "INVENTORY_SEKOLAH_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Inventory Sekolah (Medium) - Tahunan",
    "priceMonthly": 80000,
    "priceYearly": 960000,
    "deviceLimit": 600,
    "featuresJson": [
      "Manajemen Inventaris Aset Sekolah",
      "Sistem Peminjaman Ruang & Lab",
      "Monitoring Perbaikan & Maintenance",
      "Audit Aset Berbasis Lokasi (QR Code)",
      "Laporan Penyusutan Nilai Aset"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "SARPRAS",
    "serviceCode": "SARPRAS"
  },
  {
    "id": "WHATSAPP_SERVICE_LARGE_BULANAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Large) - Bulanan",
    "priceMonthly": 150000,
    "priceYearly": 1440000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "ABSENSI_MULTI_SESI_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Enterprise) - Tahunan",
    "priceMonthly": 2000000,
    "priceYearly": 24000000,
    "deviceLimit": 0,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_SMALL_BULANAN",
    "productId": "cakola",
    "name": "Absensi Simple (Small) - Bulanan",
    "priceMonthly": 250000,
    "priceYearly": 2400000,
    "deviceLimit": 300,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Simple (Small) - Tahunan",
    "priceMonthly": 200000,
    "priceYearly": 2400000,
    "deviceLimit": 300,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "Absensi Simple (Medium) - Bulanan",
    "priceMonthly": 450000,
    "priceYearly": 4320000,
    "deviceLimit": 600,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Simple (Medium) - Tahunan",
    "priceMonthly": 360000,
    "priceYearly": 4320000,
    "deviceLimit": 600,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_LARGE_BULANAN",
    "productId": "cakola",
    "name": "Absensi Simple (Large) - Bulanan",
    "priceMonthly": 750000,
    "priceYearly": 7200000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Simple (Large) - Tahunan",
    "priceMonthly": 600000,
    "priceYearly": 7200000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "Absensi Simple (Enterprise) - Bulanan",
    "priceMonthly": 1500000,
    "priceYearly": 14400000,
    "deviceLimit": 0,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_SIMPLE_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Simple (Enterprise) - Tahunan",
    "priceMonthly": 1200000,
    "priceYearly": 14400000,
    "deviceLimit": 0,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_MULTI_SESI_MICRO_BULANAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Micro) - Bulanan",
    "priceMonthly": 200000,
    "priceYearly": 1920000,
    "deviceLimit": 100,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_MULTI_SESI_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Micro) - Tahunan",
    "priceMonthly": 160000,
    "priceYearly": 1920000,
    "deviceLimit": 100,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_MULTI_SESI_SMALL_BULANAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Small) - Bulanan",
    "priceMonthly": 450000,
    "priceYearly": 4320000,
    "deviceLimit": 300,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_MULTI_SESI_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Small) - Tahunan",
    "priceMonthly": 360000,
    "priceYearly": 4320000,
    "deviceLimit": 300,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_MULTI_SESI_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Medium) - Bulanan",
    "priceMonthly": 750000,
    "priceYearly": 7200000,
    "deviceLimit": 600,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_MULTI_SESI_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Medium) - Tahunan",
    "priceMonthly": 600000,
    "priceYearly": 7200000,
    "deviceLimit": 600,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "ABSENSI_MULTI_SESI_LARGE_BULANAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Large) - Bulanan",
    "priceMonthly": 1250000,
    "priceYearly": 12000000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "easy_tunnel_monthly",
    "productId": "easy-tunnel",
    "name": "Easy Tunnel Bulanan",
    "priceMonthly": 50000,
    "priceYearly": 600000,
    "deviceLimit": 1,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "ABSENSI_SIMPLE_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Simple (Micro) - Tahunan",
    "priceMonthly": 80000,
    "priceYearly": 960000,
    "deviceLimit": 100,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "easy_tunnel_semester",
    "productId": "easy-tunnel",
    "name": "Easy Tunnel Semester",
    "priceMonthly": 41666,
    "priceYearly": 250000,
    "deviceLimit": 1,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "easy_tunnel_annual",
    "productId": "easy-tunnel",
    "name": "Easy Tunnel Tahunan",
    "priceMonthly": 40000,
    "priceYearly": 480000,
    "deviceLimit": 1,
    "featuresJson": [],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "monthly",
    "productId": "gform-orkestrator",
    "name": "Bulanan",
    "priceMonthly": 299000,
    "priceYearly": 3588000,
    "deviceLimit": 0,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "semester",
    "productId": "gform-orkestrator",
    "name": "Semesteran",
    "priceMonthly": 116500,
    "priceYearly": 699000,
    "deviceLimit": 0,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "annual",
    "productId": "gform-orkestrator",
    "name": "Tahunan",
    "priceMonthly": 100000,
    "priceYearly": 1199000,
    "deviceLimit": 0,
    "featuresJson": [],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "yatim_basic_lifetime",
    "productId": "project-yatim",
    "name": "Mustahiq Care Basic (Lifetime)",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 100,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "yatim_pro_lifetime",
    "productId": "project-yatim",
    "name": "Mustahiq Care Pro (Lifetime)",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 500,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "yatim_enterprise_lifetime",
    "productId": "project-yatim",
    "name": "Mustahiq Care Enterprise (Lifetime)",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 0,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "vpn_monthly",
    "productId": "vpn-tunnel",
    "name": "VPN Tunneling Bulanan",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 1,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "vpn_semester",
    "productId": "vpn-tunnel",
    "name": "VPN Tunneling Semester",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 1,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "vpn_annual",
    "productId": "vpn-tunnel",
    "name": "VPN Tunneling Tahunan",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 1,
    "featuresJson": [],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": null,
    "serviceCode": null
  },
  {
    "id": "ABSENSI_MULTI_SESI_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Enterprise) - Bulanan",
    "priceMonthly": 2500000,
    "priceYearly": 24000000,
    "deviceLimit": 0,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "WHATSAPP_SERVICE_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Large) - Tahunan",
    "priceMonthly": 120000,
    "priceYearly": 1440000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "ABSENSI_MULTI_SESI_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Absensi Multi Sesi (Large) - Tahunan",
    "priceMonthly": 1000000,
    "priceYearly": 12000000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Absensi Per Mata Pelajaran (KBM)",
      "Jurnal Mengajar Guru Digital",
      "Monitoring KBM Real-time (Siswa Bolos)",
      "Notifikasi WhatsApp Per Jam Pelajaran",
      "Rekap Kehadiran Per Mapel & Guru",
      "Integrasi Jadwal Kurikulum Otomatis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "WHATSAPP_SERVICE_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Enterprise) - Bulanan",
    "priceMonthly": 250000,
    "priceYearly": 2400000,
    "deviceLimit": 0,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "WHATSAPP_SERVICE_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Enterprise) - Tahunan",
    "priceMonthly": 200000,
    "priceYearly": 2400000,
    "deviceLimit": 0,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_MICRO_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Micro) - Bulanan",
    "priceMonthly": 199000,
    "priceYearly": 1910400,
    "deviceLimit": 100,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Micro) - Tahunan",
    "priceMonthly": 159200,
    "priceYearly": 1910400,
    "deviceLimit": 100,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_SMALL_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Small) - Bulanan",
    "priceMonthly": 499000,
    "priceYearly": 4790400,
    "deviceLimit": 300,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Small) - Tahunan",
    "priceMonthly": 399200,
    "priceYearly": 4790400,
    "deviceLimit": 300,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Medium) - Bulanan",
    "priceMonthly": 899000,
    "priceYearly": 8630400,
    "deviceLimit": 600,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Medium) - Tahunan",
    "priceMonthly": 719200,
    "priceYearly": 8630400,
    "deviceLimit": 600,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_LARGE_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Large) - Bulanan",
    "priceMonthly": 1599000,
    "priceYearly": 15350400,
    "deviceLimit": 1200,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Large) - Tahunan",
    "priceMonthly": 1279200,
    "priceYearly": 15350400,
    "deviceLimit": 1200,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Enterprise) - Bulanan",
    "priceMonthly": 2999000,
    "priceYearly": 28790400,
    "deviceLimit": 0,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_SIMPLE_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP SIMPLE (Enterprise) - Tahunan",
    "priceMonthly": 2399200,
    "priceYearly": 28790400,
    "deviceLimit": 0,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-SIMPLE",
      "Akses Seluruh Modul (PAKET LENGKAP SIMPLE)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_MICRO_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Micro) - Bulanan",
    "priceMonthly": 299000,
    "priceYearly": 2870400,
    "deviceLimit": 100,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "ACADEMIC_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Academic Core (Micro) - Tahunan",
    "priceMonthly": 0,
    "priceYearly": 0,
    "deviceLimit": 100,
    "featuresJson": [],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CORE",
    "serviceCode": "CORE"
  },
  {
    "id": "ABSENSI_SIMPLE_MICRO_BULANAN",
    "productId": "cakola",
    "name": "Absensi Simple (Micro) - Bulanan",
    "priceMonthly": 100000,
    "priceYearly": 960000,
    "deviceLimit": 100,
    "featuresJson": [
      "Absensi Harian Face Recognition & GPS",
      "Logbook Kegiatan Harian Pegawai",
      "Pengajuan Izin & Sakit Digital",
      "Notifikasi Kehadiran via WhatsApp",
      "Rekap Laporan Bulanan Excel/PDF"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "ABSENSI"
  },
  {
    "id": "WHATSAPP_SERVICE_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "WhatsApp Service (Medium) - Tahunan",
    "priceMonthly": 60000,
    "priceYearly": 720000,
    "deviceLimit": 600,
    "featuresJson": [
      "Notifikasi Kehadiran Otomatis (Real-time)",
      "Laporan Harian & Bulanan via WhatsApp",
      "Sistem Blast Pengumuman Seluruh Sekolah",
      "Integrasi Notifikasi Koperasi & Sarpras",
      "Dashboard Monitoring Status Pengiriman Pesan",
      "Support Custom API Gateway (Fonnte/WoWA/dll)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WHATSAPP",
    "serviceCode": "WHATSAPP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Micro) - Tahunan",
    "priceMonthly": 239200,
    "priceYearly": 2870400,
    "deviceLimit": 100,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_SMALL_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Small) - Bulanan",
    "priceMonthly": 599000,
    "priceYearly": 5750400,
    "deviceLimit": 300,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Small) - Tahunan",
    "priceMonthly": 479200,
    "priceYearly": 5750400,
    "deviceLimit": 300,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Medium) - Bulanan",
    "priceMonthly": 1099000,
    "priceYearly": 10550400,
    "deviceLimit": 600,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Medium) - Tahunan",
    "priceMonthly": 879200,
    "priceYearly": 10550400,
    "deviceLimit": 600,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_LARGE_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Large) - Bulanan",
    "priceMonthly": 1999000,
    "priceYearly": 19190400,
    "deviceLimit": 1200,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Large) - Tahunan",
    "priceMonthly": 1599200,
    "priceYearly": 19190400,
    "deviceLimit": 1200,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Enterprise) - Bulanan",
    "priceMonthly": 3999000,
    "priceYearly": 38390400,
    "deviceLimit": 0,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "PAKET_LENGKAP_MULTI_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "PAKET LENGKAP MULTI (Enterprise) - Tahunan",
    "priceMonthly": 3199200,
    "priceYearly": 38390400,
    "deviceLimit": 0,
    "featuresJson": [
      "SARPRAS",
      "HUBIN",
      "WHATSAPP",
      "ABSENSI-MULTI_SESI",
      "Akses Seluruh Modul (PAKET LENGKAP MULTI)",
      "Integrasi WhatsApp Notifikasi Otomatis",
      "Prioritas Dukungan Teknis 24/7",
      "Update Fitur Terbaru Secara Otomatis",
      "Backup Data Harian & Keamanan Berlapis"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "PAKET_LENGKAP",
    "serviceCode": "PAKET_LENGKAP"
  },
  {
    "id": "BIMBINGAN_KONSELING_MICRO_BULANAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Micro) - Bulanan",
    "priceMonthly": 25000,
    "priceYearly": 240000,
    "deviceLimit": 100,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Micro) - Tahunan",
    "priceMonthly": 20000,
    "priceYearly": 240000,
    "deviceLimit": 100,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_SMALL_BULANAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Small) - Bulanan",
    "priceMonthly": 50000,
    "priceYearly": 480000,
    "deviceLimit": 300,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Small) - Tahunan",
    "priceMonthly": 40000,
    "priceYearly": 480000,
    "deviceLimit": 300,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Medium) - Bulanan",
    "priceMonthly": 100000,
    "priceYearly": 960000,
    "deviceLimit": 600,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Medium) - Tahunan",
    "priceMonthly": 80000,
    "priceYearly": 960000,
    "deviceLimit": 600,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_LARGE_BULANAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Large) - Bulanan",
    "priceMonthly": 200000,
    "priceYearly": 1920000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Large) - Tahunan",
    "priceMonthly": 160000,
    "priceYearly": 1920000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Enterprise) - Bulanan",
    "priceMonthly": 350000,
    "priceYearly": 3360000,
    "deviceLimit": 0,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  {
    "id": "BIMBINGAN_KONSELING_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Bimbingan Konseling (Enterprise) - Tahunan",
    "priceMonthly": 280000,
    "priceYearly": 3360000,
    "deviceLimit": 0,
    "featuresJson": [
      "Manajemen Kasus Siswa (Pelanggaran & Prestasi)",
      "Konseling Individual & Kelompok Digital",
      "Sistem Pemanggilan Orang Tua & Wali",
      "Home Visit & Rujukan Kasus Siswa",
      "Asesmen & Angket BK Berkala",
      "Early Warning System (EWS) Perkembangan Siswa"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "BPBK",
    "serviceCode": "BPBK"
  },
  // --- SOFTWARE SAAS CLOUD SUBSCRIPTION TIERS ---
  {
    "id": "SW_SAAS_MICRO",
    "productId": "cakola",
    "name": "Absenta SaaS Cloud Micro (300 Siswa)",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 350000,
    "priceYearly": 3500000,
    "deviceLimit": 300,
    "featuresJson": [
      "Layanan SaaS Cloud Managed (Data Center Jakarta / Singapura)",
      "Kapasitas Maksimal: 300 Siswa & Guru",
      "Support WA Gateway Bot & Automatic Daily Backup",
      "Bebas Mati Lampu & Bebas Maintenance Server Mandiri"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "cakola"
  },
  {
    "id": "SW_SAAS_SMALL",
    "productId": "cakola",
    "name": "Absenta SaaS Cloud Small (600 Siswa)",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 580000,
    "priceYearly": 5800000,
    "deviceLimit": 600,
    "featuresJson": [
      "Layanan SaaS Cloud Managed (Data Center Jakarta / Singapura)",
      "Kapasitas Maksimal: 600 Siswa & Guru",
      "Support WA Gateway Bot & Automatic Daily Backup",
      "High-Speed Engine Response (< 100ms)"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "cakola"
  },
  {
    "id": "SW_SAAS_LARGE",
    "productId": "cakola",
    "name": "Absenta SaaS Cloud Large (1.200 Siswa)",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 950000,
    "priceYearly": 9500000,
    "deviceLimit": 1200,
    "featuresJson": [
      "Layanan SaaS Cloud Managed High-Capacity",
      "Kapasitas Maksimal: 1.200 Siswa & Guru",
      "Support Multi-Tap Machine Parallel Sync",
      "Dedicated Database Instance Backup & Recovery"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "cakola"
  },
  {
    "id": "SW_SAAS_ENTERPRISE",
    "productId": "cakola",
    "name": "Absenta SaaS Cloud Enterprise (2.500 Siswa)",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 1850000,
    "priceYearly": 18500000,
    "deviceLimit": 2500,
    "featuresJson": [
      "Layanan SaaS Cloud Dedicated Performance (Biznet GIO / Hetzner)",
      "Kapasitas Maksimal: 2.500 Siswa & Guru",
      "High-Concurrency Peak Surge Engine (Bebas Macet Jam 06.30 WIB)",
      "Priority 24/7 Technical SLA Support"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "cakola"
  },
  {
    "id": "SW_SAAS_ULTRA",
    "productId": "cakola",
    "name": "Absenta SaaS Cloud Ultra / Campus (> 2.500 Siswa)",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 2450000,
    "priceYearly": 24500000,
    "deviceLimit": 5000,
    "featuresJson": [
      "Layanan SaaS Cloud Cluster Enterprise Dedicated",
      "Kapasitas Unlimited (> 2.500 Siswa & Multi-Kampus)",
      "Dedicated Multi-Core VPS Cluster Allocation",
      "Custom Feature Request & Direct On-Call Engineering SLA"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "cakola"
  },
  {
    "id": "SW_ONPREM_ENTERPRISE",
    "productId": "cakola",
    "name": "Lisensi Perpanjangan On-Premise Enterprise (2.500 Siswa)",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 850000,
    "priceYearly": 8500000,
    "deviceLimit": 2500,
    "featuresJson": [
      "Perpanjangan Lisensi Server Lokal On-Premise (1 Tahun)",
      "Dukungan Update Engine Security & Patching 24/7",
      "Akses Easy-Tunnel Remote Access Cloud",
      "Offsite Automatic Encrypted Cloud Backup"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "ABSENSI",
    "serviceCode": "cakola"
  },
  {
    "id": "PVT_SESSION_1",
    "productId": "privateer",
    "name": "1 Sesi Praktik",
    "priceMonthly": 10000,
    "priceYearly": 10000,
    "deviceLimit": 1,
    "featuresJson": [
      "1 Sesi Pertemuan Langsung",
      "Akses Materi Praktik Terstruktur",
      "Berlaku Selamanya"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SESSIONS",
    "serviceCode": "SESSIONS"
  },
  {
    "id": "PVT_SESSION_10",
    "productId": "privateer",
    "name": "Paket 10 Sesi Belajar",
    "priceMonthly": 100000,
    "priceYearly": 100000,
    "deviceLimit": 1,
    "featuresJson": [
      "10 Sesi Pertemuan Langsung",
      "Akses Materi Praktik Terstruktur",
      "Log Evaluasi dari Master Coach",
      "Berlaku Selamanya"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SESSIONS",
    "serviceCode": "SESSIONS"
  },
  {
    "id": "PVT_SESSION_25",
    "productId": "privateer",
    "name": "Paket 25 Sesi Belajar",
    "priceMonthly": 250000,
    "priceYearly": 250000,
    "deviceLimit": 1,
    "featuresJson": [
      "25 Sesi Pertemuan Langsung",
      "Akses Materi Praktik Terstruktur",
      "Log Evaluasi dari Master Coach",
      "Prioritas Penjadwalan Sesi",
      "Berlaku Selamanya"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SESSIONS",
    "serviceCode": "SESSIONS"
  },
  {
    "id": "PVT_SESSION_50",
    "productId": "privateer",
    "name": "Paket 50 Sesi Belajar (Pro)",
    "priceMonthly": 500000,
    "priceYearly": 500000,
    "deviceLimit": 1,
    "featuresJson": [
      "50 Sesi Pertemuan Langsung",
      "Akses Materi Praktik Terstruktur",
      "Log Evaluasi dari Master Coach",
      "Konsultasi Karir & Portofolio",
      "Berlaku Selamanya"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "SESSIONS",
    "serviceCode": "SESSIONS"
  },
  {
    "id": "VPS-STARTER",
    "productId": "vps-server",
    "name": "VPS Small (4 vCPU / 8 GB RAM)",
    "priceMonthly": 1250000,
    "priceYearly": 12500000,
    "deviceLimit": 300,
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "VPS_COMPUTE",
    "serviceCode": "VPS_STARTER",
    "featuresJson": [
      "4 vCPU High-Clock Compute",
      "8 GB ECC RAM",
      "120 GB NVMe SSD Storage",
      "1 IPv4 Dedicated + Auto SSL",
      "Unmetered Bandwidth Fair-Use",
      "Managed Firewall & Monitoring 24/7"
    ]
  },
  {
    "id": "VPS-BISNIS",
    "productId": "vps-server",
    "name": "VPS Medium (8 vCPU / 16 GB RAM)",
    "priceMonthly": 2250000,
    "priceYearly": 22500000,
    "deviceLimit": 600,
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "VPS_COMPUTE",
    "serviceCode": "VPS_BISNIS",
    "featuresJson": [
      "8 vCPU High-Clock Compute",
      "16 GB ECC RAM",
      "240 GB NVMe SSD Storage",
      "1 IPv4 Dedicated + Reverse Proxy Ready",
      "Cocok untuk Web Sekolah / Absenta / API",
      "Backup Snapshot Mingguan"
    ]
  },
  {
    "id": "VPS-PRO",
    "productId": "vps-server",
    "name": "VPS Large (12 vCPU / 24 GB RAM)",
    "priceMonthly": 3500000,
    "priceYearly": 35000000,
    "deviceLimit": 1200,
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "VPS_COMPUTE",
    "serviceCode": "VPS_PRO",
    "featuresJson": [
      "12 vCPU Dedicated Performance",
      "24 GB ECC RAM",
      "320 GB NVMe SSD Storage",
      "1 IPv4 Dedicated + Private LAN Clustering",
      "Siap untuk CBT Skala Besar (1.500+ Siswa)",
      "Backup Harian Otomatis & Managed SLA"
    ]
  },
  {
    "id": "VPS-ENTERPRISE",
    "productId": "vps-server",
    "name": "VPS Enterprise (20 vCPU / 48 GB RAM)",
    "priceMonthly": 4500000,
    "priceYearly": 45000000,
    "deviceLimit": 0,
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "VPS_COMPUTE",
    "serviceCode": "VPS_ENTERPRISE",
    "featuresJson": [
      "20 vCPU Enterprise Compute",
      "48 GB ECC RAM",
      "500 GB NVMe SSD Storage",
      "Multi-Node Cluster & Load Balancer Ready",
      "Prioritas Support Teknis 24/7",
      "Backup Harian + Offsite Snapshot"
    ]
  },
  {
    "id": "WEBS-STARTER-TAHUNAN",
    "productId": "web-sekolah",
    "name": "Web Sekolah Integrated Starter (Hosting + Subdomain) - Tahunan",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 150000,
    "priceYearly": 1500000,
    "deviceLimit": 0,
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WEB_SEKOLAH",
    "serviceCode": "WEB_SEKOLAH_STARTER",
    "featuresJson": [
      "Managed Cloud Hosting NVMe SSD + SSL Gratis",
      "Subdomain Resmi (sekolah.absenta.id) / Custom Domain Ready",
      "CMS Web Sekolah Lengkap (Profil, Berita, Jurusan, Guru, Fasilitas)",
      "Integrasi Live Data Absenta (Jadwal, Kalender KOSP, PPID, Denah Spasial)",
      "Layanan Publik Terpadu (Buku Tamu PTSP, Cek Kelulusan, Verifikasi SKL)",
      "Pembaruan Sistem & Maintenance Tahunan"
    ]
  },
  {
    "id": "WEBS-CUSTOM-SCH-TAHUNAN",
    "productId": "web-sekolah",
    "name": "Web Sekolah Integrated Custom (.sch.id + Hosting + SSL) - Tahunan",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 300000,
    "priceYearly": 3500000,
    "deviceLimit": 0,
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WEB_SEKOLAH",
    "serviceCode": "WEB_SEKOLAH_CUSTOM",
    "featuresJson": [
      "Termasuk Registrasi / Perpanjangan Domain Resmi .sch.id (1 Tahun)",
      "Managed Cloud Hosting NVMe + Bandwidth Unlimited + SSL Wildcard",
      "Pendampingan Pemberkasan Domain PANDI (Surat Kepsek & Verifikasi)",
      "CMS Web Sekolah + Editor Berita & Sambutan Rich-Text",
      "Integrasi Penuh Data Akademik Real-Time (KOSP, Jadwal, Jurusan, BKK/TEFA, PPID)",
      "Backup Harian Otomatis & Support Teknis Prioritas 1 Tahun"
    ]
  },
  {
    "id": "WEBS-ENTERPRISE-TAHUNAN",
    "productId": "web-sekolah",
    "name": "Web Sekolah Integrated Dedicated (.sch.id + Multi-Subdomain) - Tahunan",
    "type": "SOFTWARE_SUBSCRIPTION",
    "priceMonthly": 450000,
    "priceYearly": 5000000,
    "deviceLimit": 0,
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "WEB_SEKOLAH",
    "serviceCode": "WEB_SEKOLAH_ENTERPRISE",
    "featuresJson": [
      "Semua Fitur Paket Web Sekolah Integrated Custom (.sch.id)",
      "Resource Cloud Dedicated NVMe High-Availability (Uptime 99.9%)",
      "Termasuk Domain .sch.id + Routing Subdomain Layanan (PPDB / CBT / Rapor)",
      "Custom Branding & Penyesuaian Tema Eksklusif Sekolah",
      "Layanan Migrasi Konten Berita Awal & Proteksi CDN Cloudflare",
      "Dedicated Technical Account Support 24/7"
    ]
  },
  {
    "id": "CBT_MICRO_BULANAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Micro) - Bulanan",
    "priceMonthly": 150000,
    "priceYearly": 1440000,
    "deviceLimit": 100,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_MICRO_TAHUNAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Micro) - Tahunan",
    "priceMonthly": 120000,
    "priceYearly": 1440000,
    "deviceLimit": 100,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_SMALL_BULANAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Small) - Bulanan",
    "priceMonthly": 300000,
    "priceYearly": 2880000,
    "deviceLimit": 300,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_SMALL_TAHUNAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Small) - Tahunan",
    "priceMonthly": 240000,
    "priceYearly": 2880000,
    "deviceLimit": 300,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_MEDIUM_BULANAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Medium) - Bulanan",
    "priceMonthly": 500000,
    "priceYearly": 4800000,
    "deviceLimit": 600,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_MEDIUM_TAHUNAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Medium) - Tahunan",
    "priceMonthly": 400000,
    "priceYearly": 4800000,
    "deviceLimit": 600,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_LARGE_BULANAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Large) - Bulanan",
    "priceMonthly": 850000,
    "priceYearly": 8160000,
    "deviceLimit": 1200,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor",
      "Dukungan Multi-Node Cluster Ujian Serentak"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_LARGE_TAHUNAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Large) - Tahunan",
    "priceMonthly": 680000,
    "priceYearly": 8160000,
    "deviceLimit": 1200,
    "featuresJson": [
      "CBT",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor",
      "Dukungan Multi-Node Cluster Ujian Serentak"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_ENTERPRISE_BULANAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Enterprise) - Bulanan",
    "priceMonthly": 1500000,
    "priceYearly": 14400000,
    "deviceLimit": 0,
    "featuresJson": [
      "CBT",
      "Kapasitas Peserta Unlimited (Multi-Node Cluster)",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor",
      "Prioritas Dukungan Teknis Saat Pelaksanaan Ujian"
    ],
    "billingPeriod": "MONTH",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  },
  {
    "id": "CBT_ENTERPRISE_TAHUNAN",
    "productId": "cakola",
    "name": "Ujian Online CBT (Enterprise) - Tahunan",
    "priceMonthly": 1200000,
    "priceYearly": 14400000,
    "deviceLimit": 0,
    "featuresJson": [
      "CBT",
      "Kapasitas Peserta Unlimited (Multi-Node Cluster)",
      "Bank Soal Terpusat & Acak Soal/Opsi",
      "Anti-Split-Screen & Pengawasan Proctor Live",
      "Mode Offline-First IndexedDB & Auto-Save",
      "Auto-Grading & Sinkronisasi Nilai ke Rapor",
      "Prioritas Dukungan Teknis Saat Pelaksanaan Ujian"
    ],
    "billingPeriod": "YEAR",
    "isActive": true,
    "moduleId": "CBT",
    "serviceCode": "CBT"
  }
];

async function main() {
  console.log('🌱 Starting Master Database Seeding for Central License Server (Unified SSOT)...');

  // 1. Seed Products (10 Products)
  console.log('\n📦 [1/5] Seeding Master Products...');
  for (const product of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: {
        name: product.name,
        prefix: product.prefix
      },
      create: product
    });
    console.log(`  Upserted product: ${product.id}`);
  }

  // 2. Seed Software Plans (126 Plans)
  console.log('\n🎫 [2/5] Seeding Software Plans...');
  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { id: plan.id },
      update: {
        productId: plan.productId,
        name: plan.name,
        priceMonthly: plan.priceMonthly,
        priceYearly: plan.priceYearly,
        deviceLimit: plan.deviceLimit,
        featuresJson: plan.featuresJson,
        billingPeriod: plan.billingPeriod,
        isActive: plan.isActive,
        moduleId: plan.moduleId,
        serviceCode: plan.serviceCode
      },
      create: plan
    });
  }
  console.log(`  ✅ Successfully upserted ${plans.length} Software Plans.`);

  // 3. Seed Hardware & Physical Service Plans (54 Plans)
  console.log('\n🖥️ [3/5] Seeding Hardware & Physical Service Plans...');
  await seedHardware(prisma);

  // 4. Seed Initial System Settings
  console.log('\n⚙️ [4/5] Seeding System Settings...');
  await seedSettings(prisma);

  // 5. Seed SKKNI Vocational Catalog (15 Skema & 130 Units)
  console.log('\n📚 [5/5] Seeding SKKNI Master Catalog...');
  await seedSkkni(prisma);

  const totalProducts = await prisma.product.count();
  const totalPlans = await prisma.plan.count();
  const totalSettings = await prisma.systemSetting.count();
  const totalSkkni = await prisma.skkniKatalog.count();

  console.log('\n========================================================================');
  console.log('🎉 UNIFIED SSOT DATABASE SEEDING FINISHED SUCCESSFULLY!');
  console.log(`📊 Total Products: ${totalProducts}`);
  console.log(`📊 Total Plans   : ${totalPlans} (126 Software + 54 Hardware)`);
  console.log(`📊 Total Settings: ${totalSettings}`);
  console.log(`📊 Total SKKNI   : ${totalSkkni} Skema`);
  console.log('========================================================================');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma } from './license/helpers';
import { verifyAdmin } from './admin/middleware';

export interface SarprasCatalogVariantInput {
  brand: string;
  seri: string;
  spesifikasi?: string | null;
  image_url?: string | null;
  product_url?: string | null;
  harga_online?: number | string | null;
  is_active?: boolean;
}

export interface SarprasCatalogPresetItem {
  nama: string;
  brand?: string | null;
  jurusan_scope?: string | null;
  category_name: string;
  is_loanable?: boolean;
  deskripsi?: string | null;
  image_url?: string | null;
  product_url?: string | null;
  harga_online?: number | string | null;
  is_active?: boolean;
  variants?: SarprasCatalogVariantInput[];
}

const ABSENTA_PRICE_MARKUP_MULTIPLIER = 1.3; // +30% otomatis saat tampil di platform Absenta

function parseHargaOnline(raw?: number | string | null): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : null;
  }
  const digits = String(raw).replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

function computeAbsentaHarga(hargaOnline?: number | null): number | null {
  if (!hargaOnline || hargaOnline <= 0) return null;
  return Math.round(hargaOnline * ABSENTA_PRICE_MARKUP_MULTIPLIER);
}

export const JURUSAN_SCOPE_PRESETS = [
  { code: 'UMUM', label: 'Umum / Sekolah (Kelas, Kantor, UKS, Olahraga)' },
  { code: 'TKJ', label: 'TKJ (Teknik Komputer & Jaringan)' },
  { code: 'RPL', label: 'RPL / PPLG (Rekayasa Perangkat Lunak)' },
  { code: 'DKV', label: 'DKV / Multimedia' },
  { code: 'TKR', label: 'TKRO (Teknik Kendaraan Ringan Otomotif)' },
  { code: 'TBSM', label: 'TBSM (Teknik & Bisnis Sepeda Motor)' },
  { code: 'TP', label: 'TP (Teknik Pemesinan)' },
  { code: 'LAS', label: 'TPFL / Teknik Pengelasan' },
  { code: 'TITL', label: 'TITL (Teknik Instalasi Tenaga Listrik)' },
  { code: 'TAV', label: 'TAV / TEI (Teknik Audio Video & Elektronika)' },
  { code: 'AKL', label: 'AKL (Akuntansi & Keuangan Lembaga)' },
  { code: 'MPLB', label: 'MPLB / OTKP (Manajemen Perkantoran)' },
  { code: 'BDP', label: 'BDP / Pemasaran Digital' },
  { code: 'KULINER', label: 'Kuliner / Tata Boga' },
  { code: 'BUSANA', label: 'Busana / Tata Busana' },
  { code: 'HOTEL', label: 'Perhotelan' },
  { code: 'KESEHATAN', label: 'Keperawatan & Farmasi' },
] as const;

function normalizeJurusanScope(raw?: string | null): string {
  const clean = String(raw || 'UMUM').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return clean || 'UMUM';
}

const DEFAULT_SARPRAS_CATALOG_SEED: SarprasCatalogPresetItem[] = [
  // ── TKJ (Teknik Komputer & Jaringan) ──
  { nama: 'Router MikroTik RB951Ui-2HnD', brand: 'MikroTik', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Router wireless indoor untuk laboratorium praktik TKJ.' },
  { nama: 'Router MikroTik hEX lite RB750r2', brand: 'MikroTik', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Routerboard ethernet ekonomis untuk modul routing dasar siswa.' },
  { nama: 'Router MikroTik Cloud Core CCR1009-7G-1C-PC', brand: 'MikroTik', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Router core server utama penunjang jaringan internet sekolah.' },
  { nama: 'Cisco Router ISR 4331', brand: 'Cisco', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Router enterprise untuk modul praktikum Cisco / WAN.' },
  { nama: 'Switch Cisco Catalyst 2960 24-Port', brand: 'Cisco', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Switch managed Layer 2 untuk praktik VLAN, trunking, dan STP.' },
  { nama: 'Switch Managed TP-Link TL-SG3428 24-Port', brand: 'TP-Link', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Switch managed gigabit Layer 2+ untuk manajemen port lab TKJ.' },
  { nama: 'Access Point Ubiquiti UniFi AC Lite', brand: 'Ubiquiti', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Access Point Wi-Fi dual band kelas korporat.' },
  { nama: 'Access Point Outdoor TP-Link EAP225-Outdoor', brand: 'TP-Link', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Access Point nirkabel luar ruangan untuk area lapangan sekolah.' },
  { nama: 'Server Sekolah Dell PowerEdge T150', brand: 'Dell', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Server utama sekolah untuk data, hosting lokal, dan CBT.' },
  { nama: 'UPS Rackmount APC Smart-UPS 1500VA', brand: 'APC', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Penyimpan daya listrik cadangan rackmount pelindung server.' },
  { nama: 'Server Rack Cabinet 20U Indorack', brand: 'Indorack', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Lemari kabinet rackmount unit perangkat server & switch lab.' },
  { nama: 'PC Client Lab Lenovo ThinkCentre', brand: 'Lenovo', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'PC Desktop workstation praktikum harian siswa di lab.' },
  { nama: 'Firewall Appliance Fortinet FortiGate 60F', brand: 'Fortinet', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Perangkat keras firewall UTM keamanan dan pembatasan trafik internet lab.' },
  { nama: 'Media Converter FO Netlink HTB-3100 A/B', brand: 'Netlink', jurusan_scope: 'TKJ', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Converter interface ethernet RJ45 ke serat optik SC single core.' },
  { nama: 'Tang Crimping RJ45 & RJ11 HT-500R', brand: 'Hanlong', jurusan_scope: 'TKJ', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Tang pemotong, pengupas kabel, dan press konektor RJ45/RJ11.' },
  { nama: 'LAN Cable Tester RJ45 & RJ11', brand: 'Standar', jurusan_scope: 'TKJ', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur indikator lampu kelayakan koneksi kabel UTP.' },
  { nama: 'Fusion Splicer Fiber Optic Sumitomo T-400S', brand: 'Sumitomo', jurusan_scope: 'TKJ', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat penyambung inti kaca core kabel serat optik (fiber).' },
  { nama: 'Optical Power Meter (OPM) & VFL 2-in-1', brand: 'Grandway', jurusan_scope: 'TKJ', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur redaman daya laser dan visual laser locator 2-in-1.' },
  { nama: 'Obeng Set Presisi Magnetik 45 in 1', brand: 'Jakemy', jurusan_scope: 'TKJ', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Set obeng mini magnetik untuk perakitan PC, laptop, dan gadget.' },

  // ── RPL / PPLG ──
  { nama: 'PC Workstation Development Core i7 RAM 16GB', brand: 'Lenovo / Dell', jurusan_scope: 'RPL', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Komputer pengembangan perangkat lunak, Android Studio & database.' },
  { nama: 'Monitor IPS 24 Inch Full HD', brand: 'LG / Dell', jurusan_scope: 'RPL', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Monitor layar lebar nyaman untuk pemrograman & UI design.' },
  { nama: 'Smartphone Android Testing Device', brand: 'Samsung / Xiaomi', jurusan_scope: 'RPL', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Perangkat uji coba aplikasi mobile praktikum RPL.' },

  // ── DKV / Multimedia ──
  { nama: 'Kamera Mirrorless Full Frame / APS-C', brand: 'Sony / Canon', jurusan_scope: 'DKV', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Kamera fotografi & videografi produksi konten studio DKV.' },
  { nama: 'Pen Tablet Grafis Wacom Intuos', brand: 'Wacom', jurusan_scope: 'DKV', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Drawing tablet digital untuk ilustrasi vektor dan desain grafis.' },
  { nama: 'Lampu Studio LED Softbox Kit', brand: 'Godox', jurusan_scope: 'DKV', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Pencahayaan studio foto & video lengkap tripod stand.' },
  { nama: 'Gimbal Stabilizer Kamera 3-Axis', brand: 'DJI Ronin', jurusan_scope: 'DKV', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Stabilizer kamera sinematografi untuk praktik videografi.' },

  // ── TKR (Teknik Kendaraan Ringan Otomotif) ──
  { nama: 'Car Lift 2 Post Hidrolik 4 Ton', brand: 'Krisbow / Hesbon', jurusan_scope: 'TKR', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Pengangkat kendaraan hidrolik untuk servis kolong & chasis.' },
  { nama: 'OBD2 Diagnostic Scanner Mobil', brand: 'Launch / Autel', jurusan_scope: 'TKR', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat scan ECU mesin EFI untuk diagnosa kerusakan kendaraan.' },
  { nama: 'Toolset / Kunci Pas Ring Set', brand: 'Tekiro', jurusan_scope: 'TKR', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Satu set perkakas tangan bengkel lengkap dalam toolbox.' },
  { nama: 'Kompresor Angin 2 HP', brand: 'Shark / Lakoni', jurusan_scope: 'TKR', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Kompresor udara tabung untuk praktik bengkel otomotif.' },
  { nama: 'Engine Stand Trainer EFI', brand: 'Standar SMK', jurusan_scope: 'TKR', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Unit mesin peraga hidup untuk praktik tune-up dan sistem bahan bakar.' },

  // ── TBSM (Teknik & Bisnis Sepeda Motor) ──
  { nama: 'Bike Lift Hidrolik Sepeda Motor', brand: 'Standar Bengkel', jurusan_scope: 'TBSM', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Meja angkat servis sepeda motor penggerak hidrolik/pneumatik.' },
  { nama: 'Scanner Injeksi Motor (FI Diagnostic)', brand: 'MST / HIDS', jurusan_scope: 'TBSM', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat diagnosa sistem injeksi sepeda motor Honda/Yamaha.' },
  { nama: 'Special Service Tools (SST) Tracker Magnet', brand: 'Tekiro', jurusan_scope: 'TBSM', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Set kunci khusus pembongkaran CVT & magnet sepeda motor.' },

  // ── TP (Teknik Pemesinan) ──
  { nama: 'Mesin Bubut Konvensional (Lathe Machine)', brand: 'Krisbow / Maximat', jurusan_scope: 'TP', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Mesin bubut logam presisi untuk praktik pembubutan poros & ulir.' },
  { nama: 'Mesin Frais / Milling Machine Universal', brand: 'Krisbow', jurusan_scope: 'TP', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Mesin frais untuk pembuatan roda gigi, alur pasak, dan bidang rata.' },
  { nama: 'Jangka Sorong & Mikrometer Presisi 0.01mm', brand: 'Mitutoyo', jurusan_scope: 'TP', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur dimensi presisi bengkel pemesinan.' },
  { nama: 'Meja Kerja Bengkel (Workbench)', brand: 'Custom Besi', jurusan_scope: 'TP', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Meja praktik rangka besi tebal lengkap ragum bangku.' },

  // ── LAS (Teknik Pengelasan) ──
  {
    nama: 'Mesin Las Inverter MMA 160A',
    brand: 'Lakoni / Rilon',
    jurusan_scope: 'LAS',
    category_name: 'Lab & Bengkel',
    is_loanable: true,
    deskripsi: 'Unit mesin las listrik SMAW praktik bengkel pengelasan.',
    variants: [
      { brand: 'Lakoni', seri: 'Falcon 160e', spesifikasi: '900W-1300W, Output 20-160A, Kawat 2.0-4.0mm' },
      { brand: 'Rilon', seri: 'ARC 160', spesifikasi: 'IGBT Inverter, Duty Cycle 60%, Heavy Duty' },
      { brand: 'Rhino', seri: 'MMA 160A', spesifikasi: 'Ekonomis, Portabel, Cocok Praktik Dasar' },
    ],
  },
  { nama: 'Mesin Las MIG / MAG CO2 250A', brand: 'Rilon / Lincoln', jurusan_scope: 'LAS', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Unit mesin las GMAW industri untuk fabrikasi logam.' },
  { nama: 'Helm Las Auto-Darkening & APD Las', brand: 'Krisbow', jurusan_scope: 'LAS', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Pelindung wajah las otomatis beserta sarung tangan kulit & apron.' },

  // ── TITL (Teknik Instalasi Tenaga Listrik) ──
  { nama: 'Trainer Panel Instalasi Listrik 3 Fasa', brand: 'Standar SMK', jurusan_scope: 'TITL', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Papan praktik instalasi penerangan & tenaga motor listrik 3 fasa.' },
  { nama: 'PLC Trainer Kit Siemens / Omron', brand: 'Omron / Siemens', jurusan_scope: 'TITL', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Modul kendali otomasi industri berbasis PLC.' },
  { nama: 'Tang Ampere Digital (Clamp Meter)', brand: 'Fluke / Kyoritsu', jurusan_scope: 'TITL', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur arus AC/DC, tegangan, dan tahanan isolasi instalasi.' },

  // ── TAV / TEI (Audio Video & Elektronika) ──
  { nama: 'Solder Station Digital Hakko FX-888D', brand: 'Hakko', jurusan_scope: 'TAV', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Solder stasiun pemanas digital presisi perbaikan rangkaian elektronik.' },
  {
    nama: 'Multimeter Digital AVO Meter',
    brand: 'Sanwa / Fluke',
    jurusan_scope: 'TAV',
    category_name: 'Lab & Bengkel',
    is_loanable: true,
    deskripsi: 'Alat ukur tegangan, arus, dan hambatan listrik praktik.',
    variants: [
      { brand: 'Sanwa', seri: 'CD800a', spesifikasi: 'Digital Pocket Multimeter, Auto Range, Pelindung Bodi' },
      { brand: 'Fluke', seri: '115 True RMS', spesifikasi: 'Industrial Grade True RMS, Backlight LCD' },
      { brand: 'Heles', seri: 'UX-838TR', spesifikasi: 'Ekonomis Praktik Dasar Siswa, Buzzer Continuity' },
    ],
  },
  { nama: 'Oscilloscope Digital 2-Channel 100MHz', brand: 'Rigol / Hantek', jurusan_scope: 'TAV', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur bentuk gelombang sinyal audio & rangkaian digital.' },

  // ── AKL & MPLB (Bisnis Manajemen) ──
  { nama: 'Mesin Penghitung Uang Digital (Money Counter)', brand: 'Secure / Kozure', jurusan_scope: 'AKL', category_name: 'Kantor & TU', is_loanable: true, deskripsi: 'Alat hitung uang kertas dengan deteksi UV/MG untuk praktik bank mini.' },
  { nama: 'Mesin Kasir POS & Barcode Scanner', brand: 'Epson / Honeywell', jurusan_scope: 'BDP', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Perangkat point of sale untuk praktik ritel & pemasaran.' },
  { nama: 'Mesin Penghancur Kertas (Paper Shredder)', brand: 'Secure / Krisbow', jurusan_scope: 'MPLB', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Alat kearsipan pemusnah dokumen praktik perkantoran.' },

  // ── KULINER & BUSANA ──
  { nama: 'Oven Deck Gas Industri 2 Tray', brand: 'Getra / Fomac', jurusan_scope: 'KULINER', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Oven pemanggang roti & pastry standar dapur industri.' },
  { nama: 'Stand Mixer Planetary 10 Liter', brand: 'Getra / Miyako', jurusan_scope: 'KULINER', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Mixer adonan kapasitas besar untuk praktik bakery.' },
  { nama: 'Mesin Jahit High Speed Industri', brand: 'Juki / Typical', jurusan_scope: 'BUSANA', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Mesin jahit kecepatan tinggi standar garmen untuk praktik tata busana.' },
  { nama: 'Manekin Display Baju Half Body Wanita', brand: 'Standar', jurusan_scope: 'BUSANA', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Manekin pajangan busa untuk fitting & draping busana.' },

  // ── UMUM / SEKOLAH (Kelas, Kantor, Olahraga, UKS, Keamanan) ──
  { nama: 'Laptop Guru Asus VivoBook', brand: 'Asus', jurusan_scope: 'UMUM', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Laptop Core i5 untuk kegiatan administrasi dan mengajar guru.' },
  { nama: 'Laptop Siswa Acer Chromebook C733', brand: 'Acer', jurusan_scope: 'UMUM', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Chromebook portabel untuk sarana belajar digital & ujian CBT siswa.' },
  { nama: 'Printer Inkjet Epson L3210 All-in-One', brand: 'Epson', jurusan_scope: 'UMUM', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Printer cetak, scan, dan copy infus tangki resmi.' },
  {
    nama: 'LCD Proyektor XGA 3600 Lumens',
    brand: 'Epson / BenQ',
    jurusan_scope: 'UMUM',
    category_name: 'Elektronik & IT',
    is_loanable: true,
    deskripsi: 'Proyektor presentasi HDMI & VGA untuk KBM dan rapat.',
    variants: [
      { brand: 'Epson', seri: 'EB-X500', spesifikasi: '3600 Lumens, XGA 1024x768, HDMI & VGA, 3LCD' },
      { brand: 'Epson', seri: 'EB-E500', spesifikasi: '3300 Lumens, XGA, Hemat Daya, 3LCD' },
      { brand: 'BenQ', seri: 'MX560', spesifikasi: '4000 Lumens, XGA, Dual HDMI, DLP' },
      { brand: 'InFocus', seri: 'IN114BB', spesifikasi: '3800 Lumens, XGA, HDMI, Portabel' },
    ],
  },
  { nama: 'Smart TV / Interactive Display 55 Inch', brand: 'Samsung / LG', jurusan_scope: 'UMUM', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Layar presentasi media pembelajaran & TV informasi sekolah.' },
  { nama: 'Audio Mixer Sound System Yamaha MG16XU', brand: 'Yamaha', jurusan_scope: 'UMUM', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Mixing console audio 16 channel aula pertemuan utama.' },
  { nama: 'Microphone Wireless Shure Dual-Channel', brand: 'Shure', jurusan_scope: 'UMUM', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Microphone genggam nirkabel dual-channel pidato/upacara.' },
  {
    nama: 'Air Conditioner (AC) Split 1 PK Inverter',
    brand: 'Panasonic / Daikin',
    jurusan_scope: 'UMUM',
    category_name: 'Elektronik & IT',
    is_loanable: false,
    deskripsi: 'AC split pendingin ruang kelas, lab, dan kantor.',
    variants: [
      { brand: 'Daikin', seri: 'FTKQ25UVM4 (1 PK)', spesifikasi: 'Inverter Flash, R32, 920W, Low Watt' },
      { brand: 'Panasonic', seri: 'CS-PU9XKJ (1 PK)', spesifikasi: 'Inverter Nanoe-X, R32, Eco Mode' },
      { brand: 'Sharp', seri: 'AH-X10ZY (1 PK)', spesifikasi: 'J-Tech Inverter, Plasmacluster, R32' },
    ],
  },
  { nama: 'Kipas Angin Dinding 16 Inch', brand: 'Cosmos / Miyako', jurusan_scope: 'UMUM', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Wall fan 16 inch untuk sirkulasi udara ruang kelas.' },
  { nama: 'Kamera CCTV Hikvision Dome 2MP', brand: 'Hikvision', jurusan_scope: 'UMUM', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Kamera pengawas keamanan indoor/outdoor untuk lingkungan sekolah.' },
  { nama: 'Meja Siswa Tunggal Standar', brand: 'Chitose / Standar', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Meja belajar siswa rangka besi hollow & papan HPL.' },
  { nama: 'Kursi Siswa Standar', brand: 'Chitose / Standar', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Kursi belajar siswa ergonomis rangka besi coating.' },
  { nama: 'Meja Guru 1/2 Biro Laci', brand: 'Olympic / Standar', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Meja kerja guru di ruang kelas dilengkapi laci kunci.' },
  { nama: 'Kursi Kerja Kantor Busa Hidrolik', brand: 'Chairman', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Kursi busa beroda untuk guru/staf TU.' },
  { nama: 'Papan Tulis Whiteboard Magnit 120x240cm', brand: 'Keiko / Sakana', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Whiteboard dinding magnetik frame aluminium.' },
  { nama: 'Lemari Arsip Pintu Geser Besi', brand: 'Brother / Alba', jurusan_scope: 'UMUM', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Lemari besi arsip dokumen penting sekolah, ijazah & buku induk.' },
  { nama: 'Rak Buku Perpustakaan 5 Susun Besi', brand: 'Brother', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Rak penyimpanan koleksi buku perpustakaan.' },
  { nama: 'Meja Rapat Oval Kayu Jati', brand: 'Standar', jurusan_scope: 'UMUM', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Meja rapat besar ruang guru / pimpinan / komite.' },
  { nama: 'Kursi Lipat Chitose Stainless Steel', brand: 'Chitose', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: true, deskripsi: 'Kursi lipat stainless untuk aula atau rapat serbaguna.' },
  { nama: 'Lemari Locker Siswa 12 Pintu', brand: 'Brother', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Lemari loker besi penyimpanan barang pribadi siswa.' },
  { nama: 'Brankas Uang Besi Digital', brand: 'Chubbsafes', jurusan_scope: 'UMUM', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Lemari besi tahan api penyimpanan berkas berharga & kas bendahara.' },
  { nama: 'Dispenser Air Galon Bawah', brand: 'Sharp / Sanken', jurusan_scope: 'UMUM', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Dispenser air minum galon bawah pemanas dan pendingin.' },
  { nama: 'Meja Praktikum Lab IPA Granit', brand: 'Standar Lab', jurusan_scope: 'UMUM', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Meja laboratorium berkaki kokoh dengan alas granit tahan zat kimia.' },
  { nama: 'Mikroskop Binokuler Lab IPA', brand: 'Olympus / Yazumi', jurusan_scope: 'UMUM', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Mikroskop optik untuk praktikum biologi / lab sains.' },
  { nama: 'Bola Futsal Standar FIFA', brand: 'Specs', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Bola futsal untuk mata pelajaran PJOK dan ekstrakurikuler.' },
  { nama: 'Bola Basket Molten GG7X', brand: 'Molten', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Bola basket ukuran 7 standar kompetisi.' },
  { nama: 'Bola Voli Mikasa V330W', brand: 'Mikasa', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Bola voli standar untuk pelajaran olahraga.' },
  { nama: 'Matras Senam Lantai Busa Rebonded', brand: 'Standar PJOK', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Matras ketangkasan busa berlapis oscar tebal 10cm.' },
  { nama: 'Gitar Akustik Yamaha F310', brand: 'Yamaha', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Gitar akustik kayu pelajaran seni musik.' },
  { nama: 'Keyboard Musik Yamaha PSR-E373', brand: 'Yamaha', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Keyboard musik elektronik pelajaran seni.' },
  { nama: 'Ranjang Pasien UKS + Matras', brand: 'Standar Medis', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: false, deskripsi: 'Ranjang besi medis dengan kasur busa untuk ruang UKS.' },
  { nama: 'Kotak P3K Dinding Lengkap', brand: 'Onemed / Masaji', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Kotak P3K lengkap dengan obat-obatan dasar & perban.' },
  { nama: 'Tensimeter Digital Omron HEM-7156', brand: 'Omron', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Alat ukur tekanan darah digital lengan atas UKS.' },
  { nama: 'Kursi Roda Standard Rumah Sakit', brand: 'Gea', jurusan_scope: 'UMUM', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Kursi roda lipat manual evakuasi medis darurat UKS.' },
  { nama: 'Alat Pemadam Api Ringan (APAR) Powder 3kg', brand: 'Starvvo / Servvo', jurusan_scope: 'UMUM', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Tabung pemadam kebakaran portable powder untuk lab & koridor.' },
  { nama: 'Genset Listrik Portable Honda EU22i', brand: 'Honda', jurusan_scope: 'UMUM', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Generator set bensin portabel cadangan listrik.' },
  { nama: 'Tangga Aluminium Lipat 2 Meter', brand: 'Krisbow', jurusan_scope: 'UMUM', category_name: 'Keamanan & Gedung', is_loanable: true, deskripsi: 'Tangga aluminium lipat multifungsi perawatan atap/lampu.' },
  { nama: 'Megaphone TOA ZR-2003S Portable', brand: 'TOA', jurusan_scope: 'UMUM', category_name: 'Keamanan & Gedung', is_loanable: true, deskripsi: 'Pengeras suara corong TOA lapangan untuk guru piket/satpam.' },
  { nama: 'Tempat Sampah Injak Pilah Organik & Anorganik', brand: 'Krisbow', jurusan_scope: 'UMUM', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Satu pasang tong sampah pilah besar (hijau dan kuning).' },
  { nama: 'Lambang Garuda Pancasila Bingkai Kayu Jati', brand: 'Standar', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Pajangan bingkai ukir lambang negara burung garuda di kelas.' },
  { nama: 'Foto Presiden & Wapres RI Bingkai Jati', brand: 'Standar', jurusan_scope: 'UMUM', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Satu pasang bingkai foto Presiden & Wakil Presiden RI.' },
];

function serializeVariantRow(
  v: {
    id: string;
    catalogId: string;
    brand: string;
    seri: string;
    spesifikasi: string | null;
    imageUrl: string | null;
    productUrl?: string | null;
    hargaOnline?: number | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  },
  opts?: { includeHargaOnline?: boolean; parentHargaOnline?: number | null }
) {
  const effectiveOnline = v.hargaOnline ?? opts?.parentHargaOnline ?? null;
  return {
    id: v.id,
    catalog_id: v.catalogId,
    brand: v.brand,
    seri: v.seri,
    spesifikasi: v.spesifikasi,
    image_url: v.imageUrl,
    ...(opts?.includeHargaOnline
      ? { harga_online: v.hargaOnline ?? null, product_url: v.productUrl ?? null }
      : {}),
    harga_estimasi: computeAbsentaHarga(effectiveOnline),
    is_active: v.isActive,
    created_at: v.createdAt,
    updated_at: v.updatedAt,
  };
}

function serializeCatalogRow(
  row: {
    id: string;
    nama: string;
    brand: string;
    jurusanScope: string;
    categoryName: string;
    isLoanable: boolean;
    deskripsi: string | null;
    imageUrl: string | null;
    productUrl?: string | null;
    hargaOnline?: number | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    variants?: Array<{
      id: string;
      catalogId: string;
      brand: string;
      seri: string;
      spesifikasi: string | null;
      imageUrl: string | null;
      productUrl?: string | null;
      hargaOnline?: number | null;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    }>;
  },
  opts?: { includeHargaOnline?: boolean }
) {
  return {
    id: row.id,
    nama: row.nama,
    brand: row.brand,
    jurusan_scope: row.jurusanScope || 'UMUM',
    category_name: row.categoryName,
    is_loanable: row.isLoanable,
    deskripsi: row.deskripsi,
    image_url: row.imageUrl,
    ...(opts?.includeHargaOnline
      ? { harga_online: row.hargaOnline ?? null, product_url: row.productUrl ?? null }
      : {}),
    harga_estimasi: computeAbsentaHarga(row.hargaOnline ?? null),
    is_active: row.isActive,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    variants: Array.isArray(row.variants)
      ? row.variants.map((v) =>
          serializeVariantRow(v, {
            includeHargaOnline: opts?.includeHargaOnline,
            parentHargaOnline: row.hargaOnline ?? null,
          })
        )
      : [],
    source: 'CENTRAL_LICENSE_SERVER',
  };
}

async function upsertCatalogVariants(catalogId: string, variants?: SarprasCatalogVariantInput[]) {
  if (!Array.isArray(variants) || variants.length === 0) return;
  for (const v of variants) {
    if (!v?.brand?.trim() || !v?.seri?.trim()) continue;
    const brand = v.brand.trim();
    const seri = v.seri.trim();
    await prisma.sarprasCatalogVariant.upsert({
      where: { catalogId_brand_seri: { catalogId, brand, seri } },
      create: {
        catalogId,
        brand,
        seri,
        spesifikasi: v.spesifikasi?.trim() || null,
        imageUrl: v.image_url?.trim() || null,
        productUrl: v.product_url?.trim() || null,
        hargaOnline: parseHargaOnline(v.harga_online),
        isActive: v.is_active ?? true,
      },
      update: {
        spesifikasi: v.spesifikasi?.trim() || null,
        ...(v.image_url !== undefined ? { imageUrl: v.image_url?.trim() || null } : {}),
        ...(v.product_url !== undefined ? { productUrl: v.product_url?.trim() || null } : {}),
        ...(v.harga_online !== undefined ? { hargaOnline: parseHargaOnline(v.harga_online) } : {}),
        ...(v.is_active !== undefined ? { isActive: Boolean(v.is_active) } : {}),
      },
    });
  }
}

async function seedDefaultSarprasCatalog(): Promise<{ created: number; updated: number; total: number }> {
  let created = 0;
  let updated = 0;

  for (const item of DEFAULT_SARPRAS_CATALOG_SEED) {
    const cleanName = item.nama.trim();
    const cleanBrand = (item.brand || 'Standar').trim();
    const jurusanScope = normalizeJurusanScope(item.jurusan_scope);
    const existing = await prisma.sarprasCatalogMaster.findUnique({
      where: { nama_brand: { nama: cleanName, brand: cleanBrand } },
      select: { id: true },
    });

    let catalogId: string;
    if (existing) {
      await prisma.sarprasCatalogMaster.update({
        where: { id: existing.id },
        data: {
          jurusanScope,
          categoryName: item.category_name.trim(),
          isLoanable: item.is_loanable ?? true,
          deskripsi: item.deskripsi ?? null,
          ...(item.image_url !== undefined ? { imageUrl: item.image_url } : {}),
        },
      });
      catalogId = existing.id;
      updated += 1;
    } else {
      const createdRow = await prisma.sarprasCatalogMaster.create({
        data: {
          nama: cleanName,
          brand: cleanBrand,
          jurusanScope,
          categoryName: item.category_name.trim(),
          isLoanable: item.is_loanable ?? true,
          deskripsi: item.deskripsi ?? null,
          imageUrl: item.image_url ?? null,
          isActive: item.is_active ?? true,
        },
      });
      catalogId = createdRow.id;
      created += 1;
    }
    if (item.variants && item.variants.length > 0) {
      await upsertCatalogVariants(catalogId, item.variants);
    }
  }

  return { created, updated, total: DEFAULT_SARPRAS_CATALOG_SEED.length };
}

export const sarprasCatalogRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // =========================================================================
  // 1. PUBLIC / CLIENT ABSENTA FETCH ENDPOINT (Central Reference Data Hub)
  // =========================================================================

  /**
   * GET /api/catalog/sarpras
   * Mendukung filter ?jurusan=TKJ&category=...&search=...
   */
  fastify.get('/api/catalog/sarpras', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { search, category, jurusan, limit } = request.query as {
        search?: string;
        category?: string;
        jurusan?: string;
        limit?: string;
      };

      const existingCount = await prisma.sarprasCatalogMaster.count();
      if (existingCount === 0) {
        await seedDefaultSarprasCatalog();
      }

      const where: any = { isActive: true };
      if (jurusan && jurusan !== 'ALL') {
        where.jurusanScope = normalizeJurusanScope(jurusan);
      }
      if (category && category !== 'ALL') {
        where.categoryName = category;
      }
      if (search && search.trim().length > 0) {
        const q = search.trim();
        where.OR = [
          { nama: { contains: q, mode: 'insensitive' } },
          { brand: { contains: q, mode: 'insensitive' } },
          { jurusanScope: { contains: q, mode: 'insensitive' } },
          { categoryName: { contains: q, mode: 'insensitive' } },
          { deskripsi: { contains: q, mode: 'insensitive' } },
        ];
      }

      const take = Math.min(500, Math.max(1, Number(limit) || 300));
      const rows = await prisma.sarprasCatalogMaster.findMany({
        where,
        include: {
          variants: {
            where: { isActive: true },
            orderBy: [{ brand: 'asc' }, { seri: 'asc' }],
          },
        },
        orderBy: [{ jurusanScope: 'asc' }, { categoryName: 'asc' }, { nama: 'asc' }],
        take,
      });

      return reply.send({
        success: true,
        source: 'CENTRAL_LICENSE_SERVER',
        total: rows.length,
        jurusan_presets: JURUSAN_SCOPE_PRESETS,
        data: rows.map((r) => serializeCatalogRow(r, { includeHargaOnline: false })),
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal memuat Katalog Aset Sarpras dari Server Lisensi',
        error: err?.message,
      });
    }
  });

  // =========================================================================
  // 2. ADMIN HQ MANAGEMENT ENDPOINTS (EduHosta / Control Plane)
  // =========================================================================

  /** GET /api/admin/catalog/sarpras */
  fastify.get('/api/admin/catalog/sarpras', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const { search, category, jurusan, include_inactive = 'true' } = request.query as {
        search?: string;
        category?: string;
        jurusan?: string;
        include_inactive?: string;
      };

      const where: any = {};
      if (include_inactive !== 'true') where.isActive = true;
      if (jurusan && jurusan !== 'ALL') where.jurusanScope = normalizeJurusanScope(jurusan);
      if (category && category !== 'ALL') where.categoryName = category;
      if (search && search.trim().length > 0) {
        const q = search.trim();
        where.OR = [
          { nama: { contains: q, mode: 'insensitive' } },
          { brand: { contains: q, mode: 'insensitive' } },
          { jurusanScope: { contains: q, mode: 'insensitive' } },
          { categoryName: { contains: q, mode: 'insensitive' } },
        ];
      }

      const [rows, groupedCats, groupedJurusan] = await Promise.all([
        prisma.sarprasCatalogMaster.findMany({
          where,
          include: {
            variants: {
              orderBy: [{ brand: 'asc' }, { seri: 'asc' }],
            },
          },
          orderBy: [{ jurusanScope: 'asc' }, { categoryName: 'asc' }, { nama: 'asc' }],
          take: 500,
        }),
        prisma.sarprasCatalogMaster.groupBy({
          by: ['categoryName'],
          _count: { _all: true },
        }),
        prisma.sarprasCatalogMaster.groupBy({
          by: ['jurusanScope'],
          _count: { _all: true },
        }),
      ]);

      return reply.send({
        success: true,
        total: rows.length,
        jurusan_presets: JURUSAN_SCOPE_PRESETS,
        jurusan_counts: groupedJurusan.map((g) => ({ code: g.jurusanScope, count: g._count._all })),
        categories: groupedCats.map((g) => ({ name: g.categoryName, count: g._count._all })),
        data: rows.map((r) => serializeCatalogRow(r, { includeHargaOnline: true })),
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal memuat daftar admin Katalog Sarpras',
        error: err?.message,
      });
    }
  });

  /** POST /api/admin/catalog/sarpras/seed-default */
  fastify.post('/api/admin/catalog/sarpras/seed-default', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const stats = await seedDefaultSarprasCatalog();
      return reply.send({
        success: true,
        message: `Sinkronisasi Katalog Sarpras per Jurusan selesai (+${stats.created} baru, ${stats.updated} diperbarui)`,
        data: stats,
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal seed katalog sarpras standar',
        error: err?.message,
      });
    }
  });

  /** POST /api/admin/catalog/sarpras/bulk-import */
  fastify.post('/api/admin/catalog/sarpras/bulk-import', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const body = request.body as { items?: SarprasCatalogPresetItem[]; default_jurusan_scope?: string } | SarprasCatalogPresetItem[];
      const items = Array.isArray(body) ? body : body?.items;
      const defaultJurusan = !Array.isArray(body) ? body?.default_jurusan_scope : undefined;
      if (!Array.isArray(items) || items.length === 0) {
        return reply.status(400).send({ success: false, message: 'Payload items (array katalog sarpras) wajib diisi.' });
      }

      let created = 0;
      let updated = 0;
      for (const raw of items) {
        if (!raw?.nama?.trim() || !raw?.category_name?.trim()) continue;
        const cleanName = raw.nama.trim();
        const cleanBrand = (raw.brand || 'Standar').trim();
        const jurusanScope = normalizeJurusanScope(raw.jurusan_scope || defaultJurusan);
        const existing = await prisma.sarprasCatalogMaster.findUnique({
          where: { nama_brand: { nama: cleanName, brand: cleanBrand } },
          select: { id: true },
        });
        let catalogId: string;
        if (existing) {
          await prisma.sarprasCatalogMaster.update({
            where: { id: existing.id },
            data: {
              jurusanScope,
              categoryName: raw.category_name.trim(),
              isLoanable: raw.is_loanable ?? true,
              deskripsi: raw.deskripsi ?? null,
              imageUrl: raw.image_url ?? null,
              ...(raw.product_url !== undefined ? { productUrl: raw.product_url?.trim() || null } : {}),
              ...(raw.harga_online !== undefined ? { hargaOnline: parseHargaOnline(raw.harga_online) } : {}),
              isActive: raw.is_active ?? true,
            },
          });
          catalogId = existing.id;
          updated += 1;
        } else {
          const createdRow = await prisma.sarprasCatalogMaster.create({
            data: {
              nama: cleanName,
              brand: cleanBrand,
              jurusanScope,
              categoryName: raw.category_name.trim(),
              isLoanable: raw.is_loanable ?? true,
              deskripsi: raw.deskripsi ?? null,
              imageUrl: raw.image_url ?? null,
              productUrl: raw.product_url?.trim() || null,
              hargaOnline: parseHargaOnline(raw.harga_online),
              isActive: raw.is_active ?? true,
            },
          });
          catalogId = createdRow.id;
          created += 1;
        }
        if (raw.variants && raw.variants.length > 0) {
          await upsertCatalogVariants(catalogId, raw.variants);
        }
      }

      return reply.send({
        success: true,
        message: `Bulk import Katalog Sarpras selesai (+${created} baru, ${updated} diperbarui)`,
        data: { created, updated },
      });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        message: 'Gagal bulk import katalog sarpras',
        error: err?.message,
      });
    }
  });

  /** POST /api/admin/catalog/sarpras */
  fastify.post('/api/admin/catalog/sarpras', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const body = request.body as SarprasCatalogPresetItem;
      if (!body?.nama?.trim() || !body?.category_name?.trim()) {
        return reply.status(400).send({ success: false, message: 'Nama barang dan kategori wajib diisi.' });
      }
      const created = await prisma.sarprasCatalogMaster.create({
        data: {
          nama: body.nama.trim(),
          brand: (body.brand || 'Standar').trim(),
          jurusanScope: normalizeJurusanScope(body.jurusan_scope),
          categoryName: body.category_name.trim(),
          isLoanable: body.is_loanable ?? true,
          deskripsi: body.deskripsi?.trim() || null,
          imageUrl: body.image_url?.trim() || null,
          productUrl: body.product_url?.trim() || null,
          hargaOnline: parseHargaOnline(body.harga_online),
          isActive: body.is_active ?? true,
        },
      });
      return reply.status(201).send({ success: true, data: serializeCatalogRow(created, { includeHargaOnline: true }) });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        message: 'Gagal menambah item katalog sarpras (pastikan kombinasi nama & merk belum ada)',
        error: err?.message,
      });
    }
  });

  /** PUT /api/admin/catalog/sarpras/:id */
  fastify.put('/api/admin/catalog/sarpras/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const { id } = request.params as { id: string };
      const body = request.body as Partial<SarprasCatalogPresetItem>;
      const updated = await prisma.sarprasCatalogMaster.update({
        where: { id },
        data: {
          ...(body.nama !== undefined ? { nama: body.nama.trim() } : {}),
          ...(body.brand !== undefined ? { brand: (body.brand || 'Standar').trim() } : {}),
          ...(body.jurusan_scope !== undefined ? { jurusanScope: normalizeJurusanScope(body.jurusan_scope) } : {}),
          ...(body.category_name !== undefined ? { categoryName: body.category_name.trim() } : {}),
          ...(body.is_loanable !== undefined ? { isLoanable: Boolean(body.is_loanable) } : {}),
          ...(body.deskripsi !== undefined ? { deskripsi: body.deskripsi?.trim() || null } : {}),
          ...(body.image_url !== undefined ? { imageUrl: body.image_url?.trim() || null } : {}),
          ...(body.product_url !== undefined ? { productUrl: body.product_url?.trim() || null } : {}),
          ...(body.harga_online !== undefined ? { hargaOnline: parseHargaOnline(body.harga_online) } : {}),
          ...(body.is_active !== undefined ? { isActive: Boolean(body.is_active) } : {}),
        },
      });
      return reply.send({ success: true, data: serializeCatalogRow(updated, { includeHargaOnline: true }) });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        message: 'Gagal memperbarui item katalog sarpras',
        error: err?.message,
      });
    }
  });

  /** DELETE /api/admin/catalog/sarpras/:id */
  fastify.delete('/api/admin/catalog/sarpras/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const { id } = request.params as { id: string };
      await prisma.sarprasCatalogMaster.delete({ where: { id } });
      return reply.send({ success: true, message: 'Item katalog sarpras berhasil dihapus.' });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        message: 'Gagal menghapus item katalog sarpras',
        error: err?.message,
      });
    }
  });

  // =========================================================================
  // 3. ADMIN HQ VARIANT MANAGEMENT (Merek -> Seri / Tipe per Produk Induk)
  // =========================================================================

  /** POST /api/admin/catalog/sarpras/:id/variants */
  fastify.post('/api/admin/catalog/sarpras/:id/variants', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const { id } = request.params as { id: string };
      const body = request.body as SarprasCatalogVariantInput;
      if (!body?.brand?.trim() || !body?.seri?.trim()) {
        return reply.status(400).send({ success: false, message: 'Merek (brand) dan Seri/Tipe wajib diisi.' });
      }
      const created = await prisma.sarprasCatalogVariant.create({
        data: {
          catalogId: id,
          brand: body.brand.trim(),
          seri: body.seri.trim(),
          spesifikasi: body.spesifikasi?.trim() || null,
          imageUrl: body.image_url?.trim() || null,
          productUrl: body.product_url?.trim() || null,
          hargaOnline: parseHargaOnline(body.harga_online),
          isActive: body.is_active ?? true,
        },
      });
      return reply.status(201).send({ success: true, data: serializeVariantRow(created, { includeHargaOnline: true }) });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        message: 'Gagal menambah varian (pastikan kombinasi Merek & Seri belum ada pada produk ini)',
        error: err?.message,
      });
    }
  });

  /** PUT /api/admin/catalog/sarpras/variants/:variantId */
  fastify.put('/api/admin/catalog/sarpras/variants/:variantId', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const { variantId } = request.params as { variantId: string };
      const body = request.body as Partial<SarprasCatalogVariantInput>;
      const updated = await prisma.sarprasCatalogVariant.update({
        where: { id: variantId },
        data: {
          ...(body.brand !== undefined ? { brand: body.brand.trim() } : {}),
          ...(body.seri !== undefined ? { seri: body.seri.trim() } : {}),
          ...(body.spesifikasi !== undefined ? { spesifikasi: body.spesifikasi?.trim() || null } : {}),
          ...(body.image_url !== undefined ? { imageUrl: body.image_url?.trim() || null } : {}),
          ...(body.product_url !== undefined ? { productUrl: body.product_url?.trim() || null } : {}),
          ...(body.harga_online !== undefined ? { hargaOnline: parseHargaOnline(body.harga_online) } : {}),
          ...(body.is_active !== undefined ? { isActive: Boolean(body.is_active) } : {}),
        },
      });
      return reply.send({ success: true, data: serializeVariantRow(updated, { includeHargaOnline: true }) });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        message: 'Gagal memperbarui varian katalog',
        error: err?.message,
      });
    }
  });

  /** DELETE /api/admin/catalog/sarpras/variants/:variantId */
  fastify.delete('/api/admin/catalog/sarpras/variants/:variantId', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const { variantId } = request.params as { variantId: string };
      await prisma.sarprasCatalogVariant.delete({ where: { id: variantId } });
      return reply.send({ success: true, message: 'Varian berhasil dihapus.' });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        message: 'Gagal menghapus varian katalog',
        error: err?.message,
      });
    }
  });

  /**
   * POST /api/admin/catalog/sarpras/upload-image
   * Menerima gambar base64 (hasil kompresi klien / paste / drag file lokal) dan menyimpan
   * dengan deduplikasi SHA-256 di public/uploads/sarpras-catalog/.
   */
  fastify.post('/api/admin/catalog/sarpras/upload-image', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const { base64Data } = (request.body || {}) as { base64Data?: string };
      if (!base64Data || typeof base64Data !== 'string') {
        return reply.status(400).send({ success: false, message: 'base64Data wajib diisi.' });
      }

      const matchImg = base64Data.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!matchImg) {
        return reply.status(400).send({ success: false, message: 'Format data gambar base64 tidak valid.' });
      }

      const rawType = matchImg[1].toLowerCase();
      const ext = rawType === 'jpeg' ? 'jpg' : rawType === 'webp' ? 'webp' : rawType === 'png' ? 'png' : 'jpg';
      const buffer = Buffer.from(matchImg[2], 'base64');
      if (buffer.length > 5 * 1024 * 1024) {
        return reply.status(400).send({ success: false, message: 'Ukuran gambar melebihi batas 5 MB.' });
      }

      const uploadsDir = path.join(__dirname, '../../public/uploads/sarpras-catalog');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24);
      const fileName = `${hash}.${ext}`;
      const filePath = path.join(uploadsDir, fileName);
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, buffer);
      }

      const BASE_URL = (process.env.BASE_URL || 'https://api.absenta.id').replace(/\/+$/, '');
      const imageUrl = `${BASE_URL}/uploads/sarpras-catalog/${fileName}`;

      return reply.send({
        success: true,
        imageUrl,
        sizeBytes: buffer.length,
        message: 'Foto katalog berhasil diunggah.',
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal mengunggah foto katalog',
        error: err?.message,
      });
    }
  });

  /**
   * POST /api/admin/catalog/sarpras/mirror-image
   * Menyimpan (mirror) foto yang di-drag langsung dari situs marketplace (Tokopedia/Shopee/SIPLah/dll.)
   * ke storage lokal Server Lisensi agar bebas hotlink block & permanen untuk semua sekolah Absenta.
   * Jika CDN sumber memblokir fetch server, fallback aman ke URL asli.
   */
  fastify.post('/api/admin/catalog/sarpras/mirror-image', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { url } = (request.body || {}) as { url?: string };
    const cleanUrl = String(url || '').trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      return reply.status(400).send({ success: false, message: 'URL gambar harus diawali http:// atau https://' });
    }

    const BASE_URL = (process.env.BASE_URL || 'https://api.absenta.id').replace(/\/+$/, '');
    if (cleanUrl.startsWith(`${BASE_URL}/uploads/sarpras-catalog/`)) {
      return reply.send({ success: true, mirrored: true, imageUrl: cleanUrl });
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(cleanUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
      }).finally(() => clearTimeout(timeout));

      if (!res.ok) {
        return reply.send({ success: true, mirrored: false, imageUrl: cleanUrl });
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.startsWith('image/')) {
        return reply.send({ success: true, mirrored: false, imageUrl: cleanUrl });
      }

      const arrBuf = await res.arrayBuffer();
      const buffer = Buffer.from(arrBuf);
      if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
        return reply.send({ success: true, mirrored: false, imageUrl: cleanUrl });
      }

      const ext = contentType.includes('webp')
        ? 'webp'
        : contentType.includes('png')
        ? 'png'
        : contentType.includes('gif')
        ? 'gif'
        : 'jpg';

      const uploadsDir = path.join(__dirname, '../../public/uploads/sarpras-catalog');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24);
      const fileName = `${hash}.${ext}`;
      const filePath = path.join(uploadsDir, fileName);
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, buffer);
      }

      return reply.send({
        success: true,
        mirrored: true,
        imageUrl: `${BASE_URL}/uploads/sarpras-catalog/${fileName}`,
        sizeBytes: buffer.length,
      });
    } catch {
      return reply.send({ success: true, mirrored: false, imageUrl: cleanUrl });
    }
  });
};

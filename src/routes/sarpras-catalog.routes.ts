import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from './license/helpers';
import { verifyAdmin } from './admin/middleware';

export interface SarprasCatalogPresetItem {
  nama: string;
  brand?: string | null;
  category_name: string;
  is_loanable?: boolean;
  deskripsi?: string | null;
  image_url?: string | null;
  is_active?: boolean;
}

const DEFAULT_SARPRAS_CATALOG_SEED: SarprasCatalogPresetItem[] = [
  // ── JURUSAN: TKJ - Perangkat Jaringan & Server ──
  { nama: 'Router MikroTik RB951Ui-2HnD', brand: 'MikroTik', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Router wireless indoor untuk laboratorium praktik TKJ.' },
  { nama: 'Router MikroTik hEX lite RB750r2', brand: 'MikroTik', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Routerboard ethernet ekonomis untuk modul routing dasar siswa.' },
  { nama: 'Router MikroTik Cloud Core CCR1009-7G-1C-PC', brand: 'MikroTik', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Router core server utama penunjang jaringan internet sekolah.' },
  { nama: 'Cisco Router ISR 4331', brand: 'Cisco', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Router enterprise untuk modul praktikum Cisco / WAN.' },
  { nama: 'Switch Cisco Catalyst 2960 24-Port', brand: 'Cisco', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Switch managed Layer 2 untuk praktik VLAN, trunking, dan STP.' },
  { nama: 'Switch Managed TP-Link TL-SG3428 24-Port', brand: 'TP-Link', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Switch managed gigabit Layer 2+ untuk manajemen port lab TKJ.' },
  { nama: 'Access Point Ubiquiti UniFi AC Lite', brand: 'Ubiquiti', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Access Point Wi-Fi dual band kelas korporat.' },
  { nama: 'Access Point Outdoor TP-Link EAP225-Outdoor', brand: 'TP-Link', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Access Point nirkabel luar ruangan untuk area lapangan sekolah.' },
  { nama: 'Server Sekolah Dell PowerEdge T150', brand: 'Dell', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Server utama sekolah untuk data, hosting lokal, dan CBT.' },
  { nama: 'UPS Rackmount APC Smart-UPS 1500VA', brand: 'APC', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Penyimpan daya listrik cadangan rackmount pelindung server.' },
  { nama: 'Server Rack Cabinet 20U Indorack', brand: 'Indorack', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Lemari kabinet rackmount unit perangkat server & switch lab.' },
  { nama: 'PC Client Lab Lenovo ThinkCentre', brand: 'Lenovo', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'PC Desktop workstation praktikum harian siswa di lab.' },
  { nama: 'Laptop Guru Asus VivoBook', brand: 'Asus', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Laptop Core i5 untuk kegiatan administrasi dan mengajar guru.' },
  { nama: 'Laptop Siswa Acer Chromebook C733', brand: 'Acer', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Chromebook portabel untuk sarana belajar digital & ujian CBT siswa.' },
  { nama: 'Printer Inkjet Epson L3210 All-in-One', brand: 'Epson', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Printer cetak, scan, dan copy infus tangki resmi.' },
  { nama: 'LCD Proyektor XGA 3600 Lumens', brand: 'Epson / BenQ', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Proyektor presentasi HDMI & VGA untuk KBM dan rapat.' },
  { nama: 'Smart TV / Interactive Display 55 Inch', brand: 'Samsung / LG', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Layar presentasi media pembelajaran & TV informasi sekolah.' },
  { nama: 'Kamera CCTV Hikvision Dome 2MP', brand: 'Hikvision', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Kamera pengawas keamanan indoor/outdoor untuk lingkungan sekolah.' },
  { nama: 'Firewall Appliance Fortinet FortiGate 60F', brand: 'Fortinet', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Perangkat keras firewall UTM keamanan dan pembatasan trafik internet lab.' },
  { nama: 'Media Converter FO Netlink HTB-3100 A/B', brand: 'Netlink', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Converter interface ethernet RJ45 ke serat optik SC single core.' },

  // ── Lab & Bengkel Praktik ──
  { nama: 'Tang Crimping RJ45 & RJ11 HT-500R', brand: 'Hanlong', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Tang pemotong, pengupas kabel, dan press konektor RJ45/RJ11.' },
  { nama: 'LAN Cable Tester RJ45 & RJ11', brand: 'Standar', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur indikator lampu kelayakan koneksi kabel UTP.' },
  { nama: 'Fusion Splicer Fiber Optic Sumitomo T-400S', brand: 'Sumitomo', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat penyambung inti kaca core kabel serat optik (fiber).' },
  { nama: 'Optical Power Meter (OPM) & VFL 2-in-1', brand: 'Grandway', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur redaman daya laser dan visual laser locator 2-in-1.' },
  { nama: 'Obeng Set Presisi Magnetik 45 in 1', brand: 'Jakemy', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Set obeng mini magnetik untuk perakitan PC, laptop, dan gadget.' },
  { nama: 'Solder Station Digital Hakko FX-888D', brand: 'Hakko', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Solder stasiun pemanas digital presisi perbaikan mainboard.' },
  { nama: 'Multimeter Digital AVO Meter', brand: 'Sanwa / Fluke', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Alat ukur tegangan, arus, dan hambatan listrik praktik.' },
  { nama: 'Mesin Las Inverter MMA 160A', brand: 'Lakoni / Rilon', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Unit mesin las listrik praktik bengkel pengelasan.' },
  { nama: 'Toolset / Kunci Pas Ring Set', brand: 'Tekiro', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Satu set perkakas tangan bengkel lengkap dalam toolbox.' },
  { nama: 'Kompresor Angin 2 HP', brand: 'Shark / Lakoni', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Kompresor udara tabung untuk praktik bengkel otomotif.' },
  { nama: 'Mikroskop Binokuler Lab IPA', brand: 'Olympus / Yazumi', category_name: 'Lab & Bengkel', is_loanable: true, deskripsi: 'Mikroskop optik untuk praktikum biologi / lab sains.' },
  { nama: 'Meja Kerja Bengkel (Workbench)', brand: 'Custom Besi', category_name: 'Lab & Bengkel', is_loanable: false, deskripsi: 'Meja praktik rangka besi tebal tahan beban berat.' },

  // ── Meubelair & Ruang Kelas ──
  { nama: 'Meja Siswa Tunggal Standar', brand: 'Chitose / Standar', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Meja belajar siswa rangka besi hollow & papan HPL.' },
  { nama: 'Kursi Siswa Standar', brand: 'Chitose / Standar', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Kursi belajar siswa ergonomis rangka besi coating.' },
  { nama: 'Meja Guru 1/2 Biro Laci', brand: 'Olympic / Standar', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Meja kerja guru di ruang kelas dilengkapi laci kunci.' },
  { nama: 'Kursi Kerja Kantor Busa Hidrolik', brand: 'Chairman', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Kursi busa beroda untuk guru/staf TU.' },
  { nama: 'Papan Tulis Whiteboard Magnit 120x240cm', brand: 'Keiko / Sakana', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Whiteboard dinding magnetik frame aluminium.' },
  { nama: 'Lemari Arsip Pintu Geser Besi', brand: 'Brother / Alba', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Lemari besi arsip dokumen penting sekolah, ijazah & buku induk.' },
  { nama: 'Rak Buku Perpustakaan 5 Susun Besi', brand: 'Brother', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Rak penyimpanan koleksi buku perpustakaan.' },
  { nama: 'Meja Rapat Oval Kayu Jati', brand: 'Standar', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Meja rapat besar ruang guru / pimpinan / komite.' },
  { nama: 'Kursi Lipat Chitose Stainless Steel', brand: 'Chitose', category_name: 'Meubelair & Kelas', is_loanable: true, deskripsi: 'Kursi lipat stainless untuk aula atau rapat serbaguna.' },
  { nama: 'Lemari Locker Siswa 12 Pintu', brand: 'Brother', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Lemari loker besi penyimpanan barang pribadi siswa.' },
  { nama: 'Brankas Uang Besi Digital', brand: 'Chubbsafes', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Lemari besi tahan api penyimpanan berkas berharga & kas bendahara.' },
  { nama: 'Meja Praktikum Lab IPA Granit', brand: 'Standar Lab', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Meja laboratorium berkaki kokoh dengan alas granit tahan zat kimia.' },

  // ── Olahraga, Seni & UKS ──
  { nama: 'Bola Futsal Standar FIFA', brand: 'Specs', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Bola futsal untuk mata pelajaran PJOK dan ekstrakurikuler.' },
  { nama: 'Bola Basket Molten GG7X', brand: 'Molten', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Bola basket ukuran 7 standar kompetisi.' },
  { nama: 'Bola Voli Mikasa V330W', brand: 'Mikasa', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Bola voli standar untuk pelajaran olahraga.' },
  { nama: 'Matras Senam Lantai Busa Rebonded', brand: 'Standar PJOK', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Matras ketangkasan busa berlapis oscar tebal 10cm.' },
  { nama: 'Gitar Akustik Yamaha F310', brand: 'Yamaha', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Gitar akustik kayu pelajaran seni musik.' },
  { nama: 'Keyboard Musik Yamaha PSR-E373', brand: 'Yamaha', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Keyboard musik elektronik pelajaran seni.' },
  { nama: 'Audio Mixer Sound System Yamaha MG16XU', brand: 'Yamaha', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Mixing console audio 16 channel aula pertemuan utama.' },
  { nama: 'Microphone Wireless Shure Dual-Channel', brand: 'Shure', category_name: 'Elektronik & IT', is_loanable: true, deskripsi: 'Microphone genggam nirkabel dual-channel pidato/upacara.' },
  { nama: 'Ranjang Pasien UKS + Matras', brand: 'Standar Medis', category_name: 'Olahraga & UKS', is_loanable: false, deskripsi: 'Ranjang besi medis dengan kasur busa untuk ruang UKS.' },
  { nama: 'Kotak P3K Dinding Lengkap', brand: 'Onemed / Masaji', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Kotak P3K lengkap dengan obat-obatan dasar & perban.' },
  { nama: 'Tensimeter Digital Omron HEM-7156', brand: 'Omron', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Alat ukur tekanan darah digital lengan atas UKS.' },
  { nama: 'Kursi Roda Standard Rumah Sakit', brand: 'Gea', category_name: 'Olahraga & UKS', is_loanable: true, deskripsi: 'Kursi roda lipat manual evakuasi medis darurat UKS.' },

  // ── Keamanan, Gedung & Fasilitas Umum ──
  { nama: 'Alat Pemadam Api Ringan (APAR) Powder 3kg', brand: 'Starvvo / Servvo', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Tabung pemadam kebakaran portable powder untuk lab & koridor.' },
  { nama: 'Air Conditioner (AC) Split 1 PK Inverter', brand: 'Panasonic / Daikin', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'AC split pendingin ruang kelas, lab, dan kantor.' },
  { nama: 'Kipas Angin Dinding 16 Inch', brand: 'Cosmos / Miyako', category_name: 'Elektronik & IT', is_loanable: false, deskripsi: 'Wall fan 16 inch untuk sirkulasi udara ruang kelas.' },
  { nama: 'Dispenser Air Galon Bawah', brand: 'Sharp / Sanken', category_name: 'Kantor & TU', is_loanable: false, deskripsi: 'Dispenser air minum galon bawah pemanas dan pendingin.' },
  { nama: 'Genset Listrik Portable Honda EU22i', brand: 'Honda', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Generator set bensin portabel cadangan listrik.' },
  { nama: 'Tangga Aluminium Lipat 2 Meter', brand: 'Krisbow', category_name: 'Keamanan & Gedung', is_loanable: true, deskripsi: 'Tangga aluminium lipat multifungsi perawatan atap/lampu.' },
  { nama: 'Megaphone TOA ZR-2003S Portable', brand: 'TOA', category_name: 'Keamanan & Gedung', is_loanable: true, deskripsi: 'Pengeras suara corong TOA lapangan untuk guru piket/satpam.' },
  { nama: 'Tempat Sampah Injak Pilah Organik & Anorganik', brand: 'Krisbow', category_name: 'Keamanan & Gedung', is_loanable: false, deskripsi: 'Satu pasang tong sampah pilah besar (hijau dan kuning).' },
  { nama: 'Lambang Garuda Pancasila Bingkai Kayu Jati', brand: 'Standar', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Pajangan bingkai ukir lambang negara burung garuda di kelas.' },
  { nama: 'Foto Presiden & Wapres RI Bingkai Jati', brand: 'Standar', category_name: 'Meubelair & Kelas', is_loanable: false, deskripsi: 'Satu pasang bingkai foto Presiden & Wakil Presiden RI.' },
];

function serializeCatalogRow(row: {
  id: string;
  nama: string;
  brand: string;
  categoryName: string;
  isLoanable: boolean;
  deskripsi: string | null;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    nama: row.nama,
    brand: row.brand,
    category_name: row.categoryName,
    is_loanable: row.isLoanable,
    deskripsi: row.deskripsi,
    image_url: row.imageUrl,
    is_active: row.isActive,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    source: 'CENTRAL_LICENSE_SERVER',
  };
}

async function seedDefaultSarprasCatalog(): Promise<{ created: number; updated: number; total: number }> {
  let created = 0;
  let updated = 0;

  for (const item of DEFAULT_SARPRAS_CATALOG_SEED) {
    const cleanName = item.nama.trim();
    const cleanBrand = (item.brand || 'Standar').trim();
    const existing = await prisma.sarprasCatalogMaster.findUnique({
      where: { nama_brand: { nama: cleanName, brand: cleanBrand } },
      select: { id: true },
    });

    if (existing) {
      await prisma.sarprasCatalogMaster.update({
        where: { id: existing.id },
        data: {
          categoryName: item.category_name.trim(),
          isLoanable: item.is_loanable ?? true,
          deskripsi: item.deskripsi ?? null,
          ...(item.image_url !== undefined ? { imageUrl: item.image_url } : {}),
        },
      });
      updated += 1;
    } else {
      await prisma.sarprasCatalogMaster.create({
        data: {
          nama: cleanName,
          brand: cleanBrand,
          categoryName: item.category_name.trim(),
          isLoanable: item.is_loanable ?? true,
          deskripsi: item.deskripsi ?? null,
          imageUrl: item.image_url ?? null,
          isActive: item.is_active ?? true,
        },
      });
      created += 1;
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
   * Di-hit oleh seluruh node Absenta saat membuka Katalog Aset Sarpras (Marketplace).
   * Auto-seed katalog standar nasional sekali bila tabel masih kosong.
   */
  fastify.get('/api/catalog/sarpras', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { search, category, limit } = request.query as {
        search?: string;
        category?: string;
        limit?: string;
      };

      const existingCount = await prisma.sarprasCatalogMaster.count();
      if (existingCount === 0) {
        await seedDefaultSarprasCatalog();
      }

      const where: any = { isActive: true };
      if (category && category !== 'ALL') {
        where.categoryName = category;
      }
      if (search && search.trim().length > 0) {
        const q = search.trim();
        where.OR = [
          { nama: { contains: q, mode: 'insensitive' } },
          { brand: { contains: q, mode: 'insensitive' } },
          { categoryName: { contains: q, mode: 'insensitive' } },
          { deskripsi: { contains: q, mode: 'insensitive' } },
        ];
      }

      const take = Math.min(500, Math.max(1, Number(limit) || 300));
      const rows = await prisma.sarprasCatalogMaster.findMany({
        where,
        orderBy: [{ categoryName: 'asc' }, { nama: 'asc' }],
        take,
      });

      return reply.send({
        success: true,
        source: 'CENTRAL_LICENSE_SERVER',
        total: rows.length,
        data: rows.map(serializeCatalogRow),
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
      const { search, category, include_inactive = 'true' } = request.query as {
        search?: string;
        category?: string;
        include_inactive?: string;
      };

      const where: any = {};
      if (include_inactive !== 'true') where.isActive = true;
      if (category && category !== 'ALL') where.categoryName = category;
      if (search && search.trim().length > 0) {
        const q = search.trim();
        where.OR = [
          { nama: { contains: q, mode: 'insensitive' } },
          { brand: { contains: q, mode: 'insensitive' } },
          { categoryName: { contains: q, mode: 'insensitive' } },
        ];
      }

      const [rows, grouped] = await Promise.all([
        prisma.sarprasCatalogMaster.findMany({
          where,
          orderBy: [{ categoryName: 'asc' }, { nama: 'asc' }],
          take: 500,
        }),
        prisma.sarprasCatalogMaster.groupBy({
          by: ['categoryName'],
          _count: { _all: true },
        }),
      ]);

      return reply.send({
        success: true,
        total: rows.length,
        categories: grouped.map((g) => ({ name: g.categoryName, count: g._count._all })),
        data: rows.map(serializeCatalogRow),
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
        message: `Sinkronisasi Katalog Sarpras Nasional selesai (+${stats.created} baru, ${stats.updated} diperbarui)`,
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
      const body = request.body as { items?: SarprasCatalogPresetItem[] } | SarprasCatalogPresetItem[];
      const items = Array.isArray(body) ? body : body?.items;
      if (!Array.isArray(items) || items.length === 0) {
        return reply.status(400).send({ success: false, message: 'Payload items (array katalog sarpras) wajib diisi.' });
      }

      let created = 0;
      let updated = 0;
      for (const raw of items) {
        if (!raw?.nama?.trim() || !raw?.category_name?.trim()) continue;
        const cleanName = raw.nama.trim();
        const cleanBrand = (raw.brand || 'Standar').trim();
        const existing = await prisma.sarprasCatalogMaster.findUnique({
          where: { nama_brand: { nama: cleanName, brand: cleanBrand } },
          select: { id: true },
        });
        if (existing) {
          await prisma.sarprasCatalogMaster.update({
            where: { id: existing.id },
            data: {
              categoryName: raw.category_name.trim(),
              isLoanable: raw.is_loanable ?? true,
              deskripsi: raw.deskripsi ?? null,
              imageUrl: raw.image_url ?? null,
              isActive: raw.is_active ?? true,
            },
          });
          updated += 1;
        } else {
          await prisma.sarprasCatalogMaster.create({
            data: {
              nama: cleanName,
              brand: cleanBrand,
              categoryName: raw.category_name.trim(),
              isLoanable: raw.is_loanable ?? true,
              deskripsi: raw.deskripsi ?? null,
              imageUrl: raw.image_url ?? null,
              isActive: raw.is_active ?? true,
            },
          });
          created += 1;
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
          categoryName: body.category_name.trim(),
          isLoanable: body.is_loanable ?? true,
          deskripsi: body.deskripsi?.trim() || null,
          imageUrl: body.image_url?.trim() || null,
          isActive: body.is_active ?? true,
        },
      });
      return reply.status(201).send({ success: true, data: serializeCatalogRow(created) });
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
          ...(body.category_name !== undefined ? { categoryName: body.category_name.trim() } : {}),
          ...(body.is_loanable !== undefined ? { isLoanable: Boolean(body.is_loanable) } : {}),
          ...(body.deskripsi !== undefined ? { deskripsi: body.deskripsi?.trim() || null } : {}),
          ...(body.image_url !== undefined ? { imageUrl: body.image_url?.trim() || null } : {}),
          ...(body.is_active !== undefined ? { isActive: Boolean(body.is_active) } : {}),
        },
      });
      return reply.send({ success: true, data: serializeCatalogRow(updated) });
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
};

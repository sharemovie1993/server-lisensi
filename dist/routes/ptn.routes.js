"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ptnRoutes = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const helpers_1 = require("./license/helpers");
const middleware_1 = require("./admin/middleware");
const DEFAULT_NATIONAL_PTN_SEED = [
    {
        nama: 'Institut Teknologi Bandung',
        singkatan: 'ITB',
        jenis: 'PTN',
        kota: 'Bandung',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Sekolah Teknik Elektro dan Informatika (STEI-K)', jenjang: 'S1' },
            { nama: 'Fakultas Teknik Mesin dan Dirgantara (FTMD)', jenjang: 'S1' },
            { nama: 'Fakultas Teknologi Industri (FTI)', jenjang: 'S1' },
            { nama: 'Sekolah Bisnis dan Manajemen (SBM)', jenjang: 'S1' },
            { nama: 'Fakultas Seni Rupa dan Desain (FSRD)', jenjang: 'S1' },
        ],
    },
    {
        nama: 'Universitas Pendidikan Indonesia',
        singkatan: 'UPI',
        jenis: 'PTN',
        kota: 'Bandung',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Ilmu Komputer', jenjang: 'S1' },
            { nama: 'Pendidikan Teknik Elektro', jenjang: 'S1' },
            { nama: 'Pendidikan Teknik Mesin', jenjang: 'S1' },
            { nama: 'Pendidikan Tata Boga', jenjang: 'S1' },
            { nama: 'Akuntansi', jenjang: 'S1' },
            { nama: 'Manajemen Resort dan Leisure', jenjang: 'S1' },
            { nama: 'Bimbingan dan Konseling', jenjang: 'S1' },
        ],
    },
    {
        nama: 'Universitas Padjadjaran',
        singkatan: 'UNPAD',
        jenis: 'PTN',
        kota: 'Sumedang',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknik Informatika', jenjang: 'S1' },
            { nama: 'Akuntansi', jenjang: 'S1' },
            { nama: 'Manajemen', jenjang: 'S1' },
            { nama: 'Ilmu Komunikasi', jenjang: 'S1' },
            { nama: 'Bisnis Digital', jenjang: 'S1' },
            { nama: 'Akuntansi Sektor Publik', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Universitas Indonesia',
        singkatan: 'UI',
        jenis: 'PTN',
        kota: 'Depok',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Ilmu Komputer', jenjang: 'S1' },
            { nama: 'Sistem Informasi', jenjang: 'S1' },
            { nama: 'Teknik Elektro', jenjang: 'S1' },
            { nama: 'Akuntansi', jenjang: 'S1' },
            { nama: 'Administrasi Perkantoran', jenjang: 'D3' },
            { nama: 'Produksi Media', jenjang: 'D4' },
        ],
    },
    {
        nama: 'IPB University',
        singkatan: 'IPB',
        jenis: 'PTN',
        kota: 'Bogor',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Ilmu Komputer', jenjang: 'S1' },
            { nama: 'Teknologi Rekayasa Perangkat Lunak', jenjang: 'D4' },
            { nama: 'Teknologi Rekayasa Komputer', jenjang: 'D4' },
            { nama: 'Manajemen Industri Jasa Makanan dan Gizi', jenjang: 'D4' },
            { nama: 'Akuntansi', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Universitas Gadjah Mada',
        singkatan: 'UGM',
        jenis: 'PTN',
        kota: 'Yogyakarta',
        provinsi: 'DI Yogyakarta',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Ilmu Komputer', jenjang: 'S1' },
            { nama: 'Teknologi Rekayasa Perangkat Lunak', jenjang: 'D4' },
            { nama: 'Teknologi Rekayasa Elektro', jenjang: 'D4' },
            { nama: 'Teknologi Rekayasa Mesin', jenjang: 'D4' },
            { nama: 'Akuntansi Sektor Publik', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Institut Teknologi Sepuluh Nopember',
        singkatan: 'ITS',
        jenis: 'PTN',
        kota: 'Surabaya',
        provinsi: 'Jawa Timur',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknik Informatika', jenjang: 'S1' },
            { nama: 'Teknik Elektro', jenjang: 'S1' },
            { nama: 'Teknik Mesin', jenjang: 'S1' },
            { nama: 'Teknologi Rekayasa Otomasi', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Universitas Singaperbangsa Karawang',
        singkatan: 'UNSIKA',
        jenis: 'PTN',
        kota: 'Karawang',
        provinsi: 'Jawa Barat',
        akreditasi: 'BAIK_SEKALI',
        prodi: [
            { nama: 'Informatika', jenjang: 'S1' },
            { nama: 'Sistem Informasi', jenjang: 'S1' },
            { nama: 'Teknik Elektro', jenjang: 'S1' },
            { nama: 'Teknik Mesin', jenjang: 'S1' },
            { nama: 'Teknik Industri', jenjang: 'S1' },
            { nama: 'Akuntansi', jenjang: 'S1' },
            { nama: 'Manajemen', jenjang: 'S1' },
        ],
    },
    {
        nama: 'Universitas Siliwangi',
        singkatan: 'UNSIL',
        jenis: 'PTN',
        kota: 'Tasikmalaya',
        provinsi: 'Jawa Barat',
        akreditasi: 'BAIK_SEKALI',
        prodi: [
            { nama: 'Informatika', jenjang: 'S1' },
            { nama: 'Teknik Elektro', jenjang: 'S1' },
            { nama: 'Akuntansi', jenjang: 'S1' },
            { nama: 'Manajemen', jenjang: 'S1' },
        ],
    },
    {
        nama: 'Universitas Diponegoro',
        singkatan: 'UNDIP',
        jenis: 'PTN',
        kota: 'Semarang',
        provinsi: 'Jawa Tengah',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Informatika', jenjang: 'S1' },
            { nama: 'Teknik Komputer', jenjang: 'S1' },
            { nama: 'Teknologi Rekayasa Otomasi', jenjang: 'D4' },
            { nama: 'Akuntansi Perpajakan', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Universitas Brawijaya',
        singkatan: 'UB',
        jenis: 'PTN',
        kota: 'Malang',
        provinsi: 'Jawa Timur',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknik Informatika', jenjang: 'S1' },
            { nama: 'Sistem Informasi', jenjang: 'S1' },
            { nama: 'Teknologi Informasi', jenjang: 'D3' },
            { nama: 'Manajemen Perhotelan', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Politeknik Negeri Bandung',
        singkatan: 'POLBAN',
        jenis: 'POLITEKNIK',
        kota: 'Bandung',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknik Informatika', jenjang: 'D4' },
            { nama: 'Teknik Informatika', jenjang: 'D3' },
            { nama: 'Teknik Otomasi Industri', jenjang: 'D4' },
            { nama: 'Teknik Elektronika', jenjang: 'D4' },
            { nama: 'Teknik Mesin', jenjang: 'D3' },
            { nama: 'Akuntansi Manajemen Pemerintahan', jenjang: 'D4' },
            { nama: 'Usaha Perjalanan Wisata', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Politeknik Manufaktur Bandung',
        singkatan: 'POLMAN',
        jenis: 'POLITEKNIK',
        kota: 'Bandung',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknologi Rekayasa Manufaktur', jenjang: 'D4' },
            { nama: 'Teknologi Rekayasa Otomasi', jenjang: 'D4' },
            { nama: 'Teknologi Rekayasa Informatika Industri', jenjang: 'D4' },
            { nama: 'Teknik Pembuatan Perkakas Presisi', jenjang: 'D3' },
        ],
    },
    {
        nama: 'Politeknik Negeri Jakarta',
        singkatan: 'PNJ',
        jenis: 'POLITEKNIK',
        kota: 'Depok',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknik Informatika', jenjang: 'D4' },
            { nama: 'Teknik Multimedia dan Jaringan', jenjang: 'D4' },
            { nama: 'Teknik Otomasi Listrik Industri', jenjang: 'D4' },
            { nama: 'Teknik Mesin', jenjang: 'D3' },
            { nama: 'Akuntansi Keuangan', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Politeknik Negeri Subang',
        singkatan: 'POLSUB',
        jenis: 'POLITEKNIK',
        kota: 'Subang',
        provinsi: 'Jawa Barat',
        akreditasi: 'BAIK_SEKALI',
        prodi: [
            { nama: 'Sistem Informasi', jenjang: 'D3' },
            { nama: 'Teknologi Rekayasa Perangkat Lunak', jenjang: 'D4' },
            { nama: 'Pemeliharaan Mesin', jenjang: 'D3' },
            { nama: 'Agroindustri', jenjang: 'D3' },
        ],
    },
    {
        nama: 'Politeknik Negeri Indramayu',
        singkatan: 'POLINDRA',
        jenis: 'POLITEKNIK',
        kota: 'Indramayu',
        provinsi: 'Jawa Barat',
        akreditasi: 'BAIK_SEKALI',
        prodi: [
            { nama: 'Rekayasa Perangkat Lunak', jenjang: 'D4' },
            { nama: 'Teknik Informatika', jenjang: 'D3' },
            { nama: 'Teknik Mesin', jenjang: 'D3' },
            { nama: 'Teknik Pendingin dan Tata Udara', jenjang: 'D3' },
        ],
    },
    {
        nama: 'Politeknik Elektronika Negeri Surabaya',
        singkatan: 'PENS',
        jenis: 'POLITEKNIK',
        kota: 'Surabaya',
        provinsi: 'Jawa Timur',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknik Informatika', jenjang: 'D4' },
            { nama: 'Teknik Elektronika', jenjang: 'D4' },
            { nama: 'Teknik Mekatronika', jenjang: 'D4' },
            { nama: 'Teknik Telekomunikasi', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Politeknik Pariwisata NHI Bandung',
        singkatan: 'POLTEKPAR NHI',
        jenis: 'POLITEKNIK',
        kota: 'Bandung',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Pengelolaan Perhotelan', jenjang: 'D4' },
            { nama: 'Seni Kuliner', jenjang: 'D3' },
            { nama: 'Seni Pengolahan Patiseri', jenjang: 'D3' },
            { nama: 'Tata Hidang', jenjang: 'D3' },
        ],
    },
    {
        nama: 'UIN Sunan Gunung Djati Bandung',
        singkatan: 'UIN SGD',
        jenis: 'PTKIN',
        kota: 'Bandung',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Teknik Informatika', jenjang: 'S1' },
            { nama: 'Teknik Elektro', jenjang: 'S1' },
            { nama: 'Akuntansi Syariah', jenjang: 'S1' },
            { nama: 'Manajemen', jenjang: 'S1' },
            { nama: 'Psikologi', jenjang: 'S1' },
        ],
    },
    {
        nama: 'Politeknik Keuangan Negara STAN',
        singkatan: 'PKN STAN',
        jenis: 'KEDINASAN',
        kota: 'Tangerang Selatan',
        provinsi: 'Banten',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Akuntansi Sektor Publik', jenjang: 'D4' },
            { nama: 'Manajemen Keuangan Negara', jenjang: 'D4' },
            { nama: 'Manajemen Aset Publik', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Politeknik Statistika STIS',
        singkatan: 'STIS',
        jenis: 'KEDINASAN',
        kota: 'Jakarta',
        provinsi: 'DKI Jakarta',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Komputasi Statistik', jenjang: 'D4' },
            { nama: 'Statistika', jenjang: 'D4' },
        ],
    },
    {
        nama: 'Telkom University',
        singkatan: 'TEL-U',
        jenis: 'PTS',
        kota: 'Bandung',
        provinsi: 'Jawa Barat',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Informatika', jenjang: 'S1' },
            { nama: 'Rekayasa Perangkat Lunak', jenjang: 'S1' },
            { nama: 'Teknik Telekomunikasi', jenjang: 'S1' },
            { nama: 'Sistem Informasi', jenjang: 'S1' },
            { nama: 'Akuntansi', jenjang: 'S1' },
        ],
    },
    {
        nama: 'Universitas Bina Nusantara',
        singkatan: 'BINUS',
        jenis: 'PTS',
        kota: 'Jakarta',
        provinsi: 'DKI Jakarta',
        akreditasi: 'UNGGUL',
        prodi: [
            { nama: 'Computer Science', jenjang: 'S1' },
            { nama: 'Information Systems', jenjang: 'S1' },
            { nama: 'Accounting', jenjang: 'S1' },
            { nama: 'Management', jenjang: 'S1' },
        ],
    },
];
function loadNationalCatalogDataset() {
    const candidates = [
        path_1.default.resolve(process.cwd(), 'prisma/data/ptn_indonesia_catalog.json'),
        path_1.default.resolve(__dirname, '../../prisma/data/ptn_indonesia_catalog.json'),
    ];
    for (const filePath of candidates) {
        try {
            if (fs_1.default.existsSync(filePath)) {
                const raw = fs_1.default.readFileSync(filePath, 'utf8');
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed;
                }
            }
        }
        catch {
            // fallback to embedded preset
        }
    }
    return DEFAULT_NATIONAL_PTN_SEED;
}
/**
 * Fast batch upsert for large catalogs (4,500+ campuses & 16,000+ prodi in < 1s).
 */
async function batchSeedCatalogItems(items) {
    const dedupPtn = new Map();
    for (const item of items) {
        const nama = String(item.nama || '').trim();
        if (!nama)
            continue;
        if (!dedupPtn.has(nama)) {
            dedupPtn.set(nama, { ...item, nama });
        }
    }
    const ptnRows = Array.from(dedupPtn.values()).map((item) => ({
        nama: item.nama,
        singkatan: item.singkatan?.trim() || null,
        jenis: item.jenis || 'PTN',
        kota: item.kota?.trim() || null,
        provinsi: item.provinsi?.trim() || null,
        akreditasi: item.akreditasi?.trim() || null,
        website: item.website?.trim() || null,
        catatan: item.catatan?.trim() || null,
        isActive: true,
    }));
    let createdPtn = 0;
    const CHUNK_PTN = 1000;
    for (let i = 0; i < ptnRows.length; i += CHUNK_PTN) {
        const res = await helpers_1.prisma.ptnKatalog.createMany({
            data: ptnRows.slice(i, i + CHUNK_PTN),
            skipDuplicates: true,
        });
        createdPtn += res.count;
    }
    const allPtn = await helpers_1.prisma.ptnKatalog.findMany({
        select: { id: true, nama: true },
    });
    const idByNama = new Map(allPtn.map((p) => [p.nama, p.id]));
    const prodiRows = [];
    for (const item of dedupPtn.values()) {
        const ptnId = idByNama.get(item.nama);
        if (!ptnId || !Array.isArray(item.prodi))
            continue;
        for (const pr of item.prodi) {
            const pNama = String(pr.nama || '').trim();
            if (!pNama)
                continue;
            prodiRows.push({
                ptnId,
                nama: pNama,
                jenjang: String(pr.jenjang || 'S1').trim().toUpperCase(),
                akreditasi: pr.akreditasi?.trim() || null,
                dayaTampung: typeof pr.dayaTampung === 'number' ? pr.dayaTampung : null,
            });
        }
    }
    let createdProdi = 0;
    const CHUNK_PRODI = 2000;
    for (let i = 0; i < prodiRows.length; i += CHUNK_PRODI) {
        const res = await helpers_1.prisma.ptnProdi.createMany({
            data: prodiRows.slice(i, i + CHUNK_PRODI),
            skipDuplicates: true,
        });
        createdProdi += res.count;
    }
    return {
        createdPtn,
        updatedPtn: ptnRows.length - createdPtn,
        createdProdi,
        totalDatasetKampus: ptnRows.length,
        totalDatasetProdi: prodiRows.length,
    };
}
async function upsertCatalogItems(items) {
    let createdPtn = 0;
    let updatedPtn = 0;
    let createdProdi = 0;
    for (const item of items) {
        const nama = String(item.nama || '').trim();
        if (!nama)
            continue;
        const existing = await helpers_1.prisma.ptnKatalog.findUnique({ where: { nama }, select: { id: true } });
        const ptn = await helpers_1.prisma.ptnKatalog.upsert({
            where: { nama },
            create: {
                nama,
                singkatan: item.singkatan?.trim() || null,
                jenis: item.jenis || 'PTN',
                kota: item.kota?.trim() || null,
                provinsi: item.provinsi?.trim() || null,
                akreditasi: item.akreditasi?.trim() || null,
                website: item.website?.trim() || null,
                catatan: item.catatan?.trim() || null,
                isActive: true,
            },
            update: {
                ...(item.singkatan !== undefined ? { singkatan: item.singkatan?.trim() || null } : {}),
                ...(item.jenis ? { jenis: item.jenis } : {}),
                ...(item.kota !== undefined ? { kota: item.kota?.trim() || null } : {}),
                ...(item.provinsi !== undefined ? { provinsi: item.provinsi?.trim() || null } : {}),
                ...(item.akreditasi !== undefined ? { akreditasi: item.akreditasi?.trim() || null } : {}),
                ...(item.website !== undefined ? { website: item.website?.trim() || null } : {}),
                ...(item.catatan !== undefined ? { catatan: item.catatan?.trim() || null } : {}),
                isActive: true,
            },
        });
        if (existing)
            updatedPtn += 1;
        else
            createdPtn += 1;
        if (Array.isArray(item.prodi) && item.prodi.length > 0) {
            const validProdi = item.prodi
                .map((pr) => ({
                ptnId: ptn.id,
                nama: String(pr.nama || '').trim(),
                jenjang: String(pr.jenjang || 'S1').trim().toUpperCase(),
                akreditasi: pr.akreditasi?.trim() || null,
                dayaTampung: typeof pr.dayaTampung === 'number' ? pr.dayaTampung : null,
            }))
                .filter((pr) => pr.nama.length > 0);
            if (validProdi.length > 0) {
                const res = await helpers_1.prisma.ptnProdi.createMany({
                    data: validProdi,
                    skipDuplicates: true,
                });
                createdProdi += res.count;
            }
        }
    }
    return { createdPtn, updatedPtn, createdProdi };
}
const ptnRoutes = async (fastify) => {
    // =========================================================================
    // 1. PUBLIC / CLIENT ABSENTA FETCH ENDPOINTS (Reference Data Hub)
    // =========================================================================
    /**
     * GET /api/catalog/ptn
     * Di-hit oleh node-node Absenta saat sinkronisasi Direktori PTN/PTS & Prodi.
     * Auto-seed preset nasional sekali bila tabel masih kosong.
     */
    fastify.get('/api/catalog/ptn', async (request, reply) => {
        try {
            const { search, jenis, include_prodi = 'true', page, limit } = request.query;
            const totalExisting = await helpers_1.prisma.ptnKatalog.count();
            if (totalExisting === 0) {
                const dataset = loadNationalCatalogDataset();
                await batchSeedCatalogItems(dataset);
            }
            const where = { isActive: true };
            if (jenis && jenis !== 'ALL') {
                where.jenis = jenis;
            }
            if (search && search.trim().length > 0) {
                const q = search.trim();
                where.OR = [
                    { nama: { contains: q, mode: 'insensitive' } },
                    { singkatan: { contains: q, mode: 'insensitive' } },
                    { kota: { contains: q, mode: 'insensitive' } },
                    { provinsi: { contains: q, mode: 'insensitive' } },
                    {
                        prodi: {
                            some: {
                                nama: { contains: q, mode: 'insensitive' },
                                isActive: true,
                            },
                        },
                    },
                ];
            }
            const shouldIncludeProdi = include_prodi === 'true' || include_prodi === true;
            const parsedLimit = limit ? Math.min(Math.max(parseInt(limit, 10) || 50, 1), 500) : undefined;
            const parsedPage = page ? Math.max(parseInt(page, 10) || 1, 1) : 1;
            const [list, filteredTotal, groupedJenis, totalProdiCount] = await Promise.all([
                helpers_1.prisma.ptnKatalog.findMany({
                    where,
                    include: shouldIncludeProdi
                        ? {
                            prodi: {
                                where: { isActive: true },
                                orderBy: [{ jenjang: 'asc' }, { nama: 'asc' }],
                            },
                        }
                        : undefined,
                    orderBy: [{ jenis: 'asc' }, { nama: 'asc' }],
                    ...(parsedLimit ? { skip: (parsedPage - 1) * parsedLimit, take: parsedLimit } : {}),
                }),
                helpers_1.prisma.ptnKatalog.count({ where }),
                helpers_1.prisma.ptnKatalog.groupBy({
                    by: ['jenis'],
                    where: { isActive: true },
                    _count: { _all: true },
                }),
                helpers_1.prisma.ptnProdi.count({ where: { isActive: true } }),
            ]);
            const byJenis = {};
            let totalKampusAll = 0;
            for (const g of groupedJenis) {
                byJenis[g.jenis] = g._count._all;
                totalKampusAll += g._count._all;
            }
            const ptnPoli = (byJenis['PTN'] || 0) + (byJenis['POLITEKNIK'] || 0);
            return reply.send({
                success: true,
                message: 'Katalog Master Perguruan Tinggi berhasil dimuat',
                total: filteredTotal,
                pagination: parsedLimit
                    ? {
                        page: parsedPage,
                        limit: parsedLimit,
                        total: filteredTotal,
                        totalPages: Math.max(1, Math.ceil(filteredTotal / parsedLimit)),
                    }
                    : undefined,
                summary: {
                    totalKampus: totalKampusAll,
                    ptnPoli,
                    ptsLain: totalKampusAll - ptnPoli,
                    totalProdi: totalProdiCount,
                    byJenis,
                },
                data: list,
            });
        }
        catch (err) {
            return reply.status(500).send({
                success: false,
                message: 'Gagal memuat katalog PTN/PTS dari Server Lisensi.',
                error: err?.message,
            });
        }
    });
    // =========================================================================
    // 2. ADMIN HQ STAGING & BULK IMPORT ENDPOINTS
    // =========================================================================
    /** POST /api/admin/catalog/ptn/seed-national */
    fastify.post('/api/admin/catalog/ptn/seed-national', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const dataset = loadNationalCatalogDataset();
            const stats = await batchSeedCatalogItems(dataset);
            return reply.send({
                success: true,
                message: `Sinkron Katalog Nasional selesai (+${stats.createdPtn} kampus baru, +${stats.createdProdi} prodi baru dari total ${stats.totalDatasetKampus} kampus & ${stats.totalDatasetProdi} prodi)`,
                data: stats,
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal seed katalog nasional', error: err?.message });
        }
    });
    /** POST /api/admin/catalog/ptn/bulk-import — Staging massal PTN/PTS + Prodi dari JSON */
    fastify.post('/api/admin/catalog/ptn/bulk-import', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const body = request.body;
            const items = Array.isArray(body) ? body : body?.items;
            if (!Array.isArray(items) || items.length === 0) {
                return reply.status(400).send({ success: false, message: 'Payload items (array PTN/PTS) wajib diisi.' });
            }
            const stats = await upsertCatalogItems(items);
            return reply.send({
                success: true,
                message: `Bulk import selesai (+${stats.createdPtn} kampus baru, ${stats.updatedPtn} diperbarui, +${stats.createdProdi} prodi baru)`,
                data: stats,
            });
        }
        catch (err) {
            return reply.status(400).send({ success: false, message: 'Gagal bulk import katalog PTN/PTS', error: err?.message });
        }
    });
    /** POST /api/admin/catalog/ptn */
    fastify.post('/api/admin/catalog/ptn', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const item = request.body;
            if (!item?.nama?.trim()) {
                return reply.status(400).send({ success: false, message: 'Nama Perguruan Tinggi wajib diisi.' });
            }
            await upsertCatalogItems([item]);
            const created = await helpers_1.prisma.ptnKatalog.findUnique({
                where: { nama: item.nama.trim() },
                include: { prodi: true },
            });
            return reply.status(201).send({ success: true, data: created });
        }
        catch (err) {
            return reply.status(400).send({ success: false, message: 'Gagal menyimpan Perguruan Tinggi', error: err?.message });
        }
    });
    /** PUT /api/admin/catalog/ptn/:id */
    fastify.put('/api/admin/catalog/ptn/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const { id } = request.params;
            const body = request.body;
            const updated = await helpers_1.prisma.ptnKatalog.update({
                where: { id },
                data: {
                    ...(body.nama !== undefined ? { nama: String(body.nama).trim() } : {}),
                    ...(body.singkatan !== undefined ? { singkatan: body.singkatan?.trim() || null } : {}),
                    ...(body.jenis !== undefined ? { jenis: body.jenis } : {}),
                    ...(body.kota !== undefined ? { kota: body.kota?.trim() || null } : {}),
                    ...(body.provinsi !== undefined ? { provinsi: body.provinsi?.trim() || null } : {}),
                    ...(body.akreditasi !== undefined ? { akreditasi: body.akreditasi?.trim() || null } : {}),
                    ...(body.website !== undefined ? { website: body.website?.trim() || null } : {}),
                    ...(body.catatan !== undefined ? { catatan: body.catatan?.trim() || null } : {}),
                    ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
                },
                include: {
                    prodi: {
                        where: { isActive: true },
                        orderBy: [{ jenjang: 'asc' }, { nama: 'asc' }],
                    },
                },
            });
            return reply.send({ success: true, data: updated });
        }
        catch (err) {
            return reply.status(400).send({ success: false, message: 'Gagal memperbarui Perguruan Tinggi', error: err?.message });
        }
    });
    /** DELETE /api/admin/catalog/ptn/:id */
    fastify.delete('/api/admin/catalog/ptn/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const { id } = request.params;
            await helpers_1.prisma.ptnKatalog.delete({ where: { id } });
            return reply.send({ success: true, message: 'Perguruan Tinggi berhasil dihapus.' });
        }
        catch (err) {
            return reply.status(400).send({ success: false, message: 'Gagal menghapus Perguruan Tinggi', error: err?.message });
        }
    });
    /** POST /api/admin/catalog/ptn/:ptnId/prodi */
    fastify.post('/api/admin/catalog/ptn/:ptnId/prodi', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const { ptnId } = request.params;
            const body = request.body;
            const nama = String(body?.nama || '').trim();
            if (!nama) {
                return reply.status(400).send({ success: false, message: 'Nama Program Studi wajib diisi.' });
            }
            const jenjang = String(body?.jenjang || 'S1').trim().toUpperCase();
            const dayaTampung = body?.dayaTampung !== undefined && body?.dayaTampung !== null && String(body.dayaTampung).trim() !== ''
                ? Number(body.dayaTampung)
                : null;
            const created = await helpers_1.prisma.ptnProdi.upsert({
                where: {
                    ptnId_nama_jenjang: {
                        ptnId,
                        nama,
                        jenjang,
                    },
                },
                create: {
                    ptnId,
                    nama,
                    jenjang,
                    akreditasi: body?.akreditasi?.trim() || null,
                    dayaTampung: Number.isFinite(dayaTampung) ? dayaTampung : null,
                    isActive: true,
                },
                update: {
                    akreditasi: body?.akreditasi?.trim() || null,
                    dayaTampung: Number.isFinite(dayaTampung) ? dayaTampung : null,
                    isActive: true,
                },
            });
            return reply.status(201).send({ success: true, data: created });
        }
        catch (err) {
            return reply.status(400).send({ success: false, message: 'Gagal menyimpan Program Studi', error: err?.message });
        }
    });
    /** DELETE /api/admin/catalog/prodi/:id */
    fastify.delete('/api/admin/catalog/prodi/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const { id } = request.params;
            await helpers_1.prisma.ptnProdi.delete({ where: { id } });
            return reply.send({ success: true, message: 'Program Studi berhasil dihapus.' });
        }
        catch (err) {
            return reply.status(400).send({ success: false, message: 'Gagal menghapus Program Studi', error: err?.message });
        }
    });
};
exports.ptnRoutes = ptnRoutes;

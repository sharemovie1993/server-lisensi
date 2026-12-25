import React, { useEffect } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Fingerprint,
  Globe,
  GraduationCap,
  Layers,
  MessageCircle,
  PlayCircle,
  Server,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';

const PILLARS = [
  {
    icon: Fingerprint,
    badge: 'Presensi Real-Time',
    title: 'Presensi Gerbang, Biometrik & KBM',
    desc: 'Absensi gerbang via RFID/Wajah/QR, presensi KBM per jam pelajaran, deteksi terlambat otomatis, dan notifikasi WhatsApp langsung ke orang tua dalam hitungan detik.',
    points: ['Sinkronisasi Terminal RFID & Face Recognition', 'Notifikasi WhatsApp Otomatis ke Orang Tua', 'Rekapitulasi Kehadiran Guru & Siswa Harian'],
    accent: 'bg-blue-50 text-blue-700 border-blue-200',
    iconBg: 'from-blue-600 to-indigo-600',
  },
  {
    icon: BookOpen,
    badge: 'Akademik & Rapor',
    title: 'Kurikulum Merdeka, CBT & e-Rapor',
    desc: 'Manajemen struktur kurikulum, jadwal pelajaran, kontrak KBM, bank soal & ujian CBT anti-curang, hingga cetak Rapor Kurikulum Merdeka & Transkrip Nilai siap tandatangan elektronik.',
    points: ['Integrasi Sinkronisasi Data Dapodik (Siswa & GTK)', 'Penilaian Sumatif, P5, & Cetak Rapor WYSIWYG', 'Papan Pantau Progres Input Nilai Guru Real-Time'],
    accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    iconBg: 'from-indigo-600 to-violet-600',
  },
  {
    icon: Wrench,
    badge: 'Khusus SMK & Vokasi',
    title: 'PKL/Hubin, UKK, BKK & Teaching Factory',
    desc: 'Dirancang mendalam untuk kebutuhan SMK: manajemen penempatan PKL berbasis GPS, sertifikasi UKK berstandar SKKNI, Tracer Study BMW alumni, Bursa Kerja Khusus (BKK), dan TEFA.',
    points: ['Sebaran DUDI, Jurnal PKL & e-Sertifikat Ber-QR', 'Skema Sertifikasi UKK & Verifikasi Keaslian Publik', 'Tracer Study Alumni BMW & Showcase Jurusan'],
    accent: 'bg-sky-50 text-sky-700 border-sky-200',
    iconBg: 'from-sky-600 to-blue-600',
  },
  {
    icon: Shield,
    badge: 'Karakter & Layanan',
    title: 'Kesiswaan, Ketarunaan, Ekskul & BPBK',
    desc: 'Pembinaan karakter terukur melalui 7 Kebiasaan Anak Indonesia Hebat (KAIH), 4 Pilar Ketarunaan, Ekologi/Adiwiyata, manajemen Ekstrakurikuler, hingga layanan konseling BPBK terisolasi.',
    points: ['Poin Prestasi & Disiplin Terintegrasi Orang Tua', 'Analitik Pembiasaan (Per Bulan, Semester & Tahun)', 'Batas Domain Privasi Ketat untuk Konseling BPBK'],
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
    iconBg: 'from-amber-500 to-orange-600',
  },
  {
    icon: Globe,
    badge: 'Transparansi Publik',
    title: 'Portal Web Resmi Sekolah (.sch.id)',
    desc: 'Setiap sekolah langsung mendapatkan portal web publik modern: Profil & Berita (Auto-Post FB/IG), Showcase Jurusan & Denah Kelas, Statistik Program Sekolah, PPID, & Verifikasi Dokumen.',
    points: ['Custom Domain .sch.id + SSL Otomatis via EduHosta', 'Posting Berita ke Website, Facebook & Instagram', 'Verifikasi QR Sertifikat & Pengumuman Kelulusan'],
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBg: 'from-emerald-600 to-teal-600',
  },
  {
    icon: Smartphone,
    badge: 'Mobile Ecosystem',
    title: 'Aplikasi Android Guru, Siswa & Orang Tua',
    desc: 'Akses mudah dari genggaman dengan aplikasi Android native ringan + OTA Updates: presensi mobile, jadwal mengajar, pemantauan kehadiran anak, hingga notifikasi sekolah.',
    points: ['Dashboard Khusus Peran (Kepsek, Guru, Siswa, Ortu)', 'Pembaruan Otomatis (OTA) Tanpa Ribet Install Ulang', 'Performa Ringan Berstandar Core Web Vitals'],
    accent: 'bg-rose-50 text-rose-700 border-rose-200',
    iconBg: 'from-rose-500 to-pink-600',
  },
];

const DEPLOY_MODES = [
  {
    name: 'Cloud SaaS Sekolah',
    badge: 'Paling Cepat Aktif',
    icon: Cloud,
    highlight: false,
    desc: 'Tanpa perlu membeli server fisik. Sekolah langsung aktif dalam hitungan jam dengan infrastruktur cloud terkelola & backup harian otomatis.',
    features: [
      'Subdomain *.absenta.id atau Custom Domain .sch.id',
      'SSL/HTTPS Otomatis & Backup Database Harian',
      'Update Fitur & Keamanan Otomatis Tanpa Downtime',
      'Cocok untuk SD, SMP, SMA, & SMK Skala 100 – 1.500 Siswa',
    ],
    cta: 'Konsultasi Paket Cloud',
  },
  {
    name: 'Hybrid On-Premise + Cloud Gateway',
    badge: 'Direkomendasikan untuk SMK / Sekolah Besar',
    icon: Server,
    highlight: true,
    desc: 'Server lokal di sekolah untuk kecepatan LAN (ujian CBT & mesin absensi tetap jalan meski internet mati), terhubung aman ke publik melalui Tunnel terenkripsi.',
    features: [
      'Performa LAN Super Cepat untuk CBT & Terminal Gerbang',
      'Akses Publik Aman via WireGuard Tunnel & Custom Domain',
      'Kepemilikan Data Penuh di Server Lokal Sekolah',
      'Cocok untuk Sekolah 600 – 3.000+ Siswa & Lab CBT Besar',
    ],
    cta: 'Jadwalkan Demo & RAB',
  },
];

export default function AbsentaProductLanding() {
  useEffect(() => {
    document.title = 'ABSENTA — Ekosistem Digitalisasi Sekolah Terpadu | PT Baraya Teknologi Indonesia';
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 font-sans antialiased overflow-x-hidden">
      {/* Top Brand Accent Strip */}
      <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500" />

      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="ABSENTA"
              className="h-9 w-9 rounded-xl object-contain shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="min-w-0">
              <div className="text-base font-black tracking-tight text-slate-900 leading-none">ABSENTA</div>
              <div className="text-[10px] font-semibold text-blue-600 truncate mt-0.5">
                Smart School Ecosystem
              </div>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <button type="button" onClick={() => scrollTo('modul')} className="hover:text-blue-600 transition cursor-pointer">
              Modul &amp; Fitur
            </button>
            <button type="button" onClick={() => scrollTo('arsitektur')} className="hover:text-blue-600 transition cursor-pointer">
              Model Layanan
            </button>
            <button type="button" onClick={() => scrollTo('showcase')} className="hover:text-blue-600 transition cursor-pointer">
              Live Showcase
            </button>
            <a
              href="https://portal.absenta.id"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-600 transition"
            >
              Client Portal
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://demo.absenta.id"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold transition"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Live Demo</span>
            </a>
            <a
              href="https://wa.me/6287779937341?text=Halo%20Tim%20Absenta%2C%20saya%20ingin%20berkonsultasi%20atau%20mencoba%20demo%20Absenta%20untuk%20sekolah%20kami."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm shadow-blue-600/20 transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Hubungi Tim</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section (Full Light Modern) */}
        <section className="relative bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/70 border-b border-slate-200/80 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-28 w-96 h-96 rounded-full bg-blue-200/40 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-28 w-96 h-96 rounded-full bg-indigo-200/35 blur-3xl"
          />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-12">
            <div className="max-w-3xl space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-blue-200 shadow-2xs text-xs font-bold text-blue-700">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Platform Digitalisasi Sekolah Terpadu • SD, SMP, SMA &amp; SMK</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.12] text-slate-900">
                Satu Ekosistem Cerdas untuk{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600">
                  Presensi, Akademik, Vokasi &amp; Portal Resmi Sekolah
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                <strong className="text-slate-900">ABSENTA</strong> menyatukan seluruh operasional sekolah dalam satu
                platform modern — mulai dari presensi biometrik gerbang &amp; KBM, Rapor Kurikulum Merdeka, PKL &amp;
                UKK SMK, Sarpras, BPBK, hingga Portal Web Resmi <code className="font-mono font-bold text-blue-700">.sch.id</code>{' '}
                dan Aplikasi Android.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="https://demo.absenta.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/25 transition"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>Coba Live Demo Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="https://wa.me/6287779937341?text=Halo%20Tim%20Absenta%2C%20saya%20ingin%20meminta%20penawaran%20%26%20RAB%20implementasi%20Absenta%20untuk%20sekolah%20kami."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold shadow-2xs transition"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>Minta Penawaran &amp; RAB</span>
                </a>
              </div>
            </div>

            {/* 4 Highlight Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                { val: '30+ Modul', label: 'Terintegrasi Penuh', sub: 'Satu database SSOT tanpa input ganda' },
                { val: 'Multi-Role', label: 'Dashboard Adaptif', sub: 'Kepsek, Wakasek, Kaprog, Walas, Guru, Siswa, Ortu' },
                { val: 'Dapodik Sync', label: 'Sinkronisasi Cepat', sub: 'Tarik & padankan data Siswa & GTK otomatis' },
                { val: 'Hybrid Ready', label: 'Cloud & On-Premise', sub: 'Stabil untuk CBT & absensi gerbang 24/7' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-1"
                >
                  <div className="text-xl sm:text-2xl font-black text-blue-700">{s.val}</div>
                  <div className="text-xs font-extrabold text-slate-900">{s.label}</div>
                  <div className="text-[11px] text-slate-500">{s.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6 Pilar Modul Utama */}
        <section id="modul" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
              <Layers className="w-3.5 h-3.5" />
              <span>Ekosistem Modul Lengkap</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Semua Kebutuhan Operasional Sekolah dalam Satu Platform
            </h2>
            <p className="text-sm text-slate-500">
              Dirancang dari pengalaman nyata di lapangan agar mudah digunakan oleh seluruh civitas akademika.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl bg-white border border-slate-200/90 hover:border-blue-300 hover:shadow-lg transition-all p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.iconBg} text-white flex items-center justify-center shadow-sm`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-lg border text-[10px] font-extrabold ${item.accent}`}>
                        {item.badge}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900 leading-snug">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>

                  <ul className="space-y-1.5 pt-3 border-t border-slate-100">
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-[11px] font-medium text-slate-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Model Deployment: Cloud SaaS vs Hybrid */}
        <section id="arsitektur" className="bg-slate-50/80 border-y border-slate-200/80 py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
                <Server className="w-3.5 h-3.5" />
                <span>Fleksibilitas Arsitektur</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Pilih Skema Implementasi Sesuai Skala Sekolah
              </h2>
              <p className="text-sm text-slate-500">
                Dukungan administrasi lengkap (Faktur Resmi, Invoice SPJ, &amp; Dokumen Elektronik) untuk pengadaan dana BOS/RKAS.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {DEPLOY_MODES.map((mode) => {
                const Icon = mode.icon;
                return (
                  <div
                    key={mode.name}
                    className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 border transition ${
                      mode.highlight
                        ? 'bg-white border-blue-400 shadow-lg shadow-blue-900/5 ring-1 ring-blue-500/20'
                        : 'bg-white border-slate-200 shadow-xs'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
                          <Icon className="w-6 h-6" />
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                            mode.highlight
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {mode.badge}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-xl font-black text-slate-900">{mode.name}</h3>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">{mode.desc}</p>
                      </div>

                      <ul className="space-y-2.5 pt-2">
                        {mode.features.map((f) => (
                          <li key={f} className="flex items-start gap-2.5 text-xs text-slate-700 font-medium">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <a
                      href={`https://wa.me/6287779937341?text=${encodeURIComponent(
                        `Halo Tim Absenta, saya tertarik dengan skema ${mode.name} untuk sekolah kami.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold transition w-full ${
                        mode.highlight
                          ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{mode.cta}</span>
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Live Showcase & Implementasi Nyata */}
        <section id="showcase" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="rounded-3xl bg-gradient-to-br from-blue-50 via-white to-indigo-50 border border-blue-200/80 p-6 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-xs">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-700">
                <Award className="w-4 h-4 text-amber-500" />
                <span>Implementasi Nyata &amp; Live Demo</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Lihat Langsung Absenta Berjalan di Lingkungan Sekolah
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Coba langsung ekosistem aplikasi melalui portal <strong>Live Demo</strong> atau lihat contoh implementasi
                portal web sekolah terintegrasi penuh di <strong>SMKN 1 Plered (smkn1plered.sch.id)</strong>.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href="https://demo.absenta.id"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Buka demo.absenta.id</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://smkn1plered.sch.id"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold transition"
              >
                <Globe className="w-4 h-4" />
                <span>smkn1plered.sch.id</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Footer (Clean Light Theme) */}
      <footer className="bg-white border-t border-slate-200 py-8 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              &copy; {new Date().getFullYear()} <strong className="text-slate-800">ABSENTA</strong> — Produk resmi oleh{' '}
              <a
                href="https://barayateknologi.id"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline font-semibold"
              >
                PT Baraya Teknologi Indonesia
              </a>
              .
            </span>
          </div>
          <div className="flex items-center gap-4 font-semibold">
            <a href="https://demo.absenta.id" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 transition">
              Live Demo
            </a>
            <a href="https://eduhosta.id" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 transition">
              EduHosta
            </a>
            <a href="https://barayateknologi.id" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 transition">
              Baraya Teknologi
            </a>
            <a href="https://portal.absenta.id" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 transition">
              Client Portal
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

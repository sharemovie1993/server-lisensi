import React, { useEffect } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Cloud,
  Cpu,
  ExternalLink,
  FileCheck2,
  Globe,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  MessageCircle,
  Network,
  Phone,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const PRODUCTS = [
  {
    name: 'ABSENTA',
    tagline: 'Ekosistem Digitalisasi Sekolah Terpadu',
    url: 'https://absenta.id',
    badge: 'Flagship EdTech SaaS',
    accent: 'from-blue-600 to-indigo-600',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: GraduationCap,
    description:
      'Platform manajemen sekolah end-to-end berbasis cloud & hybrid: Presensi Gerbang & KBM, Kurikulum Merdeka & Rapor, UKK, PKL/Hubin, Sarpras, BPBK, Ketarunaan, Portal Web Resmi Sekolah, serta Aplikasi Android Guru, Siswa & Orang Tua.',
    highlights: [
      'Presensi Biometrik, RFID & Notifikasi WhatsApp Real-Time',
      'Sinkronisasi Dapodik, Rapor Kurikulum Merdeka & e-Sertifikat',
      'Portal Web Sekolah Multi-Tenant + Custom Domain .sch.id',
    ],
  },
  {
    name: 'EDUHOSTA',
    tagline: 'Managed School Web Hosting & Domain .sch.id',
    url: 'https://eduhosta.id',
    badge: 'Managed Cloud Infrastructure',
    accent: 'from-emerald-600 to-teal-600',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Cloud,
    description:
      'Layanan infrastruktur hosting terkelola khusus satuan pendidikan Indonesia. Mencakup pendaftaran & perpanjangan domain resmi .sch.id, SSL otomatis, backup harian, hingga administrasi invoice & dokumen SPJ lengkap untuk pelaporan BOS/RKAS.',
    highlights: [
      'Registrasi & Pengelolaan Resmi Domain .sch.id',
      'SSL/HTTPS Otomatis & Monitoring Uptime SLA 99,9%',
      'Pembayaran Virtual Account Resmi & Invoice SPJ Ber-TTE',
    ],
  },
  {
    name: 'BARAYA INFRA & NETWORK',
    tagline: 'Solusi Server Lokal, VPN Tunnel & Perangkat Keras',
    url: 'https://wa.me/6287779937341?text=Halo%20PT%20Baraya%20Teknologi%20Indonesia%2C%20saya%20ingin%20konsultasi%20solusi%20infrastruktur%20server%20%26%20jaringan%20sekolah.',
    badge: 'Enterprise & Hardware',
    accent: 'from-slate-700 to-slate-900',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Network,
    description:
      'Perancangan arsitektur jaringan sekolah, instalasi server hybrid on-premise dengan WireGuard/SSTP VPN Tunneling, integrasi terminal presensi wajah/RFID, manajemen hotspot MikroTik, dan pengadaan perangkat TI sekolah.',
    highlights: [
      'Hybrid Server On-Premise + Cloud Gateway Terenkripsi',
      'Integrasi Terminal Face Recognition, RFID & Gate Access',
      'Manajemen Bandwidth, Hotspot Voucher & MikroTik Sekolah',
    ],
  },
];

const SERVICES = [
  {
    icon: Layers,
    title: 'Pengembangan Sistem Informasi',
    desc: 'Rancang bangun aplikasi web & mobile (Android/iOS) berstandar industri untuk institusi pendidikan, koperasi, dan instansi daerah.',
  },
  {
    icon: Server,
    title: 'Managed Cloud & DevOps',
    desc: 'Pengelolaan VPS, cluster container, reverse proxy SSL otomatis, backup database terjadwal, dan pemantauan keamanan 24/7.',
  },
  {
    icon: Cpu,
    title: 'Integrasi IoT & Perangkat Keras',
    desc: 'Integrasi mesin absensi biometrik, pembaca kartu RFID/NFC, smart kiosk, dan papan informasi digital sekolah secara real-time.',
  },
  {
    icon: FileCheck2,
    title: 'Kepatuhan SPJ & Pengadaan Resmi',
    desc: 'Seluruh layanan dilengkapi faktur resmi, dokumen serah terima elektronik, dan dukungan administrasi pengadaan instansi pendidikan.',
  },
];

export default function BarayaTeknologiLanding() {
  useEffect(() => {
    document.title = 'PT Baraya Teknologi Indonesia — Solusi Digitalisasi Pendidikan & Infrastruktur Cloud';
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans antialiased overflow-x-hidden">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3 min-w-0">
            <img
              src="/baraya-logo.png"
              alt="PT Baraya Teknologi Indonesia"
              className="h-11 w-auto object-contain shrink-0"
            />
            <div className="min-w-0 hidden sm:block">
              <div className="text-sm font-black tracking-tight text-slate-900 truncate">
                BARAYA TEKNOLOGI
              </div>
              <div className="text-[10px] font-bold text-orange-600 truncate">
                PT Baraya Teknologi Indonesia
              </div>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <button type="button" onClick={() => scrollTo('tentang')} className="hover:text-blue-600 transition cursor-pointer">
              Tentang Kami
            </button>
            <button type="button" onClick={() => scrollTo('produk')} className="hover:text-blue-600 transition cursor-pointer">
              Produk &amp; Ekosistem
            </button>
            <button type="button" onClick={() => scrollTo('layanan')} className="hover:text-blue-600 transition cursor-pointer">
              Layanan
            </button>
            <button type="button" onClick={() => scrollTo('legalitas')} className="hover:text-blue-600 transition cursor-pointer">
              Legalitas
            </button>
            <button type="button" onClick={() => scrollTo('kontak')} className="hover:text-blue-600 transition cursor-pointer">
              Kontak
            </button>
          </nav>

          <a
            href="https://wa.me/6287779937341?text=Halo%20PT%20Baraya%20Teknologi%20Indonesia%2C%20saya%20ingin%20berkonsultasi%20terkait%20layanan%20digitalisasi%20sekolah."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>Hubungi Kami</span>
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-orange-500/15 blur-3xl"
          />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-sky-200">
                <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                <span>Perusahaan Teknologi Pendidikan &amp; Infrastruktur Cloud Indonesia</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.12] text-white">
                Membangun Ekosistem Digital Sekolah yang{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-orange-400">
                  Terintegrasi, Andal &amp; Siap Masa Depan
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                <strong className="text-white">PT Baraya Teknologi Indonesia</strong> menghadirkan solusi perangkat
                lunak manajemen pendidikan (<strong className="text-white">Absenta</strong>), layanan managed cloud
                hosting &amp; domain resmi <code className="text-emerald-300 font-mono">.sch.id</code> (
                <strong className="text-white">EduHosta</strong>), serta infrastruktur jaringan dan perangkat keras
                modern bagi satuan pendidikan di seluruh Indonesia.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => scrollTo('produk')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/25 transition cursor-pointer"
                >
                  <span>Jelajahi Produk Kami</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="https://wa.me/6287779937341?text=Halo%20PT%20Baraya%20Teknologi%20Indonesia%2C%20saya%20ingin%20menjadwalkan%20demo%20atau%20konsultasi."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs sm:text-sm font-bold transition"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>Konsultasi via WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 hidden lg:flex justify-center">
              <div className="w-60 h-60 rounded-3xl bg-white p-6 shadow-2xl shadow-black/40 border border-white/20 flex items-center justify-center">
                <img
                  src="/baraya-logo.png"
                  alt="Logo Resmi PT Baraya Teknologi Indonesia"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
            </div>

            {/* 4 Pilar Angka / Keunggulan */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-4">
              {[
                { label: 'Uptime Infrastruktur', val: '99,9%', sub: 'Managed Cloud & SSL' },
                { label: 'Ekosistem Terpadu', val: '30+ Modul', sub: 'Akademik, Presensi & Tata Usaha' },
                { label: 'Kepatuhan Dokumen', val: '100% SPJ', sub: 'Invoice Resmi & TTE UU ITE' },
                { label: 'Dukungan Teknis', val: 'Responsif', sub: 'Tim Engineer & CS Langsung' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-4 sm:p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xs space-y-1"
                >
                  <div className="text-xl sm:text-2xl font-black text-white">{stat.val}</div>
                  <div className="text-xs font-bold text-blue-200">{stat.label}</div>
                  <div className="text-[11px] text-slate-400">{stat.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tentang Perusahaan */}
        <section id="tentang" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-600">
                <Building2 className="w-4 h-4" />
                <span>Tentang Perusahaan</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Mitra Transformasi Digital Terpercaya untuk Dunia Pendidikan
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Berbasis di Kabupaten Purwakarta, Jawa Barat, <strong>PT Baraya Teknologi Indonesia</strong> didirikan
                dengan visi menjembatani kesenjangan teknologi di lingkungan sekolah — mulai dari SD, SMP, SMA, hingga
                SMK. Kami merancang sistem yang tidak hanya canggih secara arsitektur, tetapi juga praktis dipakai oleh
                kepala sekolah, guru, operator, siswa, dan orang tua setiap hari.
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Dengan pendekatan <em>end-to-end</em> — menggabungkan pengembangan perangkat lunak, infrastruktur cloud
                terkelola, keamanan jaringan, dan perangkat presensi — kami memastikan sekolah dapat fokus pada mutu
                pembelajaran sementara urusan teknologi berjalan stabil tanpa hambatan.
              </p>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900">Komitmen Standar Industri Kami</h3>
              <ul className="space-y-3 text-xs text-slate-600">
                {[
                  'Arsitektur Multi-Tenant & Hybrid Server yang aman dan terisolasi per sekolah.',
                  'Integrasi langsung dengan Dapodik, Payment Gateway resmi, dan WhatsApp Gateway.',
                  'Transparansi data publik melalui Portal Web Sekolah berstandar Core Web Vitals.',
                  'Pendampingan implementasi, migrasi data, dan dukungan teknis berkelanjutan.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Produk & Ekosistem */}
        <section id="produk" className="bg-white border-y border-slate-200/80 py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
                <Globe className="w-3.5 h-3.5" />
                <span>Ekosistem Produk</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Solusi Utama PT Baraya Teknologi Indonesia
              </h2>
              <p className="text-sm text-slate-500">
                Dirancang saling terintegrasi untuk mempercepat operasional, transparansi, dan tata kelola institusi.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {PRODUCTS.map((prod) => {
                const Icon = prod.icon;
                return (
                  <div
                    key={prod.name}
                    className="rounded-3xl bg-slate-50/70 border border-slate-200/90 hover:border-blue-300 hover:shadow-xl transition-all p-6 flex flex-col justify-between gap-6"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${prod.accent} text-white flex items-center justify-center shadow-sm`}
                        >
                          <Icon className="w-6 h-6" />
                        </div>
                        <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-extrabold ${prod.badgeClass}`}>
                          {prod.badge}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-lg font-black text-slate-900">{prod.name}</h3>
                        <p className="text-xs font-bold text-blue-600 mt-0.5">{prod.tagline}</p>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{prod.description}</p>

                      <ul className="space-y-2 pt-1">
                        {prod.highlights.map((h) => (
                          <li key={h} className="flex items-start gap-2 text-xs text-slate-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <a
                      href={prod.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white text-xs font-bold transition w-full"
                    >
                      <span>Kunjungi {prod.name}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Layanan */}
        <section id="layanan" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-600">
              <Cpu className="w-4 h-4" />
              <span>Kapabilitas &amp; Layanan</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Layanan Rekayasa Perangkat Lunak &amp; Infrastruktur
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SERVICES.map((svc) => {
              const Icon = svc.icon;
              return (
                <div
                  key={svc.title}
                  className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900">{svc.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{svc.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Legalitas & Kontak */}
        <section id="legalitas" className="bg-slate-900 text-white py-16 sm:py-20">
          <div id="kontak" className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span>Legalitas &amp; Identitas Resmi</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                PT Baraya Teknologi Indonesia
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Badan usaha resmi penyedia perangkat lunak, managed cloud hosting, dan solusi teknologi informasi
                pendidikan dengan dukungan dokumen elektronik yang sah sesuai UU ITE No. 11 Tahun 2008.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">NPWP Perusahaan</div>
                  <div className="text-sm font-mono font-bold text-white">0128484128409000</div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status Layanan</div>
                  <div className="text-sm font-bold text-emerald-400">Aktif • Dukungan SPJ / BOS</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-3xl bg-white/5 border border-white/10 p-6 sm:p-7 space-y-4">
              <h3 className="text-base font-extrabold text-white">Kantor &amp; Kontak Resmi</h3>
              <div className="space-y-3 text-xs sm:text-sm text-slate-300">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Jl. Cibogo Girang, Plered, Kab. Purwakarta, Jawa Barat 41162</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <a
                    href="https://wa.me/6287779937341"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-emerald-300 font-semibold transition"
                  >
                    0877-7993-7341 (WhatsApp Support &amp; Kemitraan)
                  </a>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                  <a
                    href="mailto:billing@eduhosta.id"
                    className="hover:text-emerald-300 font-semibold transition"
                  >
                    billing@eduhosta.id
                  </a>
                </div>
              </div>

              <div className="pt-3 flex flex-wrap gap-2.5">
                <a
                  href="https://wa.me/6287779937341?text=Halo%20PT%20Baraya%20Teknologi%20Indonesia%2C%20saya%20ingin%20berdiskusi%20tentang%20kerja%20sama."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat WhatsApp Resmi</span>
                </a>
                <a
                  href="https://eduhosta.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold transition"
                >
                  <span>Portal EduHosta</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span>&copy; {new Date().getFullYear()} PT Baraya Teknologi Indonesia. Seluruh hak cipta dilindungi.</span>
          <div className="flex items-center gap-4">
            <a href="https://absenta.id" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
              Absenta
            </a>
            <a href="https://eduhosta.id" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
              EduHosta
            </a>
            <a href="https://api.absenta.id" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
              Client Portal
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

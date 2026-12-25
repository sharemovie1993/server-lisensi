import { FastifyInstance, FastifyPluginAsync } from 'fastify';

function renderLegalShell(title: string, subtitle: string, updatedDate: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — EDUHOSTA</title>
  <link rel="icon" type="image/png" href="/eduhosta-favicon.png" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: #f8fafc;
      color: #1e293b;
      line-height: 1.7;
    }
    header {
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
      padding: 14px 24px;
    }
    .nav-inner {
      max-width: 820px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .nav-inner img { height: 32px; width: auto; display: block; }
    .nav-links a {
      font-size: 13px;
      font-weight: 600;
      color: #059669;
      text-decoration: none;
      margin-left: 18px;
    }
    .nav-links a:hover { text-decoration: underline; }
    main {
      max-width: 820px;
      margin: 36px auto;
      padding: 0 20px;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 36px 40px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.4px;
      text-transform: uppercase;
    }
    h1 { font-size: 26px; font-weight: 800; color: #0f172a; margin: 12px 0 6px; line-height: 1.25; }
    .meta { font-size: 13px; color: #64748b; margin-bottom: 24px; padding-bottom: 18px; border-bottom: 1px solid #e2e8f0; }
    h2 { font-size: 16px; font-weight: 700; color: #0f172a; margin: 24px 0 8px; }
    p, li { font-size: 14px; color: #334155; }
    ul { padding-left: 20px; margin: 8px 0 14px; }
    li { margin-bottom: 6px; }
    a { color: #059669; }
    footer {
      max-width: 820px;
      margin: 24px auto 48px;
      padding: 0 20px;
      font-size: 12px;
      color: #64748b;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 10px;
    }
    @media (max-width: 600px) { .card { padding: 24px 20px; } }
  </style>
</head>
<body>
  <header>
    <div class="nav-inner">
      <a href="/"><img src="/eduhosta-logo.png" alt="EduHosta" /></a>
      <nav class="nav-links">
        <a href="/">Beranda</a>
        <a href="/portal">Client Area</a>
        <a href="/privacy">Privasi</a>
        <a href="/terms">Ketentuan Layanan</a>
      </nav>
    </div>
  </header>
  <main>
    <article class="card">
      <span class="badge">Dokumen Resmi EDUHOSTA</span>
      <h1>${title}</h1>
      <div class="meta">${subtitle} &bull; Terakhir diperbarui: ${updatedDate}</div>
      ${bodyHtml}
    </article>
  </main>
  <footer>
    <span>&copy; ${new Date().getFullYear()} EduHosta Cloud Services — PT Baraya Teknologi Indonesia</span>
    <span>Jl. Cibogo Girang, Plered, Kab. Purwakarta, Jawa Barat 41162 &bull; <a href="mailto:billing@eduhosta.id">billing@eduhosta.id</a></span>
  </footer>
</body>
</html>`;
}

const PRIVACY_HTML = renderLegalShell(
  'Kebijakan Privasi (Privacy Policy)',
  'EduHosta Cloud Services — PT Baraya Teknologi Indonesia',
  '2026',
  `
  <p>
    <strong>EduHosta</strong> (<code>https://eduhosta.id</code>), yang dikelola secara resmi oleh
    <strong>PT Baraya Teknologi Indonesia</strong>, berkomitmen penuh untuk melindungi privasi dan keamanan data
    institusi sekolah, operator, bendahara, serta seluruh pengguna layanan Managed School Web Hosting dan Client Area kami.
    Kebijakan Privasi ini menjelaskan data apa yang kami kumpulkan, bagaimana kami menggunakannya, bagaimana kami melindunginya,
    serta hak Anda sebagai pengguna.
  </p>

  <h2>1. Data yang Kami Kumpulkan</h2>
  <p>Kami hanya mengumpulkan data yang relevan untuk penyediaan layanan hosting sekolah, autentikasi akun, dan administrasi penagihan:</p>
  <ul>
    <li><strong>Data Akun &amp; Autentikasi (termasuk Google Sign-In):</strong> Saat Anda masuk menggunakan tombol <em>Masuk dengan Google</em> (Google OAuth 2.0) atau mendaftar dengan email, kami hanya menerima dan menyimpan <strong>alamat email terverifikasi</strong> serta <strong>nama tampilan (profil dasar)</strong> Anda. Kami <strong>tidak</strong> meminta akses ke Gmail, Google Drive, Kontak, maupun data sensitif Google lainnya.</li>
    <li><strong>Data Institusi Sekolah:</strong> Nama sekolah/instansi, NPSN, nama domain resmi sekolah (<code>.sch.id</code>), dan nomor telepon/WhatsApp penanggung jawab teknis.</li>
    <li><strong>Data Transaksi &amp; Tagihan (SPJ):</strong> Nomor invoice, rincian paket hosting, periode layanan, status pembayaran, dan bukti transaksi yang diproses melalui Payment Gateway resmi TriPay (PT Trijaya Digital Grup). Kami <strong>tidak</strong> menyimpan nomor kartu kredit, PIN, atau kredensial perbankan Anda.</li>
  </ul>

  <h2>2. Tujuan Penggunaan Data</h2>
  <ul>
    <li>Mengautentikasi sesi login Anda secara aman di Client Area <code>https://eduhosta.id/portal</code>.</li>
    <li>Menyediakan, mengaktifkan, dan memperpanjang layanan web hosting, domain <code>.sch.id</code>, dan sertifikat SSL/HTTPS sekolah.</li>
    <li>Menerbitkan dokumen Invoice Elektronik (PDF) ber-QR TTE SHA-256 dan mengirim notifikasi tagihan serta konfirmasi pelunasan melalui email resmi <code>billing@eduhosta.id</code>.</li>
    <li>Memberikan dukungan teknis, pemeliharaan server, dan kepatuhan administrasi/audit lembaga pendidikan (SPJ BOS/RKAS).</li>
  </ul>

  <h2>3. Penyimpanan, Keamanan &amp; Pembagian Data</h2>
  <ul>
    <li>Seluruh komunikasi antara browser Anda dan server kami dienkripsi menggunakan protokol HTTPS/TLS.</li>
    <li>Kata sandi akun disimpan menggunakan algoritma hashing kriptografi yang kuat (<em>scrypt</em> dengan salt unik).</li>
    <li><strong>Kami tidak pernah menjual, menyewakan, atau memperdagangkan data pribadi atau data akun Google Anda kepada pihak ketiga mana pun.</strong></li>
    <li>Data hanya dibagikan secara terbatas kepada mitra infrastruktur yang esensial untuk menjalankan layanan, yaitu Payment Gateway <strong>TriPay (PT Trijaya Digital Grup)</strong> untuk pemrosesan pembayaran Virtual Account/QRIS, dan layanan email transaksional <strong>Resend</strong> untuk pengiriman invoice.</li>
  </ul>

  <h2>4. Penggunaan Data Google (Google API Services User Data Policy)</h2>
  <p>
    Penggunaan informasi yang diterima EduHosta dari Google API (khususnya autentikasi Google Sign-In) sepenuhnya mematuhi
    <em>Google API Services User Data Policy</em>, termasuk ketentuan <em>Limited Use</em>. Data nama dan email dari akun Google
    Anda semata-mata digunakan untuk identifikasi akun Client Area EduHosta dan pengiriman dokumen tagihan resmi sekolah Anda.
  </p>

  <h2>5. Hak Pengguna &amp; Penghapusan Data</h2>
  <p>
    Anda berhak meminta akses, pembaruan, atau penghapusan data akun Anda kapan saja dengan menghubungi tim kami melalui email
    <a href="mailto:billing@eduhosta.id">billing@eduhosta.id</a> atau WhatsApp resmi <strong>0877-7993-7341</strong>.
    Permintaan penghapusan data akan diproses maksimal dalam 7 hari kerja (kecuali catatan transaksi keuangan yang wajib disimpan sesuai ketentuan perpajakan Indonesia).
  </p>

  <h2>6. Kontak Pengelola Data</h2>
  <p>
    <strong>PT Baraya Teknologi Indonesia (EduHosta Cloud Services)</strong><br />
    Alamat: Jl. Cibogo Girang, Plered, Kab. Purwakarta, Jawa Barat 41162, Indonesia<br />
    Email: <a href="mailto:billing@eduhosta.id">billing@eduhosta.id</a> &bull; Telepon/WA: 0877-7993-7341
  </p>
  `
);

const TERMS_HTML = renderLegalShell(
  'Syarat & Ketentuan Layanan (Terms of Service & SLA)',
  'EduHosta Cloud Services — PT Baraya Teknologi Indonesia',
  '2026',
  `
  <p>
    Dengan mengakses situs <code>https://eduhosta.id</code>, mendaftar di Client Area, atau menggunakan layanan web hosting
    <strong>EduHosta</strong> yang dikelola oleh <strong>PT Baraya Teknologi Indonesia</strong>, Anda menyatakan setuju untuk
    mematuhi Syarat &amp; Ketentuan Layanan berikut.
  </p>

  <h2>1. Ruang Lingkup Layanan</h2>
  <ul>
    <li>EduHosta menyediakan layanan <strong>Managed School Web Hosting</strong>, manajemen domain resmi sekolah (<code>.sch.id</code>), sertifikat SSL/HTTPS otomatis, backup berkala, pemantauan server 24/7, serta portal penagihan SPJ elektronik.</li>
    <li>Spesifikasi dan harga paket tercantum secara transparan pada halaman katalog resmi <code>https://eduhosta.id</code> dan pada setiap dokumen Invoice yang diterbitkan.</li>
  </ul>

  <h2>2. Komitmen Tingkat Layanan (SLA 99,9%)</h2>
  <ul>
    <li>Kami berkomitmen menjaga ketersediaan infrastruktur server (uptime) sebesar <strong>99,9%</strong> per tahun di luar jadwal pemeliharaan terencana (<em>scheduled maintenance</em>) atau gangguan force majeure/jaringan pihak ketiga.</li>
    <li>Backup data dilakukan secara berkala guna menjaga keberlangsungan layanan website resmi sekolah.</li>
  </ul>

  <h2>3. Penagihan, Pajak &amp; Pembayaran Resmi</h2>
  <ul>
    <li>Seluruh pembayaran dilakukan secara nontunai melalui Payment Gateway resmi <strong>TriPay (PT Trijaya Digital Grup)</strong> menggunakan Virtual Account Bank (BRI, BNI, Mandiri, BCA, Permata, dll.) maupun QRIS.</li>
    <li>Setiap invoice dilengkapi tanda tangan elektronik (QR Verifikasi SHA-256) yang sah untuk keperluan administrasi dan SPJ BOS/RKAS sesuai UU ITE No. 11 Tahun 2008.</li>
    <li>Status perpajakan (Non-PKP / PKP) dicantumkan secara jelas dan transparan pada setiap dokumen invoice sesuai ketentuan perpajakan yang berlaku.</li>
  </ul>

  <h2>4. Masa Aktif, Perpanjangan &amp; Penggunaan Wajar</h2>
  <ul>
    <li>Masa aktif layanan berlaku selama 1 tahun (365 hari) sejak pembayaran terverifikasi lunas dan dapat diperpanjang kapan saja melalui Client Area atau tautan pembayaran resmi.</li>
    <li>Pelanggan dilarang menggunakan layanan hosting untuk konten melanggar hukum Republik Indonesia, phishing, distribusi malware, atau aktivitas spam.</li>
  </ul>

  <h2>5. Kontak Resmi &amp; Dukungan</h2>
  <p>
    Untuk pertanyaan layanan, dukungan teknis, atau verifikasi audit dokumen SPJ, silakan hubungi:<br />
    <strong>PT Baraya Teknologi Indonesia (EduHosta Cloud Services)</strong><br />
    Jl. Cibogo Girang, Plered, Kab. Purwakarta, Jawa Barat 41162, Indonesia<br />
    Email: <a href="mailto:billing@eduhosta.id">billing@eduhosta.id</a> &bull; WhatsApp: 0877-7993-7341
  </p>
  `
);

function renderAbsentaLegalShell(title: string, subtitle: string, updatedDate: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — ABSENTA</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background: #f8fafc; color: #1e293b; line-height: 1.7; }
    header { background: #ffffff; border-bottom: 1px solid #e2e8f0; padding: 14px 24px; }
    .nav-inner { max-width: 820px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .brand { font-size: 18px; font-weight: 900; color: #1d4ed8; text-decoration: none; letter-spacing: -0.3px; }
    .nav-links a { font-size: 13px; font-weight: 600; color: #2563eb; text-decoration: none; margin-left: 16px; }
    .nav-links a:hover { text-decoration: underline; }
    main { max-width: 820px; margin: 36px auto; padding: 0 20px; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 36px 40px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04); }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; }
    h1 { font-size: 26px; font-weight: 800; color: #0f172a; margin: 12px 0 6px; line-height: 1.25; }
    .meta { font-size: 13px; color: #64748b; margin-bottom: 24px; padding-bottom: 18px; border-bottom: 1px solid #e2e8f0; }
    h2 { font-size: 16px; font-weight: 700; color: #0f172a; margin: 24px 0 8px; }
    p, li { font-size: 14px; color: #334155; }
    ul, ol { padding-left: 20px; margin: 8px 0 14px; }
    li { margin-bottom: 6px; }
    a { color: #2563eb; }
    .callout { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #2563eb; border-radius: 10px; padding: 14px 16px; margin: 16px 0; font-size: 13.5px; }
    footer { max-width: 820px; margin: 24px auto 48px; padding: 0 20px; font-size: 12px; color: #64748b; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
    @media (max-width: 600px) { .card { padding: 24px 20px; } }
  </style>
</head>
<body>
  <header>
    <div class="nav-inner">
      <a href="https://absenta.id" class="brand">ABSENTA</a>
      <nav class="nav-links">
        <a href="https://absenta.id">Beranda</a>
        <a href="/privacy">Privasi</a>
        <a href="/account-deletion">Hapus Akun</a>
      </nav>
    </div>
  </header>
  <main>
    <article class="card">
      <span class="badge">Dokumen Resmi Aplikasi Absenta (id.absenta.app)</span>
      <h1>${title}</h1>
      <div class="meta">${subtitle} &bull; Terakhir diperbarui: ${updatedDate}</div>
      ${bodyHtml}
    </article>
  </main>
  <footer>
    <span>&copy; ${new Date().getFullYear()} Absenta — PT Baraya Teknologi Indonesia</span>
    <span>Jl. Cibogo Girang, Plered, Kab. Purwakarta, Jawa Barat 41162 &bull; <a href="mailto:barayatekindo@gmail.com">barayatekindo@gmail.com</a></span>
  </footer>
</body>
</html>`;
}

const ABSENTA_PRIVACY_HTML = renderAbsentaLegalShell(
  'Kebijakan Privasi Aplikasi Absenta (Privacy Policy)',
  'Platform Digitalisasi Sekolah & Aplikasi Android Absenta (id.absenta.app) — PT Baraya Teknologi Indonesia',
  '26 Desember 2026',
  `
  <p>Kebijakan Privasi ini menjelaskan bagaimana <strong>PT Baraya Teknologi Indonesia</strong> mengelola, melindungi, dan menggunakan informasi pengguna pada ekosistem <strong>Absenta</strong> (Website Portal Sekolah dan Aplikasi Android <code>id.absenta.app</code>).</p>

  <h2>1. Data yang Kami Kumpulkan</h2>
  <ul>
    <li><strong>Identitas Akun Sekolah:</strong> Nama lengkap, alamat email institusi, NIP/NISN, jabatan/peran (Guru, Staf, Siswa, Admin Sekolah), serta nomor WhatsApp yang didaftarkan oleh institusi sekolah Anda.</li>
    <li><strong>Data Presensi &amp; Lokasi (GPS):</strong> Koordinat lokasi hanya diakses saat pengguna secara aktif melakukan presensi kehadiran atau verifikasi radius sekolah. Kami tidak melacak lokasi di latar belakang di luar sesi presensi.</li>
    <li><strong>Kamera &amp; Mikrofon:</strong> Kamera digunakan untuk pemindaian QR/Barcode (presensi/CBT), swafoto kehadiran, unggah foto profil, serta panggilan video. Mikrofon digunakan khusus untuk panggilan suara/video internal sekolah (Absenta Messenger).</li>
    <li><strong>Token Perangkat (Firebase Cloud Messaging):</strong> Token perangkat Android disimpan untuk mengirimkan notifikasi real-time (presensi, pengumuman, peringatan keamanan, dan panggilan masuk).</li>
  </ul>

  <h2>2. Penggunaan &amp; Perlindungan Data</h2>
  <ul>
    <li>Seluruh data hanya digunakan untuk operasional pendidikan, presensi, penilaian akademik, komunikasi internal sekolah, serta keamanan akun (termasuk deteksi brute-force dan verifikasi 2FA).</li>
    <li><strong>Kami tidak pernah menjual, menyewakan, atau membagikan data pribadi siswa, guru, maupun sekolah kepada pihak ketiga atau pengiklan.</strong></li>
    <li>Seluruh transmisi data dienkripsi menggunakan HTTPS/TLS, kata sandi di-hash menggunakan <code>bcrypt</code>, dan data setiap sekolah terisolasi secara ketat (multi-tenant isolation).</li>
  </ul>

  <h2>3. Penghapusan Akun &amp; Hak Pengguna</h2>
  <p>Pengguna berhak meminta koreksi atau penghapusan akun serta data pribadi terkait. Prosedur lengkap penghapusan akun dapat diakses pada halaman <a href="/account-deletion">Permintaan Penghapusan Akun Absenta</a>.</p>

  <h2>4. Kontak Pengembang Resmi</h2>
  <div class="callout">
    <strong>PT Baraya Teknologi Indonesia</strong><br />
    Jl. Cibogo Girang, Plered, Kab. Purwakarta, Jawa Barat 41162, Indonesia<br />
    Email: <a href="mailto:barayatekindo@gmail.com">barayatekindo@gmail.com</a> &bull; WhatsApp: 0877-7993-7341
  </div>
  `
);

const ABSENTA_ACCOUNT_DELETION_HTML = renderAbsentaLegalShell(
  'Permintaan Penghapusan Akun & Data (Account Deletion)',
  'Aplikasi Android Absenta (id.absenta.app) — PT Baraya Teknologi Indonesia',
  '26 Desember 2026',
  `
  <p>Sesuai dengan kebijakan privasi data dan ketentuan Google Play Store, pengguna aplikasi <strong>Absenta (<code>id.absenta.app</code>)</strong> dapat mengajukan penghapusan akun dan data pribadi yang terkait dengan akun tersebut.</p>

  <h2>1. Cara Mengajukan Penghapusan Akun</h2>
  <ol>
    <li><strong>Melalui Administrator Sekolah (Tercepat):</strong> Karena akun guru, staf, dan siswa dikelola oleh masing-masing institusi sekolah, Anda dapat meminta Operator/Administrator Sekolah Anda untuk menonaktifkan atau menghapus akun Anda dari panel Manajemen Pengguna Absenta.</li>
    <li><strong>Melalui Tim Privasi PT Baraya Teknologi Indonesia:</strong> Kirimkan email ke <a href="mailto:barayatekindo@gmail.com?subject=Permintaan%20Penghapusan%20Akun%20Absenta">barayatekindo@gmail.com</a> atau WhatsApp ke <strong>0877-7993-7341</strong> dengan subjek <em>"Permintaan Penghapusan Akun Absenta"</em> dan sertakan:
      <ul>
        <li>Nama Sekolah / Domain Portal (contoh: <code>smkn1plered.sch.id</code>)</li>
        <li>Nama Lengkap &amp; Email / NIP / NISN akun terdaftar</li>
      </ul>
    </li>
  </ol>

  <h2>2. Data yang Dihapus &amp; Retensi</h2>
  <ul>
    <li><strong>Data yang dihapus permanen:</strong> Kredensial login, sesi refresh token, token push notification (FCM), kunci 2FA, nomor telepon, dan foto profil pribadi.</li>
    <li><strong>Data arsip wajib sekolah:</strong> Catatan akademik resmi (nilai rapor, presensi semester berjalan, atau dokumen SPJ) yang tunduk pada ketentuan arsip pendidikan nasional dikelola sesuai kebijakan retensi sekolah terkait.</li>
    <li><strong>Waktu pemrosesan:</strong> Permintaan yang terverifikasi diproses maksimal dalam <strong>7 hari kerja</strong>.</li>
  </ul>
  `
);

function isAbsentaHost(hostHeader?: string): boolean {
  const h = String(hostHeader || '').toLowerCase().split(':')[0];
  return h === 'absenta.id' || h === 'www.absenta.id' || h.endsWith('.absenta.id');
}

export const registerLegalPagesRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/privacy', async (request, reply) => {
    const html = isAbsentaHost(request.headers.host) ? ABSENTA_PRIVACY_HTML : PRIVACY_HTML;
    return reply.type('text/html; charset=utf-8').send(html);
  });

  fastify.get('/privacy-policy', async (request, reply) => {
    const html = isAbsentaHost(request.headers.host) ? ABSENTA_PRIVACY_HTML : PRIVACY_HTML;
    return reply.type('text/html; charset=utf-8').send(html);
  });

  fastify.get('/account-deletion', async (_request, reply) => {
    return reply.type('text/html; charset=utf-8').send(ABSENTA_ACCOUNT_DELETION_HTML);
  });

  fastify.get('/hapus-akun', async (_request, reply) => {
    return reply.type('text/html; charset=utf-8').send(ABSENTA_ACCOUNT_DELETION_HTML);
  });

  fastify.get('/terms', async (_request, reply) => {
    return reply.type('text/html; charset=utf-8').send(TERMS_HTML);
  });

  fastify.get('/terms-of-service', async (_request, reply) => {
    return reply.type('text/html; charset=utf-8').send(TERMS_HTML);
  });
};

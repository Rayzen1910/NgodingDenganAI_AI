export interface SampleMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export type SampleTaskStatus = "todo" | "in_progress" | "done";
export type SampleTaskPriority = "high" | "medium" | "low";

export interface SampleTask {
  id: string;
  title: string;
  phase: string;
  feature: string;
  status: SampleTaskStatus;
  priority: SampleTaskPriority;
}

export interface SampleDesignPage {
  id: string;
  name: string;
  summary: string[];
  blocks: string[];
}

export interface SampleProject {
  title: string;
  messages: SampleMessage[];
  prdVersion: number;
  prdContent: string;
  tasks: SampleTask[];
  designs: SampleDesignPage[];
}

export const SAMPLE_PROJECT: SampleProject = {
  title: "Dashboard Penjualan Multi-Channel",
  messages: [
    {
      id: "msg-1",
      role: "user",
      content:
        "Saya mau bikin dashboard penjualan untuk toko saya yang jualan di Shopee, Tokopedia, dan toko offline. Biar gampang pantau omzet harian, produk terlaris, dan stok tanpa buka banyak aplikasi.",
    },
    {
      id: "msg-2",
      role: "assistant",
      content: [
        "Ide bagus! Supaya fitur dan struktur datanya pas sejak awal, boleh konfirmasi 3 hal ini dulu?",
        "1. Apakah data transaksi dari Shopee dan Tokopedia diinput manual/upload CSV dulu, atau langsung integrasi API?",
        "2. Siapa saja yang akan pakai dashboard ini — hanya pemilik toko, atau ada admin/staf kasir dengan hak akses berbeda?",
        "3. Laporan apa yang paling penting untuk diunduh setiap minggu atau bulan (misalnya ringkasan omzet per channel atau rekap produk terlaris)?",
      ].join("\n\n"),
    },
    {
      id: "msg-3",
      role: "user",
      content:
        "1. Mulai dari input manual dan import CSV dulu supaya cepat dipakai. 2. Pemilik dan admin toko, pemilik bisa lihat semua laporan sedangkan admin fokus input transaksi. 3. Rekap omzet per channel dan daftar produk terlaris dalam format CSV/PDF.",
    },
    {
      id: "msg-4",
      role: "assistant",
      content:
        "Siap! Saya rangkum konsepnya: Dashboard Penjualan Multi-Channel berbasis web untuk memantau omzet Shopee, Tokopedia, dan toko offline dalam satu tempat. Input transaksi mendukung form manual dan import CSV, akses dibagi menjadi Pemilik dan Admin, serta tersedia halaman Laporan dengan ekspor CSV/PDF. Berikut PRD versi 1, daftar tugas 3 fase, dan wireframe 3 halaman utamanya.",
    },
  ],
  prdVersion: 1,
  prdContent: `# Dashboard Penjualan Multi-Channel

## 1. Overview
Dashboard Penjualan Multi-Channel adalah aplikasi web terpusat untuk membantu pemilik UMKM memantau performa penjualan dari **Shopee**, **Tokopedia**, dan **toko offline** dalam satu layar. Fokus versi 1 adalah pencatatan cepat (input manual dan import CSV), ringkasan KPI harian/bulanan, serta ekspor laporan tanpa kerumitan integrasi API marketplace.

## 2. Requirements
### Fungsional
- Pengguna dapat login sebagai **Pemilik** atau **Admin** dengan pembatasan akses sesuai peran.
- Admin dan Pemilik dapat menambah, mengedit, dan menghapus transaksi dari channel Shopee, Tokopedia, atau Offline.
- Mendukung import transaksi massal melalui file CSV dengan validasi kolom dan pratinjau error.
- Dashboard menampilkan total omzet, jumlah transaksi, rata-rata nilai pesanan (AOV), perbandingan per channel, dan produk terlaris.
- Filter data berdasarkan rentang tanggal, channel, dan status pesanan.
- Pemilik dapat mengekspor laporan penjualan ke format CSV dan PDF.

### Non-Fungsional
- Antarmuka responsif untuk desktop dan layar kecil (tablet/HP).
- Semua query data difilter per pengguna/toko dan divalidasi di sisi server.
- Waktu muat dashboard ringkasan di bawah 2 detik untuk dataset hingga 10.000 transaksi.

## 3. Core Features
1. **Ringkasan Dashboard**: Kartu KPI (Omzet, Transaksi, AOV, Produk Terlaris), grafik tren harian, dan komposisi omzet per channel.
2. **Manajemen Transaksi**: Tabel transaksi dengan pencarian, filter channel/tanggal, pagination, form input manual, dan import CSV.
3. **Katalog Produk Sederhana**: Daftar SKU, nama produk, kategori, harga jual, dan indikator stok menipis.
4. **Laporan & Ekspor**: Rekap omzet per periode, ranking produk terlaris, serta tombol unduh CSV dan cetak PDF.
5. **Kontrol Akses Peran**: Pemilik mengakses penuh semua halaman dan ekspor; Admin berfokus pada pencatatan transaksi dan pengecekan produk.

## 4. User Flow
1. **Masuk**: Pengguna membuka halaman login dan masuk menggunakan email & kata sandi.
2. **Pantau Ringkasan**: Setelah login, pengguna diarahkan ke halaman \`Dashboard\` untuk melihat KPI hari ini dan perbandingan channel.
3. **Catat Penjualan**: Di halaman \`Transaksi\`, pengguna klik **Tambah Transaksi** atau **Import CSV**, memilih channel (Shopee/Tokopedia/Offline), lalu menyimpan data.
4. **Tinjau Laporan**: Pemilik membuka halaman \`Laporan\`, memilih rentang tanggal, memeriksa rekap per channel dan produk terlaris, lalu mengunduh CSV/PDF.

## 5. Architecture
- **Presentation Layer (Next.js App Router)**: Server Components untuk memuat data awal dan Client Components untuk filter interaktif, grafik, form, dan import CSV.
- **API Layer (\`src/app/api/*\`)**: Route handler tipis untuk autentikasi, validasi request dengan Zod, dan pengembalian respons JSON.
- **Service Layer (\`src/services/*\`)**: Logika bisnis dan query database terisolasi (agregasi omzet, import CSV, ekspor laporan).
- **Data Layer (PostgreSQL + Drizzle ORM)**: Penyimpanan relasional dengan skema terstruktur dan migrasi terkontrol.

## 6. Database Schema
- **\`users\`**: \`id\`, \`name\`, \`email\`, \`role\` (\`owner\` | \`admin\`), \`created_at\`
- **\`sales_channels\`**: \`id\`, \`code\` (\`shopee\` | \`tokopedia\` | \`offline\`), \`name\`, \`is_active\`
- **\`products\`**: \`id\`, \`owner_id\`, \`sku\`, \`name\`, \`category\`, \`unit_price\`, \`stock\`, \`updated_at\`
- **\`transactions\`**: \`id\`, \`owner_id\`, \`channel_id\`, \`invoice_number\`, \`order_date\`, \`status\` (\`paid\` | \`pending\` | \`cancelled\`), \`total_amount\`, \`source\` (\`manual\` | \`csv\`), \`created_at\`
- **\`transaction_items\`**: \`id\`, \`transaction_id\`, \`product_id\`, \`qty\`, \`unit_price\`, \`subtotal\`
- **\`export_logs\`**: \`id\`, \`user_id\`, \`report_type\`, \`format\` (\`csv\` | \`pdf\`), \`date_range\`, \`created_at\`

## 7. Tech Stack
- **Framework**: Next.js (App Router) & TypeScript
- **Styling & UI**: Tailwind CSS v4 & komponen shadcn/ui
- **Visualisasi**: Recharts untuk grafik tren & perbandingan channel
- **Database**: PostgreSQL dengan Drizzle ORM
- **Validasi**: Zod untuk input form, query filter, dan baris CSV
- **Autentikasi**: Better Auth dengan kontrol peran \`owner\` dan \`admin\``,
  tasks: [
    // Fase 1: Fondasi & Dashboard
    {
      id: "task-01",
      title: "Setup skema database channel, produk, dan transaksi",
      phase: "Fase 1: Fondasi & Dashboard",
      feature: "Database Schema",
      status: "done",
      priority: "high",
    },
    {
      id: "task-02",
      title: "Konfigurasi autentikasi dan peran Pemilik/Admin",
      phase: "Fase 1: Fondasi & Dashboard",
      feature: "Kontrol Akses Peran",
      status: "done",
      priority: "high",
    },
    {
      id: "task-03",
      title: "Buat layout navigasi utama untuk Dashboard, Transaksi, dan Laporan",
      phase: "Fase 1: Fondasi & Dashboard",
      feature: "Ringkasan Dashboard",
      status: "done",
      priority: "high",
    },
    {
      id: "task-04",
      title: "Buat service agregasi KPI (omzet, transaksi, AOV)",
      phase: "Fase 1: Fondasi & Dashboard",
      feature: "Ringkasan Dashboard",
      status: "in_progress",
      priority: "high",
    },
    {
      id: "task-05",
      title: "Tampilkan kartu KPI dan filter rentang tanggal di Dashboard",
      phase: "Fase 1: Fondasi & Dashboard",
      feature: "Ringkasan Dashboard",
      status: "in_progress",
      priority: "medium",
    },
    {
      id: "task-06",
      title: "Tambahkan grafik tren harian dan proporsi channel",
      phase: "Fase 1: Fondasi & Dashboard",
      feature: "Ringkasan Dashboard",
      status: "todo",
      priority: "medium",
    },
    // Fase 2: Pencatatan & Transaksi
    {
      id: "task-07",
      title: "Buat halaman katalog produk sederhana dan indikator stok menipis",
      phase: "Fase 2: Pencatatan & Transaksi",
      feature: "Katalog Produk Sederhana",
      status: "todo",
      priority: "medium",
    },
    {
      id: "task-08",
      title: "Implementasi validator Zod untuk form transaksi manual",
      phase: "Fase 2: Pencatatan & Transaksi",
      feature: "Manajemen Transaksi",
      status: "todo",
      priority: "high",
    },
    {
      id: "task-09",
      title: "Buat API CRUD transaksi dengan filter kepemilikan data",
      phase: "Fase 2: Pencatatan & Transaksi",
      feature: "Manajemen Transaksi",
      status: "todo",
      priority: "high",
    },
    {
      id: "task-10",
      title: "Bangun tabel transaksi dengan pencarian, filter channel, dan pagination",
      phase: "Fase 2: Pencatatan & Transaksi",
      feature: "Manajemen Transaksi",
      status: "todo",
      priority: "high",
    },
    {
      id: "task-11",
      title: "Buat dialog tambah/edit transaksi multi-item",
      phase: "Fase 2: Pencatatan & Transaksi",
      feature: "Manajemen Transaksi",
      status: "todo",
      priority: "medium",
    },
    {
      id: "task-12",
      title: "Tambahkan fitur import CSV transaksi dengan pratinjau validasi",
      phase: "Fase 2: Pencatatan & Transaksi",
      feature: "Manajemen Transaksi",
      status: "todo",
      priority: "high",
    },
    // Fase 3: Laporan & Ekspor
    {
      id: "task-13",
      title: "Buat service rekap omzet per channel dan produk terlaris",
      phase: "Fase 3: Laporan & Ekspor",
      feature: "Laporan & Ekspor",
      status: "todo",
      priority: "high",
    },
    {
      id: "task-14",
      title: "Bangun halaman Laporan dengan filter periode mingguan/bulanan",
      phase: "Fase 3: Laporan & Ekspor",
      feature: "Laporan & Ekspor",
      status: "todo",
      priority: "medium",
    },
    {
      id: "task-15",
      title: "Implementasi ekspor laporan penjualan ke format CSV",
      phase: "Fase 3: Laporan & Ekspor",
      feature: "Laporan & Ekspor",
      status: "todo",
      priority: "medium",
    },
    {
      id: "task-16",
      title: "Tambahkan tampilan cetak/ekspor PDF yang rapi",
      phase: "Fase 3: Laporan & Ekspor",
      feature: "Laporan & Ekspor",
      status: "todo",
      priority: "low",
    },
    {
      id: "task-17",
      title: "Catat riwayat unduhan laporan pada tabel export_logs",
      phase: "Fase 3: Laporan & Ekspor",
      feature: "Laporan & Ekspor",
      status: "todo",
      priority: "low",
    },
    {
      id: "task-18",
      title: "Uji isolasi hak akses Pemilik/Admin dan tampilan mobile",
      phase: "Fase 3: Laporan & Ekspor",
      feature: "Kontrol Akses Peran",
      status: "todo",
      priority: "high",
    },
  ],
  designs: [
    {
      id: "design-dashboard",
      name: "Dashboard",
      summary: [
        "Ringkasan performa lintas Shopee, Tokopedia, dan toko offline dalam satu layar.",
        "Filter cepat periode (Hari ini, 7 hari, 30 hari) di bagian kanan atas.",
        "Menonjolkan produk terlaris dan peringatan stok menipis untuk tindak lanjut cepat.",
      ],
      blocks: [
        "Header + Pemilih Periode & Channel",
        "4 Kartu KPI (Omzet, Total Transaksi, AOV, Margin Estimasi)",
        "Grafik Tren Omzet Harian (Line/Area Chart)",
        "Komposisi Omzet per Channel (Donut/Bar Chart)",
        "Daftar Produk Terlaris & Stok Menipis",
      ],
    },
    {
      id: "design-transaksi",
      name: "Transaksi",
      summary: [
        "Daftar semua pesanan dengan pencarian nomor invoice dan filter status/channel.",
        "Tombol utama Tambah Transaksi dan Import CSV selalu terlihat di toolbar.",
        "Mendukung pengecekan detail item per transaksi lewat drawer/panel samping.",
      ],
      blocks: [
        "Toolbar (Pencarian, Filter Channel, Filter Status, Tambah, Import CSV)",
        "Tabel Transaksi (Invoice, Tanggal, Channel, Total, Status, Aksi)",
        "Pagination & Ringkasan Jumlah Baris",
        "Modal Form Transaksi / Pratinjau Import CSV",
      ],
    },
    {
      id: "design-laporan",
      name: "Laporan",
      summary: [
        "Khusus Pemilik untuk mengevaluasi omzet per channel dan performa produk.",
        "Pilihan ekspor satu klik ke CSV atau PDF sesuai filter periode aktif.",
        "Menampilkan riwayat unduhan terakhir agar arsip laporan mudah dilacak.",
      ],
      blocks: [
        "Filter Rentang Tanggal & Tombol Ekspor (CSV / PDF)",
        "Tabel Rekap Omzet per Channel (Transaksi, Omzet, Kontribusi %)",
        "Ranking Produk Terlaris (SKU, Nama, Qty Terjual, Omzet)",
        "Panel Riwayat Ekspor Terakhir",
      ],
    },
  ],
};

# GigWork App

Hyperlocal micro-gig marketplace — Expo Router + TypeScript + Supabase.

## Stack

- **Expo SDK 56** (React Native 0.85, React 19.2) + Expo Router (file-based navigation)
- **Supabase** — Postgres + Auth + Realtime + PostGIS + Row Level Security
- **TanStack Query** — server state (tasks, applications, messages)
- **Zustand** — auth session (client state)
- **NativeWind** — styling (Tailwind syntax)
- **react-native-gifted-chat** — chat in-app per task

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Setup Supabase

1. Buat project baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, jalankan seluruh isi `supabase/schema.sql`.
3. Buka **Project Settings > API**, copy `Project URL` dan `anon public key`.
4. Copy `.env.example` jadi `.env`, isi dua variabel itu:

```bash
cp .env.example .env
```

### 3. (Opsional tapi disarankan) Generate TypeScript types

```bash
npm install -g supabase
npx supabase login
npx supabase gen types typescript --project-id <PROJECT_ID> > types/database.ts
```

Ini bikin semua query Supabase di app jadi type-safe otomatis sesuai schema asli.

### 4. Jalankan app

```bash
npx expo start
```

Scan QR code pakai **Expo Go** app (Android/iOS), atau tekan `i`/`a` untuk buka di simulator.

> ⚠️ Beberapa fitur (geolocation, image picker) butuh device fisik atau simulator dengan
> location services aktif — behavior di web browser (`npx expo start --web`) bisa beda.

## Struktur Folder

```
app/                    # Expo Router — setiap file = 1 route
├── (auth)/             # Login & register, di luar tab navigator
├── (tabs)/             # Explore, My Tasks, Profile — bottom tab nav
├── task/
│   ├── create.tsx
│   └── [id]/
│       ├── index.tsx       # Detail task
│       └── applicants.tsx  # Poster review pelamar
└── chat/[taskId].tsx   # Chat in-app per task

lib/          # Supabase client, TanStack Query client
stores/       # Zustand — auth session
providers/    # NotificationProvider (realtime global, badge)
hooks/        # Custom hooks (useNearbyTasks, useTaskApplications, dst)
components/   # Reusable UI components
types/        # Generated Supabase types
supabase/     # schema.sql — single source of truth untuk struktur DB
```

## Catatan Desain Penting (untuk laporan/sidang UAS)

- **Privasi nomor telepon**: nomor telepon disimpan di tabel `profile_private`
  terpisah, RLS-nya cuma izinkan pemilik baca nomornya sendiri. Koordinasi
  poster↔worker sepenuhnya lewat in-app chat, bukan expose nomor pribadi.
- **Trust mechanism**: rating 1-5 dua arah, auto-suspend 3 hari kalau rating
  rata-rata di bawah 2.5 dengan minimal 3 review (mencegah 1 review buruk
  langsung men-suspend akun). Ini "minimum viable trust mechanism" — verifikasi
  KTP/NIK adalah future improvement yang valid disebut kalau ditanya.
- **Realtime**: dua level subscription berbeda secara sengaja — notifikasi
  badge pakai **global-level** (satu channel per user, listen dari root
  layout), sedangkan isi chat pakai **screen-level** (subscribe cuma selagi
  chat room itu dibuka).
- **Anti-spam applicant**: model apply→review→accept (bukan first-come-first-served)
  supaya poster yang kontrol siapa masuk ke task-nya, sekaligus bisa lihat
  rating/riwayat applicant dulu sebelum accept.

## TODO Selanjutnya

- [ ] Tambah halaman submit review setelah task `completed`
- [ ] Tambah upload foto bukti penyelesaian task (expo-image-picker + Supabase Storage)
- [ ] Tambah flow `in_progress → completed → confirmed` di detail task
- [ ] Tambah app icon & splash screen di folder `assets/`
- [ ] Generate `types/database.ts` yang asli (lihat langkah 3 di atas)

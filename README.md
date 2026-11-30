# NADA — Pemutar Musik Offline & Online (PWA)

Pemutar musik modern bebas iklan berbasis React, Vite, Express, dan Web Audio API dengan dukungan:
- Auto-scan folder musik lokal (MP3, FLAC, WAV, AAC, M4A, OGG) beserta metadata & sampul album (`music-metadata`) dan penyimpanan offline (`IndexedDB`).
- Streaming musik online legal (Audius, iTunes Search API, dan opsional Jamendo API).
- Lirik otomatis bertimestamp LRC (`LRCLIB`) lengkap dengan *auto-scroll*, pengatur offset waktu, pencarian ulang, dan editor manual.
- 6 Playlist Pintar + Playlist Kustom (buat, ubah nama, urutkan, bagikan).
- Equalizer 5-band, Bass Boost, Volume Booster dengan limiter aman, Stereo Balance, Crossfade, Gapless, dan Sleep Timer.
- 15 Tema Visual + Mode Gelap/Terang/Otomatis + Wallpaper Kustom + Terjemahan Indonesia/Inggris + Rekap Bulanan.
- Dukungan Progressive Web App (PWA) & Media Session API (kontrol *lock screen* & headset Bluetooth).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

## Build Produksi

```bash
npm run build
NODE_ENV=production npm start
```

## Konfigurasi Opsional

Salin `.env.example` menjadi `.env` jika ingin menambahkan `JAMENDO_CLIENT_ID` di sisi server (atau masukkan langsung melalui halaman Pengaturan → Bahasa & API di dalam aplikasi).

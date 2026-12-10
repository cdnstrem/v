VIDOY — GITHUB PAGES (/v/)

ISI FOLDER
- index.html : halaman generator dan player
- style.css  : tampilan website
- script.js  : generator, player, popup iklan, dan validasi video

PENGATURAN
- URL generator: https://cdnstrem.github.io/v/
- Direct link iklan: https://auctionr.org/4/d3ab6e762a2aa1527137e9278abef42f
- Popup iklan tampil saat video mencapai 5% durasi pemutaran.
- Bulk URL generator mendukung maksimal 20 link Videy.

PERILAKU VIDEO
- ID video valid: player dimuat seperti biasa.
- ID kosong/tidak valid pada /v/: langsung redirect ke direct link iklan.
- Video tidak ditemukan atau event media error: langsung redirect ke direct link iklan.
- Metadata video tidak berhasil dimuat dalam 20 detik: redirect ke direct link iklan.
- Tidak diarahkan ke halaman utama atau halaman 404 untuk kondisi tersebut.

FORMAT LINK SUMBER
https://videy.co/v?id=ID_VIDEO

CONTOH LINK PLAYER
https://cdnstrem.github.io/v/?v=ID_VIDEO

CARA UPLOAD
1. Ekstrak ZIP.
2. Upload isi folder VIDOY-exit-direct ke root repository GitHub Pages (bukan folder di dalam root).
3. Pastikan GitHub Pages aktif pada branch dan folder /(root).
4. Tunggu deployment selesai.

Catatan: video tetap disediakan oleh host Videy. Redirect kegagalan mengandalkan error media browser dan watchdog 20 detik; jaringan yang sangat lambat dapat dianggap gagal.

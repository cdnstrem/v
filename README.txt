VIDOY — GITHUB PAGES

ISI FOLDER
- index.html  : halaman generator link dan player
- style.css   : desain hitam dengan aksen pink
- script.js   : validasi link, konversi URL, dan kontrol player

CARA UPLOAD
1. Buka repository GitHub: https://github.com/cdnstrem/vidoy
2. Upload ke folder root (jangan masukkan ke subfolder).
3. Pastikan GitHub Pages aktif dari Settings > Pages.
4. Pilih branch utama (biasanya main) dan folder /(root).
5. Tunggu proses deployment selesai.

FORMAT LINK
Link Videy asli:
https://videy.co/v?id=ABC123

Link VIDOY:
https://cdnstrem.github.io/vidoy/?v=ABC123

PENTING
- Kode ini mengambil file video dari pola CDN Videy: https://cdn.videy.co/ID.mp4.
- Pola tersebut digunakan oleh sumber publik yang ditemukan, tetapi Videy dapat mengubah sistemnya sewaktu-waktu.
- Video tetap di-host oleh Videy; GitHub Pages hanya menyajikan halaman player.
- Kontrol kustom tidak menampilkan tombol download. Ini bukan perlindungan DRM: orang yang memiliki akses ke video masih mungkin memperoleh URL sumber atau merekam layar.
- Gunakan hanya video yang kamu miliki atau punya izin untuk ditampilkan.
- Jika Videy memblokir pemutaran langsung, atau URL CDN berubah, video mungkin tidak bisa diputar dari player ini.


PENGATURAN IKLAN
- Buka script.js dan ganti nilai AD_URL dengan URL landing page sponsor yang sah.
- Slot sponsor tampil di sudut player.
- Interstitial muncul satu kali ketika progres video mencapai 5%, lalu video dijeda.
- Tombol "Tutup iklan & lanjutkan video" menutup iklan dan mencoba melanjutkan video.
- Tautan sponsor hanya terbuka jika pengunjung mengeklik "Kunjungi sponsor".
- Tidak ada redirect paksa saat tombol play, tombol kembali, tab ditutup, atau pengguna meninggalkan halaman.
- Pastikan iklan mematuhi kebijakan jaringan iklan, aturan privasi, dan hukum setempat.


KONFIGURASI YANG SUDAH DIISI
- AD_URL sudah diisi dengan tautan sponsor yang diberikan: https://auctionr.org/4/d3ab6e762a2aa1527137e9278abef42f
- Klik tombol Putar membuka tautan sponsor di tab baru dan memulai video.
- Saat progres video mencapai 5%, popup sponsor muncul dan video dijeda.
- Klik tombol tutup pada popup membuka tautan sponsor di tab baru dan melanjutkan video.
- Jika pengunjung kembali dari tab sponsor, player mencoba melanjutkan video.
- Tidak ada pengalihan paksa ketika pengunjung menutup tab atau meninggalkan halaman; perilaku semacam itu dapat menyesatkan dan tidak dapat diandalkan di browser.


EXIT-INTENT SPONSOR
- Ditambahkan popup exit-intent untuk desktop saat pointer bergerak ke batas atas viewport (indikasi hendak menutup tab/kembali ke browser).
- Pengunjung dapat memilih melihat sponsor atau menutup popup dengan "Lanjut keluar".
- Browser tidak mengizinkan situs membuka tab/redirect secara andal saat halaman sedang ditutup (beforeunload/pagehide); karena itu tidak ada pengalihan paksa ketika tab ditutup.
- Pada perangkat sentuh/mobile, gerakan pointer exit-intent tidak tersedia dan popup ini tidak dipicu.


PERBAIKAN EXIT-INTENT (VERSI TERBARU)
- Desktop: popup muncul saat pointer keluar dari viewport melalui sisi atas.
- Android/iPhone: popup muncul ketika pengunjung menekan tombol Back atau melakukan gesture Back browser, selama History API didukung.
- Tombol "Lanjut keluar" menutup popup lalu meneruskan aksi Back.
- Pengunjung dapat membuka sponsor dari tautan "Lihat penawaran sponsor".
- Tidak ada situs yang dapat diandalkan untuk menjalankan redirect setelah tab benar-benar ditutup; event penutupan halaman tidak dapat dipakai untuk memaksa tab baru.


PERUBAHAN EXIT-INTENT (TANPA POPUP)
- Desktop: saat pointer keluar melalui batas atas layar, halaman langsung diarahkan ke AD_URL.
- Mobile: saat tombol/gesture Back memicu popstate, halaman langsung diarahkan ke AD_URL.
- Tidak ada popup atau pemberitahuan exit sebelum pengalihan.
- Pengalihan memakai tab yang sama. Browser dapat membatasi pemicu exit-intent tertentu; situs tidak dapat mendeteksi penutupan tab secara andal.


BROWSER FACEBOOK (IN-APP)
- Player mendeteksi user-agent browser dalam aplikasi Facebook.
- Pada Android, tombol “Buka di Chrome” mencoba membuka Chrome melalui Android Intent.
- Tersedia tautan “Coba browser lain” dan tombol salin tautan sebagai alternatif.
- Pada iPhone/iPad, pengguna diarahkan untuk menyalin tautan dan membukanya di Safari.
- Situs tidak dapat memaksa aplikasi eksternal terbuka secara universal; hasilnya bergantung pada Facebook, OS, dan browser yang terpasang.

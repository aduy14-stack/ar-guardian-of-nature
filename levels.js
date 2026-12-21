// Data 5 level x 3 tantangan (dari GDD v0.1 / prototipe 0.1)
export const LEVELS = [
{
  id:1, name:'Save the Animals', nameId:'Selamatkan Hewan', icon:'🐾', focus:'Akhlak terhadap hewan', place:'Halaman rumah & desa', tp:'TP-2',
  badge:{icon:'🐾', name:'Sahabat Hewan'},
  mentor:'Assalamu’alaikum, Penjaga Alam! Beberapa hewan di sekitar desa membutuhkan perhatian. Setiap makhluk berhak diperlakukan dengan baik. Cari penanda emas, dekati, lalu pilih tindakan yang penuh kasih dan aman.',
  safety:'Hewan liar atau terluka jangan ditangani sendirian. Panggil orang dewasa dan cuci tangan setelahnya.',
  action:'Bersama orang tua, sediakan wadah air bersih untuk hewan di sekitar rumah dan gantilah airnya setiap hari.',
  challenges:[
    { id:'1a', icon:'🐈', doneIcon:'😺', name:'Kucing kehausan', x:-6, z:-1,
      situation:'Siang hari sangat terik. Seekor kucing terlihat lemas dan kehausan di depan rumah tetangga. Apa yang sebaiknya kamu lakukan?',
      options:[
        {t:'Mengambil wadah berisi air bersih, lalu meletakkannya pelan-pelan di tempat teduh dekat kucing.', ok:true},
        {t:'Menyiram kucing dengan air dari selang supaya segar.', fb:'Menyiram kucing bisa membuatnya kaget, takut, dan stres. Hewan yang kehausan perlu diberi minum dengan lembut, bukan disiram.'},
        {t:'Membiarkannya saja karena itu bukan kucing kita.', fb:'Kucing itu memang bukan milik kita, tetapi ia tetap makhluk Allah yang perlu dikasihi. Pertolongan sederhana seperti memberi air sudah sangat berarti.'}
      ],
      lesson:'Memberi minum hewan yang kehausan adalah wujud kasih sayang. Rasulullah saw. menceritakan seseorang yang diampuni Allah karena memberi minum seekor anjing yang kehausan (HR. al-Bukhari dan Muslim).',
      safety:'Dekati kucing dengan tenang dan jangan memaksanya. Cuci tangan setelah berinteraksi dengan hewan.',
      discuss:'Mengapa cara menolong juga harus lembut, bukan hanya niatnya yang baik?' },
    { id:'1b', icon:'🐦', doneIcon:'🐤', name:'Burung terluka', x:7, z:3,
      situation:'Di bawah pohon kamu menemukan burung kecil yang sayapnya terluka dan tidak bisa terbang. Apa tindakan yang paling tepat?',
      options:[
        {t:'Memanggil orang dewasa, lalu bersama-sama meletakkan burung di kotak beralas kain di tempat yang tenang dan aman.', ok:true},
        {t:'Memegang burung itu sendiri dan melemparnya ke udara agar belajar terbang lagi.', fb:'Burung yang sayapnya terluka bisa jatuh dan lukanya makin parah. Menyentuh hewan liar tanpa pendampingan juga tidak aman bagi kita.'},
        {t:'Memasukkannya ke kantong plastik agar mudah dibawa pulang.', fb:'Kantong plastik membuat burung sulit bernapas dan sangat berbahaya. Hewan terluka perlu tempat yang lapang, tenang, dan aman.'}
      ],
      lesson:'Menolong hewan terluka adalah akhlak mulia, dan cara menolongnya harus aman bagi hewan maupun bagi kita. Meminta bantuan orang dewasa adalah bagian dari tanggung jawab.',
      safety:'Hewan liar atau terluka bisa mencakar, mematuk, atau membawa kuman. Jangan ditangani sendirian; selalu bersama orang dewasa.',
      discuss:'Siapa saja orang dewasa yang bisa kamu mintai tolong di rumah dan di sekolah?' },
    { id:'1c', icon:'🐔', doneIcon:'🐣', name:'Merawat ayam peliharaan', x:-2, z:13,
      situation:'Keluargamu pergi selama tiga hari dan kamu diberi amanah merawat ayam peliharaan di belakang rumah. Bagaimana sikapmu?',
      options:[
        {t:'Memberi makan dan minum secara teratur setiap hari serta membersihkan kandangnya.', ok:true},
        {t:'Memberi makan sekali saja yang banyak untuk tiga hari, lalu lupa.', fb:'Hewan perlu makan dan minum segar setiap hari. Makanan yang dibiarkan lama bisa basi, dan air bisa habis.'},
        {t:'Melepas ayam ke jalan agar mencari makan sendiri.', fb:'Ayam yang dilepas ke jalan bisa tertabrak, hilang, atau mengganggu orang lain. Amanah harus dijaga sampai tuntas.'}
      ],
      lesson:'Merawat hewan peliharaan adalah amanah. Memberi makan, minum, dan tempat yang bersih menunjukkan sikap bertanggung jawab dan kasih sayang.',
      safety:'Gunakan sarung tangan saat membersihkan kandang dan cuci tangan dengan sabun sesudahnya.',
      discuss:'Amanah apa yang pernah kamu terima di rumah? Bagaimana cara menjaganya?' }
  ]
},
{
  id:2, name:'Green Life', nameId:'Hidup Hijau', icon:'🌿', focus:'Akhlak terhadap tumbuhan', place:'Kebun & taman sekolah', tp:'TP-2, TP-4',
  badge:{icon:'🌿', name:'Sahabat Tumbuhan'},
  mentor:'Taman dan kebun sekolah perlu dipulihkan. Tumbuhan adalah makhluk Allah yang memberi kita oksigen, keteduhan, dan makanan. Pilih cara merawat yang tepat dan hindari tindakan yang merusak.',
  safety:'Gunakan alat berkebun dengan hati-hati dan didampingi guru.',
  action:'Buat jadwal piket kelas untuk menyiram dan merawat tanaman di kelas atau taman sekolah.',
  challenges:[
    { id:'2a', icon:'🥀', doneIcon:'🌿', name:'Bibit layu', x:-7, z:1,
      situation:'Bibit cabai di kebun sekolah tampak layu karena tanahnya kering beberapa hari. Apa yang sebaiknya dilakukan?',
      options:[
        {t:'Menyiram secukupnya pada pagi atau sore hari, lalu memeriksanya lagi esok hari.', ok:true},
        {t:'Menyiram air sebanyak-banyaknya sampai tanahnya tergenang.', fb:'Air yang terlalu banyak bisa membuat akar membusuk. Tanaman perlu air secukupnya dan teratur.'},
        {t:'Mencabutnya karena sudah layu dan tidak berguna.', fb:'Bibit yang layu masih bisa pulih jika dirawat. Jangan terburu-buru merusak makhluk hidup.'}
      ],
      lesson:'Rasulullah saw. bersabda bahwa tanaman yang ditanam seorang muslim lalu dimakan oleh manusia, burung, atau hewan menjadi sedekah baginya (HR. al-Bukhari dan Muslim). Merawat tanaman termasuk kebaikan.',
      safety:'Gunakan gembor (alat siram) yang ringan dan jangan bermain air di dekat kabel listrik.',
      discuss:'Kapan waktu terbaik menyiram tanaman, dan mengapa?' },
    { id:'2b', icon:'🌳', doneIcon:'🌳', name:'Ranting pohon', x:8, z:0,
      situation:'Beberapa temanmu ingin mematahkan ranting pohon di taman sekolah untuk dijadikan pedang mainan. Apa yang kamu lakukan?',
      options:[
        {t:'Mengingatkan dengan santun bahwa pohon bisa rusak, lalu mengajak mereka mencari ranting yang sudah jatuh.', ok:true},
        {t:'Ikut mematahkan ranting supaya tidak dianggap penakut.', fb:'Mengikuti ajakan yang merusak bukanlah sikap berani. Berani yang sebenarnya adalah mengajak kepada kebaikan dengan santun.'},
        {t:'Diam saja lalu pergi, karena bukan urusanku.', fb:'Diam membuat kerusakan tetap terjadi. Kita bisa mengingatkan teman dengan cara yang baik dan tidak menyakiti.'}
      ],
      lesson:'Allah melarang manusia berbuat kerusakan di bumi setelah Allah menciptakannya dengan baik (QS. al-A‘raf: 56). Mengingatkan teman dengan santun adalah bagian dari akhlak terhadap tumbuhan dan terhadap teman.',
      safety:'Jangan memanjat pohon tinggi atau ranting rapuh.',
      discuss:'Kalimat santun apa yang bisa kamu pakai untuk mengingatkan teman?' },
    { id:'2c', icon:'🌷', doneIcon:'🌻', name:'Taman kelas', x:0, z:8,
      situation:'Kelasmu mendapat tugas merawat taman sekolah selama satu bulan. Rumput liar mulai tumbuh dan ada sampah daun. Rencana mana yang paling baik?',
      options:[
        {t:'Membagi tugas: ada yang menyiram, mencabut rumput liar, dan membuang sampah, lalu dilakukan rutin sesuai jadwal.', ok:true},
        {t:'Menyerahkan semua pekerjaan kepada penjaga sekolah.', fb:'Penjaga sekolah sudah banyak tugasnya. Taman adalah milik bersama, jadi kita ikut bertanggung jawab merawatnya.'},
        {t:'Memetik semua bunga untuk dibawa pulang karena bunganya cantik.', fb:'Bunga yang dipetik semua akan membuat taman rusak dan tidak bisa dinikmati orang lain. Keindahan taman perlu dijaga bersama.'}
      ],
      lesson:'Merawat tumbuhan secara rutin dan bergotong royong melatih tanggung jawab dan kerja sama. Hasilnya dapat dinikmati semua orang.',
      safety:'Pakai sarung tangan saat mencabut rumput liar dan berhati-hatilah terhadap duri atau serangga.',
      discuss:'Tugas apa yang paling cocok untukmu dalam piket taman?' }
  ]
},
{
  id:3, name:'Clean Water', nameId:'Air Bersih', icon:'💧', focus:'Kepedulian lingkungan & air', place:'Sungai & tempat sampah', tp:'TP-4, TP-5',
  badge:{icon:'💧', name:'Penjaga Air'},
  mentor:'Sungai desa tercemar sampah. Air adalah nikmat Allah yang dibutuhkan semua makhluk. Kenali cara mengelola dan memilah sampah, serta cegah pencemaran air.',
  safety:'Jangan masuk ke sungai. Sampah atau benda berbahaya hanya ditangani bersama orang dewasa dan memakai sarung tangan.',
  action:'Pilah sampah kelas (organik, anorganik, kertas) selama satu minggu dan catat hasilnya.',
  challenges:[
    { id:'3a', icon:'🧴', doneIcon:'🐟', name:'Botol plastik di sungai', x:-7, z:2.4,
      situation:'Banyak botol plastik mengapung di tepi sungai desa. Air mulai berbau dan ikan jarang terlihat. Apa yang sebaiknya kamu lakukan?',
      options:[
        {t:'Melapor kepada orang dewasa dan ikut kerja bakti memungut sampah dari tepian sungai dengan sarung tangan dan pendampingan.', ok:true},
        {t:'Masuk ke sungai sendirian untuk mengambil botol-botol itu.', fb:'Masuk ke sungai sendirian sangat berbahaya: arus bisa deras dan dasar sungai licin. Ajak orang dewasa dan bekerja dari tepian.'},
        {t:'Ikut membuang sampah ke sungai karena sudah telanjur kotor.', fb:'Menambah sampah justru memperparah kerusakan dan merugikan banyak makhluk. Setiap orang bisa memulai perbaikan.'}
      ],
      lesson:'Air adalah nikmat Allah untuk semua makhluk. Menjaga sungai tetap bersih berarti menjaga kehidupan ikan, tumbuhan, hewan, dan manusia.',
      safety:'Jangan pernah masuk ke sungai tanpa pengawasan orang dewasa. Pakai sarung tangan dan cuci tangan dengan sabun sesudahnya.',
      discuss:'Dari mana sampah di sungai berasal? Bagaimana mencegahnya?' },
    { id:'3b', icon:'🗑️', doneIcon:'♻️', name:'Memilah sampah', x:7, z:-2,
      situation:'Kamu membawa kulit pisang, botol plastik, dan kertas bekas. Di depanmu ada tempat sampah organik (hijau), anorganik (kuning), dan kertas (biru). Bagaimana cara membuangnya?',
      options:[
        {t:'Kulit pisang ke tempat organik, botol plastik ke anorganik, dan kertas ke tempat kertas.', ok:true},
        {t:'Semua dimasukkan ke satu tempat sampah agar cepat selesai.', fb:'Sampah yang tercampur sulit didaur ulang. Memilah membuat sampah organik bisa jadi kompos dan plastik atau kertas bisa diolah kembali.'},
        {t:'Membuangnya ke selokan karena tempat sampahnya penuh.', fb:'Sampah di selokan menyumbat aliran air dan bisa menyebabkan banjir. Jika tempat sampah penuh, beri tahu petugas atau orang dewasa.'}
      ],
      lesson:'Memilah sampah adalah kebiasaan kecil yang menjaga kebersihan. Islam mengajarkan bahwa kebersihan adalah bagian dari iman.',
      safety:'Jangan mengambil pecahan kaca, kaleng tajam, atau jarum. Beri tahu orang dewasa.',
      discuss:'Sampah apa yang paling banyak di kelasmu? Ke tempat mana seharusnya?' },
    { id:'3c', icon:'🛢️', doneIcon:'💧', name:'Limbah ke sungai', x:1.5, z:-6,
      situation:'Kamu melihat seseorang hendak membuang sisa oli dan air sabun cucian langsung ke sungai. Bagaimana sikapmu?',
      options:[
        {t:'Memberi tahu orang tua atau ketua RT dengan santun agar limbah dibuang di tempat yang benar.', ok:true},
        {t:'Berteriak marah-marah dan memaki orang tersebut.', fb:'Niat menjaga sungai sudah baik, tetapi memaki bukan akhlak terpuji. Sampaikan dengan santun atau minta bantuan orang dewasa.'},
        {t:'Membiarkannya karena air sungai akan mengalir dan bersih sendiri.', fb:'Oli dan sabun mencemari air, membahayakan ikan dan tumbuhan, serta warga di hilir. Pencemaran tidak hilang begitu saja.'}
      ],
      lesson:'Allah melarang kita berbuat kerusakan di bumi (QS. al-A‘raf: 56). Mencegah pencemaran dengan cara yang santun dan melibatkan orang dewasa adalah sikap yang tepat.',
      safety:'Jangan menyentuh oli atau cairan kimia. Laporkan kepada orang dewasa.',
      discuss:'Mengapa cara menyampaikan teguran sama pentingnya dengan isi tegurannya?' }
  ]
},
{
  id:4, name:'Kindness Community', nameId:'Warga Peduli', icon:'🤝', focus:'Akhlak kepada teman, tetangga, nonmuslim', place:'Permukiman warga', tp:'TP-3',
  badge:{icon:'🤝', name:'Tetangga Teladan'},
  mentor:'Warga desa sedang membangun lingkungan yang ramah. Mari berlatih membantu tetangga, bekerja sama dalam kebaikan dengan siapa pun, dan menyelesaikan perbedaan secara adil dan santun.',
  safety:'Saat membantu orang lain, tetap minta izin orang tua dan pilih kegiatan yang aman.',
  action:'Lakukan satu bantuan kecil untuk tetangga (dengan izin orang tua), atau ikuti kerja bakti lingkungan bersama warga.',
  challenges:[
    { id:'4a', icon:'👵', doneIcon:'😊', name:'Bu Siti (tetangga)', x:-7, z:-2,
      situation:'Bu Siti, tetanggamu yang sudah lanjut usia, tampak kesulitan membawa belanjaan yang berat menuju rumahnya. Apa yang kamu lakukan?',
      options:[
        {t:'Mengucap salam, lalu menawarkan bantuan dengan sopan untuk membawakan belanjaannya sampai rumah.', ok:true},
        {t:'Pura-pura tidak melihat dan terus bermain.', fb:'Mengabaikan tetangga yang membutuhkan bantuan bukan akhlak terpuji. Bantuan kecil sangat berarti bagi orang tua.'},
        {t:'Membantu, tetapi meminta upah terlebih dahulu.', fb:'Menolong tetangga sebaiknya dilakukan dengan ikhlas, bukan karena mengharap imbalan.'}
      ],
      lesson:'Rasulullah saw. bersabda: “Barang siapa beriman kepada Allah dan hari akhir, hendaklah ia memuliakan tetangganya” (HR. al-Bukhari dan Muslim).',
      safety:'Jika barangnya terlalu berat, ajak orang dewasa lain untuk membantu.',
      discuss:'Bagaimana cara menawarkan bantuan dengan sopan?' },
    { id:'4b', icon:'🧹', doneIcon:'🤝', name:'Kerja bakti bersama Pak Yohanes', x:7, z:4,
      situation:'Pak Yohanes, tetanggamu yang beragama Kristen, mengajak warga kerja bakti membersihkan selokan kampung pada hari Minggu. Bagaimana sikapmu?',
      options:[
        {t:'Ikut bekerja sama membersihkan lingkungan dan bersikap ramah kepada semua warga.', ok:true},
        {t:'Menolak ikut karena yang mengajak berbeda agama.', fb:'Kerja bakti adalah kegiatan sosial untuk kebaikan bersama. Bekerja sama dalam kebaikan dengan siapa pun tidak mengubah keyakinan masing-masing.'},
        {t:'Ikut datang tetapi hanya bermain dan mengganggu warga lain.', fb:'Datang saja belum cukup. Kerja sama berarti ikut membantu dengan sungguh-sungguh dan menghargai orang lain.'}
      ],
      lesson:'Allah memerintahkan kita tolong-menolong dalam kebajikan (QS. al-Ma’idah: 2) dan tidak melarang berbuat baik serta berlaku adil kepada orang yang berbeda agama yang tidak memusuhi (QS. al-Mumtahanah: 8). Kerja sama sosial menunjukkan sikap saling menghormati.',
      safety:'Gunakan sarung tangan dan sepatu saat membersihkan selokan; pekerjaan berat dilakukan orang dewasa.',
      discuss:'Kegiatan apa lagi yang bisa dilakukan bersama teman atau tetangga yang berbeda agama?' },
    { id:'4c', icon:'⚽', doneIcon:'🤝', name:'Dimas & Kevin bertengkar', x:0, z:10,
      situation:'Dua temanmu, Dimas dan Kevin, bertengkar karena berebut bola saat bermain di lapangan. Apa yang sebaiknya kamu lakukan?',
      options:[
        {t:'Melerai dengan tenang, mendengarkan keduanya, lalu mengajak bermain bergiliran secara adil.', ok:true},
        {t:'Membela teman yang paling dekat denganmu saja.', fb:'Membela tanpa mendengar kedua pihak tidak adil. Islam mengajarkan kita bersikap adil kepada siapa pun.'},
        {t:'Menyoraki supaya pertengkarannya makin seru.', fb:'Menyoraki membuat pertengkaran makin besar dan bisa ada yang terluka. Penjaga Alam menjadi pendamai.'}
      ],
      lesson:'Mendamaikan teman yang berselisih dan bersikap adil adalah akhlak mulia. Kita mendengarkan, berbicara santun, dan mencari jalan keluar yang adil bagi semua.',
      safety:'Jika pertengkaran menjadi perkelahian, segera panggil guru atau orang dewasa.',
      discuss:'Apa arti adil saat dua teman menginginkan benda yang sama?' }
  ]
},
{
  id:5, name:'Nature Guardians', nameId:'Penjaga Alam', icon:'🌍', focus:'Doa, ikhtiar, tawakal + integrasi', place:'Balai desa & ruang hijau', tp:'TP-1, TP-4, TP-5',
  badge:{icon:'🌍', name:'Penjaga Alam'},
  mentor:'Inilah misi terakhir! Kita satukan semua pelajaran menjadi aksi bersama. Ingat: doa dan tawakal tidak menggantikan ikhtiar. Kita berdoa, berusaha sungguh-sungguh, bekerja sama, lalu menyerahkan hasilnya kepada Allah.',
  safety:'Rencanakan hanya kegiatan yang aman dan disetujui guru atau orang tua.',
  action:'Susun rencana aksi kelompok (kegiatan, tempat, waktu, pihak yang terlibat), laksanakan dengan pendampingan, lalu refleksikan manfaatnya.',
  challenges:[
    { id:'5a', icon:'🌱', doneIcon:'🌳', name:'Lahan tanam bersama', x:-7, z:2,
      situation:'Kelasmu ingin pohon-pohon yang ditanam di halaman sekolah tumbuh subur. Sikap mana yang paling tepat?',
      options:[
        {t:'Berdoa kepada Allah, menanam dan merawat pohon secara rutin, lalu bertawakal atas hasilnya.', ok:true},
        {t:'Cukup berdoa saja tanpa menyiram atau merawat, karena Allah pasti menumbuhkannya.', fb:'Doa sangat penting, tetapi Allah juga memerintahkan kita berikhtiar. Tawakal dilakukan setelah berusaha.'},
        {t:'Merawat saja tanpa berdoa, karena semua hasil tergantung usaha kita.', fb:'Usaha itu penting, tetapi hasil akhirnya ada dalam kuasa Allah. Kita berdoa memohon pertolongan-Nya dan bertawakal.'}
      ],
      lesson:'Urutannya: berdoa, berikhtiar (berusaha sungguh-sungguh), lalu bertawakal (menyerahkan hasil kepada Allah). Rasulullah saw. bersabda kepada seorang sahabat: “Ikatlah (untamu), lalu bertawakallah” (HR. at-Tirmidzi).',
      safety:'Gunakan sekop kecil dengan hati-hati dan bekerja sama dengan guru.',
      discuss:'Ceritakan contoh doa, ikhtiar, dan tawakal saat kamu menghadapi ujian sekolah.' },
    { id:'5b', icon:'📋', doneIcon:'📌', name:'Papan rencana aksi', x:7, z:3,
      situation:'Mentor meminta kelompokmu menyusun rencana aksi menjaga lingkungan sekolah. Rencana mana yang paling baik?',
      options:[
        {t:'Menyiram dan merawat taman sekolah setiap Senin pagi pukul 06.45, oleh regu piket kelas VI bersama wali kelas.', ok:true},
        {t:'“Pokoknya kami akan menjaga lingkungan.”', fb:'Niatnya baik, tetapi rencana ini belum jelas. Rencana aksi perlu memuat kegiatan, tempat, waktu, dan siapa yang terlibat.'},
        {t:'Membersihkan sungai sendirian pada malam hari tanpa memberi tahu siapa pun.', fb:'Rencana ini berbahaya. Aksi Penjaga Alam harus aman, realistis, dan didampingi orang dewasa.'}
      ],
      lesson:'Rencana aksi yang baik itu jelas (apa kegiatannya), punya tempat, waktu, dan pihak yang terlibat, serta aman dan dapat dilakukan secara rutin.',
      safety:'Selalu minta persetujuan guru atau orang tua sebelum melaksanakan rencana aksi.',
      discuss:'Lengkapi: Kami akan … di … setiap … bersama …' },
    { id:'5c', icon:'🥀', doneIcon:'🌿', name:'Bibit yang mati', x:0, z:7,
      situation:'Setelah dua minggu kerja bakti, sebagian bibit yang kalian tanam justru mati. Teman-temanmu mulai kecewa. Apa yang sebaiknya dilakukan?',
      options:[
        {t:'Tidak putus asa: mencari tahu penyebabnya, menanam ulang, terus merawat, berdoa, dan bertawakal.', ok:true},
        {t:'Menyerah dan berhenti merawat karena usahanya gagal.', fb:'Hasil yang belum sesuai harapan bukan alasan untuk berhenti. Seorang muslim terus berikhtiar dan tidak berputus asa dari rahmat Allah.'},
        {t:'Menyalahkan teman yang bertugas menyiram.', fb:'Menyalahkan teman bisa merusak kerja sama. Lebih baik mengevaluasi bersama dengan santun dan memperbaiki cara merawat.'}
      ],
      lesson:'Tawakal bukan berarti menyerah. Setelah berusaha, kita menerima hasil dengan sabar, mengevaluasi, lalu berikhtiar lagi sambil terus berdoa.',
      safety:'Bekerja sama dan saling menyemangati; jangan memaksakan diri jika lelah.',
      discuss:'Apa yang membuatmu tetap semangat ketika usaha belum berhasil?' }
  ]
}
];

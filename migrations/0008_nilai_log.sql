-- Riwayat perubahan nilai siswa (audit log)
-- Mencatat perubahan nilai (nilai lama -> nilai baru) setiap kali guru menyimpan penilaian.

CREATE TABLE IF NOT EXISTS `nilai_log` (
  `id_nilai_log` bigint unsigned NOT NULL AUTO_INCREMENT,
  `tahun` int(10) NOT NULL,
  `semester` int(10) NOT NULL,
  `id_kelas` int(10) NOT NULL,
  `id_mapel` int(10) NOT NULL,
  `id_siswa` int(10) NOT NULL,
  `jenis` varchar(24) NOT NULL COMMENT 'formatif, sumatif-harian, sumatif-ts, sumatif-as, nilai-akhir',
  `id_tujuan` int(10) DEFAULT NULL,
  `nilai_lama` decimal(6,2) DEFAULT NULL,
  `nilai_baru` decimal(6,2) DEFAULT NULL,
  `id_user` int(10) NOT NULL COMMENT 'Guru yang mengubah nilai',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_nilai_log`),
  KEY `idx_nilai_log_periode_kelas` (`tahun`, `semester`, `id_kelas`, `created_at`),
  KEY `idx_nilai_log_periode_siswa` (`tahun`, `semester`, `id_siswa`, `created_at`),
  KEY `idx_nilai_log_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

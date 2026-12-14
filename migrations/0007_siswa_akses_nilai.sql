-- Tambah pengaturan buka/tutup akses lihat nilai untuk portal siswa (idempoten untuk MySQL 8)
SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sekolah'
    AND COLUMN_NAME = 'siswa_akses_nilai'
);

SET @ddl := IF(
  @col_exists = 0,
  'ALTER TABLE sekolah ADD COLUMN siswa_akses_nilai TINYINT(1) NOT NULL DEFAULT 1 AFTER semester',
  'SELECT 1'
);

PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

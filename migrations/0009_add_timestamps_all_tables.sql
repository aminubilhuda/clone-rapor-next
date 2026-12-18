-- Tambahkan kolom created_at dan updated_at pada seluruh tabel yang belum memilikinya.
-- Opsi A: data lama dibiarkan NULL; baris baru otomatis terisi CURRENT_TIMESTAMP
-- dan setiap UPDATE otomatis memperbarui updated_at.
-- Idempoten: aman dijalankan berulang di MySQL 8 via scripts/db-migrate.sh.

SET @old_sql_mode := @@SESSION.sql_mode;
SET SESSION sql_mode = TRIM(BOTH ',' FROM REPLACE(REPLACE(REPLACE(
  REPLACE(REPLACE(REPLACE(@@SESSION.sql_mode, 'NO_ZERO_IN_DATE', ''), 'NO_ZERO_DATE', ''), 'STRICT_TRANS_TABLES', ''),
  ',,,', ','), ',,', ','), ',,', ','));

DROP PROCEDURE IF EXISTS `add_timestamps_to_all_tables`;

DELIMITER $$

CREATE PROCEDURE `add_timestamps_to_all_tables`()
BEGIN
  DECLARE done INT DEFAULT 0;
  DECLARE tbl VARCHAR(128);
  DECLARE has_created INT DEFAULT 0;
  DECLARE has_updated INT DEFAULT 0;

  DECLARE cur CURSOR FOR
    SELECT TABLE_NAME
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  OPEN cur;

  read_loop: LOOP
    FETCH cur INTO tbl;
    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    SELECT COUNT(*) INTO has_created
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = tbl
      AND COLUMN_NAME = 'created_at';

    IF has_created = 0 THEN
      SET @ddl = CONCAT('ALTER TABLE `', REPLACE(tbl, '`', '``'), '` ADD COLUMN `created_at` DATETIME NULL DEFAULT NULL');
      PREPARE stmt FROM @ddl;
      EXECUTE stmt;
      DEALLOCATE PREPARE stmt;

      SET @ddl = CONCAT('ALTER TABLE `', REPLACE(tbl, '`', '``'), '` MODIFY COLUMN `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
      PREPARE stmt FROM @ddl;
      EXECUTE stmt;
      DEALLOCATE PREPARE stmt;
    END IF;

    SELECT COUNT(*) INTO has_updated
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = tbl
      AND COLUMN_NAME = 'updated_at';

    IF has_updated = 0 THEN
      SET @ddl = CONCAT('ALTER TABLE `', REPLACE(tbl, '`', '``'), '` ADD COLUMN `updated_at` DATETIME NULL DEFAULT NULL');
      PREPARE stmt FROM @ddl;
      EXECUTE stmt;
      DEALLOCATE PREPARE stmt;

      SET @ddl = CONCAT('ALTER TABLE `', REPLACE(tbl, '`', '``'), '` MODIFY COLUMN `updated_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
      PREPARE stmt FROM @ddl;
      EXECUTE stmt;
      DEALLOCATE PREPARE stmt;
    END IF;
  END LOOP;

  CLOSE cur;
END$$

DELIMITER ;

CALL `add_timestamps_to_all_tables`();
DROP PROCEDURE IF EXISTS `add_timestamps_to_all_tables`;

SET SESSION sql_mode = @old_sql_mode;

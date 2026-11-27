import { describe, it, expect } from 'vitest';
import {
  buildBackupFilename,
  buildDumpFooter,
  buildDumpHeader,
  buildInsertStatement,
  createSqlStatementSplitter,
  escapeIdentifier,
  formatSqlValue,
  isValidBackupFilename,
  resolveBackupPath,
} from '../db-backup';

describe('db-backup helpers', () => {
  it('escapes identifiers with backticks', () => {
    expect(escapeIdentifier('siswa')).toBe('`siswa`');
    expect(escapeIdentifier('col`name')).toBe('`col``name`');
  });

  it('formats SQL values safely', () => {
    expect(formatSqlValue(null)).toBe('NULL');
    expect(formatSqlValue(undefined)).toBe('NULL');
    expect(formatSqlValue(true)).toBe('1');
    expect(formatSqlValue(false)).toBe('0');
    expect(formatSqlValue(42)).toBe('42');
    expect(formatSqlValue(Number.NaN)).toBe('NULL');
    expect(formatSqlValue(Buffer.from('ab', 'utf8'))).toBe('0x6162');
    expect(formatSqlValue("O'Reilly")).toBe("'O\\'Reilly'");
    expect(formatSqlValue(new Date(2026, 10, 27, 9, 5, 3))).toBe("'2026-11-27 09:05:03'");
  });

  it('builds batched INSERT statements', () => {
    const sql = buildInsertStatement(
      'kelas',
      ['id_kelas', 'nama_kelas'],
      [
        { id_kelas: 1, nama_kelas: 'X IPA 1' },
        { id_kelas: 2, nama_kelas: null },
      ]
    );
    expect(sql).toContain('INSERT INTO `kelas` (`id_kelas`, `nama_kelas`) VALUES');
    expect(sql).toContain("(1, 'X IPA 1')");
    expect(sql).toContain('(2, NULL);');
    expect(buildInsertStatement('kelas', ['id_kelas'], [])).toBe('');
  });

  it('builds valid backup filenames and validates against path traversal', () => {
    const date = new Date(2026, 10, 27, 14, 30, 5);
    const gz = buildBackupFilename('rapor_db', true, date);
    const plain = buildBackupFilename('rapor db!', false, date);

    expect(gz).toBe('backup-rapor_db-20261127-143005.sql.gz');
    expect(plain).toBe('backup-rapor_db_-20261127-143005.sql');

    expect(isValidBackupFilename(gz)).toBe(true);
    expect(isValidBackupFilename(plain)).toBe(true);
    expect(isValidBackupFilename('../etc/passwd')).toBe(false);
    expect(isValidBackupFilename('backup-rapor-20261127-143005.exe')).toBe(false);
    expect(resolveBackupPath('../secret.sql')).toBeNull();
    expect(resolveBackupPath(gz)).not.toBeNull();
  });

  it('builds header and footer with foreign key guards', () => {
    const header = buildDumpHeader('db_rapor', new Date('2026-11-27T07:00:00.000Z'));
    const footer = buildDumpFooter();
    expect(header).toContain('SET FOREIGN_KEY_CHECKS = 0;');
    expect(header).toContain('Backup Database: db_rapor');
    expect(footer).toContain('SET FOREIGN_KEY_CHECKS = 1;');
  });

  it('splits SQL stream statements across chunks while respecting quotes and comments', () => {
    const splitter = createSqlStatementSplitter();
    const part1 = [
      '-- komentar; diabaikan',
      '/* blok; komentar */',
      "INSERT INTO `siswa` VALUES (1, 'a;b\\'c');",
      'CREATE TABLE `t` (',
    ].join('\n');
    const part2 = [
      '  `id` INT PRIMARY KEY',
      ');',
      '# hash comment;',
      'SET FOREIGN_KEY_CHECKS = 1;',
    ].join('\n');

    const stmts1 = splitter.feed(part1);
    const stmts2 = splitter.feed(part2);
    const tail = splitter.flush();

    const all = [...stmts1, ...stmts2, ...tail];
    expect(all).toHaveLength(3);
    expect(all[0]).toContain("INSERT INTO `siswa` VALUES (1, 'a;b\\'c')");
    expect(all[1]).toContain('CREATE TABLE `t`');
    expect(all[2]).toContain('SET FOREIGN_KEY_CHECKS = 1');
  });
});

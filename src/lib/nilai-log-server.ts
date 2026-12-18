import { pool } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';
import type { SiswaNilaiUpdateSummary } from './nilai-log';

interface SummaryRow extends RowDataPacket {
  id_siswa: number;
  last_updated_at: Date | string;
  total_changes: number;
  recent_changes_24h: number;
  latest_mapel: string | null;
}

function toIso(value: Date | string): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

/**
 * Ambil ringkasan pembaruan nilai terbaru per siswa untuk periode tertentu.
 * Aman bila tabel `nilai_log` belum dimigrasi di lingkungan lama (mengembalikan map kosong).
 */
export async function getNilaiLogSummaryBySiswa(
  tahun: number,
  semester: number,
  kelasIds?: number[],
): Promise<Record<number, SiswaNilaiUpdateSummary>> {
  try {
    const params: unknown[] = [tahun, semester];
    let kelasFilter = '';
    if (kelasIds && kelasIds.length > 0) {
      kelasFilter = ` AND nl.id_kelas IN (${kelasIds.map(() => '?').join(',')})`;
      params.push(...kelasIds);
    }

    const [rows] = await pool.query<SummaryRow[]>(
      `SELECT
         nl.id_siswa,
         MAX(nl.created_at) AS last_updated_at,
         COUNT(*) AS total_changes,
         SUM(CASE WHEN nl.created_at >= NOW() - INTERVAL 24 HOUR THEN 1 ELSE 0 END) AS recent_changes_24h,
         SUBSTRING_INDEX(
           GROUP_CONCAT(m.nama_mapel ORDER BY nl.created_at DESC, nl.id_nilai_log DESC SEPARATOR '||'),
           '||',
           1
         ) AS latest_mapel
       FROM nilai_log nl
       JOIN mapel m ON m.id_mapel = nl.id_mapel
       WHERE nl.tahun = ? AND nl.semester = ?${kelasFilter}
       GROUP BY nl.id_siswa`,
      params,
    );

    const summary: Record<number, SiswaNilaiUpdateSummary> = {};
    for (const row of rows) {
      summary[row.id_siswa] = {
        id_siswa: Number(row.id_siswa),
        last_updated_at: toIso(row.last_updated_at),
        total_changes: Number(row.total_changes) || 0,
        recent_changes_24h: Number(row.recent_changes_24h) || 0,
        latest_mapel: row.latest_mapel || '',
      };
    }
    return summary;
  } catch (error: any) {
    if (error?.code !== 'ER_NO_SUCH_TABLE') {
      console.error('getNilaiLogSummaryBySiswa error:', error);
    }
    return {};
  }
}

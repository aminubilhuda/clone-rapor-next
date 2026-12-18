export type NilaiLogJenis =
  | 'formatif'
  | 'sumatif-harian'
  | 'sumatif-ts'
  | 'sumatif-as'
  | 'nilai-akhir';

export const VALID_NILAI_LOG_JENIS: NilaiLogJenis[] = [
  'nilai-akhir',
  'sumatif-as',
  'sumatif-ts',
  'sumatif-harian',
  'formatif',
];

export const JENIS_NILAI_LABEL: Record<NilaiLogJenis, string> = {
  formatif: 'Formatif',
  'sumatif-harian': 'Sumatif Harian',
  'sumatif-ts': 'Sumatif TS',
  'sumatif-as': 'Sumatif AS',
  'nilai-akhir': 'Nilai Akhir',
};

export interface NilaiLogItem {
  id_nilai_log: number;
  id_kelas: number;
  nama_kelas: string;
  id_mapel: number;
  nama_mapel: string;
  id_siswa: number;
  nama_siswa: string;
  nis: string | null;
  jenis: NilaiLogJenis;
  nilai_lama: number | null;
  nilai_baru: number | null;
  nama_guru: string;
  created_at: string;
}

export interface SiswaNilaiUpdateSummary {
  id_siswa: number;
  last_updated_at: string;
  total_changes: number;
  recent_changes_24h: number;
  latest_mapel: string;
}

/**
 * Normalisasi angka nilai ke maksimal 2 desimal atau null jika kosong/tidak valid.
 */
export function parseNilaiNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const trimmed = typeof value === 'string' ? value.trim() : value;
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100) / 100;
}

/**
 * Cek apakah nilai benar-benar berubah (mis. '80.00' vs 80 dianggap sama).
 */
export function hasNilaiChanged(lama: unknown, baru: unknown): boolean {
  return parseNilaiNumber(lama) !== parseNilaiNumber(baru);
}

/**
 * Format angka nilai untuk tampilan log (80.00 -> "80", 83.33 -> "83.33", null -> "Kosong").
 */
export function formatNilaiLogValue(value: number | string | null | undefined): string {
  const num = parseNilaiNumber(value);
  if (num === null) return 'Kosong';
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
}

/**
 * Cek apakah timestamp berada dalam rentang jam tertentu (default 24 jam terakhir).
 */
export function isRecentUpdate(
  isoDate: string | Date | null | undefined,
  windowHours = 24,
  nowMs = Date.now(),
): boolean {
  if (!isoDate) return false;
  const time = isoDate instanceof Date ? isoDate.getTime() : Date.parse(isoDate);
  if (!Number.isFinite(time)) return false;
  const diffMs = nowMs - time;
  return diffMs >= 0 && diffMs <= windowHours * 60 * 60 * 1000;
}

const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Format waktu singkat berbahasa Indonesia: "Hari ini, 13:05" atau "18 Des, 13:05".
 */
export function formatWaktuLog(isoDate: string | Date, now = new Date()): string {
  const d = isoDate instanceof Date ? isoDate : new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '-';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return `Hari ini, ${hh}:${mm}`;
  return `${d.getDate()} ${BULAN_SINGKAT[d.getMonth()]}, ${hh}:${mm}`;
}

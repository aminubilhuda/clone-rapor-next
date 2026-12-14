import { pool } from './db';
import { auth } from './auth';
import { getViewFilter } from './view-filter';
import { JABATAN, SEKOLAH_ID } from './constants';

export async function getSekolahAktif() {
  const [rows]: any = await pool.query(
    'SELECT tahun, semester FROM sekolah WHERE id_sekolah = ?',
    [SEKOLAH_ID]
  );
  const sekolah = rows[0];
  if (!sekolah) {
    throw new Error('Data sekolah tidak ditemukan.');
  }
  return sekolah;
}

export async function getPeriodeAktif(): Promise<{ tahun: number; semester: number }> {
  const sekolah = await getSekolahAktif();
  return { tahun: Number(sekolah.tahun), semester: Number(sekolah.semester) };
}

export async function getSekolahWithFilter() {
  const [rows]: any = await pool.query('SELECT * FROM sekolah WHERE id_sekolah = ?', [SEKOLAH_ID]);
  const sekolah = rows[0];

  if (!sekolah) {
    throw new Error('Data sekolah tidak ditemukan. Pastikan tabel sekolah memiliki record dengan id_sekolah = ' + SEKOLAH_ID + '.');
  }

  const session = await auth();
  const filter = await getViewFilter();
  const jabatan = session?.user?.jabatan;
  const canUseFilter =
    jabatan === JABATAN.SUPER_ADMIN ||
    jabatan === JABATAN.TU_ADMIN ||
    jabatan === JABATAN.GURU;

  if (canUseFilter && filter.tahun && filter.semester) {
    sekolah.tahun = filter.tahun;
    sekolah.semester = filter.semester;
    sekolah.is_historical_view = true;
  } else {
    sekolah.is_historical_view = false;
  }

  return sekolah;
}

export interface SidebarPeriodeOption {
  value: string;
  label: string;
  tahun: string;
  semester: string;
}

export interface SidebarPeriodeData {
  options: SidebarPeriodeOption[];
  currentValue: string;
  activeLabel: string;
  isHistorical: boolean;
}

export async function getSidebarPeriodeData(): Promise<SidebarPeriodeData> {
  const [tahunRows]: any = await pool.query('SELECT * FROM tahun_pelajaran ORDER BY id_tahun_pelajaran DESC');
  const [semesterRows]: any = await pool.query('SELECT * FROM semester ORDER BY id_semester ASC');
  const [sekolahRows]: any = await pool.query('SELECT * FROM sekolah WHERE id_sekolah = ?', [SEKOLAH_ID]);
  const sekolah = sekolahRows[0];

  const filter = await getViewFilter();

  const options: SidebarPeriodeOption[] = [];
  for (const sm of semesterRows) {
    for (const tp of tahunRows) {
      options.push({
        value: `${tp.id_tahun_pelajaran}_${sm.id_semester}`,
        label: `${sm.semester} ${tp.tahun_pelajaran}`,
        tahun: tp.id_tahun_pelajaran.toString(),
        semester: sm.id_semester.toString(),
      });
    }
  }
  options.reverse();

  const activeSemester = semesterRows.find((s: any) => s.id_semester === sekolah?.semester);
  const activeTahun = tahunRows.find((tp: any) => tp.id_tahun_pelajaran === sekolah?.tahun);
  const activeLabel = activeTahun && activeSemester
    ? `${activeSemester.semester} ${activeTahun.tahun_pelajaran}`
    : 'Data Aktif';

  const currentValue = filter.tahun && filter.semester
    ? `${filter.tahun}_${filter.semester}`
    : '';

  return {
    options,
    currentValue,
    activeLabel,
    isHistorical: !!currentValue,
  };
}

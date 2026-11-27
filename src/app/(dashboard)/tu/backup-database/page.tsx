import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { JABATAN } from '@/lib/constants';
import { getDatabaseStats, listBackupFiles } from '@/lib/db-backup';
import BackupClient from './_components/backup-client';

export const dynamic = 'force-dynamic';

export default async function BackupDatabasePage() {
  const session = await auth();
  if (!session?.user || (session.user.jabatan !== JABATAN.SUPER_ADMIN && session.user.jabatan !== JABATAN.TU_ADMIN)) {
    redirect('/login');
  }

  let stats = { databaseName: '-', tableCount: 0, totalRows: 0, totalSizeBytes: 0 };
  let files: Awaited<ReturnType<typeof listBackupFiles>> = [];

  try {
    [stats, files] = await Promise.all([getDatabaseStats(), listBackupFiles()]);
  } catch (error) {
    console.error('Gagal memuat info backup database:', error);
  }

  return (
    <div>
      <BackupClient initialStats={stats} initialFiles={files} />
    </div>
  );
}

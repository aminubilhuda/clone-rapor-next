import DashboardLayout from '@/components/layout/dashboard-layout';
import SidebarGuru from '@/components/layout/sidebar-guru';
import DapodikSyncBanner from '@/components/dapodik-sync-banner';
import { getSidebarPeriodeData } from '@/lib/sekolah-helper';

export default async function GuruLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sidebarData = await getSidebarPeriodeData();

  return (
    <DashboardLayout sidebar={<SidebarGuru data={sidebarData} />}>
      <DapodikSyncBanner />
      {children}
    </DashboardLayout>
  );
}

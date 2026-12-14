import { getSidebarPeriodeData } from '@/lib/sekolah-helper';
import DashboardLayout from '@/components/layout/dashboard-layout';
import SidebarTU from '@/components/layout/sidebar-tu';
import DapodikSyncBanner from '@/components/dapodik-sync-banner';

export default async function TULayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sidebarData = await getSidebarPeriodeData();

  return (
    <DashboardLayout sidebar={<SidebarTU data={sidebarData} />}>
      <DapodikSyncBanner />
      {children}
    </DashboardLayout>
  );
}

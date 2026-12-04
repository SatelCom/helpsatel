import { AppSidebar } from "@/components/app-sidebar"
import { AuthGuard } from "@/components/auth-guard"
import { DashboardHeader } from "@/components/dashboard-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthGuard>
      <SidebarProvider defaultOpen className="h-svh overflow-hidden">
        <AppSidebar />
        <SidebarInset className="flex h-svh flex-col overflow-hidden">
          <DashboardHeader />
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </AuthGuard>
  )
}

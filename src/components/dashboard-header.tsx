"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

const ROUTE_LABELS: Record<string, { section?: string; page: string }> = {
  "/dashboard": { page: "Dashboard" },
  "/dashboard/utilidades/calendario": {
    section: "Utilidades",
    page: "Calendario",
  },
  "/dashboard/utilidades/areas-priorizadas": {
    section: "Utilidades",
    page: "Áreas Priorizadas",
  },
  "/dashboard/utilidades/inventario": {
    section: "Utilidades",
    page: "Inventario",
  },
  "/dashboard/utilidades/recursos": {
    section: "Utilidades",
    page: "Recursos",
  },
  "/dashboard/utilidades/herramientas": {
    section: "Utilidades",
    page: "Herramientas",
  },
  "/dashboard/utilidades/comandos": {
    section: "Utilidades",
    page: "Comandos",
  },
  "/dashboard/utilidades/usuarios": {
    section: "Utilidades",
    page: "Personal y Usuarios",
  },
}

export function DashboardHeader() {
  const pathname = usePathname()
  const current = ROUTE_LABELS[pathname] ?? { page: "Dashboard" }

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mr-2 data-vertical:h-4 data-vertical:self-auto"
        />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden md:block">
              <BreadcrumbLink render={<Link href="/dashboard" />}>
                SATELCOM
              </BreadcrumbLink>
            </BreadcrumbItem>
            {current.section && (
              <>
                <BreadcrumbSeparator className="hidden md:block" />
                <BreadcrumbItem className="hidden md:block">
                  <span className="text-muted-foreground">
                    {current.section}
                  </span>
                </BreadcrumbItem>
              </>
            )}
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage>{current.page}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </header>
  )
}

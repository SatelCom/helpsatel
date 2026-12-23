"use client"

import * as React from "react"
import Image from "next/image"
import { NavProjects } from "@/components/nav-projects"
import { NavUser } from "@/components/nav-user"
import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import {
  Calendar,
  Cpu,
  FolderKanban,
  LayoutDashboard,
  Package,
  Terminal,
  Toolbox,
  Users,
} from "lucide-react"

const data = {
  user: {
    name: "",
    email: "",
    avatar: "/avatars/shadcn.jpg",
  },
  teams: [
    {
      name: "SATELCOM",
      logo: (
        <Image src="/logo_1.webp" alt="Satelcom" width={60} height={60} />
      ),
      className: "object-contain w-20",
      plan: "GPS SATELITAL",
    },
  ],
  projects: [
    {
      name: "Inicio / Dashboard",
      url: "/dashboard",
      icon: <LayoutDashboard />,
    },
    {
      name: "Calendario",
      url: "/dashboard/utilidades/calendario",
      icon: <Calendar />,
    },
    {
      name: "Áreas Priorizadas",
      url: "/dashboard/utilidades/areas-priorizadas",
      icon: <Toolbox />,
    },
    {
      name: "Inventario",
      url: "/dashboard/utilidades/inventario",
      icon: <Package />,
    },
    {
      name: "Recursos",
      url: "/dashboard/utilidades/recursos",
      icon: <FolderKanban />,
    },
    {
      name: "Herramientas",
      url: "/dashboard/utilidades/herramientas",
      icon: <Cpu />,
    },
    {
      name: "Comandos",
      url: "/dashboard/utilidades/comandos",
      icon: <Terminal />,
    },
    {
      name: "Personal y Usuarios",
      url: "/dashboard/utilidades/usuarios",
      icon: <Users />,
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={data.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavProjects projects={data.projects} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

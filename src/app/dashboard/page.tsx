"use client"

import * as React from "react"
import Link from "next/link"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  areaRepository,
  tareaRepository,
  type AreaMonitoreo,
  type TareaItem,
} from "@/lib/repositories"
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  KeyRound,
  Loader2,
  MapPin,
  Sparkles,
  Toolbox,
} from "lucide-react"

export default function DashboardPage() {
  const [loading, setLoading] = React.useState(true)
  const [areas, setAreas] = React.useState<AreaMonitoreo[]>([])
  const [tareas, setTareas] = React.useState<TareaItem[]>([])

  React.useEffect(() => {
    const refreshData = () => {
      Promise.all([areaRepository.getAll(), tareaRepository.getAll()])
        .then(([areasRes, tareasRes]) => {
          if (areasRes) setAreas(areasRes)
          if (tareasRes) setTareas(tareasRes)
        })
        .finally(() => setLoading(false))
    }

    refreshData()
    const unsubAreas = areaRepository.subscribe((rows) => setAreas(rows))
    const unsubTareas = tareaRepository.subscribe((rows) => setTareas(rows))
    return () => {
      unsubAreas()
      unsubTareas()
    }
  }, [])

  const tareasPendientes = React.useMemo(
    () => tareas.filter((t) => t.estado === "Pendiente"),
    [tareas]
  )
  const areasPrioritarias = React.useMemo(
    () => areas.filter((a) => a.prioritaria),
    [areas]
  )
  const areasIncompletas = React.useMemo(
    () => areas.filter((a) => !a.completado),
    [areas]
  )
  const areasAlertaPassword = React.useMemo(
    () =>
      areas.filter(
        (a) =>
          a.estadoPassword === "Desactualizada" || !a.password.trim()
      ),
    [areas]
  )

  const kpis = [
    {
      title: "Tareas Pendientes",
      value: String(tareasPendientes.length),
      detail: `${tareas.length} registradas en total`,
      href: "/dashboard/utilidades/calendario",
      icon: Calendar,
    },
    {
      title: "Municipalidades / Áreas",
      value: String(areas.length),
      detail: "Monitoreo activo en BD",
      href: "/dashboard/utilidades/areas-priorizadas",
      icon: MapPin,
    },
    {
      title: "Áreas Prioritarias",
      value: String(areasPrioritarias.length),
      detail: "En seguimiento del mes",
      href: "/dashboard/utilidades/areas-priorizadas",
      icon: Sparkles,
    },
    {
      title: "Alertas de Credenciales",
      value: String(areasAlertaPassword.length),
      detail: "Sin clave o desactualizadas",
      href: "/dashboard/utilidades/areas-priorizadas",
      icon: KeyRound,
    },
  ]

  return (
    <div className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto pr-1">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Panel Operativo SATELCOM
          </h1>
          <p className="text-xs text-muted-foreground">
            Resumen en tiempo real de tareas técnicas, áreas priorizadas y recursos en la nube.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/dashboard/utilidades/recursos" />}
          >
            <FolderKanban className="size-4" />
            Recursos Drive
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/dashboard/utilidades/calendario" />}
          >
            <Calendar className="size-4" />
            Abrir Calendario
          </Button>
          <Button
            size="sm"
            nativeButton={false}
            render={<Link href="/dashboard/utilidades/areas-priorizadas" />}
          >
            <Toolbox className="size-4" />
            Áreas Priorizadas
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => {
          const Icon = item.icon
          return (
            <Card key={item.title} size="sm">
              <CardHeader className="flex flex-row items-center justify-between pb-1">
                <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {item.title}
                </CardTitle>
                <Icon className="size-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{item.value}</div>
                <div className="mt-1 flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{item.detail}</p>
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Ver
                    <ArrowUpRight className="size-3" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center gap-2 rounded-xl border bg-card text-xs text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-primary" />
          Sincronizando resumen operativo desde Supabase...
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Panel Izquierdo: Tareas Pendientes */}
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="size-4 text-amber-500" />
                  Tareas Pendientes ({tareasPendientes.length})
                </CardTitle>
                <Button
                  variant="ghost"
                  size="xs"
                  nativeButton={false}
                  render={<Link href="/dashboard/utilidades/calendario" />}
                >
                  Ir al Calendario
                  <ArrowUpRight className="size-3.5" />
                </Button>
              </div>
              <CardDescription className="text-xs">
                Próximas actividades de Campo y Oficina pendientes de atención.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-2">
              {tareasPendientes.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  No hay tareas pendientes en este momento.
                </div>
              ) : (
                tareasPendientes.slice(0, 5).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-primary">
                          {t.placa !== "-" ? t.placa : t.modalidad}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          • {t.fecha}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-muted-foreground">
                        {t.descripcion}
                      </p>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      {t.tecnico}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Panel Derecho: Estado de Áreas Priorizadas y Credenciales */}
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Toolbox className="size-4 text-primary" />
                  Áreas Priorizadas y Alertas ({areasIncompletas.length})
                </CardTitle>
                <Button
                  variant="ghost"
                  size="xs"
                  nativeButton={false}
                  render={
                    <Link href="/dashboard/utilidades/areas-priorizadas" />
                  }
                >
                  Ver Todas
                  <ArrowUpRight className="size-3.5" />
                </Button>
              </div>
              <CardDescription className="text-xs">
                Municipalidades pendientes de completar o con credenciales por actualizar.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-2">
              {areas.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
                  No hay municipalidades registradas aún.
                </div>
              ) : areasIncompletas.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  Todas las municipalidades están completas.
                </div>
              ) : (
                areasIncompletas.slice(0, 5).map((area) => {
                  const sinClave = !area.password.trim()
                  const desactualizada =
                    area.estadoPassword === "Desactualizada"
                  return (
                    <div
                      key={area.id}
                      className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-foreground">
                          {area.nombre}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Cuenta: {area.cuenta}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {area.prioritaria && (
                          <Badge
                            variant="outline"
                            className="border-emerald-300 bg-emerald-50 text-[10px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          >
                            Prioritaria
                          </Badge>
                        )}
                        {(sinClave || desactualizada) && (
                          <Badge
                            variant="outline"
                            className="border-amber-300 bg-amber-50 text-[10px] text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          >
                            <AlertTriangle className="mr-1 size-3" />
                            {sinClave ? "Sin Clave" : "Clave Desactualizada"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

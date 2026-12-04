"use client"

import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TablePagination } from "@/components/table-pagination"
import {
  StatusBadgeSelect,
  type BadgeOption,
} from "@/components/status-badge-select"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { BaseDialog } from "@/components/model/base-dialog"
import { useSessionUser } from "@/lib/auth-session"
import {
  personalRepository,
  tareaRepository,
  type EstadoTarea,
  type ModalidadTarea,
  type TareaItem,
  type TipoCampo,
} from "@/lib/repositories"
import {
  Building2,
  CalendarDays,
  CalendarRange,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCheck2,
  ListTodo,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Wrench,
} from "lucide-react"

const TIPOS_CAMPO: {
  value: TipoCampo
  dotClass: string
  badgeClass: string
}[] = [
    {
      value: "Instalación",
      dotClass: "bg-blue-500",
      badgeClass:
        "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300",
    },
    {
      value: "Mantenimiento Preventivo",
      dotClass: "bg-emerald-500",
      badgeClass:
        "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300",
    },
    {
      value: "Mantenimiento Correctivo",
      dotClass: "bg-amber-500",
      badgeClass:
        "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
    },
    {
      value: "Desinstalación",
      dotClass: "bg-rose-500",
      badgeClass:
        "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300",
    },
    {
      value: "Consulta",
      dotClass: "bg-purple-500",
      badgeClass:
        "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300",
    },
  ]

const ALL_TIPO_KEYS = [...TIPOS_CAMPO.map((t) => t.value), "Oficina"]

const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
]

const estadoBadgeOptions: BadgeOption[] = [
  { value: "Pendiente", variant: "outline" },
  { value: "Completada", variant: "default" },
]

function formatDateStr(year: number, monthIndex: number, day: number): string {
  const d = new Date(year, monthIndex, day)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function buildMonthCells(year: number, monthIndex: number) {
  const firstDayOfWeek = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const daysInCurrent = new Date(year, monthIndex + 1, 0).getDate()
  const daysInPrev = new Date(year, monthIndex, 0).getDate()
  const cells: { day: number; isCurrentMonth: boolean; dateStr: string }[] = []

  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = daysInPrev - i
    cells.push({
      day,
      isCurrentMonth: false,
      dateStr: formatDateStr(year, monthIndex - 1, day),
    })
  }
  for (let day = 1; day <= daysInCurrent; day++) {
    cells.push({
      day,
      isCurrentMonth: true,
      dateStr: formatDateStr(year, monthIndex, day),
    })
  }
  for (let day = 1; cells.length < 42; day++) {
    cells.push({
      day,
      isCurrentMonth: false,
      dateStr: formatDateStr(year, monthIndex + 1, day),
    })
  }
  return cells
}

function getTodayInfo() {
  const now = new Date()
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    dateStr: formatDateStr(now.getFullYear(), now.getMonth(), now.getDate()),
  }
}

const emptyForm = {
  modalidad: "Campo" as ModalidadTarea,
  tipoCampo: "Instalación" as TipoCampo,
  descripcion: "",
  placa: "",
  notaCierre: "",
  fecha: "",
  tecnico: "",
  estado: "Pendiente" as EstadoTarea,
}

export default function CalendarioPage() {
  const { user: currentUser, isAdmin } = useSessionUser()
  const [tareas, setTareas] = React.useState<TareaItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [mainTab, setMainTab] = React.useState("mensual")
  const [todayStr, setTodayStr] = React.useState("2026-01-01")
  const [viewYear, setViewYear] = React.useState(2026)
  const [viewMonth, setViewMonth] = React.useState(0)

  // Filtros compartidos y por pestaña
  const [soloMisTareas, setSoloMisTareas] = React.useState(false)
  const [calendarSearch, setCalendarSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<
    "todas" | "pendientes" | "completadas"
  >("todas")
  const [selectedTipos, setSelectedTipos] =
    React.useState<string[]>(ALL_TIPO_KEYS)

  const [tableSearch, setTableSearch] = React.useState("")
  const [modalidadFilter, setModalidadFilter] = React.useState("Todas")
  const [tipoTareaFilter, setTipoTareaFilter] = React.useState("Todos")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)

  // Modal de tareas del día
  const [dayModalOpen, setDayModalOpen] = React.useState(false)
  const [selectedDayStr, setSelectedDayStr] = React.useState("2026-01-01")
  const [selectedDayTaskId, setSelectedDayTaskId] = React.useState<
    string | null
  >(null)

  // Modal de crear/editar tarea
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingItem, setEditingItem] = React.useState<TareaItem | null>(null)
  const [form, setForm] = React.useState(emptyForm)
  const [personalList, setPersonalList] = React.useState<string[]>([])

  // Modal de confirmar eliminación de tarea
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deletingTask, setDeletingTask] = React.useState<TareaItem | null>(null)

  React.useEffect(() => {
    const info = getTodayInfo()
    setTodayStr(info.dateStr)
    setViewYear(info.year)
    setViewMonth(info.month)
    setSelectedDayStr(info.dateStr)
    setForm((prev) => (prev.fecha ? prev : { ...prev, fecha: info.dateStr }))
    tareaRepository
      .getAll()
      .then((rows) => {
        if (rows) setTareas(rows)
      })
      .finally(() => setLoading(false))
    const unsubscribe = tareaRepository.subscribe((rows) => {
      setTareas(rows)
    })

    const updatePersonalOptions = (
      rows: Awaited<ReturnType<typeof personalRepository.getAll>>
    ) => {
      if (rows) {
        const activeNames = rows.filter((p) => p.activo).map((p) => p.nombre)
        setPersonalList(activeNames)
      }
    }

    personalRepository.getAll().then(updatePersonalOptions)
    const unsubPersonal = personalRepository.subscribe(updatePersonalOptions)

    return () => {
      unsubscribe()
      unsubPersonal()
    }
  }, [])

  const calendarCells = React.useMemo(
    () => buildMonthCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  )

  function shiftMonth(delta: -1 | 1) {
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  function handleGoToday() {
    const now = new Date()
    setViewYear(now.getFullYear())
    setViewMonth(now.getMonth())
  }

  function openDayModal(dateStr: string) {
    setSelectedDayStr(dateStr)
    setSelectedDayTaskId(tareas.find((t) => t.fecha === dateStr)?.id ?? null)
    setDayModalOpen(true)
  }

  function openCreate(defaultDate?: string) {
    setEditingItem(null)
    setForm({
      ...emptyForm,
      fecha: defaultDate ?? todayStr,
      tecnico: personalList[0] || currentUser.nombre || "",
    })
    setDialogOpen(true)
  }

  function openEdit(item: TareaItem) {
    setEditingItem(item)
    setForm({
      modalidad: item.modalidad,
      tipoCampo: item.tipoCampo !== "-" ? item.tipoCampo : "Instalación",
      descripcion: item.descripcion,
      placa: item.placa !== "-" ? item.placa : "",
      notaCierre: item.notaCierre || "",
      fecha: item.fecha,
      tecnico: item.tecnico,
      estado: item.estado,
    })
    setDialogOpen(true)
  }

  function openDeleteTask(item: TareaItem) {
    setDeletingTask(item)
    setDeleteDialogOpen(true)
  }

  function handleConfirmDeleteTask() {
    if (!deletingTask) return
    const id = deletingTask.id
    setDeletingTask(null)
    setTareas((prev) => prev.filter((t) => t.id !== id))
    void tareaRepository.delete(id)
  }

  function handleSave() {
    const isCampo = form.modalidad === "Campo"
    const payload: TareaItem = {
      id: editingItem ? editingItem.id : `TAR-${201 + tareas.length}`,
      fecha: form.fecha,
      modalidad: form.modalidad,
      tipoCampo: isCampo ? form.tipoCampo : "-",
      descripcion: form.descripcion,
      placa: isCampo ? form.placa.trim().toUpperCase() || "SIN PLACA" : "-",
      notaCierre: form.notaCierre.trim(),
      tecnico: form.tecnico,
      estado: form.estado,
    }

    setTareas((prev) =>
      editingItem
        ? prev.map((t) => (t.id === editingItem.id ? payload : t))
        : [payload, ...prev]
    )
    if (!editingItem) setCurrentPage(1)

    if (editingItem) {
      void tareaRepository.update(editingItem.id, payload)
    } else {
      void tareaRepository.create(payload)
    }
  }

  function updateEstado(id: string, nuevoEstado: string) {
    const estadoTyped = nuevoEstado as EstadoTarea
    setTareas((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, estado: estadoTyped } : t
      )
    )
    void tareaRepository.update(id, { estado: estadoTyped })
  }

  function toggleTipoFilter(tipo: string) {
    setSelectedTipos((prev) =>
      prev.includes(tipo) ? prev.filter((x) => x !== tipo) : [...prev, tipo]
    )
  }

  const calendarFilteredTareas = React.useMemo(() => {
    const q = calendarSearch.toLowerCase()
    const currentUserNameLower = currentUser.nombre.toLowerCase()
    return tareas.filter((t) => {
      if (
        soloMisTareas &&
        t.tecnico.toLowerCase() !== currentUserNameLower
      ) {
        return false
      }
      if (
        q &&
        !t.id.toLowerCase().includes(q) &&
        !t.descripcion.toLowerCase().includes(q) &&
        !t.placa.toLowerCase().includes(q) &&
        !t.tecnico.toLowerCase().includes(q)
      )
        return false
      if (statusFilter === "pendientes" && t.estado === "Completada")
        return false
      if (statusFilter === "completadas" && t.estado !== "Completada")
        return false
      const tipoKey = t.modalidad === "Oficina" ? "Oficina" : t.tipoCampo
      return selectedTipos.includes(tipoKey)
    })
  }, [
    tareas,
    soloMisTareas,
    currentUser,
    calendarSearch,
    statusFilter,
    selectedTipos,
  ])

  const tableFilteredTareas = React.useMemo(() => {
    const q = tableSearch.toLowerCase()
    const currentUserNameLower = currentUser.nombre.toLowerCase()
    return tareas.filter((t) => {
      if (
        soloMisTareas &&
        t.tecnico.toLowerCase() !== currentUserNameLower
      ) {
        return false
      }
      if (
        q &&
        !t.id.toLowerCase().includes(q) &&
        !t.descripcion.toLowerCase().includes(q) &&
        !t.placa.toLowerCase().includes(q) &&
        !t.tecnico.toLowerCase().includes(q)
      )
        return false
      if (modalidadFilter !== "Todas" && t.modalidad !== modalidadFilter)
        return false
      if (tipoTareaFilter !== "Todos") {
        if (tipoTareaFilter === "Oficina") {
          if (t.modalidad !== "Oficina") return false
        } else {
          if (t.tipoCampo !== tipoTareaFilter) return false
        }
      }
      return true
    })
  }, [
    tareas,
    soloMisTareas,
    currentUser,
    tableSearch,
    modalidadFilter,
    tipoTareaFilter,
  ])

  function handleExportCsv() {
    const rowsToExport = tableFilteredTareas
    const headers = [
      "Código",
      "Fecha",
      "Modalidad",
      "Tipo de Tarea",
      "Placa",
      "Descripción",
      "Nota de Cierre / Evidencia",
      "Responsable",
      "Estado",
    ]
    const escapeCsv = (val?: string) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`

    const csvLines = [
      headers.map(escapeCsv).join(","),
      ...rowsToExport.map((t) =>
        [
          t.id,
          t.fecha,
          t.modalidad,
          t.tipoCampo,
          t.placa,
          t.descripcion,
          t.notaCierre || "",
          t.tecnico,
          t.estado,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ]
    const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `Reporte_Tareas_SATELCOM_${todayStr}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  const paginatedTareas = tableFilteredTareas.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  const dayModalTasks = React.useMemo(
    () => tareas.filter((t) => t.fecha === selectedDayStr),
    [tareas, selectedDayStr]
  )
  const activeDayTask =
    dayModalTasks.find((t) => t.id === selectedDayTaskId) ?? dayModalTasks[0]

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      {/* Main Panel con Tabs estilo Underline iguales a Áreas Priorizadas */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Top bar: View Tabs + Action Buttons */}
        <div className="flex shrink-0 flex-col gap-2 border-b px-4 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setMainTab("mensual")}
              className={`relative flex cursor-pointer items-center gap-2 pb-3 text-sm font-semibold transition-colors ${mainTab === "mensual"
                ? "text-rose-600 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-rose-600 dark:text-rose-400"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <CalendarRange className="size-4" />
              <span>Calendario Mensual</span>
            </button>

            <button
              type="button"
              onClick={() => setMainTab("tabla")}
              className={`relative flex cursor-pointer items-center gap-2 pb-3 text-sm font-semibold transition-colors ${mainTab === "tabla"
                ? "text-rose-600 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-rose-600 dark:text-rose-400"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <ListTodo className="size-4" />
              <span>Tabla de Tareas</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pb-3 sm:pb-2">
            <Button
              variant={soloMisTareas ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSoloMisTareas((v) => !v)
                setCurrentPage(1)
              }}
              title={
                currentUser.nombre
                  ? `Ver solo tareas asignadas a ${currentUser.nombre}`
                  : "Ver solo mis tareas"
              }
            >
              <UserCheck className="size-3.5" />
              Mis Tareas
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={tableFilteredTareas.length === 0}
              title="Descargar reporte en Excel (CSV)"
            >
              <Download className="size-3.5" />
              Exportar Excel
            </Button>
            <Button
              size="sm"
              onClick={() => openCreate()}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              <Plus className="size-3.5" />
              Generar Tarea
            </Button>
          </div>
        </div>

        {/* TAB 1: Calendario Mensual */}
        {mainTab === "mensual" ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 flex-col gap-2 border-b px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleGoToday}>
                  Hoy
                </Button>
                <div className="flex items-center rounded-lg border">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => shiftMonth(-1)}
                    title="Mes anterior"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => shiftMonth(1)}
                    title="Mes siguiente"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
                <span className="ml-1 text-sm font-semibold">
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </span>
              </div>

              <div className="relative w-full lg:w-80">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar por tarea o placa..."
                  value={calendarSearch}
                  onChange={(e) => setCalendarSearch(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </div>

            <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[220px_1fr]">
              {/* Filtros laterales del calendario */}
              <div className="flex min-h-0 flex-col gap-5 border-b p-3.5 lg:border-r lg:border-b-0">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                    Estado de Tarea
                  </span>
                  <div className="mt-2 grid gap-1">
                    {(
                      [
                        {
                          id: "todas",
                          label: "Todas las Tareas",
                          dot: "bg-blue-600",
                          activeBg:
                            "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
                          badgeBg: "bg-muted",
                          count: tareas.length,
                        },
                        {
                          id: "pendientes",
                          label: "Pendientes",
                          dot: "bg-amber-500",
                          activeBg:
                            "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
                          badgeBg:
                            "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
                          count: tareas.filter((t) => t.estado === "Pendiente")
                            .length,
                        },
                        {
                          id: "completadas",
                          label: "Completadas",
                          dot: "bg-emerald-500",
                          activeBg:
                            "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
                          badgeBg:
                            "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
                          count: tareas.filter((t) => t.estado === "Completada")
                            .length,
                        },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStatusFilter(s.id)}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${statusFilter === s.id
                          ? s.activeBg
                          : "text-muted-foreground hover:bg-muted"
                          }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className={`size-2 rounded-full ${s.dot}`} />
                          {s.label}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] ${s.badgeBg}`}
                        >
                          {s.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                      Tipos de Tarea
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTipos(
                          selectedTipos.length > 0 ? [] : ALL_TIPO_KEYS
                        )
                      }
                      className="text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {selectedTipos.length > 0 ? "Desmarcar" : "Marcar"}
                    </button>
                  </div>

                  <div className="mt-2 grid gap-2">
                    {[
                      ...TIPOS_CAMPO.map((t) => ({
                        key: t.value,
                        label: t.value,
                        dotClass: t.dotClass,
                        count: tareas.filter((x) => x.tipoCampo === t.value)
                          .length,
                      })),
                      {
                        key: "Oficina",
                        label: "Oficina (Sin tipo)",
                        dotClass: "bg-slate-600",
                        count: tareas.filter((x) => x.modalidad === "Oficina")
                          .length,
                      },
                    ].map((tipo) => {
                      const checked = selectedTipos.includes(tipo.key)
                      return (
                        <button
                          key={tipo.key}
                          type="button"
                          onClick={() => toggleTipoFilter(tipo.key)}
                          className="flex items-center justify-between text-left text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`flex size-4 items-center justify-center rounded-full text-white ${checked ? tipo.dotClass : "border bg-muted"
                                }`}
                            >
                              {checked && <Check className="size-2.5" />}
                            </span>
                            <span
                              className={
                                checked
                                  ? "font-medium text-foreground"
                                  : "text-muted-foreground"
                              }
                            >
                              {tipo.label}
                            </span>
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {tipo.count}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Cuadrícula de 7 columnas x 6 filas sin scroll */}
              <div className="flex min-h-0 flex-col overflow-hidden">
                <div className="grid shrink-0 grid-cols-7 border-b bg-muted/20 text-center text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(
                    (d) => (
                      <div key={d} className="border-r py-1.5 last:border-r-0">
                        {d}
                      </div>
                    )
                  )}
                </div>

                <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 overflow-hidden">
                  {calendarCells.map((cell) => {
                    const isToday = cell.dateStr === todayStr
                    const dayTasks = calendarFilteredTareas.filter(
                      (t) => t.fecha === cell.dateStr
                    )
                    const visibleTasks = dayTasks.slice(0, 2)
                    const extraCount = dayTasks.length - visibleTasks.length

                    return (
                      <div
                        key={cell.dateStr}
                        onClick={() => openDayModal(cell.dateStr)}
                        className={`flex min-h-0 cursor-pointer flex-col overflow-hidden border-r border-b p-1 transition-colors hover:bg-muted/30 ${isToday ? "ring-2 ring-blue-500/80 ring-inset" : ""
                          } ${!cell.isCurrentMonth
                            ? "bg-muted/15 text-muted-foreground/50"
                            : ""
                          }`}
                      >
                        <div className="flex shrink-0 items-center justify-between">
                          <span
                            className={`inline-flex size-5 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-blue-600 text-white" : ""
                              }`}
                          >
                            {cell.day}
                          </span>
                          {dayTasks.length > 0 && (
                            <span className="text-[10px] font-medium text-muted-foreground">
                              {dayTasks.length}
                            </span>
                          )}
                        </div>

                        <div className="mt-0.5 grid gap-0.5 overflow-hidden">
                          {visibleTasks.map((task) => {
                            const tipoInfo = TIPOS_CAMPO.find(
                              (x) => x.value === task.tipoCampo
                            )
                            return (
                              <div
                                key={task.id}
                                className={`truncate rounded border px-1 py-0.5 text-[10px] leading-tight font-medium ${tipoInfo
                                  ? tipoInfo.badgeClass
                                  : "border-slate-200 bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-300"
                                  }`}
                                title={
                                  task.modalidad === "Oficina"
                                    ? "Oficina"
                                    : `${task.placa} • ${task.tipoCampo}`
                                }
                              >
                                {task.modalidad === "Oficina" ? (
                                  <span className="font-semibold">OFICINA</span>
                                ) : (
                                  <>
                                    <span className="font-mono font-bold">
                                      {task.placa}
                                    </span>{" "}
                                    • {task.tipoCampo}
                                  </>
                                )}
                              </div>
                            )
                          })}
                          {extraCount > 0 && (
                            <span className="px-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                              +{extraCount} más
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: Tabla de Tareas */
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 flex-col gap-3 border-b px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar tarea, código o placa..."
                  value={tableSearch}
                  onChange={(e) => {
                    setTableSearch(e.target.value)
                    setCurrentPage(1)
                  }}
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    Modalidad:
                  </span>
                  <Select
                    value={modalidadFilter}
                    onValueChange={(val) => {
                      if (val) {
                        setModalidadFilter(val)
                        if (val === "Campo" && tipoTareaFilter === "Oficina") {
                          setTipoTareaFilter("Todos")
                        } else if (
                          val === "Oficina" &&
                          tipoTareaFilter !== "Todos" &&
                          tipoTareaFilter !== "Oficina"
                        ) {
                          setTipoTareaFilter("Todos")
                        }
                        setCurrentPage(1)
                      }
                    }}
                  >
                    <SelectTrigger className="w-36">
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Filtrar por Modalidad</SelectLabel>
                        <SelectItem value="Todas">Todas</SelectItem>
                        <SelectItem value="Campo">Solo Campo</SelectItem>
                        <SelectItem value="Oficina">Solo Oficina</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    Tipo:
                  </span>
                  <Select
                    value={tipoTareaFilter}
                    onValueChange={(val) => {
                      if (val) {
                        setTipoTareaFilter(val)
                        if (val === "Oficina" && modalidadFilter === "Campo") {
                          setModalidadFilter("Todas")
                        } else if (
                          val !== "Todos" &&
                          val !== "Oficina" &&
                          modalidadFilter === "Oficina"
                        ) {
                          setModalidadFilter("Todas")
                        }
                        setCurrentPage(1)
                      }
                    }}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Todos los tipos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Filtrar por Tipo de Tarea</SelectLabel>
                        <SelectItem value="Todos">Todos los tipos</SelectItem>
                        <SelectItem value="Instalación">Instalación</SelectItem>
                        <SelectItem value="Mantenimiento Correctivo">
                          Mantenimiento Correctivo
                        </SelectItem>
                        <SelectItem value="Mantenimiento Preventivo">
                          Mantenimiento Preventivo
                        </SelectItem>
                        <SelectItem value="Desinstalación">
                          Desinstalación
                        </SelectItem>
                        <SelectItem value="Consulta">Consulta</SelectItem>
                        <SelectItem value="Oficina">Oficina (-)</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-4 pb-2.5">
              {loading ? (
                <div className="flex h-64 flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
                  <Loader2 className="size-7 animate-spin text-primary" />
                  <p className="text-xs font-medium">
                    Cargando tareas programadas desde la base de datos...
                  </p>
                </div>
              ) : (
                <>
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    <Table className="min-w-[920px] table-fixed">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[90px]">Código</TableHead>
                          <TableHead className="w-[105px]">Fecha</TableHead>
                          <TableHead className="w-[110px]">Modalidad</TableHead>
                          <TableHead className="w-[195px]">Tipo de Tarea</TableHead>
                          <TableHead className="w-[95px]">Placa</TableHead>
                          <TableHead className="w-[240px]">Descripción</TableHead>
                          <TableHead className="w-[140px]">Responsable</TableHead>
                          <TableHead className="w-[120px]">Estado</TableHead>
                          <TableHead className="w-[90px] text-right">Acción</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedTareas.map((tarea) => (
                          <TableRow key={tarea.id}>
                            <TableCell className="truncate font-mono font-medium">
                              {tarea.id}
                            </TableCell>
                            <TableCell className="truncate text-xs text-muted-foreground">
                              {tarea.fecha}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  tarea.modalidad === "Campo"
                                    ? "default"
                                    : "secondary"
                                }
                                className="min-w-20 justify-center"
                              >
                                {tarea.modalidad}
                              </Badge>
                            </TableCell>
                            <TableCell className="truncate">
                              {tarea.modalidad === "Campo" ? (
                                <Badge variant="outline">{tarea.tipoCampo}</Badge>
                              ) : (
                                <span className="font-mono text-muted-foreground">
                                  -
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="truncate font-mono text-xs font-semibold">
                              {tarea.placa}
                            </TableCell>
                            <TableCell className="truncate">
                              {tarea.descripcion}
                            </TableCell>
                            <TableCell className="truncate">
                              {tarea.tecnico}
                            </TableCell>
                            <TableCell>
                              <StatusBadgeSelect
                                value={tarea.estado}
                                options={estadoBadgeOptions}
                                onChange={(val) => updateEstado(tarea.id, val)}
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => openEdit(tarea)}
                                  title="Editar tarea"
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                                {(isAdmin ||
                                  tarea.tecnico.toLowerCase() ===
                                  currentUser.nombre.toLowerCase()) && (
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      onClick={() => openDeleteTask(tarea)}
                                      title="Eliminar tarea"
                                      className="text-muted-foreground hover:text-destructive"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </Button>
                                  )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <TablePagination
                    currentPage={currentPage}
                    totalItems={tableFilteredTareas.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal: Todas las Tareas del Día Seleccionado */}
      <Dialog open={dayModalOpen} onOpenChange={setDayModalOpen}>
        <DialogContent className="overflow-hidden p-0 md:max-h-[520px] md:max-w-[740px] lg:max-w-[840px]">
          <DialogTitle className="sr-only">
            Tareas del Día — {selectedDayStr}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Lista de tareas diferenciadas por placa y su detalle.
          </DialogDescription>

          <SidebarProvider className="min-h-0 items-start">
            <Sidebar
              collapsible="none"
              className="hidden w-56 border-r md:flex"
            >
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupLabel>
                    Placas / Tareas ({dayModalTasks.length})
                  </SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu className="gap-1">
                      {dayModalTasks.map((task) => {
                        const isSelected = task.id === activeDayTask?.id
                        const isCompleted = task.estado === "Completada"
                        const labelPlaca =
                          task.placa !== "-" ? task.placa : "OFICINA"
                        return (
                          <SidebarMenuItem key={task.id}>
                            <SidebarMenuButton
                              type="button"
                              size="lg"
                              isActive={isSelected}
                              onClick={() => setSelectedDayTaskId(task.id)}
                              className={`h-auto py-2 ${
                                isCompleted
                                  ? "border border-emerald-200 bg-emerald-50/80 text-emerald-950 hover:bg-emerald-100/80 data-active:border-emerald-400 data-active:bg-emerald-100 data-active:text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 dark:data-active:bg-emerald-900/60"
                                  : isSelected
                                    ? "bg-primary/10 font-semibold text-primary data-active:bg-primary/10 data-active:text-primary"
                                    : ""
                              }`}
                            >
                              {task.placa !== "-" ? (
                                <Car
                                  className={`size-4 shrink-0 ${isCompleted
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-primary"
                                    }`}
                                />
                              ) : (
                                <Building2
                                  className={`size-4 shrink-0 ${isCompleted
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-muted-foreground"
                                    }`}
                                />
                              )}
                              <div className="flex min-w-0 flex-1 flex-col leading-tight">
                                <span className="truncate font-mono text-sm font-bold">
                                  {labelPlaca}
                                </span>
                                <span
                                  className={`truncate text-xs ${isCompleted
                                    ? "text-emerald-700 dark:text-emerald-300"
                                    : "text-muted-foreground"
                                    }`}
                                >
                                  {task.tecnico}
                                </span>
                              </div>
                              {isCompleted && (
                                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                                  <Check className="size-3" />
                                </span>
                              )}
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        )
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
            </Sidebar>

            <main className="flex h-[500px] flex-1 flex-col overflow-hidden">
              <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
                <Breadcrumb>
                  <BreadcrumbList>
                    <BreadcrumbItem className="hidden md:block">
                      <BreadcrumbLink
                        href="#"
                        onClick={(e) => e.preventDefault()}
                      >
                        Tareas del Día ({selectedDayStr})
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    {activeDayTask && (
                      <>
                        <BreadcrumbSeparator className="hidden md:block" />
                        <BreadcrumbItem>
                          <BreadcrumbPage className="font-mono font-semibold">
                            {activeDayTask.placa !== "-"
                              ? activeDayTask.placa
                              : "OFICINA"}
                          </BreadcrumbPage>
                        </BreadcrumbItem>
                      </>
                    )}
                  </BreadcrumbList>
                </Breadcrumb>
              </header>

              {dayModalTasks.length > 0 && (
                <div className="flex border-b px-4 py-2 md:hidden">
                  <div className="flex flex-wrap gap-1.5">
                    {dayModalTasks.map((task) => {
                      const labelPlaca =
                        task.placa !== "-" ? task.placa : "OFICINA"
                      return (
                        <Button
                          key={task.id}
                          type="button"
                          size="xs"
                          variant={
                            task.id === activeDayTask?.id
                              ? "default"
                              : "outline"
                          }
                          onClick={() => setSelectedDayTaskId(task.id)}
                          className="font-mono"
                        >
                          {labelPlaca}
                        </Button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
                {!activeDayTask ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-center">
                    <CalendarDays className="size-8 text-muted-foreground/50" />
                    <p className="text-sm font-medium">
                      No hay tareas programadas para este día
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Haz clic en el botón inferior para generar una tarea en esta fecha.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <div
                      className={`flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${activeDayTask.estado === "Completada"
                        ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30"
                        : "bg-muted/20"
                        }`}
                    >
                      <div className="flex flex-col gap-1">
                        <span
                          className={`text-[11px] font-semibold tracking-wider uppercase ${activeDayTask.estado === "Completada"
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-muted-foreground"
                            }`}
                        >
                          Unidad / Placa
                        </span>
                        <div className="flex items-center gap-2 font-mono text-2xl font-extrabold tracking-tight text-foreground">
                          {activeDayTask.placa !== "-" ? (
                            <>
                              <Car
                                className={`size-6 ${activeDayTask.estado === "Completada"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-primary"
                                  }`}
                              />
                              <span>{activeDayTask.placa}</span>
                            </>
                          ) : (
                            <>
                              <Building2
                                className={`size-6 ${activeDayTask.estado === "Completada"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-primary"
                                  }`}
                              />
                              <span>OFICINA</span>
                            </>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground/90">
                          <UserCheck
                            className={`size-4 ${activeDayTask.estado === "Completada"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-primary"
                              }`}
                          />
                          <span>Responsable: {activeDayTask.tecnico}</span>
                        </div>
                      </div>

                      <div className="flex flex-col items-start gap-2 sm:items-end">
                        <StatusBadgeSelect
                          value={activeDayTask.estado}
                          options={estadoBadgeOptions}
                          className={
                            activeDayTask.estado === "Completada"
                              ? "bg-emerald-600 text-white hover:bg-emerald-700"
                              : undefined
                          }
                          onChange={(val) =>
                            updateEstado(activeDayTask.id, val)
                          }
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDayModalOpen(false)
                            openEdit(activeDayTask)
                          }}
                        >
                          <Pencil className="size-3.5" />
                          Editar Tarea
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border p-3">
                        <span className="text-[11px] font-medium text-muted-foreground uppercase">
                          Código
                        </span>
                        <div className="mt-1 font-mono text-sm font-semibold">
                          {activeDayTask.id}
                        </div>
                      </div>
                      <div className="rounded-xl border p-3">
                        <span className="text-[11px] font-medium text-muted-foreground uppercase">
                          Modalidad
                        </span>
                        <div className="mt-1">
                          <Badge
                            variant={
                              activeDayTask.modalidad === "Campo"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {activeDayTask.modalidad}
                          </Badge>
                        </div>
                      </div>
                      <div className="rounded-xl border p-3">
                        <span className="text-[11px] font-medium text-muted-foreground uppercase">
                          Tipo de Tarea
                        </span>
                        <div className="mt-1 text-sm font-semibold">
                          {activeDayTask.tipoCampo}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Descripción de la Tarea
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-foreground">
                        {activeDayTask.descripcion}
                      </p>
                    </div>

                    {activeDayTask.notaCierre && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                          <FileCheck2 className="size-3.5" />
                          Evidencia / Nota de Cierre
                        </span>
                        <p className="mt-1.5 text-xs leading-relaxed text-foreground">
                          {activeDayTask.notaCierre}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <footer className="flex shrink-0 items-center justify-end gap-2 border-t bg-muted/40 px-4 py-3">
                <DialogClose
                  render={<Button type="button" variant="outline" />}
                >
                  Cerrar
                </DialogClose>
                <Button
                  type="button"
                  onClick={() => {
                    setDayModalOpen(false)
                    openCreate(selectedDayStr)
                  }}
                >
                  <Plus className="size-4" />
                  Generar Tarea en este Día
                </Button>
              </footer>
            </main>
          </SidebarProvider>
        </DialogContent>
      </Dialog>

      {/* Dialog: Generar / Editar Tarea con Tabs Campo y Oficina */}
      <BaseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editingItem ? `Editar ${editingItem.id}` : "Generar Tarea"}
        description="Selecciona si la tarea es de Campo o de Oficina."
        submitLabel={editingItem ? "Guardar Cambios" : "Generar Tarea"}
        onSubmit={handleSave}
      >
        <div className="grid gap-4">
          <Tabs
            value={form.modalidad}
            onValueChange={(val) =>
              setForm({ ...form, modalidad: val as ModalidadTarea })
            }
            className="w-full gap-4"
          >
            <TabsList className="w-full">
              <TabsTrigger value="Campo" className="flex-1">
                <Wrench className="size-4" />
                <span>Campo</span>
              </TabsTrigger>
              <TabsTrigger value="Oficina" className="flex-1">
                <Building2 className="size-4" />
                <span>Oficina</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="Campo" className="grid gap-4 pt-1">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="tar-tipo-campo">Tipo de Tarea</Label>
                  <Select
                    value={form.tipoCampo}
                    onValueChange={(val) => {
                      if (val)
                        setForm({ ...form, tipoCampo: val as TipoCampo })
                    }}
                  >
                    <SelectTrigger id="tar-tipo-campo" className="w-full">
                      <SelectValue placeholder="Seleccionar tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Tipo de Tarea de Campo</SelectLabel>
                        {TIPOS_CAMPO.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.value}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="tar-placa">Placa</Label>
                  <Input
                    id="tar-placa"
                    value={form.placa}
                    onChange={(e) =>
                      setForm({ ...form, placa: e.target.value })
                    }
                    placeholder="ABC-123"
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="tar-desc-campo">Descripción</Label>
                <Textarea
                  id="tar-desc-campo"
                  rows={3}
                  value={form.descripcion}
                  onChange={(e) =>
                    setForm({ ...form, descripcion: e.target.value })
                  }
                  placeholder="Detalla el trabajo a realizar en campo..."
                  required={form.modalidad === "Campo"}
                />
              </div>
            </TabsContent>

            <TabsContent value="Oficina" className="grid gap-4 pt-1">
              <div className="grid gap-1.5">
                <Label htmlFor="tar-desc-oficina">Descripción</Label>
                <Textarea
                  id="tar-desc-oficina"
                  rows={4}
                  value={form.descripcion}
                  onChange={(e) =>
                    setForm({ ...form, descripcion: e.target.value })
                  }
                  placeholder="Escribe el detalle de la tarea de oficina..."
                  required={form.modalidad === "Oficina"}
                />
              </div>
            </TabsContent>
          </Tabs>

          <div className="grid gap-1.5 border-t pt-3">
            <Label htmlFor="tar-nota-cierre">
              Nota de Cierre / Evidencia (Opcional)
            </Label>
            <Input
              id="tar-nota-cierre"
              value={form.notaCierre}
              onChange={(e) =>
                setForm({ ...form, notaCierre: e.target.value })
              }
              placeholder="Ej. IMEI instalado / Chip M2M reemplazado"
            />
          </div>

          <div className="grid gap-4 border-t pt-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="tar-fecha">Fecha</Label>
              <Input
                id="tar-fecha"
                type="date"
                value={form.fecha}
                onChange={(e) => setForm({ ...form, fecha: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tar-tec">Responsable</Label>
              <Select
                value={form.tecnico}
                onValueChange={(val) => {
                  if (val) setForm({ ...form, tecnico: val })
                }}
              >
                <SelectTrigger id="tar-tec" className="w-full">
                  <SelectValue placeholder="Responsable" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Personal</SelectLabel>
                    {personalList.map((tec) => (
                      <SelectItem key={tec} value={tec}>
                        {tec}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </BaseDialog>

      {/* Dialog: Confirmar Eliminación de Tarea */}
      <BaseDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Eliminar Tarea Programada"
        description="¿Estás seguro de que deseas eliminar esta tarea del calendario?"
        submitLabel="Sí, Eliminar"
        submitVariant="destructive"
        onSubmit={handleConfirmDeleteTask}
      >
        {deletingTask && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <p className="font-mono font-bold text-foreground">
              {deletingTask.id} • {deletingTask.fecha} ({deletingTask.placa})
            </p>
            <p className="mt-0.5 text-muted-foreground">
              {deletingTask.descripcion} — Responsable: {deletingTask.tecnico}
            </p>
          </div>
        )}
      </BaseDialog>
    </div>
  )
}

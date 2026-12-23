"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TablePagination } from "@/components/table-pagination"
import { BaseDialog } from "@/components/model/base-dialog"
import { useSessionUser } from "@/lib/auth-session"
import {
  areaRepository,
  mensajeConfigRepository,
  type AreaMonitoreo,
  type EstadoPassword,
} from "@/lib/repositories"
import {
  AlertTriangle,
  Calendar,
  CalendarSync,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User,
} from "lucide-react"

const ESTADOS_PASSWORD: EstadoPassword[] = [
  "Vigente",
  "Actualizada",
  "Desactualizada",
]

const MESES = [
  "ENERO",
  "FEBRERO",
  "MARZO",
  "ABRIL",
  "MAYO",
  "JUNIO",
  "JULIO",
  "AGOSTO",
  "SETIEMBRE",
  "OCTUBRE",
  "NOVIEMBRE",
  "DICIEMBRE",
]

const DEFAULT_SIPCOP_TEMPLATE =
  "Buen día, le saluda el área de Soporte Técnico de Satelcom. No se olviden de poner sus áreas priorizadas correspondientes al mes de {MES}, se les agradecería notificarnos cuando lo hayan realizado en SIPCOP-M para nosotros poder replicarlo en nuestra plataforma. Se les agradecería que lo realicen días antes del último día permitido para evitar dificultades y problemas para subir sus áreas. Gracias."

function formatMessageWithMonth(template: string, month: string) {
  if (/\{mes\}|\[mes\]/i.test(template)) {
    return template.replace(/\{mes\}|\[mes\]/gi, month)
  }
  return template
}

function formatFechaVigencia(isoDate: string): string {
  const clean = (isoDate || "").trim()
  if (!clean) return ""
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean)
  if (!match) return clean
  return `${match[3]}/${match[2]}/${match[1]}`
}

const emptyForm: AreaMonitoreo = {
  id: "",
  nombre: "",
  cuenta: "",
  password: "",
  fechaVigencia: "",
  visible: true,
  prioritaria: false,
  manana: false,
  tarde: false,
  noche: false,
  continuaMesAnt: false,
  estadoPassword: "Vigente",
  enviadoMensaje: false,
  llamado: false,
  contesto: false,
  completado: false,
  observaciones: "",
}

type ActiveViewTab = "monitoreo" | "credenciales"
type QuickFilterType = "Todas" | "Prioritarias" | "Desactualizadas" | "Sin Password"

export default function Utilidad1Page() {
  const { isAdmin } = useSessionUser()
  const [areas, setAreas] = React.useState<AreaMonitoreo[]>([])
  const [loading, setLoading] = React.useState(true)
  const [activeTab, setActiveTab] = React.useState<ActiveViewTab>("monitoreo")
  const currentTab: ActiveViewTab =
    !isAdmin && activeTab === "credenciales" ? "monitoreo" : activeTab
  const [search, setSearch] = React.useState("")
  const [quickFilter, setQuickFilter] = React.useState<QuickFilterType>("Todas")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)

  const [visiblePasswords, setVisiblePasswords] = React.useState<
    Record<string, boolean>
  >({})
  const [copiedId, setCopiedId] = React.useState<string | null>(null)

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingItem, setEditingItem] = React.useState<AreaMonitoreo | null>(
    null
  )
  const [form, setForm] = React.useState<AreaMonitoreo>(emptyForm)
  const [showFormPassword, setShowFormPassword] = React.useState(true)

  // Modal de Confirmación para Eliminar Área
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deletingArea, setDeletingArea] = React.useState<AreaMonitoreo | null>(
    null
  )

  // Modal de Confirmación para Reinicio Mensual (Iniciar Nuevo Mes)
  const [newMonthDialogOpen, setNewMonthDialogOpen] = React.useState(false)

  // Modal de Edición Rápida de Observaciones (Accesible para Personal y Admin)
  const [obsDialogOpen, setObsDialogOpen] = React.useState(false)
  const [obsTargetArea, setObsTargetArea] =
    React.useState<AreaMonitoreo | null>(null)
  const [obsValue, setObsValue] = React.useState("")

  function openObsDialog(area: AreaMonitoreo) {
    setObsTargetArea(area)
    setObsValue(area.observaciones || "")
    setObsDialogOpen(true)
  }

  function handleSaveQuickObs() {
    if (!obsTargetArea) return
    const cleanObs = obsValue.trim()
    const targetId = obsTargetArea.id
    setAreas((prev) =>
      prev.map((a) =>
        a.id === targetId ? { ...a, observaciones: cleanObs } : a
      )
    )
    if (!targetId.startsWith("temp-")) {
      void areaRepository.update(targetId, { observaciones: cleanObs })
    }
  }

  // Modal para Configurar y Guardar Mensaje SIPCOP-M en BD
  const [messageDialogOpen, setMessageDialogOpen] = React.useState(false)
  const [selectedMonth, setSelectedMonth] = React.useState<string>(MESES[0])
  const [plantillaMensaje, setPlantillaMensaje] =
    React.useState<string>(DEFAULT_SIPCOP_TEMPLATE)
  const [customMessage, setCustomMessage] = React.useState<string>(() =>
    formatMessageWithMonth(DEFAULT_SIPCOP_TEMPLATE, MESES[0])
  )
  const [isSavingMessage, setIsSavingMessage] = React.useState(false)
  const [messageCopied, setMessageCopied] = React.useState(false)

  function handleMonthChange(newMonth: string | null) {
    if (!newMonth) return
    setSelectedMonth(newMonth)
    setCustomMessage(formatMessageWithMonth(plantillaMensaje, newMonth))
  }

  function handlePlantillaChange(newVal: string) {
    setPlantillaMensaje(newVal)
    setCustomMessage(formatMessageWithMonth(newVal, selectedMonth))
  }

  async function handleSaveMessageToDb() {
    setIsSavingMessage(true)
    try {
      await mensajeConfigRepository.save({
        id: "areas_priorizadas",
        titulo: "Recordatorio Áreas Priorizadas SIPCOP-M",
        mensaje: plantillaMensaje,
        mesSeleccionado: selectedMonth,
        descripcion: "Plantilla oficial para registro en SIPCOP-M",
      })
    } finally {
      setIsSavingMessage(false)
    }
  }

  function handleCopyMessage() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(customMessage)
    }
    setMessageCopied(true)
    setTimeout(() => setMessageCopied(false), 2500)
  }

  function handleSaveOnlyAndClose() {
    void handleSaveMessageToDb()
  }

  React.useEffect(() => {
    const curMonth = MESES[new Date().getMonth()] ?? MESES[0]

    void mensajeConfigRepository.getById("areas_priorizadas").then((config) => {
      if (config) {
        const tpl = config.mensaje || DEFAULT_SIPCOP_TEMPLATE
        const mes = config.mesSeleccionado || curMonth
        setPlantillaMensaje(tpl)
        setSelectedMonth(mes)
        setCustomMessage(formatMessageWithMonth(tpl, mes))
      } else {
        setSelectedMonth(curMonth)
        setCustomMessage(formatMessageWithMonth(DEFAULT_SIPCOP_TEMPLATE, curMonth))
      }
    })

    const unsubscribe = mensajeConfigRepository.subscribe(
      "areas_priorizadas",
      (config) => {
        if (config) {
          const tpl = config.mensaje || DEFAULT_SIPCOP_TEMPLATE
          setPlantillaMensaje(tpl)
          setSelectedMonth((prev) => {
            const mes = config.mesSeleccionado || prev
            setCustomMessage(formatMessageWithMonth(tpl, mes))
            return mes
          })
        }
      }
    )
    return () => unsubscribe()
  }, [])

  React.useEffect(() => {
    areaRepository
      .getAll()
      .then((rows) => {
        if (rows) setAreas(rows)
      })
      .finally(() => setLoading(false))
    const unsubscribe = areaRepository.subscribe((rows) => {
      setAreas(rows)
    })
    return () => unsubscribe()
  }, [])

  const areasVisibles = areas.filter((a) => a.visible !== false)
  const totalOcultas = areas.length - areasVisibles.length
  const totalAreas = areasVisibles.length
  const totalPrioritarias = areasVisibles.filter((a) => a.prioritaria).length
  const totalTurnosCompletos = areasVisibles.filter(
    (a) => a.manana && a.tarde && a.noche
  ).length
  const totalContinuaMes = areasVisibles.filter((a) => a.continuaMesAnt).length

  function cycleTurnoField(
    id: string,
    turno: "manana" | "tarde" | "noche"
  ) {
    const current = areas.find((a) => a.id === id)
    if (!current) return

    const repiteKey =
      turno === "manana"
        ? "mananaRepite"
        : turno === "tarde"
          ? "tardeRepite"
          : "nocheRepite"

    const isAct = Boolean(current[turno])
    const isRep = Boolean(current[repiteKey])

    let nextActive = false
    let nextRepite = false

    // Ciclo de 3 estados:
    // 1) Sin marcar (—) -> 2) Marcado (Verde ✓) -> 3) Repite del mes pasado (Ámbar History) -> 1) Sin marcar (—)
    if (!isAct) {
      nextActive = true
      nextRepite = false
    } else if (isAct && !isRep) {
      nextActive = true
      nextRepite = true
    } else {
      nextActive = false
      nextRepite = false
    }

    const patch: Partial<AreaMonitoreo> = {
      [turno]: nextActive,
      [repiteKey]: nextRepite,
    }

    setAreas((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...patch } : a))
    )
    if (!id.startsWith("temp-")) {
      void areaRepository.update(id, patch)
    }
  }

  function toggleBooleanField(
    id: string,
    field:
      | "visible"
      | "prioritaria"
      | "manana"
      | "tarde"
      | "noche"
      | "continuaMesAnt"
      | "enviadoMensaje"
      | "llamado"
      | "contesto"
      | "completado"
  ) {
    const current = areas.find((a) => a.id === id)
    if (!current) return
    const currentBool =
      field === "visible" ? current.visible !== false : Boolean(current[field])
    const nextVal = !currentBool

    setAreas((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: nextVal } : a))
    )
    if (!id.startsWith("temp-")) {
      void areaRepository.update(id, { [field]: nextVal })
    }
  }

  function cycleEstadoPassword(id: string) {
    if (!isAdmin) return
    const current = areas.find((a) => a.id === id)
    if (!current) return
    const idx = ESTADOS_PASSWORD.indexOf(current.estadoPassword)
    const next = ESTADOS_PASSWORD[(idx + 1) % ESTADOS_PASSWORD.length]

    setAreas((prev) =>
      prev.map((a) => (a.id === id ? { ...a, estadoPassword: next } : a))
    )
    if (!id.startsWith("temp-")) {
      void areaRepository.update(id, { estadoPassword: next })
    }
  }

  function togglePasswordVisibility(id: string) {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function handleCopyPassword(id: string, password: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(password)
    }
    setCopiedId(id)
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev))
    }, 1500)
  }

  function openDeleteConfirm(area: AreaMonitoreo) {
    if (!isAdmin) return
    setDeletingArea(area)
    setDeleteDialogOpen(true)
  }

  function handleConfirmDelete() {
    if (!isAdmin || !deletingArea) return
    const target = deletingArea
    setDeletingArea(null)
    setAreas((prev) => prev.filter((a) => a.id !== target.id))
    void areaRepository.delete(target.id)
  }

  function handleConfirmNewMonth() {
    if (!isAdmin) return
    const snapshot = [...areas]
    setAreas((prev) =>
      prev.map((a) => ({
        ...a,
        continuaMesAnt: false,
        manana: false,
        tarde: false,
        noche: false,
        mananaRepite: false,
        tardeRepite: false,
        nocheRepite: false,
        enviadoMensaje: false,
        llamado: false,
        contesto: false,
        completado: false,
      }))
    )
    void areaRepository.iniciarNuevoMes(snapshot)
  }

  function openCreate() {
    if (!isAdmin) return
    setEditingItem(null)
    setForm({
      ...emptyForm,
      id: `temp-${Date.now()}`,
    })
    setDialogOpen(true)
  }

  function openEdit(item: AreaMonitoreo) {
    if (!isAdmin) return
    setEditingItem(item)
    setForm(item)
    setDialogOpen(true)
  }

  function handleSave() {
    if (!isAdmin) return
    const normalized: AreaMonitoreo = {
      ...form,
      nombre: form.nombre.toUpperCase(),
      cuenta: form.cuenta.toUpperCase(),
    }
    if (editingItem) {
      setAreas((prev) =>
        prev.map((a) => (a.id === editingItem.id ? normalized : a))
      )
      void areaRepository.update(editingItem.id, normalized)
    } else {
      setAreas((prev) => [normalized, ...prev])
      setCurrentPage(1)
      void areaRepository.create(normalized).then((inserted) => {
        if (inserted?.id) {
          setAreas((prev) =>
            prev.map((a) =>
              a.id === normalized.id ? { ...a, id: inserted.id } : a
            )
          )
        }
      })
    }
  }

  function matchesSearchAndQuickFilter(a: AreaMonitoreo): boolean {
    const q = search.toLowerCase()
    const formattedVigencia = formatFechaVigencia(a.fechaVigencia).toLowerCase()
    const matchesSearch =
      !q ||
      a.nombre.toLowerCase().includes(q) ||
      a.cuenta.toLowerCase().includes(q) ||
      a.observaciones.toLowerCase().includes(q) ||
      (a.fechaVigencia || "").toLowerCase().includes(q) ||
      formattedVigencia.includes(q)
    if (!matchesSearch) return false
    if (quickFilter === "Prioritarias") return a.prioritaria
    if (quickFilter === "Desactualizadas")
      return a.estadoPassword === "Desactualizada"
    if (quickFilter === "Sin Password") return !a.password.trim()
    return true
  }

  const filtered = areas.filter((a) => {
    if (currentTab === "monitoreo" && a.visible === false) return false
    return matchesSearchAndQuickFilter(a)
  })

  const safeTotalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const activePage = Math.min(currentPage, safeTotalPages)

  const paginated = filtered.slice(
    (activePage - 1) * pageSize,
    activePage * pageSize
  )

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      {/* Top 4 KPI Cards */}
      <div className="grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-xl border bg-card px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Total Áreas
            </span>
            <MapPin className="size-4 text-rose-500" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold">{totalAreas}</span>
            <span className="text-xs text-muted-foreground">
              {totalOcultas > 0
                ? `Visibles (${totalOcultas} oculta${totalOcultas === 1 ? "" : "s"})`
                : "Municipalidades"}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 shadow-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-emerald-800 uppercase dark:text-emerald-300">
              Áreas Destacadas
            </span>
            <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
              {totalPrioritarias}
            </span>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              En seguimiento
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border bg-card px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Turnos Completos
            </span>
            <Clock className="size-4 text-rose-500" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold">{totalTurnosCompletos}</span>
            <span className="text-xs text-muted-foreground">M / T / N</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 shadow-xs dark:border-amber-900 dark:bg-amber-950/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase dark:text-amber-300">
              Continúa Mes Anterior
            </span>
            <History className="size-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold text-amber-700 dark:text-amber-300">
              {totalContinuaMes}
            </span>
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              Mismas áreas
            </span>
          </div>
        </div>
      </div>

      {/* Main Panel */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Top bar: View Tabs + Action Buttons */}
        <div className="flex shrink-0 flex-col gap-2 border-b px-4 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab("monitoreo")
                setCurrentPage(1)
              }}
              className={`relative flex items-center gap-2 pb-3 text-sm font-semibold transition-colors ${currentTab === "monitoreo"
                ? "text-rose-600 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-rose-600 dark:text-rose-400"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <Layers className="size-4" />
              <span>Control & Monitoreo de Áreas</span>
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("credenciales")
                  setCurrentPage(1)
                }}
                className={`relative flex items-center gap-2 pb-3 text-sm font-semibold transition-colors ${currentTab === "credenciales"
                  ? "text-rose-600 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-rose-600 dark:text-rose-400"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                <KeyRound className="size-4" />
                <span>Cuentas & Credenciales de Acceso</span>
              </button>
            ) : (
              <span
                className="flex items-center gap-1.5 pb-3 text-xs text-muted-foreground/60"
                title="Exclusivo para Administrador"
              >
                <Lock className="size-3.5" />
                <span>Credenciales (Solo Admin)</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pb-3 sm:pb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMessageDialogOpen(true)}
              title="Configurar y copiar mensaje de recordatorio para SIPCOP-M"
              className="border-dashed"
            >
              <MessageSquare className="size-3.5 text-blue-600 dark:text-blue-400" />
              <span>Configurar Mensaje</span>
            </Button>
            {isAdmin && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setNewMonthDialogOpen(true)}
                  title="Reiniciar turnos y estados del ciclo mensual"
                >
                  <CalendarSync className="size-3.5" />
                  Iniciar Nuevo Mes
                </Button>
                <Button
                  size="sm"
                  onClick={openCreate}
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  <Plus className="size-3.5" />
                  Nueva Área Priorizada
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Search Bar + Quick Filters */}
        <div className="flex shrink-0 flex-col gap-2 border-b px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por municipalidad, cuenta u observaciones..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setCurrentPage(1)
              }}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "Todas", label: "Todas" },
                { id: "Prioritarias", label: "Prioritarias" },
                { id: "Desactualizadas", label: "Desactualizadas" },
                { id: "Sin Password", label: "Sin Contraseña" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setQuickFilter(f.id)
                  setCurrentPage(1)
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${quickFilter === f.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab 1: Control & Monitoreo de Áreas */}
        {loading ? (
          <div className="flex h-64 flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="size-7 animate-spin text-primary" />
            <p className="text-xs font-medium">
              Cargando áreas priorizadas desde la base de datos...
            </p>
          </div>
        ) : currentTab === "monitoreo" ? (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-4 pb-2.5">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Table className="min-w-[910px] table-fixed [&_td]:py-1 [&_th]:h-8">
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="w-[45px] text-center">★</TableHead>
                    <TableHead className="w-[175px] text-xs font-bold uppercase">
                      Municipalidad / Área
                    </TableHead>
                    <TableHead className="w-[125px] text-center text-xs font-bold uppercase">
                      Cuenta
                    </TableHead>
                    <TableHead className="w-[80px] border-l bg-blue-50/70 text-center text-xs font-bold text-blue-700 uppercase dark:bg-blue-950/30 dark:text-blue-300">
                      Mañana
                    </TableHead>
                    <TableHead className="w-[80px] bg-blue-50/70 text-center text-xs font-bold text-blue-700 uppercase dark:bg-blue-950/30 dark:text-blue-300">
                      Tarde
                    </TableHead>
                    <TableHead className="w-[80px] border-r bg-blue-50/70 text-center text-xs font-bold text-blue-700 uppercase dark:bg-blue-950/30 dark:text-blue-300">
                      Noche
                    </TableHead>
                    <TableHead className="w-[130px] text-center text-xs font-bold uppercase">
                      Continúa Mes Ant.
                    </TableHead>
                    <TableHead className="w-[125px] text-center text-xs font-bold uppercase">
                      Enviado Mensaje
                    </TableHead>
                    <TableHead className="w-[95px] text-center text-xs font-bold uppercase">
                      Llamado
                    </TableHead>
                    <TableHead className="w-[95px] text-center text-xs font-bold uppercase">
                      Contestó
                    </TableHead>
                    <TableHead className="w-[120px] text-center text-xs font-bold uppercase">
                      Completo (Excel)
                    </TableHead>
                    <TableHead className="w-[175px] text-center text-xs font-bold uppercase">
                      Observaciones
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={12}
                        className="h-28 text-center text-xs text-muted-foreground"
                      >
                        No se encontraron municipalidades visibles con los filtros actuales.
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {paginated.map((area) => (
                    <TableRow
                      key={area.id}
                      className={
                        area.prioritaria
                          ? "bg-emerald-100/60 hover:bg-emerald-100/90 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40"
                          : undefined
                      }
                    >
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() =>
                            toggleBooleanField(area.id, "prioritaria")
                          }
                          title="Marcar o desmarcar como área prioritaria"
                          className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors ${area.prioritaria
                            ? "border border-emerald-200/80 bg-white/90 text-emerald-600 shadow-2xs hover:bg-white dark:border-emerald-800 dark:bg-emerald-950/80"
                            : "text-muted-foreground/40 hover:bg-muted"
                            }`}
                        >
                          {area.prioritaria ? (
                            <Sparkles className="size-4 text-emerald-600" />
                          ) : (
                            <Star className="size-4 text-muted-foreground/40" />
                          )}
                        </button>
                      </TableCell>
                      <TableCell className="font-bold">
                        <div className="flex items-center gap-2">
                          <span className="truncate">{area.nombre}</span>
                          {area.prioritaria && (
                            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                              Destacada
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="inline-block rounded border bg-muted/60 px-2.5 py-0.5 font-mono text-xs font-semibold">
                          {area.cuenta}
                        </span>
                      </TableCell>

                      {/* Turnos: Mañana, Tarde, Noche (3 estados: — -> Verde Check -> Ámbar History) */}
                      {(["manana", "tarde", "noche"] as const).map((turno) => {
                        const active = area[turno]
                        const repiteKey =
                          turno === "manana"
                            ? "mananaRepite"
                            : turno === "tarde"
                              ? "tardeRepite"
                              : "nocheRepite"
                        const isRepite = Boolean(active && area[repiteKey])
                        return (
                          <TableCell key={turno} className="text-center">
                            <button
                              type="button"
                              onClick={() => cycleTurnoField(area.id, turno)}
                              title={
                                isRepite
                                  ? "Repite del mes pasado (clic para desmarcar)"
                                  : active
                                    ? "Marcado este mes (clic para cambiar a Repite del mes pasado)"
                                    : "Sin marcar (clic para marcar)"
                              }
                              className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-xs font-bold transition-all active:scale-95 ${
                                isRepite
                                  ? "border border-amber-300 bg-amber-100 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300"
                                  : active
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                              }`}
                            >
                              {isRepite ? (
                                <History className="size-4" />
                              ) : active ? (
                                <Check className="size-4" />
                              ) : (
                                "—"
                              )}
                            </button>
                          </TableCell>
                        )
                      })}

                      {/* Continúa Mes Ant. */}
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() =>
                            toggleBooleanField(area.id, "continuaMesAnt")
                          }
                          className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-xs transition-all active:scale-95 ${area.continuaMesAnt
                            ? "border border-amber-300 bg-amber-100 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                        >
                          {area.continuaMesAnt ? (
                            <History className="size-4" />
                          ) : (
                            "—"
                          )}
                        </button>
                      </TableCell>

                      {/* Enviado Mensaje */}
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() =>
                            toggleBooleanField(area.id, "enviadoMensaje")
                          }
                          className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-xs transition-all active:scale-95 ${area.enviadoMensaje
                            ? "bg-blue-600 text-white shadow-xs"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                        >
                          {area.enviadoMensaje ? (
                            <MessageSquare className="size-3.5" />
                          ) : (
                            "—"
                          )}
                        </button>
                      </TableCell>

                      {/* Llamado */}
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() => toggleBooleanField(area.id, "llamado")}
                          className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-xs transition-all active:scale-95 ${area.llamado
                            ? "bg-purple-600 text-white shadow-xs"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                        >
                          {area.llamado ? <Phone className="size-3.5" /> : "—"}
                        </button>
                      </TableCell>

                      {/* Contestó */}
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() =>
                            toggleBooleanField(area.id, "contesto")
                          }
                          title={
                            area.contesto
                              ? "Sí contestó (clic para desmarcar)"
                              : "Marcar si la municipalidad contestó"
                          }
                          className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-xs transition-all active:scale-95 ${
                            area.contesto
                              ? "bg-sky-600 text-white shadow-xs"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          {area.contesto ? (
                            <PhoneCall className="size-3.5" />
                          ) : (
                            "—"
                          )}
                        </button>
                      </TableCell>

                      {/* Completo (Extracción Excel realizada) */}
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() =>
                            toggleBooleanField(area.id, "completado")
                          }
                          title={
                            area.completado
                              ? "Extracción de Excel completada (clic para desmarcar)"
                              : "Marcar cuando se haya realizado la extracción del Excel y esté todo listo"
                          }
                          className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-xs transition-all active:scale-95 ${
                            area.completado
                              ? "bg-teal-600 text-white shadow-xs"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          {area.completado ? (
                            <FileSpreadsheet className="size-3.5" />
                          ) : (
                            "—"
                          )}
                        </button>
                      </TableCell>

                      {/* Observaciones (Editable por Personal y Admin) */}
                      <TableCell className="px-2 text-center">
                        <button
                          type="button"
                          onClick={() => openObsDialog(area)}
                          title={
                            area.observaciones
                              ? `${area.observaciones} (clic para editar)`
                              : "Haz clic para agregar una observación"
                          }
                          className="group inline-flex max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <span className="truncate">
                            {area.observaciones || "—"}
                          </span>
                          <Pencil className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <TablePagination
              currentPage={activePage}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        ) : (
          /* Tab 2: Cuentas & Credenciales de Acceso (muestra todas las munis y controla su visibilidad en Monitoreo) */
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-4 pb-2.5">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Table className="min-w-[1140px] table-fixed [&_td]:py-1 [&_th]:h-8">
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="w-[45px] text-center">★</TableHead>
                    <TableHead className="w-[175px] text-xs font-bold uppercase">
                      Municipalidad / Área
                    </TableHead>
                    <TableHead className="w-[130px] text-center text-xs font-bold uppercase">
                      Cuenta / Usuario
                    </TableHead>
                    <TableHead className="w-[215px] text-center text-xs font-bold uppercase">
                      Contraseña de Acceso
                    </TableHead>
                    <TableHead className="w-[155px] text-center text-xs font-bold uppercase">
                      Estado Contraseña
                    </TableHead>
                    <TableHead className="w-[115px] text-center text-xs font-bold uppercase">
                      Vigencia
                    </TableHead>
                    <TableHead className="w-[220px] text-center text-xs font-bold uppercase">
                      Observaciones
                    </TableHead>
                    <TableHead className="w-[95px] text-center text-xs font-bold uppercase">
                      En Monitoreo
                    </TableHead>
                    <TableHead className="w-[80px] text-center text-xs font-bold uppercase">
                      Acciones
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="h-28 text-center text-xs text-muted-foreground"
                      >
                        No se encontraron municipalidades con los filtros actuales.
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {paginated.map((area) => {
                    const isVisible = Boolean(visiblePasswords[area.id])
                    const isCopied = copiedId === area.id
                    return (
                      <TableRow
                        key={area.id}
                        className={
                          area.visible === false
                            ? "bg-muted/25 text-muted-foreground"
                            : area.prioritaria
                              ? "bg-emerald-100/60 hover:bg-emerald-100/90 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40"
                              : undefined
                        }
                      >
                        <TableCell className="text-center">
                          <button
                            type="button"
                            onClick={() =>
                              toggleBooleanField(area.id, "prioritaria")
                            }
                            title="Marcar o desmarcar como área prioritaria"
                            className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors ${area.prioritaria
                              ? "border border-emerald-200/80 bg-white/90 text-emerald-600 shadow-2xs hover:bg-white dark:border-emerald-800 dark:bg-emerald-950/80"
                              : "text-muted-foreground/40 hover:bg-muted"
                              }`}
                          >
                            {area.prioritaria ? (
                              <Sparkles className="size-4 text-emerald-600" />
                            ) : (
                              <Star className="size-4 text-muted-foreground/40" />
                            )}
                          </button>
                        </TableCell>

                        <TableCell className="font-bold">
                          <div className="flex items-center gap-2">
                            <span className="truncate">{area.nombre}</span>
                            {area.visible === false ? (
                              <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 uppercase dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                Oculta
                              </span>
                            ) : area.prioritaria ? (
                              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                                Prioritaria
                              </span>
                            ) : null}
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          <span className="inline-block rounded border bg-muted/60 px-2.5 py-0.5 font-mono text-xs font-semibold">
                            {area.cuenta}
                          </span>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center justify-center gap-1.5">
                            <div className="w-36 truncate rounded-md border bg-background px-2.5 py-1 text-center font-mono text-xs">
                              {isVisible ? area.password : "••••••••••••"}
                            </div>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => togglePasswordVisibility(area.id)}
                              title={
                                isVisible
                                  ? "Ocultar contraseña"
                                  : "Mostrar contraseña"
                              }
                            >
                              {isVisible ? (
                                <EyeOff className="size-3.5" />
                              ) : (
                                <Eye className="size-3.5" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() =>
                                handleCopyPassword(area.id, area.password)
                              }
                              title="Copiar contraseña"
                            >
                              {isCopied ? (
                                <Check className="size-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </Button>
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          <button
                            type="button"
                            onClick={() => cycleEstadoPassword(area.id)}
                            title="Clic para cambiar estado de contraseña"
                            className={`inline-flex min-w-34 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-all active:scale-95 ${area.estadoPassword === "Vigente"
                              ? "border border-blue-200 bg-blue-100 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300"
                              : area.estadoPassword === "Actualizada"
                                ? "border border-emerald-200 bg-emerald-100 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "border border-rose-200 bg-rose-100 text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300"
                              }`}
                          >
                            {area.estadoPassword === "Vigente" ? (
                              <ShieldCheck className="size-3.5 shrink-0" />
                            ) : area.estadoPassword === "Actualizada" ? (
                              <Check className="size-3.5 shrink-0" />
                            ) : (
                              <AlertTriangle className="size-3.5 shrink-0" />
                            )}
                            <span>{area.estadoPassword}</span>
                          </button>
                        </TableCell>

                        <TableCell className="text-center">
                          {area.fechaVigencia ? (
                            <span className="inline-flex items-center gap-1 rounded border bg-muted/40 px-2 py-0.5 font-mono text-xs text-foreground">
                              {formatFechaVigencia(area.fechaVigencia)}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="px-3 text-center">
                          <button
                            type="button"
                            onClick={() => openObsDialog(area)}
                            title={
                              area.observaciones
                                ? `${area.observaciones} (clic para editar)`
                                : "Haz clic para agregar una observación"
                            }
                            className="group inline-flex max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <span className="truncate">
                              {area.observaciones || "—"}
                            </span>
                            <Pencil className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                          </button>
                        </TableCell>

                        <TableCell className="text-center">
                          <div
                            className="inline-flex items-center justify-center"
                            title={
                              area.visible !== false
                                ? "Visible en Control & Monitoreo de Áreas (desactiva para ocultarla de ese tab)"
                                : "Oculta en Control & Monitoreo de Áreas (activa para volver a mostrarla)"
                            }
                          >
                            <Switch
                              size="sm"
                              checked={area.visible !== false}
                              onCheckedChange={() =>
                                toggleBooleanField(area.id, "visible")
                              }
                              aria-label={`Mostrar ${area.nombre} en Control & Monitoreo de Áreas`}
                            />
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1 text-muted-foreground">
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => openEdit(area)}
                              title="Editar credenciales"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => openDeleteConfirm(area)}
                              title="Eliminar área"
                              className="hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <TablePagination
              currentPage={activePage}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        )}
      </div>

      {/* Create / Edit Area Dialog */}
      <BaseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={
          editingItem
            ? `Editar Área — ${editingItem.nombre}`
            : "Nueva Área Priorizada"
        }
        description="Datos de monitoreo y credenciales de acceso de la municipalidad."
        submitLabel={editingItem ? "Guardar Cambios" : "Registrar Área"}
        onSubmit={handleSave}
      >
        <div className="grid gap-4">
          {/* Sección 1: Identificación y Cuenta */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="area-nombre" className="text-xs font-semibold">
                Municipalidad / Área
              </Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="area-nombre"
                  value={form.nombre}
                  onChange={(e) =>
                    setForm({ ...form, nombre: e.target.value.toUpperCase() })
                  }
                  placeholder="Ej. ALBARRACIN"
                  className="pl-8 font-medium uppercase"
                  required
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="area-cuenta" className="text-xs font-semibold">
                Cuenta / Usuario
              </Label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="area-cuenta"
                  value={form.cuenta}
                  onChange={(e) =>
                    setForm({ ...form, cuenta: e.target.value.toUpperCase() })
                  }
                  placeholder="Ej. NZAVALAM"
                  className="pl-8 font-mono text-xs font-semibold uppercase"
                  required
                />
              </div>
            </div>
          </div>

          {/* Sección 2: Credenciales */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="area-pass" className="text-xs font-semibold">
                Contraseña de Acceso
              </Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="area-pass"
                  type={showFormPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  placeholder="Contraseña de plataforma GPS"
                  className="pr-8 pl-8 font-mono text-xs"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowFormPassword((prev) => !prev)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title={
                    showFormPassword
                      ? "Ocultar contraseña"
                      : "Mostrar contraseña"
                  }
                >
                  {showFormPassword ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label
                htmlFor="area-estado-pass"
                className="text-xs font-semibold"
              >
                Estado de Contraseña
              </Label>
              <Select
                value={form.estadoPassword}
                onValueChange={(val) => {
                  if (val)
                    setForm({
                      ...form,
                      estadoPassword: val as EstadoPassword,
                    })
                }}
              >
                <SelectTrigger id="area-estado-pass" className="w-full">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Estado de Contraseña</SelectLabel>
                    <SelectItem value="Vigente">
                      <span className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-blue-500" />
                        <span>Vigente</span>
                      </span>
                    </SelectItem>
                    <SelectItem value="Actualizada">
                      <span className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-emerald-500" />
                        <span>Actualizada</span>
                      </span>
                    </SelectItem>
                    <SelectItem value="Desactualizada">
                      <span className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-rose-500" />
                        <span>Desactualizada</span>
                      </span>
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Fecha de Vigencia Referencial */}
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="area-vigencia" className="text-xs font-semibold">
                Fecha de Vigencia
              </Label>
              <span className="text-[11px] text-muted-foreground">
                Opcional — solo dato referencial
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Calendar className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="area-vigencia"
                  type="date"
                  value={form.fechaVigencia || ""}
                  onChange={(e) =>
                    setForm({ ...form, fechaVigencia: e.target.value })
                  }
                  className="pl-8 font-mono text-xs"
                />
              </div>
              {form.fechaVigencia ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setForm({ ...form, fechaVigencia: "" })}
                  className="text-xs text-muted-foreground"
                >
                  Limpiar
                </Button>
              ) : null}
            </div>
          </div>

          {/* Sección 3: Indicadores de Monitoreo y Visibilidad */}
          <div className="grid gap-3">
            <label
              htmlFor="area-visible"
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                form.visible !== false
                  ? "border-blue-300 bg-blue-50/60 dark:border-blue-800 dark:bg-blue-950/30"
                  : "bg-muted/30 text-muted-foreground hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${
                    form.visible !== false
                      ? "border-blue-200 bg-blue-100 text-blue-700 dark:border-blue-800 dark:bg-blue-900/60 dark:text-blue-300"
                      : "bg-background text-muted-foreground"
                  }`}
                >
                  {form.visible !== false ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4" />
                  )}
                </div>
                <div className="grid gap-0.5">
                  <span className="text-xs font-semibold text-foreground">
                    Visible en Control & Monitoreo
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {form.visible !== false
                      ? "Se muestra en el tab Control & Monitoreo de Áreas"
                      : "No aparece en Control & Monitoreo, pero conserva todos sus datos en Credenciales"}
                  </span>
                </div>
              </div>
              <Switch
                id="area-visible"
                checked={form.visible !== false}
                onCheckedChange={(checked) =>
                  setForm({ ...form, visible: checked })
                }
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
            <label
              htmlFor="area-prio"
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${form.prioritaria
                ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                : "bg-muted/20 hover:bg-muted/40"
                }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${form.prioritaria
                    ? "border-emerald-200 bg-emerald-100 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300"
                    : "bg-background text-muted-foreground"
                    }`}
                >
                  <Sparkles className="size-4" />
                </div>
                <div className="grid gap-0.5">
                  <span className="text-xs font-semibold">Destacar Área</span>
                  <span className="text-[11px] text-muted-foreground">
                    En seguimiento prioritario
                  </span>
                </div>
              </div>
              <Switch
                id="area-prio"
                checked={form.prioritaria}
                onCheckedChange={(checked) =>
                  setForm({ ...form, prioritaria: checked })
                }
              />
            </label>

            <label
              htmlFor="area-cont"
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${form.continuaMesAnt
                ? "border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30"
                : "bg-muted/20 hover:bg-muted/40"
                }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${form.continuaMesAnt
                    ? "border-amber-200 bg-amber-100 text-amber-700 dark:border-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                    : "bg-background text-muted-foreground"
                    }`}
                >
                  <History className="size-4" />
                </div>
                <div className="grid gap-0.5">
                  <span className="text-xs font-semibold">
                    Continúa Mes Ant.
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Misma área del mes previo
                  </span>
                </div>
              </div>
              <Switch
                id="area-cont"
                checked={form.continuaMesAnt}
                onCheckedChange={(checked) =>
                  setForm({ ...form, continuaMesAnt: checked })
                }
              />
            </label>
            </div>
          </div>

          {/* Sección 4: Observaciones */}
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="area-obs" className="text-xs font-semibold">
                Observaciones
              </Label>
              <span className="text-[11px] text-muted-foreground">
                Opcional
              </span>
            </div>
            <Textarea
              id="area-obs"
              rows={3}
              value={form.observaciones}
              onChange={(e) =>
                setForm({ ...form, observaciones: e.target.value })
              }
              placeholder="Notas adicionales sobre el monitoreo o acceso de la municipalidad..."
              className="resize-none text-xs"
            />
          </div>
        </div>
      </BaseDialog>

      {/* Confirm Delete Area Dialog */}
      <BaseDialog
        open={obsDialogOpen}
        onOpenChange={setObsDialogOpen}
        title={
          obsTargetArea
            ? `Observaciones — ${obsTargetArea.nombre}`
            : "Editar Observaciones"
        }
        description="Registra o actualiza cualquier novedad operativa de esta municipalidad."
        submitLabel="Guardar Observación"
        onSubmit={handleSaveQuickObs}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="quick-obs" className="text-xs font-semibold">
            Observaciones Operativas
          </Label>
          <Textarea
            id="quick-obs"
            rows={4}
            value={obsValue}
            onChange={(e) => setObsValue(e.target.value)}
            placeholder="Escribe una observación sobre el monitoreo o seguimiento de esta municipalidad..."
            className="resize-none text-xs leading-relaxed"
            autoFocus
          />
        </div>
      </BaseDialog>

      <BaseDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Eliminar Municipalidad / Área"
        description="¿Estás seguro de que deseas eliminar esta municipalidad de la base de datos?"
        submitLabel="Sí, Eliminar"
        submitVariant="destructive"
        onSubmit={handleConfirmDelete}
      >
        {deletingArea && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <p className="font-bold text-foreground">{deletingArea.nombre}</p>
            <p className="font-mono text-muted-foreground">
              Cuenta: {deletingArea.cuenta}
            </p>
          </div>
        )}
      </BaseDialog>

      {/* Confirm Iniciar Nuevo Mes Dialog */}
      <BaseDialog
        open={newMonthDialogOpen}
        onOpenChange={setNewMonthDialogOpen}
        title="Iniciar Nuevo Ciclo Mensual"
        description="Esta acción preparará la tabla para el nuevo mes de monitoreo:"
        submitLabel="Sí, Iniciar Nuevo Mes"
        onSubmit={handleConfirmNewMonth}
      >
        <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-3.5 text-xs">
          <p className="font-semibold text-foreground">
            ¿Qué cambios se aplicarán en Supabase?
          </p>
          <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
            <li>
              Se reiniciarán a <strong>No marcado</strong> los turnos diarios (<strong>Mañana, Tarde, Noche</strong>), <strong>Continúa Mes Ant.</strong> y las confirmaciones (<strong>Enviado Mensaje, Llamado, Contestó, Completo Excel</strong>) para todas las municipalidades.
            </li>
            <li>
              Las áreas destacadas, visibilidad, fecha de vigencia, cuentas, contraseñas y observaciones se mantienen intactas.
            </li>
          </ul>
        </div>
      </BaseDialog>

      {/* Dialog para Configurar y Guardar Mensaje SIPCOP-M en BD */}
      <BaseDialog
        open={messageDialogOpen}
        onOpenChange={setMessageDialogOpen}
        title="Configuración de Mensaje SIPCOP-M"
        description="Personaliza la plantilla y genera el mensaje de recordatorio."
        submitLabel={isSavingMessage ? "Guardando..." : "Guardar Cambios"}
        onSubmit={handleSaveOnlyAndClose}
      >
        <div className="flex flex-col gap-3.5 text-xs">
          {/* Selector de Mes */}
          <div className="grid gap-1">
            <Label htmlFor="mensaje-mes" className="text-xs font-semibold">
              Mes a Notificar
            </Label>
            <Select value={selectedMonth} onValueChange={handleMonthChange}>
              <SelectTrigger id="mensaje-mes" className="h-8 text-xs">
                <SelectValue placeholder="Seleccione el mes" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Meses del Año</SelectLabel>
                  {MESES.map((mes) => (
                    <SelectItem key={mes} value={mes} className="text-xs">
                      {mes}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {/* Pestañas: Visualización Previa | Plantilla */}
          <Tabs defaultValue="vista-previa" className="w-full">
            <TabsList className="w-full">
              <TabsTrigger value="vista-previa" className="text-xs">
                Visualización Previa
              </TabsTrigger>
              <TabsTrigger value="plantilla" className="text-xs">
                Plantilla
              </TabsTrigger>
            </TabsList>

            <TabsContent value="vista-previa" className="mt-2 grid gap-1.5">
              <div
                role="button"
                tabIndex={0}
                onClick={handleCopyMessage}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    handleCopyMessage()
                  }
                }}
                title="Haz clic aquí para copiar este mensaje al portapapeles"
                className={`group relative cursor-pointer rounded-xl border p-3.5 text-xs leading-relaxed transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring ${
                  messageCopied
                    ? "border-emerald-500 bg-emerald-50/80 text-emerald-950 shadow-xs ring-2 ring-emerald-500/30 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100"
                    : "border-blue-200 bg-blue-50/50 text-foreground hover:border-blue-400 hover:bg-blue-100/60 dark:border-blue-900/60 dark:bg-blue-950/20 dark:hover:border-blue-700 dark:hover:bg-blue-900/40"
                }`}
              >
                <div className="mb-2 flex items-center justify-between border-b border-blue-200/50 pb-1.5 dark:border-blue-800/40">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                    <MessageSquare className="size-3" />
                    Mensaje ({selectedMonth})
                  </span>
                  <span
                    className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      messageCopied
                        ? "bg-emerald-600 text-white"
                        : "bg-blue-600/10 text-blue-700 group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-900/40 dark:text-blue-300 dark:group-hover:bg-blue-600 dark:group-hover:text-white"
                    }`}
                  >
                    {messageCopied ? (
                      <>
                        <Check className="size-3" />
                        ¡Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" />
                        Clic para copiar
                      </>
                    )}
                  </span>
                </div>
                <p className="whitespace-pre-wrap select-text leading-relaxed">
                  {customMessage}
                </p>
              </div>
            </TabsContent>

            <TabsContent value="plantilla" className="mt-2 grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="mensaje-plantilla"
                  className="text-xs font-semibold"
                >
                  Plantilla del Mensaje
                </Label>
                <span className="text-[10px] text-muted-foreground">
                  Usa <code className="rounded bg-muted px-1">{"{MES}"}</code>{" "}
                  como comodín
                </span>
              </div>
              <Textarea
                id="mensaje-plantilla"
                rows={5}
                value={plantillaMensaje}
                onChange={(e) => handlePlantillaChange(e.target.value)}
                placeholder="Escribe la plantilla del mensaje..."
                className="resize-none font-mono text-xs leading-relaxed"
              />
            </TabsContent>
          </Tabs>
        </div>
      </BaseDialog>
    </div>
  )
}

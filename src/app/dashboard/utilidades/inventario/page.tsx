"use client"

import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BaseDialog } from "@/components/model/base-dialog"
import { TablePagination } from "@/components/table-pagination"
import {
  downloadInventarioExcelTemplate,
  downloadInventarioReporteExcel,
  downloadInventarioRotuladoWord,
  parseInventarioExcelFile,
} from "@/lib/inventario-excel"
import {
  buildSequentialCodigo,
  DEFAULT_TIPOS_CONFIG,
  ensureCodigoWithPrefix,
  formatInventarioCodigo,
  getMaxInventarioCodigoSeq,
  inventarioRepository,
  parseStartingCodigo,
  stripCodigoPrefix,
  type EstadoInventario,
  type InventarioEquipo,
  type ModoControlTipo,
  type TipoEquipoConfig,
} from "@/lib/repositories"
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  GripVertical,
  Hash,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react"

type InventarioTab = "resumen" | "pool" | "ingresar" | "tipos"
type VistaEstadoListado =
  | "ACTIVOS"
  | "Disponible"
  | "ASIGNADO_MES"
  | "HISTORICO"
  | "TODOS"

const MONTH_NAMES_ES = [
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

function formatYearMonthLabel(ym: string): string {
  const [y, m] = ym.split("-")
  const mIdx = Number.parseInt(m ?? "", 10) - 1
  if (!y || !Number.isFinite(mIdx) || mIdx < 0 || mIdx > 11) return ym
  return `${MONTH_NAMES_ES[mIdx]} ${y}`
}

function getEffectiveAssignedMonth(eq: InventarioEquipo): string {
  const raw = (eq.fechaAsignacion || eq.fechaIngreso || "").trim()
  return raw.length >= 7 ? raw.slice(0, 7) : ""
}

interface DraftSerialRow {
  rowId: string
  tipoEquipo: string
  imei: string
  fechaIngreso: string
  estado: EstadoInventario
  codigoManual: string
}

interface DragPayload {
  id: string
  modo: ModoControlTipo
  origen: EstadoInventario
}

function getLocalTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

let draftCounter = 0
function nextDraftId(): string {
  draftCounter += 1
  return `draft-${draftCounter}`
}

function createBlankDraftRows(
  count: number,
  tipoEquipo: string,
  fechaIngreso: string,
  estado: EstadoInventario
): DraftSerialRow[] {
  const safeCount = Math.min(Math.max(1, count), 2000)
  return Array.from({ length: safeCount }, () => ({
    rowId: nextDraftId(),
    tipoEquipo,
    imei: "",
    fechaIngreso,
    estado,
    codigoManual: "",
  }))
}

export default function InventarioPage() {
  const [equipos, setEquipos] = React.useState<InventarioEquipo[]>([])
  const [tiposConfig, setTiposConfig] =
    React.useState<TipoEquipoConfig[]>(DEFAULT_TIPOS_CONFIG)
  const [loading, setLoading] = React.useState(true)
  const [activeTab, setActiveTab] = React.useState<InventarioTab>("resumen")
  const [todayIso, setTodayIso] = React.useState("2026-01-01")

  // ==========================================================================
  // TAB 1: RESUMEN Y LISTADO
  // ==========================================================================
  const [resumenQuery, setResumenQuery] = React.useState("")
  const [selectedTipoResumen, setSelectedTipoResumen] =
    React.useState<string>("TODOS")
  const [searchListado, setSearchListado] = React.useState("")
  const [estadoFilterListado, setEstadoFilterListado] =
    React.useState<VistaEstadoListado>("ACTIVOS")
  const [historicoMesFilter, setHistoricoMesFilter] =
    React.useState<string>("TODOS")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [selectedRotuladoIds, setSelectedRotuladoIds] = React.useState<
    Set<string>
  >(() => new Set())

  // ==========================================================================
  // TAB 2: POOL VISUAL (VERDE = SIN ASIGNAR / ROJO = ASIGNADO)
  // ==========================================================================
  const [poolSearch, setPoolSearch] = React.useState("")
  const [poolTipoFilter, setPoolTipoFilter] = React.useState<string>("TODOS")
  const [draggingPayload, setDraggingPayload] =
    React.useState<DragPayload | null>(null)
  const [dragOverZone, setDragOverZone] =
    React.useState<EstadoInventario | null>(null)

  // Modal al arrastrar un equipo en el Pool (pide Placa y Cliente al pasar a Asignado; o unidades al devolver a Disponible)
  const [poolAssignModal, setPoolAssignModal] = React.useState<{
    open: boolean
    item: InventarioEquipo | null
    haciaEstado: EstadoInventario
    max: number
  }>({
    open: false,
    item: null,
    haciaEstado: "Asignado",
    max: 1,
  })
  const [poolMoveQty, setPoolMoveQty] = React.useState("1")
  const [poolAssignPlaca, setPoolAssignPlaca] = React.useState("")
  const [poolAssignCliente, setPoolAssignCliente] = React.useState("")

  // ==========================================================================
  // TAB 3: INGRESAR STOCK (ADAPTATIVO: TABLA TEMPORAL SERIAL O CANTIDAD)
  // ==========================================================================
  const [ingresoTipo, setIngresoTipo] = React.useState<string>("")
  const [ingresoFecha, setIngresoFecha] = React.useState("2026-01-01")
  const [ingresoEstado, setIngresoEstado] =
    React.useState<EstadoInventario>("Disponible")
  const [codigoInicialInput, setCodigoInicialInput] = React.useState("")

  // Para tipos "serial" y vista previa unificada (manual o Excel)
  const [unidadesSerialInput, setUnidadesSerialInput] = React.useState("10")
  const [draftRows, setDraftRows] = React.useState<DraftSerialRow[]>([])
  const [draftPage, setDraftPage] = React.useState(1)
  const [draftPageSize, setDraftPageSize] = React.useState(50)
  const [excelSourceFileName, setExcelSourceFileName] = React.useState<
    string | null
  >(null)
  const [preExcelDraftSnapshot, setPreExcelDraftSnapshot] = React.useState<
    DraftSerialRow[] | null
  >(null)

  // Para tipos "cantidad"
  const [cantidadDirectaInput, setCantidadDirectaInput] = React.useState("10")

  const [savingStock, setSavingStock] = React.useState(false)
  const [feedbackMsg, setFeedbackMsg] = React.useState<{
    type: "ok" | "error"
    text: string
  } | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  // ==========================================================================
  // TAB 4: GENERADOR DE TIPOS
  // ==========================================================================
  const [nuevoTipoNombre, setNuevoTipoNombre] = React.useState("")
  const [nuevoTipoModo, setNuevoTipoModo] =
    React.useState<ModoControlTipo>("serial")
  const [tiposSearch, setTiposSearch] = React.useState("")
  const [renamingTipo, setRenamingTipo] = React.useState<string | null>(null)
  const [renamingValue, setRenamingValue] = React.useState("")

  // ==========================================================================
  // EDICIÓN Y ELIMINACIÓN INDIVIDUAL
  // ==========================================================================
  const [editingItem, setEditingItem] = React.useState<InventarioEquipo | null>(
    null
  )
  const [editDialogOpen, setEditDialogOpen] = React.useState(false)
  const [editForm, setEditForm] = React.useState({
    tipoEquipo: "",
    modo: "serial" as ModoControlTipo,
    imei: "",
    fechaIngreso: "",
    codigo: "",
    estado: "Disponible" as EstadoInventario,
    cantidadDisponible: "0",
    cantidadAsignada: "0",
    placa: "",
    cliente: "",
    fechaAsignacion: "",
  })

  const [deletingItem, setDeletingItem] =
    React.useState<InventarioEquipo | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)

  React.useEffect(() => {
    Promise.all([
      inventarioRepository.getAll(),
      inventarioRepository.getTiposConfig(),
    ])
      .then(([loadedEquipos, loadedTipos]) => {
        const today = getLocalTodayIso()
        setTodayIso(today)
        setIngresoFecha((prev) => (prev === "2026-01-01" ? today : prev))
        setEquipos(loadedEquipos)
        const activeTipos =
          loadedTipos.length > 0 ? loadedTipos : DEFAULT_TIPOS_CONFIG
        setTiposConfig(activeTipos)
        setIngresoTipo((prev) => prev || activeTipos[0]?.nombre || "")
      })
      .finally(() => setLoading(false))

    const unsubEquipos = inventarioRepository.subscribe((rows) =>
      setEquipos(rows)
    )
    const unsubTipos = inventarioRepository.subscribeTiposConfig((tipos) => {
      if (tipos.length > 0) setTiposConfig(tipos)
    })

    return () => {
      unsubEquipos()
      unsubTipos()
    }
  }, [])

  // Mapa completo de configuración por nombre de tipo (incluye tipos presentes en registros)
  const allTiposMap = React.useMemo(() => {
    const map = new Map<string, TipoEquipoConfig>()
    for (const cfg of tiposConfig) {
      map.set(cfg.nombre, cfg)
    }
    for (const eq of equipos) {
      if (eq.tipoEquipo && !map.has(eq.tipoEquipo)) {
        map.set(eq.tipoEquipo, { nombre: eq.tipoEquipo, modo: eq.modo })
      }
    }
    for (const d of draftRows) {
      if (d.tipoEquipo && !map.has(d.tipoEquipo)) {
        map.set(d.tipoEquipo, { nombre: d.tipoEquipo, modo: "serial" })
      }
    }
    return map
  }, [tiposConfig, equipos, draftRows])

  const allTiposList = React.useMemo(
    () => Array.from(allTiposMap.values()),
    [allTiposMap]
  )

  const allTiposLowerMap = React.useMemo(() => {
    const m = new Map<string, TipoEquipoConfig>()
    for (const cfg of allTiposList) {
      m.set(cfg.nombre.toLowerCase(), cfg)
    }
    return m
  }, [allTiposList])

  const serialTiposList = React.useMemo(
    () => allTiposList.filter((t) => t.modo === "serial"),
    [allTiposList]
  )

  const currentMonthIso = React.useMemo(
    () => todayIso.slice(0, 7),
    [todayIso]
  )

  const currentMonthLabel = React.useMemo(
    () => formatYearMonthLabel(currentMonthIso),
    [currentMonthIso]
  )

  // Meses históricos disponibles (anteriores al mes actual) para filtrar en Histórico
  const historicMonthsList = React.useMemo(() => {
    const months = new Set<string>()
    for (const eq of equipos) {
      if (eq.cantidadAsignada <= 0) continue
      const ym = getEffectiveAssignedMonth(eq)
      if (ym && ym !== currentMonthIso) {
        months.add(ym)
      }
    }
    return Array.from(months).sort((a, b) => b.localeCompare(a))
  }, [equipos, currentMonthIso])

  // Estadísticas por tipo separando: disponibles (verde), asignados del mes actual (rojo) e histórico
  const statsByTipo = React.useMemo(() => {
    const map = new Map<
      string,
      {
        disponible: number
        asignadoMes: number
        historico: number
        modo: ModoControlTipo
        records: number
      }
    >()
    for (const cfg of allTiposList) {
      map.set(cfg.nombre, {
        disponible: 0,
        asignadoMes: 0,
        historico: 0,
        modo: cfg.modo,
        records: 0,
      })
    }
    for (const eq of equipos) {
      const key = eq.tipoEquipo || "Sin tipo"
      const current = map.get(key) ?? {
        disponible: 0,
        asignadoMes: 0,
        historico: 0,
        modo: eq.modo,
        records: 0,
      }
      current.disponible += eq.cantidadDisponible
      if (eq.cantidadAsignada > 0) {
        const ym = getEffectiveAssignedMonth(eq)
        if (!ym || ym === currentMonthIso) {
          current.asignadoMes += eq.cantidadAsignada
        } else {
          current.historico += eq.cantidadAsignada
        }
      }
      current.records += 1
      map.set(key, current)
    }
    return map
  }, [allTiposList, equipos, currentMonthIso])

  const globalTotales = React.useMemo(() => {
    let disponible = 0
    let asignadoMes = 0
    let historico = 0
    for (const stat of statsByTipo.values()) {
      disponible += stat.disponible
      asignadoMes += stat.asignadoMes
      historico += stat.historico
    }
    return { disponible, asignadoMes, historico }
  }, [statsByTipo])

  // Resumen completo en orden natural del catálogo
  const allResumenEntries = React.useMemo(
    () =>
      Array.from(statsByTipo.entries()).map(([tipo, st]) => ({
        tipo,
        modo: st.modo,
        disponible: st.disponible,
        asignadoMes: st.asignadoMes,
        historico: st.historico,
      })),
    [statsByTipo]
  )

  const resumenEntries = React.useMemo(() => {
    const q = resumenQuery.trim().toLowerCase()
    if (!q) return allResumenEntries
    return allResumenEntries.filter((item) =>
      item.tipo.toLowerCase().includes(q)
    )
  }, [allResumenEntries, resumenQuery])

  // Filtrado de tabla principal en Tab 1 (por defecto oculta meses anteriores salvo búsqueda activa o vista Histórico)
  const filteredEquipos = React.useMemo(() => {
    const q = searchListado.trim().toLowerCase()
    return equipos.filter((eq) => {
      if (
        selectedTipoResumen !== "TODOS" &&
        eq.tipoEquipo !== selectedTipoResumen
      ) {
        return false
      }

      const ym = getEffectiveAssignedMonth(eq)
      const isCurrentMonthAssigned =
        eq.cantidadAsignada > 0 && (!ym || ym === currentMonthIso)
      const isHistoricAssigned =
        eq.cantidadAsignada > 0 && Boolean(ym) && ym !== currentMonthIso

      if (estadoFilterListado === "Disponible" && eq.cantidadDisponible <= 0) {
        return false
      }
      if (estadoFilterListado === "ASIGNADO_MES" && !isCurrentMonthAssigned) {
        return false
      }
      if (estadoFilterListado === "HISTORICO") {
        if (!isHistoricAssigned) return false
        if (historicoMesFilter !== "TODOS" && ym !== historicoMesFilter) {
          return false
        }
      }
      // En vista "ACTIVOS": muestra disponibles + asignados del mes actual;
      // pero si el usuario escribe una placa o IMEI en el buscador, busca también en el histórico automáticamente
      if (
        estadoFilterListado === "ACTIVOS" &&
        !q &&
        eq.cantidadDisponible <= 0 &&
        !isCurrentMonthAssigned
      ) {
        return false
      }

      if (
        q &&
        !eq.codigo.toLowerCase().includes(q) &&
        !eq.imei.toLowerCase().includes(q) &&
        !eq.tipoEquipo.toLowerCase().includes(q) &&
        !eq.fechaIngreso.toLowerCase().includes(q) &&
        !eq.fechaAsignacion.toLowerCase().includes(q) &&
        !eq.placa.toLowerCase().includes(q) &&
        !eq.cliente.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [
    equipos,
    selectedTipoResumen,
    estadoFilterListado,
    historicoMesFilter,
    searchListado,
    currentMonthIso,
  ])

  const paginatedEquipos = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredEquipos.slice(start, start + pageSize)
  }, [filteredEquipos, currentPage, pageSize])

  // Equipos con IMEI/Serie elegibles para rotulado Word
  const filteredSerialEquipos = React.useMemo(
    () =>
      filteredEquipos.filter(
        (eq) =>
          eq.modo === "serial" &&
          eq.imei.trim().length > 0 &&
          eq.imei.trim() !== "-"
      ),
    [filteredEquipos]
  )

  const selectedSerialEquipos = React.useMemo(
    () =>
      equipos.filter(
        (eq) =>
          selectedRotuladoIds.has(eq.id) &&
          eq.modo === "serial" &&
          eq.imei.trim().length > 0 &&
          eq.imei.trim() !== "-"
      ),
    [equipos, selectedRotuladoIds]
  )

  const allFilteredSerialSelected =
    filteredSerialEquipos.length > 0 &&
    filteredSerialEquipos.every((eq) => selectedRotuladoIds.has(eq.id))

  function toggleRotuladoId(id: string) {
    setSelectedRotuladoIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  function toggleSelectAllFilteredSerial() {
    setSelectedRotuladoIds((prev) => {
      if (allFilteredSerialSelected) {
        const next = new Set(prev)
        for (const eq of filteredSerialEquipos) {
          next.delete(eq.id)
        }
        return next
      }
      const next = new Set(prev)
      for (const eq of filteredSerialEquipos) {
        next.add(eq.id)
      }
      return next
    })
  }

  function handleExportRotuladoWord() {
    const targetList =
      selectedSerialEquipos.length > 0
        ? selectedSerialEquipos
        : filteredSerialEquipos
    if (targetList.length === 0) return
    downloadInventarioRotuladoWord(targetList, todayIso)
  }

  // ==========================================================================
  // COLUMNAS AGRUPADAS PARA EL POOL (ZONA ROJA SOLO MUESTRA MES ACTUAL; O HISTÓRICO SI SE BUSCA)
  // ==========================================================================
  const poolData = React.useMemo(() => {
    const q = poolSearch.trim().toLowerCase()
    const greenMap = new Map<string, InventarioEquipo[]>()
    const redMap = new Map<string, InventarioEquipo[]>()
    let greenUnits = 0
    let redUnits = 0
    let archivedUnitsCount = 0

    for (const eq of equipos) {
      if (poolTipoFilter !== "TODOS" && eq.tipoEquipo !== poolTipoFilter) {
        continue
      }

      const ym = getEffectiveAssignedMonth(eq)
      const isHistoricAssigned =
        eq.cantidadAsignada > 0 && Boolean(ym) && ym !== currentMonthIso

      if (isHistoricAssigned && !q) {
        archivedUnitsCount += eq.cantidadAsignada
      }

      if (
        q &&
        !eq.imei.toLowerCase().includes(q) &&
        !eq.tipoEquipo.toLowerCase().includes(q) &&
        !eq.codigo.toLowerCase().includes(q) &&
        !eq.placa.toLowerCase().includes(q) &&
        !eq.cliente.toLowerCase().includes(q)
      ) {
        continue
      }

      if (eq.cantidadDisponible > 0) {
        const list = greenMap.get(eq.tipoEquipo) ?? []
        list.push(eq)
        greenMap.set(eq.tipoEquipo, list)
        greenUnits += eq.cantidadDisponible
      }

      // En Zona Roja solo entran los asignados del mes actual (salvo que esté buscando un IMEI/Placa específico)
      if (eq.cantidadAsignada > 0 && (!isHistoricAssigned || Boolean(q))) {
        const list = redMap.get(eq.tipoEquipo) ?? []
        list.push(eq)
        redMap.set(eq.tipoEquipo, list)
        redUnits += eq.cantidadAsignada
      }
    }

    const mapCols = (m: Map<string, InventarioEquipo[]>) =>
      Array.from(m.entries()).map(([tipo, items]) => ({
        tipo,
        items,
        totalUnits: items.reduce(
          (acc, it) =>
            acc +
            (m === greenMap ? it.cantidadDisponible : it.cantidadAsignada),
          0
        ),
      }))

    return {
      greenColumns: mapCols(greenMap),
      redColumns: mapCols(redMap),
      greenUnits,
      redUnits,
      archivedUnitsCount,
    }
  }, [equipos, poolSearch, poolTipoFilter, currentMonthIso])

  function handleDragStartItem(
    e: React.DragEvent,
    item: InventarioEquipo,
    origen: EstadoInventario
  ) {
    const payload: DragPayload = {
      id: item.id,
      modo: item.modo,
      origen,
    }
    setDraggingPayload(payload)
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", JSON.stringify(payload))
  }

  function handleDragEndItem() {
    setDraggingPayload(null)
    setDragOverZone(null)
  }

  function handleZoneDragOver(
    e: React.DragEvent,
    zone: EstadoInventario
  ) {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
    if (dragOverZone !== zone) setDragOverZone(zone)
  }

  function handleZoneDrop(
    e: React.DragEvent,
    destino: EstadoInventario
  ) {
    e.preventDefault()
    setDragOverZone(null)

    let payload = draggingPayload
    if (!payload) {
      try {
        const raw = e.dataTransfer.getData("text/plain")
        if (raw) payload = JSON.parse(raw) as DragPayload
      } catch {
        payload = null
      }
    }
    setDraggingPayload(null)
    if (!payload || payload.origen === destino) return

    const targetItem = equipos.find((eq) => eq.id === payload.id)
    if (!targetItem) return

    // 1. Si se jala hacia la ZONA ROJA (Asignado / Utilizado): pedir siempre Placa y Cliente
    if (destino === "Asignado") {
      const maxMovable =
        targetItem.modo === "cantidad" ? targetItem.cantidadDisponible : 1
      if (maxMovable <= 0) return

      setPoolMoveQty("1")
      setPoolAssignPlaca(targetItem.placa || "")
      setPoolAssignCliente(targetItem.cliente || "")
      setPoolAssignModal({
        open: true,
        item: targetItem,
        haciaEstado: "Asignado",
        max: maxMovable,
      })
      return
    }

    // 2. Si se jala de vuelta hacia la ZONA VERDE (Disponible / Sin asignar):
    if (targetItem.modo === "serial") {
      setEquipos((prev) =>
        prev.map((eq) =>
          eq.id === targetItem.id
            ? {
                ...eq,
                estado: "Disponible",
                cantidadDisponible: 1,
                cantidadAsignada: 0,
                placa: "",
                cliente: "",
                fechaAsignacion: "",
              }
            : eq
        )
      )
      void inventarioRepository.setSerialEstado(targetItem.id, "Disponible")
      return
    }

    // Para "Solo Cantidad" volviendo de Rojo -> Verde: preguntar cuántas unidades devolver
    if (targetItem.cantidadAsignada <= 0) return
    setPoolMoveQty(String(targetItem.cantidadAsignada))
    setPoolAssignPlaca("")
    setPoolAssignCliente("")
    setPoolAssignModal({
      open: true,
      item: targetItem,
      haciaEstado: "Disponible",
      max: targetItem.cantidadAsignada,
    })
  }

  async function handleConfirmPoolModal() {
    const { item, haciaEstado, max } = poolAssignModal
    if (!item) return

    if (haciaEstado === "Asignado") {
      const cleanPlaca = poolAssignPlaca.trim().toUpperCase()
      const cleanCliente = poolAssignCliente.trim()

      if (item.modo === "serial") {
        setEquipos((prev) =>
          prev.map((eq) =>
            eq.id === item.id
              ? {
                  ...eq,
                  estado: "Asignado",
                  cantidadDisponible: 0,
                  cantidadAsignada: 1,
                  placa: cleanPlaca,
                  cliente: cleanCliente,
                  fechaAsignacion: todayIso,
                }
              : eq
          )
        )
        void inventarioRepository.setSerialEstado(item.id, "Asignado", {
          placa: cleanPlaca,
          cliente: cleanCliente,
          fechaAsignacion: todayIso,
        })
        return
      }

      const parsed = Number.parseInt(poolMoveQty, 10)
      if (!Number.isFinite(parsed) || parsed <= 0) return
      const move = Math.min(parsed, max)
      const updated = await inventarioRepository.asignarCantidadADestino(
        item.id,
        {
          cantidad: move,
          placa: cleanPlaca,
          cliente: cleanCliente,
          fechaAsignacion: todayIso,
        }
      )
      setEquipos(updated)
      return
    }

    // Devolver unidades de "Solo Cantidad" a Disponible (Verde)
    const parsed = Number.parseInt(poolMoveQty, 10)
    if (!Number.isFinite(parsed) || parsed <= 0) return
    const move = Math.min(parsed, max)
    const updated = await inventarioRepository.devolverCantidadADisponible(
      item.id,
      move
    )
    setEquipos(updated)
  }

  // ==========================================================================
  // TAB 3: LÓGICA DE INGRESO DE STOCK (SERIAL / CANTIDAD / EXCEL)
  // ==========================================================================
  const selectedIngresoConfig = React.useMemo(
    () =>
      allTiposMap.get(ingresoTipo) ??
      allTiposList[0] ?? { nombre: ingresoTipo, modo: "serial" as ModoControlTipo },
    [allTiposMap, allTiposList, ingresoTipo]
  )

  const existingImeisSet = React.useMemo(() => {
    const s = new Set<string>()
    for (const eq of equipos) {
      if (eq.modo !== "serial") continue
      const clean = eq.imei.trim().toLowerCase()
      if (clean && clean !== "-") s.add(clean)
    }
    return s
  }, [equipos])

  const getDraftRowModo = React.useCallback(
    (tipoEquipo: string): ModoControlTipo =>
      allTiposLowerMap.get(tipoEquipo.trim().toLowerCase())?.modo ?? "serial",
    [allTiposLowerMap]
  )

  const isDraftRowValid = React.useCallback(
    (row: DraftSerialRow): boolean => {
      const cleanTipo = row.tipoEquipo.trim()
      if (!cleanTipo) return false
      const modo = getDraftRowModo(cleanTipo)
      if (modo === "cantidad") {
        const qty = Number.parseInt(row.imei.trim(), 10)
        return Number.isFinite(qty) && qty > 0
      }
      return row.imei.trim().length > 0
    },
    [getDraftRowModo]
  )

  const draftImeiCounts = React.useMemo(() => {
    const counts = new Map<string, number>()
    for (const row of draftRows) {
      if (getDraftRowModo(row.tipoEquipo) !== "serial") continue
      const clean = row.imei.trim().toLowerCase()
      if (!clean) continue
      counts.set(clean, (counts.get(clean) ?? 0) + 1)
    }
    return counts
  }, [draftRows, getDraftRowModo])

  const validDraftRows = React.useMemo(
    () => draftRows.filter(isDraftRowValid),
    [draftRows, isDraftRowValid]
  )

  const safeDraftTotalPages = Math.max(
    1,
    Math.ceil(draftRows.length / draftPageSize)
  )
  const activeDraftPage = Math.min(draftPage, safeDraftTotalPages)

  const paginatedDraftRows = React.useMemo(() => {
    const start = (activeDraftPage - 1) * draftPageSize
    return draftRows.slice(start, start + draftPageSize)
  }, [draftRows, activeDraftPage, draftPageSize])

  const nextDefaultSeq = React.useMemo(
    () =>
      Math.max(getMaxInventarioCodigoSeq(equipos), equipos.length) + 1,
    [equipos]
  )

  const defaultNextCodigoPlaceholder = React.useMemo(
    () => formatInventarioCodigo(nextDefaultSeq),
    [nextDefaultSeq]
  )

  const codigoPattern = React.useMemo(
    () => parseStartingCodigo(codigoInicialInput, nextDefaultSeq),
    [codigoInicialInput, nextDefaultSeq]
  )

  // Códigos existentes de pools "cantidad" disponibles para mostrar que suman al stock actual
  const existingCantidadPoolCodeByTipo = React.useMemo(() => {
    const m = new Map<string, string>()
    for (const eq of equipos) {
      if (eq.modo === "cantidad" && eq.cantidadAsignada === 0) {
        const key = eq.tipoEquipo.trim().toLowerCase()
        if (key && !m.has(key)) {
          m.set(key, eq.codigo)
        }
      }
    }
    return m
  }, [equipos])

  // Asigna códigos secuenciales a las filas sin código manual respetando "Iniciar código en"
  const draftPreviewCodes = React.useMemo(() => {
    const map = new Map<
      string,
      { code: string; isReady: boolean; mergesExistingPool?: boolean }
    >()
    let autoOffset = 0
    const draftCantidadPoolCodeByTipo = new Map<string, string>()

    // Primero asigna secuencia correlativa a las filas listas (que no tengan código manual escrito)
    for (const row of draftRows) {
      const hasRequired = isDraftRowValid(row)
      const manual = ensureCodigoWithPrefix(row.codigoManual)
      const modo = getDraftRowModo(row.tipoEquipo)
      const tipoKey = row.tipoEquipo.trim().toLowerCase()

      if (hasRequired) {
        if (modo === "cantidad" && row.estado === "Disponible") {
          const existingCode =
            existingCantidadPoolCodeByTipo.get(tipoKey) ??
            draftCantidadPoolCodeByTipo.get(tipoKey)
          if (existingCode) {
            map.set(row.rowId, {
              code: existingCode,
              isReady: true,
              mergesExistingPool: true,
            })
            continue
          }
          const assignedCode =
            manual || buildSequentialCodigo(codigoPattern, autoOffset)
          if (!manual) autoOffset += 1
          draftCantidadPoolCodeByTipo.set(tipoKey, assignedCode)
          map.set(row.rowId, { code: assignedCode, isReady: true })
          continue
        }

        if (manual) {
          map.set(row.rowId, { code: manual, isReady: true })
        } else {
          map.set(row.rowId, {
            code: buildSequentialCodigo(codigoPattern, autoOffset),
            isReady: true,
          })
          autoOffset += 1
        }
      }
    }

    // Luego proyecta la secuencia para las filas que aún siguen en blanco
    let pendingOffset = autoOffset
    for (const row of draftRows) {
      if (!map.has(row.rowId)) {
        const manual = ensureCodigoWithPrefix(row.codigoManual)
        if (manual) {
          map.set(row.rowId, { code: manual, isReady: false })
        } else {
          map.set(row.rowId, {
            code: buildSequentialCodigo(codigoPattern, pendingOffset),
            isReady: false,
          })
          pendingOffset += 1
        }
      }
    }
    return map
  }, [
    draftRows,
    codigoPattern,
    isDraftRowValid,
    getDraftRowModo,
    existingCantidadPoolCodeByTipo,
  ])

  function handleGenerateSerialRows(e: React.FormEvent) {
    e.preventDefault()
    setFeedbackMsg(null)
    const parsed = Number.parseInt(unidadesSerialInput, 10)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedbackMsg({
        type: "error",
        text: "Ingresa una cantidad válida mayor a 0.",
      })
      return
    }
    const count = Math.min(parsed, 2000)
    const tipo =
      selectedIngresoConfig.modo === "serial"
        ? selectedIngresoConfig.nombre
        : serialTiposList[0]?.nombre || ""
    const fecha = ingresoFecha || todayIso

    setExcelSourceFileName(null)
    setPreExcelDraftSnapshot(null)
    setDraftPage(1)
    setDraftRows((prev) => {
      const hasTypedData = prev.some(
        (r) => r.imei.trim() !== "" || r.codigoManual.trim() !== ""
      )
      if (!hasTypedData) {
        return createBlankDraftRows(count, tipo, fecha, ingresoEstado)
      }
      if (count > prev.length) {
        return [
          ...prev,
          ...createBlankDraftRows(
            count - prev.length,
            tipo,
            fecha,
            ingresoEstado
          ),
        ]
      }
      return prev.slice(0, count)
    })
  }

  function handleAppendSerialBlock() {
    setFeedbackMsg(null)
    const parsed = Number.parseInt(unidadesSerialInput, 10)
    if (!Number.isFinite(parsed) || parsed <= 0) return
    const tipo =
      selectedIngresoConfig.modo === "serial"
        ? selectedIngresoConfig.nombre
        : serialTiposList[0]?.nombre || ""
    const fecha = ingresoFecha || todayIso
    setDraftRows((prev) => {
      const cap = Math.max(0, 2000 - prev.length)
      if (cap === 0) return prev
      return [
        ...prev,
        ...createBlankDraftRows(
          Math.min(parsed, cap),
          tipo,
          fecha,
          ingresoEstado
        ),
      ]
    })
  }

  function updateDraftCell<K extends keyof Omit<DraftSerialRow, "rowId">>(
    rowId: string,
    field: K,
    value: DraftSerialRow[K]
  ) {
    setDraftRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, [field]: value } : r))
    )
  }

  async function handleSaveCantidadDirecta(e: React.FormEvent) {
    e.preventDefault()
    if (savingStock) return
    setFeedbackMsg(null)

    const qty = Number.parseInt(cantidadDirectaInput, 10)
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedbackMsg({
        type: "error",
        text: "Ingresa una cantidad mayor a 0.",
      })
      return
    }
    if (!selectedIngresoConfig.nombre) return

    setSavingStock(true)
    try {
      const updatedList = await inventarioRepository.addCantidadStock({
        tipoEquipo: selectedIngresoConfig.nombre,
        cantidad: qty,
        fechaIngreso: ingresoFecha || todayIso,
        estadoInicial: ingresoEstado,
        codigo: codigoInicialInput.trim()
          ? buildSequentialCodigo(codigoPattern, 0)
          : undefined,
      })
      setEquipos(updatedList)
      setCodigoInicialInput("")
      setFeedbackMsg({
        type: "ok",
        text: `Se sumaron ${qty} unidad(es) a "${selectedIngresoConfig.nombre}".`,
      })
    } catch {
      setFeedbackMsg({
        type: "error",
        text: "No se pudo guardar el ingreso de cantidad.",
      })
    } finally {
      setSavingStock(false)
    }
  }

  async function handleSaveSerialBatch() {
    if (savingStock) return
    setFeedbackMsg(null)

    if (validDraftRows.length === 0) {
      setFeedbackMsg({
        type: "error",
        text: "Completa Tipo e IMEI/Serie (o Cantidad mayor a 0) en al menos una fila antes de guardar.",
      })
      return
    }

    setSavingStock(true)
    try {
      const existingUpper = new Set(
        tiposConfig.map((t) => t.nombre.toUpperCase())
      )
      const nextTipos = [...tiposConfig]
      let addedNew = false
      for (const row of validDraftRows) {
        const clean = row.tipoEquipo.trim()
        if (clean && !existingUpper.has(clean.toUpperCase())) {
          existingUpper.add(clean.toUpperCase())
          nextTipos.push({ nombre: clean, modo: "serial" })
          addedNew = true
        }
      }
      if (addedNew) {
        setTiposConfig(nextTipos)
        void inventarioRepository.saveTiposConfig(nextTipos)
      }

      const serialItems: Array<{
        tipoEquipo: string
        imei: string
        fechaIngreso: string
        estado: EstadoInventario
        codigo?: string
      }> = []
      const cantidadItems: Array<{
        tipoEquipo: string
        cantidad: number
        fechaIngreso: string
        estadoInicial: EstadoInventario
        codigo?: string
      }> = []

      for (const r of validDraftRows) {
        const cleanTipo = r.tipoEquipo.trim()
        const modo = getDraftRowModo(cleanTipo)
        const fecha = r.fechaIngreso.trim() || todayIso
        const previewInfo = draftPreviewCodes.get(r.rowId)
        const resolvedCode =
          ensureCodigoWithPrefix(r.codigoManual) ||
          (!previewInfo?.mergesExistingPool ? previewInfo?.code : undefined) ||
          undefined

        if (modo === "cantidad") {
          const qty = Number.parseInt(r.imei.trim(), 10)
          if (Number.isFinite(qty) && qty > 0) {
            cantidadItems.push({
              tipoEquipo: cleanTipo,
              cantidad: qty,
              fechaIngreso: fecha,
              estadoInicial: r.estado,
              codigo: resolvedCode,
            })
          }
        } else {
          serialItems.push({
            tipoEquipo: cleanTipo,
            imei: r.imei.trim(),
            fechaIngreso: fecha,
            estado: r.estado,
            codigo: resolvedCode,
          })
        }
      }

      const { all, createdSerialIds } =
        await inventarioRepository.saveMixedBatch({
          serialItems,
          cantidadItems,
        })

      setEquipos(all)
      if (createdSerialIds.length > 0) {
        setSelectedRotuladoIds(new Set(createdSerialIds))
      }
      setDraftRows([])
      setDraftPage(1)
      setExcelSourceFileName(null)
      setPreExcelDraftSnapshot(null)
      setCodigoInicialInput("")
      setFeedbackMsg(null)
      setCurrentPage(1)
      setActiveTab("resumen")
    } catch {
      setFeedbackMsg({
        type: "error",
        text: "Ocurrió un problema al guardar el lote.",
      })
    } finally {
      setSavingStock(false)
    }
  }

  function handleCancelExcelUpload() {
    setDraftRows(preExcelDraftSnapshot ?? [])
    setPreExcelDraftSnapshot(null)
    setExcelSourceFileName(null)
    setDraftPage(1)
    setFeedbackMsg(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    setFeedbackMsg(null)
    try {
      const parsedRows = await parseInventarioExcelFile(
        file,
        ingresoFecha || todayIso
      )
      if (parsedRows.length === 0) {
        setFeedbackMsg({
          type: "error",
          text: "El archivo Excel no contiene filas con datos.",
        })
        return
      }

      const stagedDrafts: DraftSerialRow[] = []
      let stagedSerialCount = 0
      let stagedQtyCount = 0

      for (const row of parsedRows) {
        const rawTipo = row.tipoEquipo.trim()
        const matchedCfg = rawTipo
          ? allTiposLowerMap.get(rawTipo.toLowerCase())
          : undefined
        const resolvedTipo =
          matchedCfg?.nombre || rawTipo || serialTiposList[0]?.nombre || ""
        const resolvedModo = matchedCfg?.modo ?? "serial"

        if (resolvedModo === "cantidad") {
          stagedQtyCount += 1
        } else {
          stagedSerialCount += 1
        }

        stagedDrafts.push({
          rowId: nextDraftId(),
          tipoEquipo: resolvedTipo,
          imei: row.imeiOrQty.trim(),
          fechaIngreso: row.fechaIngreso || ingresoFecha || todayIso,
          estado: row.estado,
          codigoManual: stripCodigoPrefix(row.codigo),
        })
      }

      // Si no había ya una vista previa de Excel abierta, respalda las filas manuales previas por si cancela
      if (!excelSourceFileName) {
        setPreExcelDraftSnapshot(draftRows)
      }
      setExcelSourceFileName(file.name)
      setDraftRows(stagedDrafts)
      setDraftPage(1)
      setUnidadesSerialInput(String(Math.min(stagedDrafts.length, 2000)))

      const parts: string[] = []
      if (stagedSerialCount > 0) {
        parts.push(`${stagedSerialCount} con IMEI/Serie`)
      }
      if (stagedQtyCount > 0) {
        parts.push(`${stagedQtyCount} por cantidad`)
      }
      setFeedbackMsg({
        type: "ok",
        text: `Archivo "${file.name}" en vista previa (${parts.join(" y ")}). Revisa los datos y presiona Guardar lote, o Cancelar carga Excel para descartarlos.`,
      })
    } catch (err) {
      setFeedbackMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "No se pudo procesar el archivo Excel.",
      })
    }
  }

  // ==========================================================================
  // TAB 4: GENERADOR DE TIPOS
  // ==========================================================================
  function handleCreateTipos(e: React.FormEvent) {
    e.preventDefault()
    const tokens = nuevoTipoNombre
      .split(/[,;\n\r]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (tokens.length === 0) return

    const existingLower = new Set(
      tiposConfig.map((t) => t.nombre.toLowerCase())
    )
    const added: TipoEquipoConfig[] = []
    for (const token of tokens) {
      if (!existingLower.has(token.toLowerCase())) {
        existingLower.add(token.toLowerCase())
        added.push({ nombre: token, modo: nuevoTipoModo })
      }
    }
    setNuevoTipoNombre("")
    if (added.length === 0) return

    const next = [...tiposConfig, ...added]
    setTiposConfig(next)
    if (!ingresoTipo) setIngresoTipo(added[0].nombre)
    void inventarioRepository.saveTiposConfig(next)
  }

  function handleToggleTipoModo(nombre: string, nuevoModo: ModoControlTipo) {
    const next = tiposConfig.map((t) =>
      t.nombre === nombre ? { ...t, modo: nuevoModo } : t
    )
    setTiposConfig(next)
    void inventarioRepository.saveTiposConfig(next)
  }

  function confirmRenameTipo(oldName: string) {
    const cleanNew = renamingValue.trim()
    setRenamingTipo(null)
    if (!cleanNew || cleanNew === oldName) return

    const dup = tiposConfig.find(
      (t) =>
        t.nombre !== oldName &&
        t.nombre.toLowerCase() === cleanNew.toLowerCase()
    )
    const finalName = dup ? dup.nombre : cleanNew
    const nextTipos = dup
      ? tiposConfig.filter((t) => t.nombre !== oldName)
      : tiposConfig.map((t) =>
          t.nombre === oldName ? { ...t, nombre: finalName } : t
        )
    setTiposConfig(nextTipos)
    setEquipos((prev) =>
      prev.map((eq) =>
        eq.tipoEquipo === oldName ? { ...eq, tipoEquipo: finalName } : eq
      )
    )
    setDraftRows((prev) =>
      prev.map((r) =>
        r.tipoEquipo === oldName ? { ...r, tipoEquipo: finalName } : r
      )
    )
    if (selectedTipoResumen === oldName) setSelectedTipoResumen(finalName)
    if (poolTipoFilter === oldName) setPoolTipoFilter(finalName)
    if (ingresoTipo === oldName) setIngresoTipo(finalName)

    void inventarioRepository.saveTiposConfig(nextTipos)
    void inventarioRepository.renameTipoEquipo(oldName, finalName)
  }

  function handleDeleteTipo(nombre: string) {
    const next = tiposConfig.filter((t) => t.nombre !== nombre)
    setTiposConfig(next)
    if (selectedTipoResumen === nombre) setSelectedTipoResumen("TODOS")
    if (poolTipoFilter === nombre) setPoolTipoFilter("TODOS")
    if (ingresoTipo === nombre) setIngresoTipo(next[0]?.nombre ?? "")
    void inventarioRepository.saveTiposConfig(next)
  }

  const filteredTiposCatalog = React.useMemo(() => {
    const q = tiposSearch.trim().toLowerCase()
    if (!q) return tiposConfig
    return tiposConfig.filter((t) => t.nombre.toLowerCase().includes(q))
  }, [tiposConfig, tiposSearch])

  // ==========================================================================
  // EDICIÓN Y ELIMINACIÓN INDIVIDUAL DE REGISTROS
  // ==========================================================================
  function handleCopyImei(id: string, imei: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(imei)
    }
    setCopiedId(id)
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev))
    }, 1400)
  }

  function openEditItem(item: InventarioEquipo) {
    setEditingItem(item)
    setEditForm({
      tipoEquipo: item.tipoEquipo,
      modo: item.modo,
      imei: item.imei,
      fechaIngreso: item.fechaIngreso,
      codigo: stripCodigoPrefix(item.codigo),
      estado: item.estado,
      cantidadDisponible: String(item.cantidadDisponible),
      cantidadAsignada: String(item.cantidadAsignada),
      placa: item.placa,
      cliente: item.cliente,
      fechaAsignacion: item.fechaAsignacion || todayIso,
    })
    setEditDialogOpen(true)
  }

  function handleSaveEdit() {
    if (!editingItem) return
    const cleanTipo = editForm.tipoEquipo.trim()
    if (!cleanTipo) return

    const cleanCodigo =
      ensureCodigoWithPrefix(editForm.codigo) || editingItem.codigo
    const cleanPlaca = editForm.placa.trim().toUpperCase()
    const cleanCliente = editForm.cliente.trim()

    if (editForm.modo === "cantidad") {
      const disp = Math.max(
        0,
        Number.parseInt(editForm.cantidadDisponible, 10) || 0
      )
      const asig = Math.max(
        0,
        Number.parseInt(editForm.cantidadAsignada, 10) || 0
      )
      const partial: Partial<Omit<InventarioEquipo, "id">> = {
        codigo: cleanCodigo,
        tipoEquipo: cleanTipo,
        fechaIngreso: editForm.fechaIngreso.trim() || todayIso,
        cantidadDisponible: disp,
        cantidadAsignada: asig,
        estado: disp > 0 ? "Disponible" : "Asignado",
        placa: asig > 0 ? cleanPlaca : "",
        cliente: asig > 0 ? cleanCliente : "",
        fechaAsignacion:
          asig > 0
            ? editForm.fechaAsignacion.trim() ||
              editingItem.fechaAsignacion ||
              todayIso
            : "",
      }
      setEquipos((prev) =>
        prev.map((eq) =>
          eq.id === editingItem.id ? { ...eq, ...partial } : eq
        )
      )
      void inventarioRepository.update(editingItem.id, partial)
      return
    }

    const cleanImei = editForm.imei.trim()
    if (!cleanImei) return
    const partial: Partial<Omit<InventarioEquipo, "id">> = {
      codigo: cleanCodigo,
      tipoEquipo: cleanTipo,
      imei: cleanImei,
      fechaIngreso: editForm.fechaIngreso.trim() || todayIso,
      estado: editForm.estado,
      cantidadDisponible: editForm.estado === "Disponible" ? 1 : 0,
      cantidadAsignada: editForm.estado === "Asignado" ? 1 : 0,
      placa: editForm.estado === "Asignado" ? cleanPlaca : "",
      cliente: editForm.estado === "Asignado" ? cleanCliente : "",
      fechaAsignacion:
        editForm.estado === "Asignado"
          ? editForm.fechaAsignacion.trim() ||
            editingItem.fechaAsignacion ||
            todayIso
          : "",
    }
    setEquipos((prev) =>
      prev.map((eq) =>
        eq.id === editingItem.id ? { ...eq, ...partial } : eq
      )
    )
    void inventarioRepository.update(editingItem.id, partial)
  }

  function openDeleteItem(item: InventarioEquipo) {
    setDeletingItem(item)
    setDeleteDialogOpen(true)
  }

  function handleConfirmDelete() {
    if (!deletingItem) return
    const id = deletingItem.id
    setDeletingItem(null)
    setEquipos((prev) => prev.filter((eq) => eq.id !== id))
    setSelectedRotuladoIds((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    void inventarioRepository.delete(id)
  }

  function handleDraftKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault()
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      {/* Cabecera minimalista solo con indicadores informativos (cero botones duplicados) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Inventario</h1>
          <p className="text-xs text-muted-foreground">
            Resumen por tipo, pool visual de disponibilidad e ingreso por numeración o por cantidad.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="size-2 rounded-full bg-emerald-500" />
            Sin asignar:{" "}
            <strong className="font-mono">{globalTotales.disponible}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/80 px-2.5 py-1 font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            <span className="size-2 rounded-full bg-rose-500" />
            Asignados ({currentMonthLabel}):{" "}
            <strong className="font-mono">{globalTotales.asignadoMes}</strong>
          </span>
          {globalTotales.historico > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border bg-muted/50 px-2.5 py-1 text-muted-foreground">
              Histórico:{" "}
              <strong className="font-mono text-foreground">
                {globalTotales.historico}
              </strong>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-muted-foreground">
            Tipos:{" "}
            <strong className="font-mono text-foreground">
              {allTiposList.length}
            </strong>
          </span>
        </div>
      </div>

      {/* Única barra de navegación en 4 Tabs claras sin funciones repetidas */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          setFeedbackMsg(null)
          if (val === "ingresar" && draftRows.length === 0 && selectedIngresoConfig.modo === "serial") {
            const count = Math.min(
              Math.max(1, Number.parseInt(unidadesSerialInput, 10) || 10),
              500
            )
            setDraftRows(
              createBlankDraftRows(
                count,
                selectedIngresoConfig.nombre,
                ingresoFecha || todayIso,
                ingresoEstado
              )
            )
          }
          setActiveTab(val as InventarioTab)
        }}
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <TabsList className="shrink-0">
          <TabsTrigger value="resumen">Resumen y Listado</TabsTrigger>
          <TabsTrigger value="pool">Pool (Disponibilidad)</TabsTrigger>
          <TabsTrigger value="ingresar">Ingresar Stock</TabsTrigger>
          <TabsTrigger value="tipos">
            Generador de Tipos ({tiposConfig.length})
          </TabsTrigger>
        </TabsList>

        {/* ================================================================ */}
        {/* TAB 1: RESUMEN POR EQUIPO + LISTADO DE REGISTROS                 */}
        {/* ================================================================ */}
        <TabsContent
          value="resumen"
          className="mt-1 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row"
        >
          {/* Resumen lateral estilo tabla: N° | EQUIPO | SIN ASIGNAR */}
          <aside className="flex max-h-56 w-full shrink-0 flex-col overflow-hidden rounded-xl border bg-card p-2.5 shadow-xs lg:max-h-none lg:w-72 xl:w-80">
            <div className="mb-2 flex items-center justify-between gap-1 px-1">
              <span className="text-xs font-semibold">
                Disponibilidad por equipo
              </span>
            </div>

            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={resumenQuery}
                onChange={(e) => setResumenQuery(e.target.value)}
                placeholder="Filtrar tipo..."
                className="h-7 pr-7 pl-8 text-xs"
              />
              {resumenQuery && (
                <button
                  type="button"
                  onClick={() => setResumenQuery("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-0.5">
              {!resumenQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTipoResumen("TODOS")
                    setCurrentPage(1)
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    selectedTipoResumen === "TODOS"
                      ? "bg-foreground font-medium text-background"
                      : "text-foreground hover:bg-muted/60"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Package className="size-3.5 shrink-0 opacity-80" />
                    <span className="truncate">Todos los equipos</span>
                  </span>
                  <span className="ml-2 shrink-0 font-mono text-[11px] font-semibold">
                    {globalTotales.disponible}
                  </span>
                </button>
              )}

              {resumenEntries.map((entry, idx) => {
                const isSelected = selectedTipoResumen === entry.tipo
                return (
                  <button
                    key={entry.tipo}
                    type="button"
                    onClick={() => {
                      setSelectedTipoResumen((prev) =>
                        prev === entry.tipo ? "TODOS" : entry.tipo
                      )
                      setCurrentPage(1)
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-foreground text-background"
                        : "text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`w-4 shrink-0 font-mono text-[10px] ${
                          isSelected
                            ? "text-background/70"
                            : "text-muted-foreground"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="truncate font-medium">{entry.tipo}</span>
                      {entry.modo === "cantidad" && (
                        <span
                          className={`shrink-0 rounded px-1 py-0.2 text-[9px] uppercase ${
                            isSelected
                              ? "bg-background/20 text-background"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          Cant.
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1 font-mono text-[11px]">
                      <span
                        title="Sin asignar (Disponible)"
                        className={`rounded px-1.5 py-0.5 font-semibold ${
                          isSelected
                            ? "bg-emerald-500/30 text-background"
                            : entry.disponible > 0
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {entry.disponible}
                      </span>
                      {entry.asignadoMes > 0 && (
                        <span
                          title={`Asignados en ${currentMonthLabel}`}
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            isSelected
                              ? "bg-rose-500/35 text-background"
                              : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {entry.asignadoMes}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </aside>

          {/* Tabla derecha de registros */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-hidden rounded-xl border bg-card p-3 shadow-xs">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchListado}
                  onChange={(e) => {
                    setSearchListado(e.target.value)
                    setCurrentPage(1)
                  }}
                  placeholder="Buscar código, IMEI, placa o cliente..."
                  className="h-8 pl-8 text-xs"
                />
                {searchListado && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchListado("")
                      setCurrentPage(1)
                    }}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={estadoFilterListado}
                  onValueChange={(val) => {
                    if (val) {
                      setEstadoFilterListado(val as VistaEstadoListado)
                      setHistoricoMesFilter("TODOS")
                      setCurrentPage(1)
                    }
                  }}
                >
                  <SelectTrigger className="h-8 w-52 text-xs">
                    <SelectValue placeholder="Vista" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="ACTIVOS">
                        Activos (Stock + {currentMonthLabel})
                      </SelectItem>
                      <SelectItem value="Disponible">
                        Solo sin asignar (Verde)
                      </SelectItem>
                      <SelectItem value="ASIGNADO_MES">
                        Asignados ({currentMonthLabel})
                      </SelectItem>
                      <SelectItem value="HISTORICO">
                        Histórico (Meses anteriores)
                      </SelectItem>
                      <SelectItem value="TODOS">
                        Todo el registro completo
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>

                {estadoFilterListado === "HISTORICO" &&
                  historicMonthsList.length > 0 && (
                    <Select
                      value={historicoMesFilter}
                      onValueChange={(val) => {
                        if (val) {
                          setHistoricoMesFilter(val)
                          setCurrentPage(1)
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-44 text-xs">
                        <SelectValue placeholder="Mes histórico" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="TODOS">
                            Todos los meses ant.
                          </SelectItem>
                          {historicMonthsList.map((ym) => (
                            <SelectItem key={ym} value={ym}>
                              {formatYearMonthLabel(ym)}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    selectedSerialEquipos.length === 0 &&
                    filteredSerialEquipos.length === 0
                  }
                  onClick={handleExportRotuladoWord}
                  title="Exporta un documento Word (.docx) con tabla de IMEI y Código para recortar y rotular los equipos"
                >
                  <FileText className="size-3.5" />
                  Rotulado Word
                  {selectedSerialEquipos.length > 0
                    ? ` (${selectedSerialEquipos.length})`
                    : ""}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadInventarioReporteExcel(
                      allResumenEntries,
                      equipos,
                      todayIso
                    )
                  }
                >
                  <Download className="size-3.5" />
                  Descargar Excel
                </Button>
              </div>
            </div>

            {loading ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Cargando inventario...
              </div>
            ) : filteredEquipos.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-1.5 text-center">
                <Package className="size-8 text-muted-foreground/40" />
                <p className="text-sm font-medium">Sin registros para mostrar</p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  {equipos.length === 0
                    ? "Usa la pestaña Ingresar Stock para cargar unidades por numeración, cantidad o Excel."
                    : "Prueba cambiando el filtro de equipo o estado."}
                </p>
              </div>
            ) : (
              <>
                <div className="min-h-0 flex-1 overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-9 text-center">
                          <input
                            type="checkbox"
                            checked={allFilteredSerialSelected}
                            disabled={filteredSerialEquipos.length === 0}
                            onChange={toggleSelectAllFilteredSerial}
                            title="Seleccionar equipos con IMEI para rotulado Word"
                            className="size-3.5 cursor-pointer rounded border accent-foreground disabled:cursor-not-allowed disabled:opacity-40"
                          />
                        </TableHead>
                        <TableHead className="w-32 text-xs">Código</TableHead>
                        <TableHead className="w-40 text-xs">Equipo</TableHead>
                        <TableHead className="text-xs">
                          IMEI / Cantidad
                        </TableHead>
                        <TableHead className="w-32 text-xs">Fecha</TableHead>
                        <TableHead className="w-32 text-xs">Estado</TableHead>
                        <TableHead className="min-w-40 text-xs">
                          Placa / Cliente
                        </TableHead>
                        <TableHead className="w-20 text-right text-xs">
                          Acciones
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedEquipos.map((item) => {
                        const isSerial =
                          item.modo === "serial" &&
                          item.imei.trim().length > 0 &&
                          item.imei.trim() !== "-"
                        const isChecked =
                          isSerial && selectedRotuladoIds.has(item.id)

                        return (
                          <TableRow key={item.id} className="text-xs">
                            <TableCell className="py-2 text-center">
                              {isSerial ? (
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleRotuladoId(item.id)}
                                  title="Incluir en rotulado Word"
                                  className="size-3.5 cursor-pointer rounded border accent-foreground"
                                />
                              ) : (
                                <span className="text-muted-foreground/30">
                                  —
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="py-2 font-mono font-semibold">
                              {item.codigo || "—"}
                            </TableCell>
                          <TableCell className="py-2 font-medium">
                            <Badge variant="secondary" className="font-medium">
                              {item.tipoEquipo}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-2 font-mono">
                            {item.modo === "cantidad" ? (
                              <span className="font-sans text-xs">
                                <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                                  {item.cantidadDisponible}
                                </strong>{" "}
                                disp.
                                {item.cantidadAsignada > 0 && (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    ·{" "}
                                    <strong className="font-mono text-rose-700 dark:text-rose-400">
                                      {item.cantidadAsignada}
                                    </strong>{" "}
                                    asig.
                                  </span>
                                )}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span>{item.imei}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyImei(item.id, item.imei)
                                  }
                                  title="Copiar IMEI"
                                  className="cursor-pointer rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  {copiedId === item.id ? (
                                    <Check className="size-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="size-3" />
                                  )}
                                </button>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="py-2 text-muted-foreground">
                            {item.estado === "Asignado" && item.fechaAsignacion
                              ? item.fechaAsignacion
                              : item.fechaIngreso}
                          </TableCell>
                          <TableCell className="py-2">
                            {(() => {
                              const ym = getEffectiveAssignedMonth(item)
                              const isHistoric =
                                item.cantidadAsignada > 0 &&
                                Boolean(ym) &&
                                ym !== currentMonthIso

                              if (item.modo === "cantidad") {
                                if (item.cantidadDisponible > 0) {
                                  return (
                                    <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                                      <span className="size-1.5 rounded-full bg-emerald-500" />
                                      Con stock
                                    </span>
                                  )
                                }
                                if (isHistoric) {
                                  return (
                                    <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                      Histórico · {ym}
                                    </span>
                                  )
                                }
                                return (
                                  <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                                    <span className="size-1.5 rounded-full bg-rose-500" />
                                    Asignado
                                  </span>
                                )
                              }

                              if (item.estado === "Disponible") {
                                return (
                                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                    Sin asignar
                                  </span>
                                )
                              }

                              if (isHistoric) {
                                return (
                                  <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    Histórico · {ym}
                                  </span>
                                )
                              }

                              return (
                                <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                                  <span className="size-1.5 rounded-full bg-rose-500" />
                                  Asignado
                                </span>
                              )
                            })()}
                          </TableCell>
                          <TableCell className="py-2">
                            {item.placa || item.cliente ? (
                              <div className="flex flex-col leading-tight">
                                {item.placa && (
                                  <span className="font-mono font-semibold text-foreground">
                                    {item.placa}
                                  </span>
                                )}
                                {item.cliente && (
                                  <span className="truncate text-[11px] text-muted-foreground">
                                    {item.cliente}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground/40">—</span>
                            )}
                          </TableCell>
                            <TableCell className="py-2 text-right">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => openEditItem(item)}
                                  title="Editar"
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => openDeleteItem(item)}
                                  title="Eliminar"
                                  className="text-muted-foreground hover:text-destructive"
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
                  currentPage={currentPage}
                  totalItems={filteredEquipos.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={setPageSize}
                  pageSizeOptions={[10, 20, 50]}
                />
              </>
            )}
          </div>
        </TabsContent>

        {/* ================================================================ */}
        {/* TAB 2: POOL DE DISPONIBILIDAD (ARRASTRAR VERDE <-> ROJO)         */}
        {/* ================================================================ */}
        <TabsContent
          value="pool"
          className="mt-1 flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden"
        >
          {/* Filtro limpio del Pool */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={poolSearch}
                  onChange={(e) => setPoolSearch(e.target.value)}
                  placeholder="Buscar IMEI, placa, cliente o tipo..."
                  className="h-8 pl-8 text-xs"
                />
                {poolSearch && (
                  <button
                    type="button"
                    onClick={() => setPoolSearch("")}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <Select
                value={poolTipoFilter}
                onValueChange={(val) => {
                  if (val) setPoolTipoFilter(val)
                }}
              >
                <SelectTrigger className="h-8 w-48 text-xs">
                  <SelectValue placeholder="Tipo de equipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="TODOS">Todos los equipos</SelectItem>
                    {allTiposList.map((t) => (
                      <SelectItem key={t.nombre} value={t.nombre}>
                        {t.nombre}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <p className="text-xs text-muted-foreground">
              Jala cualquier celda entre la zona{" "}
              <strong className="text-emerald-700 dark:text-emerald-400">
                verde (sin asignar)
              </strong>{" "}
              y la{" "}
              <strong className="text-rose-700 dark:text-rose-400">
                roja (asignado)
              </strong>
              .
            </p>
          </div>

          {/* División vertical en 2 zonas arrastrables: Verde (arriba) y Roja (abajo) */}
          <div className="grid min-h-0 flex-1 grid-rows-2 gap-2.5 overflow-hidden">
            {/* ZONA VERDE: SIN ASIGNAR / DISPONIBLES */}
            <section
              onDragOver={(e) => handleZoneDragOver(e, "Disponible")}
              onDragLeave={() => {
                if (dragOverZone === "Disponible") setDragOverZone(null)
              }}
              onDrop={(e) => handleZoneDrop(e, "Disponible")}
              className={`flex min-h-0 flex-col overflow-hidden rounded-xl border p-3 transition-all ${
                dragOverZone === "Disponible"
                  ? "border-2 border-dashed border-emerald-500 bg-emerald-100/60 ring-2 ring-emerald-500/20 dark:bg-emerald-950/50"
                  : "border-emerald-200/90 bg-emerald-50/45 dark:border-emerald-900/70 dark:bg-emerald-950/20"
              }`}
            >
              <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-emerald-500" />
                  <h2 className="text-xs font-bold tracking-wide text-emerald-900 uppercase dark:text-emerald-200">
                    Sin asignar · Disponibles ({poolData.greenUnits})
                  </h2>
                </div>
                <span className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                  Suelta aquí para marcar como disponible
                </span>
              </div>

              {poolData.greenColumns.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-emerald-300/70 text-xs text-emerald-800/70 dark:border-emerald-900 dark:text-emerald-300/70">
                  No hay unidades disponibles en esta vista. Jala aquí desde la zona roja o ingresa stock.
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 gap-2.5 overflow-x-auto overflow-y-auto pb-1">
                  {poolData.greenColumns.map((col) => (
                    <div
                      key={col.tipo}
                      className="flex w-52 shrink-0 flex-col overflow-hidden rounded-lg border border-emerald-200/90 bg-background/85 shadow-2xs dark:border-emerald-900/80"
                    >
                      <div className="flex items-center justify-between border-b border-emerald-200/80 bg-emerald-100/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200">
                        <span className="truncate">{col.tipo}</span>
                        <span className="ml-1.5 rounded bg-emerald-600/15 px-1.5 py-0.5 font-mono text-[11px]">
                          {col.totalUnits}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-1.5">
                        {col.items.map((item) => (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={(e) =>
                              handleDragStartItem(e, item, "Disponible")
                            }
                            onDragEnd={handleDragEndItem}
                            title={`${item.codigo} · Arrastra a la zona roja para marcar como asignado`}
                            className="flex cursor-grab items-center justify-between gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/90 px-2 py-1 text-xs text-emerald-950 transition-transform active:scale-[0.98] active:cursor-grabbing dark:border-emerald-900/90 dark:bg-emerald-950/60 dark:text-emerald-100"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <GripVertical className="size-3 shrink-0 opacity-45" />
                              {item.modo === "cantidad" ? (
                                <span className="truncate font-medium">
                                  <strong className="font-mono">
                                    {item.cantidadDisponible}
                                  </strong>{" "}
                                  disponibles
                                </span>
                              ) : (
                                <span className="truncate font-mono text-[11px]">
                                  {item.imei}
                                </span>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[10px] opacity-65">
                              {item.codigo}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ZONA ROJA: ASIGNADOS DEL MES ACTUAL (CICLO MENSUAL) */}
            <section
              onDragOver={(e) => handleZoneDragOver(e, "Asignado")}
              onDragLeave={() => {
                if (dragOverZone === "Asignado") setDragOverZone(null)
              }}
              onDrop={(e) => handleZoneDrop(e, "Asignado")}
              className={`flex min-h-0 flex-col overflow-hidden rounded-xl border p-3 transition-all ${
                dragOverZone === "Asignado"
                  ? "border-2 border-dashed border-rose-500 bg-rose-100/60 ring-2 ring-rose-500/20 dark:bg-rose-950/50"
                  : "border-rose-200/90 bg-rose-50/45 dark:border-rose-900/70 dark:bg-rose-950/20"
              }`}
            >
              <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-rose-500" />
                  <h2 className="text-xs font-bold tracking-wide text-rose-900 uppercase dark:text-rose-200">
                    Asignados · {currentMonthLabel} ({poolData.redUnits})
                  </h2>
                  {poolData.archivedUnitsCount > 0 && (
                    <span className="rounded-md bg-rose-950/10 px-2 py-0.5 text-[10px] font-medium text-rose-900/80 dark:bg-rose-200/10 dark:text-rose-200/80">
                      {poolData.archivedUnitsCount} en histórico anterior
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-rose-800/80 dark:text-rose-300/80">
                  Solo muestra el mes actual (usa el buscador arriba si necesitas devolver uno antiguo)
                </span>
              </div>

              {poolData.redColumns.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-rose-300/70 text-xs text-rose-800/70 dark:border-rose-900 dark:text-rose-300/70">
                  Ningún equipo asignado en {currentMonthLabel}. Jala unidades desde la zona verde cuando se instalen.
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 gap-2.5 overflow-x-auto overflow-y-auto pb-1">
                  {poolData.redColumns.map((col) => (
                    <div
                      key={col.tipo}
                      className="flex w-52 shrink-0 flex-col overflow-hidden rounded-lg border border-rose-200/90 bg-background/85 shadow-2xs dark:border-rose-900/80"
                    >
                      <div className="flex items-center justify-between border-b border-rose-200/80 bg-rose-100/70 px-2.5 py-1.5 text-xs font-semibold text-rose-950 dark:border-rose-900 dark:bg-rose-950/70 dark:text-rose-200">
                        <span className="truncate">{col.tipo}</span>
                        <span className="ml-1.5 rounded bg-rose-600/15 px-1.5 py-0.5 font-mono text-[11px]">
                          {col.totalUnits}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-1.5">
                        {col.items.map((item) => (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={(e) =>
                              handleDragStartItem(e, item, "Asignado")
                            }
                            onDragEnd={handleDragEndItem}
                            title={`${item.codigo}${item.placa ? ` · ${item.placa}` : ""}${item.cliente ? ` · ${item.cliente}` : ""} · Arrastra a la zona verde para devolver a sin asignar`}
                            className="flex cursor-grab flex-col gap-0.5 rounded-md border border-rose-200 bg-rose-50/90 px-2 py-1 text-xs text-rose-950 transition-transform active:scale-[0.98] active:cursor-grabbing dark:border-rose-900/90 dark:bg-rose-950/60 dark:text-rose-100"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <GripVertical className="size-3 shrink-0 opacity-45" />
                                {item.modo === "cantidad" ? (
                                  <span className="truncate font-medium">
                                    <strong className="font-mono">
                                      {item.cantidadAsignada}
                                    </strong>{" "}
                                    asignados
                                  </span>
                                ) : (
                                  <span className="truncate font-mono text-[11px]">
                                    {item.imei}
                                  </span>
                                )}
                              </div>
                              <span className="shrink-0 font-mono text-[10px] opacity-65">
                                {item.codigo}
                              </span>
                            </div>

                            {(item.placa || item.cliente) && (
                              <div className="truncate pl-4 text-[10px] text-rose-800/90 dark:text-rose-200/85">
                                {item.placa && (
                                  <strong className="font-mono">
                                    {item.placa}
                                  </strong>
                                )}
                                {item.placa && item.cliente ? " · " : ""}
                                {item.cliente}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </TabsContent>

        {/* ================================================================ */}
        {/* TAB 3: INGRESAR STOCK (ADAPTA ENTRE IMEI/SERIE Y SOLO CANTIDAD)  */}
        {/* ================================================================ */}
        <TabsContent
          value="ingresar"
          className="mt-1 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 shadow-xs"
        >
          {/* Selector superior común + botones de Plantilla / Subir Excel */}
          <div className="flex shrink-0 flex-wrap items-end justify-between gap-3 border-b pb-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] text-muted-foreground">
                  Tipo de equipo
                </Label>
                <Select
                  value={selectedIngresoConfig.nombre}
                  onValueChange={(val) => {
                    if (val) {
                      setIngresoTipo(val)
                      setFeedbackMsg(null)
                      const pickedModo =
                        allTiposLowerMap.get(val.toLowerCase())?.modo ??
                        "serial"
                      if (
                        pickedModo === "cantidad" &&
                        !excelSourceFileName &&
                        !draftRows.some(
                          (r) =>
                            r.imei.trim() !== "" || r.codigoManual.trim() !== ""
                        )
                      ) {
                        setDraftRows([])
                        setDraftPage(1)
                      }
                    }
                  }}
                >
                  <SelectTrigger className="h-8 w-56 text-xs">
                    <SelectValue placeholder="Seleccionar tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {allTiposList.map((t) => (
                        <SelectItem key={t.nombre} value={t.nombre}>
                          {t.nombre}{" "}
                          {t.modo === "cantidad" ? "(Solo cantidad)" : "(IMEI)"}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <Label
                  htmlFor="ingreso-fecha"
                  className="text-[11px] text-muted-foreground"
                >
                  Fecha de ingreso
                </Label>
                <Input
                  id="ingreso-fecha"
                  type="date"
                  value={ingresoFecha}
                  onChange={(e) => setIngresoFecha(e.target.value)}
                  className="h-8 w-36 text-xs"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label className="text-[11px] text-muted-foreground">
                  Estado inicial
                </Label>
                <Select
                  value={ingresoEstado}
                  onValueChange={(val) => {
                    if (val) setIngresoEstado(val as EstadoInventario)
                  }}
                >
                  <SelectTrigger className="h-8 w-44 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="Disponible">
                        Sin asignar (Verde)
                      </SelectItem>
                      <SelectItem value="Asignado">
                        Asignado / Utilizado (Rojo)
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <Label
                  htmlFor="ingreso-codigo-inicio"
                  className="text-[11px] text-muted-foreground"
                >
                  Iniciar código en
                </Label>
                <div className="flex h-8 w-36 items-center rounded-lg border border-input bg-transparent px-2.5 font-mono text-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
                  <span className="select-none font-semibold text-muted-foreground">
                    COD.
                  </span>
                  <input
                    id="ingreso-codigo-inicio"
                    value={codigoInicialInput}
                    onChange={(e) =>
                      setCodigoInicialInput(stripCodigoPrefix(e.target.value))
                    }
                    placeholder={stripCodigoPrefix(
                      defaultNextCodigoPlaceholder
                    )}
                    title="Escribe solo el número con el que deseas iniciar (ej. 150 -> COD.00150). Déjalo vacío para seguir el correlativo."
                    className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground/60"
                  />
                </div>
              </div>

              {selectedIngresoConfig.modo === "serial" && (
                <form
                  onSubmit={handleGenerateSerialRows}
                  className="flex flex-wrap items-end gap-2"
                >
                  <div className="flex flex-col gap-1">
                    <Label
                      htmlFor="ingreso-unidades"
                      className="text-[11px] text-muted-foreground"
                    >
                      Espacios
                    </Label>
                    <Input
                      id="ingreso-unidades"
                      type="number"
                      min={1}
                      max={2000}
                      value={unidadesSerialInput}
                      onChange={(e) => setUnidadesSerialInput(e.target.value)}
                      className="h-8 w-20 text-xs"
                    />
                  </div>
                  <Button type="submit" variant="secondary" size="sm">
                    Generar espacios
                  </Button>
                  {draftRows.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAppendSerialBlock}
                      title="Suma este bloque de filas debajo de la tabla temporal"
                    >
                      <Layers className="size-3.5" />
                      Sumar bloque
                    </Button>
                  )}
                </form>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.tsv,.txt"
                onChange={handleExcelUpload}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadInventarioExcelTemplate(
                    allTiposList.map((t) => t.nombre)
                  )
                }
              >
                <Download className="size-3.5" />
                Plantilla Excel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-3.5" />
                Subir Excel
              </Button>
            </div>
          </div>

          {excelSourceFileName && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex flex-wrap items-center gap-2">
                <FileSpreadsheet className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Vista previa de Excel:{" "}
                  <strong className="font-semibold">
                    {excelSourceFileName}
                  </strong>{" "}
                  ({draftRows.length} fila{draftRows.length === 1 ? "" : "s"} en
                  espera — aún no guardadas en inventario)
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelExcelUpload}
                className="h-7 border-amber-400 bg-background text-xs text-amber-950 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-950"
              >
                <X className="size-3.5" />
                Cancelar carga Excel
              </Button>
            </div>
          )}

          {feedbackMsg && !excelSourceFileName && (
            <div
              className={`flex shrink-0 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                feedbackMsg.type === "error"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {feedbackMsg.type === "error" ? (
                  <AlertCircle className="size-3.5 shrink-0" />
                ) : (
                  <Check className="size-3.5 shrink-0" />
                )}
                <span>{feedbackMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackMsg(null)}
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {feedbackMsg?.type === "error" && excelSourceFileName && (
            <div className="flex shrink-0 items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <div className="flex items-center gap-2">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{feedbackMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackMsg(null)}
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {/* MODO A: INGRESO DIRECTO POR CANTIDAD (ej. CABLES, VARILLAS...) CUANDO NO HAY LOTE/EXCEL EN ESPERA */}
          {selectedIngresoConfig.modo === "cantidad" &&
          !excelSourceFileName &&
          draftRows.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-4">
              <form
                onSubmit={handleSaveCantidadDirecta}
                className="flex w-full max-w-md flex-col gap-4 rounded-xl border bg-muted/20 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge variant="secondary" className="mb-1.5">
                      Control solo por cantidad
                    </Badge>
                    <h3 className="text-base font-semibold">
                      {selectedIngresoConfig.nombre}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Este tipo no requiere IMEI ni numeración individual.
                    </p>
                  </div>
                  <Hash className="size-5 text-muted-foreground" />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg border bg-background p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">
                      Sin asignar actual:
                    </span>
                    <p className="mt-0.5 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                      {statsByTipo.get(selectedIngresoConfig.nombre)
                        ?.disponible ?? 0}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Asignados ({currentMonthLabel}):
                    </span>
                    <p className="mt-0.5 font-mono text-base font-bold text-rose-700 dark:text-rose-400">
                      {statsByTipo.get(selectedIngresoConfig.nombre)
                        ?.asignadoMes ?? 0}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="qty-directa" className="text-xs">
                    Cantidad de unidades a sumar
                  </Label>
                  <Input
                    id="qty-directa"
                    type="number"
                    min={1}
                    max={100000}
                    value={cantidadDirectaInput}
                    onChange={(e) => setCantidadDirectaInput(e.target.value)}
                    required
                    className="h-9 font-mono text-sm"
                  />
                </div>

                <Button type="submit" disabled={savingStock}>
                  {savingStock ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  Sumar unidades a {selectedIngresoConfig.nombre}
                </Button>
              </form>
            </div>
          ) : draftRows.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
              <FileSpreadsheet className="size-8 text-muted-foreground/40" />
              <p className="text-sm font-medium">Tabla temporal vacía</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Indica cuántos espacios necesitas y presiona{" "}
                <strong>Generar espacios</strong>, o carga un archivo con{" "}
                <strong>Subir Excel</strong>.
              </p>
            </div>
          ) : (
            /* MODO B: TABLA TEMPORAL PAGINADA (SOPORTA LOTES GRANDES CON IMEI Y CANTIDAD) */
            <>
              <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="w-12 text-center text-xs">
                        #
                      </TableHead>
                      <TableHead className="w-40 text-xs">
                        Código (Auto o manual)
                      </TableHead>
                      <TableHead className="w-52 text-xs">
                        Tipo de Equipo
                      </TableHead>
                      <TableHead className="min-w-48 text-xs">
                        IMEI / Serie o Cantidad
                      </TableHead>
                      <TableHead className="w-40 text-xs">Estado</TableHead>
                      <TableHead className="w-36 text-xs">Fecha</TableHead>
                      <TableHead className="w-12 text-right text-xs" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedDraftRows.map((row, idx) => {
                      const globalIdx =
                        (activeDraftPage - 1) * draftPageSize + idx
                      const rowModo = getDraftRowModo(row.tipoEquipo)
                      const cleanImei = row.imei.trim().toLowerCase()
                      const isRepeatedInDraft =
                        rowModo === "serial" &&
                        Boolean(cleanImei) &&
                        (draftImeiCounts.get(cleanImei) ?? 0) > 1
                      const alreadyInInventory =
                        rowModo === "serial" &&
                        Boolean(cleanImei) &&
                        existingImeisSet.has(cleanImei)
                      const previewCode = draftPreviewCodes.get(row.rowId)
                      const mergesExistingPool = Boolean(
                        previewCode?.mergesExistingPool
                      )

                      return (
                        <TableRow
                          key={row.rowId}
                          className="hover:bg-muted/20"
                        >
                          <TableCell className="py-1.5 text-center font-mono text-xs text-muted-foreground">
                            {globalIdx + 1}
                          </TableCell>
                          <TableCell className="py-1.5">
                            {mergesExistingPool ? (
                              <div
                                title="Se sumará automáticamente al stock disponible existente de este tipo."
                                className="flex h-8 items-center justify-between rounded-lg border border-dashed border-input bg-muted/30 px-2.5 font-mono text-xs text-muted-foreground"
                              >
                                <span>{previewCode?.code}</span>
                                <span className="text-[10px] font-sans">
                                  +Stock
                                </span>
                              </div>
                            ) : (
                              <div className="flex h-8 items-center rounded-lg border border-input bg-transparent px-2.5 font-mono text-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
                                <span className="select-none font-semibold text-muted-foreground">
                                  COD.
                                </span>
                                <input
                                  value={row.codigoManual}
                                  onChange={(e) =>
                                    updateDraftCell(
                                      row.rowId,
                                      "codigoManual",
                                      stripCodigoPrefix(e.target.value)
                                    )
                                  }
                                  onBlur={() => {
                                    if (row.codigoManual.trim()) {
                                      updateDraftCell(
                                        row.rowId,
                                        "codigoManual",
                                        stripCodigoPrefix(
                                          ensureCodigoWithPrefix(
                                            row.codigoManual
                                          )
                                        )
                                      )
                                    }
                                  }}
                                  onKeyDown={handleDraftKeyDown}
                                  placeholder={stripCodigoPrefix(
                                    previewCode?.code ?? "COD.00001"
                                  )}
                                  title="El prefijo COD. es fijo. Escribe solo el número (ej. 12 -> COD.00012) o déjalo vacío para el correlativo."
                                  className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground/60"
                                />
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="py-1.5">
                            <select
                              value={row.tipoEquipo}
                              onChange={(e) =>
                                updateDraftCell(
                                  row.rowId,
                                  "tipoEquipo",
                                  e.target.value
                                )
                              }
                              aria-label="Tipo de equipo"
                              className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                            >
                              {!row.tipoEquipo && (
                                <option value="">Seleccionar...</option>
                              )}
                              {allTiposList.map((t) => (
                                <option key={t.nombre} value={t.nombre}>
                                  {t.nombre}
                                  {t.modo === "cantidad" ? " (Cant.)" : ""}
                                </option>
                              ))}
                            </select>
                          </TableCell>
                          <TableCell className="py-1.5">
                            {rowModo === "cantidad" ? (
                              <div className="flex items-center gap-1.5">
                                <Input
                                  type="number"
                                  min={1}
                                  value={row.imei}
                                  onChange={(e) =>
                                    updateDraftCell(
                                      row.rowId,
                                      "imei",
                                      e.target.value
                                    )
                                  }
                                  onKeyDown={handleDraftKeyDown}
                                  placeholder="Cantidad (ej. 50)"
                                  className="h-8 font-mono text-xs"
                                />
                                <Badge
                                  variant="secondary"
                                  className="shrink-0 px-1.5 py-0 text-[10px]"
                                >
                                  CANT.
                                </Badge>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-0.5">
                                <Input
                                  value={row.imei}
                                  onChange={(e) =>
                                    updateDraftCell(
                                      row.rowId,
                                      "imei",
                                      e.target.value
                                    )
                                  }
                                  onKeyDown={handleDraftKeyDown}
                                  placeholder="Ej. 353691844776723"
                                  aria-invalid={
                                    isRepeatedInDraft || alreadyInInventory
                                  }
                                  className="h-8 font-mono text-xs"
                                />
                                {(isRepeatedInDraft || alreadyInInventory) && (
                                  <span className="text-[10px] text-amber-600 dark:text-amber-400">
                                    {isRepeatedInDraft
                                      ? "IMEI repetido en esta tabla"
                                      : "Este IMEI ya figura en inventario"}
                                  </span>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="py-1.5">
                            <select
                              value={row.estado}
                              onChange={(e) =>
                                updateDraftCell(
                                  row.rowId,
                                  "estado",
                                  e.target.value as EstadoInventario
                                )
                              }
                              aria-label="Estado inicial"
                              className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                            >
                              <option value="Disponible">Sin asignar</option>
                              <option value="Asignado">Asignado</option>
                            </select>
                          </TableCell>
                          <TableCell className="py-1.5">
                            <Input
                              type="date"
                              value={row.fechaIngreso}
                              onChange={(e) =>
                                updateDraftCell(
                                  row.rowId,
                                  "fechaIngreso",
                                  e.target.value
                                )
                              }
                              onKeyDown={handleDraftKeyDown}
                              className="h-8 text-xs"
                            />
                          </TableCell>
                          <TableCell className="py-1.5 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() =>
                                setDraftRows((prev) =>
                                  prev.filter((r) => r.rowId !== row.rowId)
                                )
                              }
                              title="Quitar fila"
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <X className="size-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {draftRows.length > 25 && (
                <TablePagination
                  currentPage={activeDraftPage}
                  totalItems={draftRows.length}
                  pageSize={draftPageSize}
                  onPageChange={setDraftPage}
                  onPageSizeChange={(size) => {
                    setDraftPageSize(size)
                    setDraftPage(1)
                  }}
                  pageSizeOptions={[25, 50, 100]}
                />
              )}

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDraftRows((prev) => [
                        ...prev,
                        ...createBlankDraftRows(
                          1,
                          selectedIngresoConfig.nombre,
                          ingresoFecha || todayIso,
                          ingresoEstado
                        ),
                      ])
                    }
                  >
                    <Plus className="size-3.5" />
                    Agregar fila
                  </Button>
                  {!excelSourceFileName && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDraftRows([])
                        setDraftPage(1)
                        setFeedbackMsg(null)
                      }}
                      className="text-muted-foreground"
                    >
                      Limpiar tabla
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    <strong className="text-foreground">
                      {validDraftRows.length}
                    </strong>{" "}
                    de {draftRows.length} fila(s) listas
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={validDraftRows.length === 0 || savingStock}
                    onClick={handleSaveSerialBatch}
                  >
                    {savingStock ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    Guardar lote ({validDraftRows.length})
                  </Button>
                </div>
              </div>
            </>
          )}
        </TabsContent>

        {/* ================================================================ */}
        {/* TAB 4: GENERADOR DE TIPOS (CON IMEI/SERIE vs SOLO CANTIDAD)      */}
        {/* ================================================================ */}
        <TabsContent
          value="tipos"
          className="mt-1 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 shadow-xs"
        >
          <form
            onSubmit={handleCreateTipos}
            className="flex shrink-0 flex-wrap items-end justify-between gap-3 border-b pb-3"
          >
            <div className="flex flex-1 flex-wrap items-end gap-2">
              <div className="flex min-w-60 flex-1 flex-col gap-1">
                <Label
                  htmlFor="gen-tipo-nombre"
                  className="text-[11px] text-muted-foreground"
                >
                  Nombre del tipo (puedes escribir varios separados por coma)
                </Label>
                <Input
                  id="gen-tipo-nombre"
                  value={nuevoTipoNombre}
                  onChange={(e) => setNuevoTipoNombre(e.target.value)}
                  placeholder="Ej. CABLES, VARILLAS, CONECTORES o FTC134"
                  className="h-8 text-xs"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label className="text-[11px] text-muted-foreground">
                  Modo de control
                </Label>
                <Select
                  value={nuevoTipoModo}
                  onValueChange={(val) => {
                    if (val) setNuevoTipoModo(val as ModoControlTipo)
                  }}
                >
                  <SelectTrigger className="h-8 w-52 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="serial">
                        Con IMEI / Serie individual
                      </SelectItem>
                      <SelectItem value="cantidad">
                        Solo Cantidad (sin numeración)
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={!nuevoTipoNombre.trim()}
              >
                <Plus className="size-3.5" />
                Crear tipo
              </Button>
            </div>

            <div className="relative w-56">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={tiposSearch}
                onChange={(e) => setTiposSearch(e.target.value)}
                placeholder="Buscar tipo..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          </form>

          <div className="min-h-0 flex-1 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-12 text-xs">N°</TableHead>
                  <TableHead className="text-xs">Tipo de Equipo</TableHead>
                  <TableHead className="w-52 text-xs">
                    Modo de Control
                  </TableHead>
                  <TableHead className="w-36 text-xs">
                    Sin asignar (Verde)
                  </TableHead>
                  <TableHead className="w-36 text-xs">
                    Asignados (Mes)
                  </TableHead>
                  <TableHead className="w-28 text-xs">Histórico</TableHead>
                  <TableHead className="w-24 text-right text-xs">
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTiposCatalog.map((cfg, idx) => {
                  const st = statsByTipo.get(cfg.nombre) ?? {
                    disponible: 0,
                    asignadoMes: 0,
                    historico: 0,
                    records: 0,
                  }
                  const isRenaming = renamingTipo === cfg.nombre
                  const canSwitchModo = st.records === 0

                  return (
                    <TableRow key={cfg.nombre} className="text-xs">
                      <TableCell className="py-2 font-mono text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="py-2 font-medium">
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={renamingValue}
                              onChange={(e) =>
                                setRenamingValue(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault()
                                  confirmRenameTipo(cfg.nombre)
                                }
                                if (e.key === "Escape") {
                                  setRenamingTipo(null)
                                }
                              }}
                              autoFocus
                              className="h-7 max-w-56 text-xs"
                            />
                            <Button
                              type="button"
                              size="xs"
                              onClick={() => confirmRenameTipo(cfg.nombre)}
                            >
                              Guardar
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              onClick={() => setRenamingTipo(null)}
                            >
                              Cancelar
                            </Button>
                          </div>
                        ) : (
                          cfg.nombre
                        )}
                      </TableCell>
                      <TableCell className="py-2">
                        {canSwitchModo ? (
                          <Select
                            value={cfg.modo}
                            onValueChange={(val) => {
                              if (val) {
                                handleToggleTipoModo(
                                  cfg.nombre,
                                  val as ModoControlTipo
                                )
                              }
                            }}
                          >
                            <SelectTrigger className="h-7 w-44 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                <SelectItem value="serial">
                                  Con IMEI / Serie
                                </SelectItem>
                                <SelectItem value="cantidad">
                                  Solo Cantidad
                                </SelectItem>
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge variant="outline" className="font-normal">
                            {cfg.modo === "cantidad"
                              ? "Solo Cantidad"
                              : "Con IMEI / Serie"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="py-2 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {st.disponible}
                      </TableCell>
                      <TableCell className="py-2 font-mono font-semibold text-rose-700 dark:text-rose-400">
                        {st.asignadoMes}
                      </TableCell>
                      <TableCell className="py-2 font-mono text-muted-foreground">
                        {st.historico}
                      </TableCell>
                      <TableCell className="py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => {
                              setRenamingTipo(cfg.nombre)
                              setRenamingValue(cfg.nombre)
                            }}
                            title="Renombrar"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleDeleteTipo(cfg.nombre)}
                            title="Quitar tipo"
                            className="text-muted-foreground hover:text-destructive"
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
        </TabsContent>
      </Tabs>

      {/* ================================================================== */}
      {/* MODAL AL JALAR EN EL POOL: PIDE PLACA Y CLIENTE (Y CANTIDAD SI APLICA) */}
      {/* ================================================================== */}
      <BaseDialog
        open={poolAssignModal.open}
        onOpenChange={(open) =>
          setPoolAssignModal((prev) => ({ ...prev, open }))
        }
        title={
          poolAssignModal.haciaEstado === "Asignado"
            ? `Asignar ${poolAssignModal.item?.tipoEquipo ?? "equipo"}`
            : `Devolver a disponible: ${poolAssignModal.item?.tipoEquipo ?? ""}`
        }
        description={
          poolAssignModal.haciaEstado === "Asignado"
            ? poolAssignModal.item?.modo === "serial"
              ? `Equipo ${poolAssignModal.item.codigo} · IMEI ${poolAssignModal.item.imei}. Indica la placa y el cliente de destino.`
              : `Indica cuántas unidades asignar (máx. ${poolAssignModal.max}), la placa y el cliente de destino.`
            : `Indica cuántas unidades devolver a disponibilidad (máx. ${poolAssignModal.max}).`
        }
        submitLabel={
          poolAssignModal.haciaEstado === "Asignado"
            ? "Confirmar asignación"
            : "Devolver a disponible"
        }
        onSubmit={handleConfirmPoolModal}
      >
        <div className="grid gap-3">
          {poolAssignModal.item?.modo === "cantidad" && (
            <div className="grid gap-1.5">
              <Label htmlFor="pool-move-qty" className="text-xs">
                Unidades {poolAssignModal.haciaEstado === "Asignado" ? "a asignar" : "a devolver"}
              </Label>
              <Input
                id="pool-move-qty"
                type="number"
                min={1}
                max={poolAssignModal.max}
                value={poolMoveQty}
                onChange={(e) => setPoolMoveQty(e.target.value)}
                required
                autoFocus={poolAssignModal.haciaEstado !== "Asignado"}
                className="font-mono text-xs"
              />
            </div>
          )}

          {poolAssignModal.haciaEstado === "Asignado" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="pool-assign-placa" className="text-xs">
                  Placa
                </Label>
                <Input
                  id="pool-assign-placa"
                  value={poolAssignPlaca}
                  onChange={(e) => setPoolAssignPlaca(e.target.value)}
                  placeholder="Ej. B0L-765"
                  required
                  autoFocus
                  className="font-mono text-xs uppercase"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="pool-assign-cliente" className="text-xs">
                  Cliente
                </Label>
                <Input
                  id="pool-assign-cliente"
                  value={poolAssignCliente}
                  onChange={(e) => setPoolAssignCliente(e.target.value)}
                  placeholder="Nombre del cliente"
                  required
                  className="text-xs"
                />
              </div>
            </div>
          )}
        </div>
      </BaseDialog>

      {/* ================================================================== */}
      {/* MODAL: EDITAR REGISTRO INDIVIDUAL                                  */}
      {/* ================================================================== */}
      <BaseDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        title="Editar registro"
        description="Actualiza los datos o el estado de disponibilidad."
        submitLabel="Guardar cambios"
        onSubmit={handleSaveEdit}
      >
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-xs">Tipo de Equipo</Label>
              <Select
                value={editForm.tipoEquipo}
                onValueChange={(val) => {
                  if (val) setEditForm({ ...editForm, tipoEquipo: val })
                }}
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {allTiposList
                      .filter((t) => t.modo === editForm.modo)
                      .map((t) => (
                        <SelectItem key={t.nombre} value={t.nombre}>
                          {t.nombre}
                        </SelectItem>
                      ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-codigo" className="text-xs">
                Código
              </Label>
              <div className="flex h-8 items-center rounded-lg border border-input bg-transparent px-2.5 font-mono text-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
                <span className="select-none font-semibold text-muted-foreground">
                  COD.
                </span>
                <input
                  id="edit-codigo"
                  value={editForm.codigo}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      codigo: stripCodigoPrefix(e.target.value),
                    })
                  }
                  onBlur={() => {
                    if (editForm.codigo.trim()) {
                      setEditForm((prev) => ({
                        ...prev,
                        codigo: stripCodigoPrefix(
                          ensureCodigoWithPrefix(prev.codigo)
                        ),
                      }))
                    }
                  }}
                  placeholder="00001"
                  className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground/60"
                />
              </div>
            </div>
          </div>

          {editForm.modo === "cantidad" ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-disp" className="text-xs">
                  Sin asignar (Verde)
                </Label>
                <Input
                  id="edit-disp"
                  type="number"
                  min={0}
                  value={editForm.cantidadDisponible}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      cantidadDisponible: e.target.value,
                    })
                  }
                  className="font-mono text-xs"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-asig" className="text-xs">
                  Asignados (Rojo)
                </Label>
                <Input
                  id="edit-asig"
                  type="number"
                  min={0}
                  value={editForm.cantidadAsignada}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      cantidadAsignada: e.target.value,
                    })
                  }
                  className="font-mono text-xs"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-imei" className="text-xs">
                  IMEI / Serie
                </Label>
                <Input
                  id="edit-imei"
                  value={editForm.imei}
                  onChange={(e) =>
                    setEditForm({ ...editForm, imei: e.target.value })
                  }
                  required
                  className="font-mono text-xs"
                />
              </div>

              <div className="grid gap-1.5">
                <Label className="text-xs">Estado</Label>
                <Select
                  value={editForm.estado}
                  onValueChange={(val) => {
                    if (val)
                      setEditForm({
                        ...editForm,
                        estado: val as EstadoInventario,
                      })
                  }}
                >
                  <SelectTrigger className="w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="Disponible">
                        Sin asignar (Verde)
                      </SelectItem>
                      <SelectItem value="Asignado">
                        Asignado (Rojo)
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {(editForm.modo === "cantidad"
            ? Number.parseInt(editForm.cantidadAsignada, 10) > 0
            : editForm.estado === "Asignado") && (
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-placa" className="text-xs">
                  Placa asignada
                </Label>
                <Input
                  id="edit-placa"
                  value={editForm.placa}
                  onChange={(e) =>
                    setEditForm({ ...editForm, placa: e.target.value })
                  }
                  placeholder="Ej. B0L-765"
                  className="font-mono text-xs uppercase"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="edit-cliente" className="text-xs">
                  Cliente asignado
                </Label>
                <Input
                  id="edit-cliente"
                  value={editForm.cliente}
                  onChange={(e) =>
                    setEditForm({ ...editForm, cliente: e.target.value })
                  }
                  placeholder="Nombre del cliente"
                  className="text-xs"
                />
              </div>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="edit-fecha" className="text-xs">
              Fecha de Ingreso
            </Label>
            <Input
              id="edit-fecha"
              type="date"
              value={editForm.fechaIngreso}
              onChange={(e) =>
                setEditForm({ ...editForm, fechaIngreso: e.target.value })
              }
              required
              className="text-xs"
            />
          </div>
        </div>
      </BaseDialog>

      {/* ================================================================== */}
      {/* MODAL: CONFIRMAR ELIMINACIÓN                                       */}
      {/* ================================================================== */}
      <BaseDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Eliminar registro"
        description={
          deletingItem
            ? `¿Deseas quitar del inventario "${deletingItem.tipoEquipo}" (${deletingItem.codigo})?`
            : "¿Deseas eliminar este registro?"
        }
        submitLabel="Eliminar"
        submitVariant="destructive"
        onSubmit={handleConfirmDelete}
      />
    </div>
  )
}

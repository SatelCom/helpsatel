// ============================================================================
// ADAPTADORES DE BAJO NIVEL (Implementaciones concretas para Supabase PostgREST + Realtime)
// Implementan las interfaces de contracts.ts con consultas proyectadas e indexadas.
// ============================================================================

import type { DriveItem } from "@/lib/google-drive"
import {
  getTableWriteVersion,
  isSupabaseConfigured,
  isTableWriteBusy,
  supabaseDelete,
  supabaseInsert,
  supabaseInsertMany,
  supabaseSelect,
  supabaseSubscribeTable,
  supabaseUpdate,
  supabaseUpsert,
} from "@/lib/supabase"
import type {
  AreaMonitoreo,
  EstadoInventario,
  EstadoPassword,
  EstadoTarea,
  IAreaPriorizadaRepository,
  IInventarioRepository,
  IMensajeConfigRepository,
  IPersonalUsuarioRepository,
  IRecursoRepository,
  ITareaRepository,
  ITeltonikaConfigRepository,
  InventarioEquipo,
  MensajeConfig,
  ModalidadTarea,
  ModoControlTipo,
  NuevoCantidadBatchInput,
  NuevoEquipoSerialInput,
  PersonalUsuario,
  RolUsuario,
  TareaItem,
  TeltonikaCredenciales,
  TeltonikaSavedData,
  TeltonikaSavedPreset,
  TipoCampo,
  TipoEquipoConfig,
} from "./contracts"

// ----------------------------------------------------------------------------
// 1. Repositorio de Áreas Priorizadas
// ----------------------------------------------------------------------------
type AreaRow = {
  id: string
  nombre: string
  cuenta: string
  password: string | null
  fecha_vigencia?: string | null
  visible?: boolean | null
  prioritaria: boolean
  manana: boolean
  tarde: boolean
  noche: boolean
  manana_repite?: boolean | null
  tarde_repite?: boolean | null
  noche_repite?: boolean | null
  continua_mes_ant: boolean
  estado_password: EstadoPassword
  enviado_mensaje: boolean
  llamado: boolean
  contesto?: boolean | null
  completado?: boolean | null
  observaciones: string | null
}

type AreaExtraMeta = {
  visible?: boolean
  fechaVigencia?: string
}
type AreaExtraMetaMap = Record<string, AreaExtraMeta>
const VISIBILIDAD_STORAGE_KEY = "satelcom_areas_visibilidad_v1"
const VISIBILIDAD_CONFIG_ID = "areas_priorizadas_visibilidad"

function normalizeAreaExtraMetaMap(rawObj: unknown): AreaExtraMetaMap {
  if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) {
    return {}
  }
  const out: AreaExtraMetaMap = {}
  for (const [key, val] of Object.entries(rawObj as Record<string, unknown>)) {
    if (typeof val === "boolean") {
      out[key] = { visible: val }
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      const entry = val as Record<string, unknown>
      const meta: AreaExtraMeta = {}
      if (typeof entry.visible === "boolean") meta.visible = entry.visible
      if (typeof entry.fechaVigencia === "string") {
        meta.fechaVigencia = entry.fechaVigencia
      }
      if (meta.visible !== undefined || meta.fechaVigencia !== undefined) {
        out[key] = meta
      }
    }
  }
  return out
}

function getLocalExtraMetaMap(): AreaExtraMetaMap {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(VISIBILIDAD_STORAGE_KEY)
    if (!raw) return {}
    return normalizeAreaExtraMetaMap(JSON.parse(raw) as unknown)
  } catch {
    return {}
  }
}

function setLocalExtraMetaMap(map: AreaExtraMetaMap): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(VISIBILIDAD_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage errors
  }
}

type TurnoRepiteCache = Record<
  string,
  {
    mananaRepite?: boolean
    tardeRepite?: boolean
    nocheRepite?: boolean
    contesto?: boolean
    completado?: boolean
  }
>

const REPITE_STORAGE_KEY = "satelcom_turnos_repite_v1"

function getLocalRepiteMap(): TurnoRepiteCache {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(REPITE_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as TurnoRepiteCache) : {}
  } catch {
    return {}
  }
}

function updateLocalRepiteMap(
  id: string,
  partial: Partial<AreaMonitoreo>
): void {
  if (typeof window === "undefined") return
  if (
    partial.mananaRepite === undefined &&
    partial.tardeRepite === undefined &&
    partial.nocheRepite === undefined &&
    partial.contesto === undefined &&
    partial.completado === undefined
  ) {
    return
  }
  try {
    const map = getLocalRepiteMap()
    const current = map[id] ?? {}
    if (partial.mananaRepite !== undefined)
      current.mananaRepite = partial.mananaRepite
    if (partial.tardeRepite !== undefined)
      current.tardeRepite = partial.tardeRepite
    if (partial.nocheRepite !== undefined)
      current.nocheRepite = partial.nocheRepite
    if (partial.contesto !== undefined) current.contesto = partial.contesto
    if (partial.completado !== undefined)
      current.completado = partial.completado
    map[id] = current
    window.localStorage.setItem(REPITE_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage errors
  }
}

function clearLocalRepiteMap(): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(REPITE_STORAGE_KEY)
  } catch {
    // ignore
  }
}

function mapAreaToDb(
  partial: Partial<AreaMonitoreo>,
  options: {
    includeRepiteColumns?: boolean
    includeVisibleColumn?: boolean
    includeFechaVigenciaColumn?: boolean
  } = {}
): Record<string, unknown> {
  const {
    includeRepiteColumns = true,
    includeVisibleColumn = true,
    includeFechaVigenciaColumn = true,
  } = options
  const payload: Record<string, unknown> = {}
  if (partial.nombre !== undefined) payload.nombre = partial.nombre
  if (partial.cuenta !== undefined) payload.cuenta = partial.cuenta
  if (partial.password !== undefined)
    payload.password = partial.password || null
  if (includeFechaVigenciaColumn && partial.fechaVigencia !== undefined) {
    payload.fecha_vigencia = partial.fechaVigencia.trim() || null
  }
  if (includeVisibleColumn && partial.visible !== undefined) {
    payload.visible = partial.visible
  }
  if (partial.prioritaria !== undefined)
    payload.prioritaria = partial.prioritaria
  if (partial.manana !== undefined) payload.manana = partial.manana
  if (partial.tarde !== undefined) payload.tarde = partial.tarde
  if (partial.noche !== undefined) payload.noche = partial.noche
  if (includeRepiteColumns) {
    if (partial.mananaRepite !== undefined)
      payload.manana_repite = partial.mananaRepite
    if (partial.tardeRepite !== undefined)
      payload.tarde_repite = partial.tardeRepite
    if (partial.nocheRepite !== undefined)
      payload.noche_repite = partial.nocheRepite
    if (partial.contesto !== undefined) payload.contesto = partial.contesto
    if (partial.completado !== undefined)
      payload.completado = partial.completado
  }
  if (partial.continuaMesAnt !== undefined)
    payload.continua_mes_ant = partial.continuaMesAnt
  if (partial.estadoPassword !== undefined)
    payload.estado_password = partial.estadoPassword
  if (partial.enviadoMensaje !== undefined)
    payload.enviado_mensaje = partial.enviadoMensaje
  if (partial.llamado !== undefined) payload.llamado = partial.llamado
  if (partial.observaciones !== undefined)
    payload.observaciones = partial.observaciones
  return payload
}

class SupabaseAreaPriorizadaRepository implements IAreaPriorizadaRepository {
  private supportsVisibleColumn: boolean | null = null
  private supportsFechaVigenciaColumn: boolean | null = null

  isConfigured(): boolean {
    return isSupabaseConfigured()
  }

  private async fetchFallbackExtraMetaMap(): Promise<AreaExtraMetaMap> {
    const localMap = getLocalExtraMetaMap()
    if (!this.isConfigured()) return localMap
    const rows = await supabaseSelect<{ id: string; mensaje: string }>(
      "configuracion_mensajes",
      `select=id,mensaje&id=eq.${VISIBILIDAD_CONFIG_ID}&limit=1`
    )
    const raw = rows?.[0]?.mensaje
    if (!raw) return localMap
    try {
      const remoteMap = normalizeAreaExtraMetaMap(JSON.parse(raw) as unknown)
      const merged: AreaExtraMetaMap = { ...localMap }
      for (const [k, v] of Object.entries(remoteMap)) {
        merged[k] = { ...merged[k], ...v }
      }
      setLocalExtraMetaMap(merged)
      return merged
    } catch {
      return localMap
    }
  }

  private async persistFallbackExtraMeta(
    id: string,
    patch: AreaExtraMeta | null
  ): Promise<void> {
    const current = await this.fetchFallbackExtraMetaMap()
    const next: AreaExtraMetaMap = { ...current }
    if (patch === null) {
      delete next[id]
    } else {
      const merged: AreaExtraMeta = {
        ...next[id],
        ...patch,
      }
      const isDefaultVisible =
        merged.visible === undefined || merged.visible === true
      const isEmptyFecha = !merged.fechaVigencia?.trim()
      if (isDefaultVisible && isEmptyFecha) {
        delete next[id]
      } else {
        next[id] = {
          ...(isDefaultVisible ? {} : { visible: false }),
          ...(isEmptyFecha
            ? {}
            : { fechaVigencia: merged.fechaVigencia?.trim() }),
        }
      }
    }
    setLocalExtraMetaMap(next)
    if (!this.isConfigured()) return
    await supabaseUpsert("configuracion_mensajes", {
      id: VISIBILIDAD_CONFIG_ID,
      titulo: "Metadatos de Áreas Priorizadas",
      mensaje: JSON.stringify(next),
      mes_seleccionado: "ACTIVO",
      descripcion:
        "Respaldo de visibilidad y fecha de vigencia referencial de municipalidades",
    })
  }

  async getAll(): Promise<AreaMonitoreo[] | null> {
    if (!this.isConfigured()) return null
    const rows = await supabaseSelect<AreaRow>(
      "areas_priorizadas",
      "select=*&order=nombre.asc"
    )
    if (!rows) return null
    const hasNativeVisible = rows.length > 0 && "visible" in rows[0]
    const hasNativeFechaVigencia =
      rows.length > 0 && "fecha_vigencia" in rows[0]
    if (rows.length > 0) {
      this.supportsVisibleColumn = hasNativeVisible
      this.supportsFechaVigenciaColumn = hasNativeFechaVigencia
    }
    const fallbackMetaMap =
      hasNativeVisible && hasNativeFechaVigencia
        ? {}
        : await this.fetchFallbackExtraMetaMap()
    const localRepite = getLocalRepiteMap()
    return rows.map((r) => {
      const cached = localRepite[r.id]
      const extra = fallbackMetaMap[r.id]
      const manana = Boolean(r.manana)
      const tarde = Boolean(r.tarde)
      const noche = Boolean(r.noche)
      const resolvedVisible = hasNativeVisible
        ? r.visible !== false
        : extra?.visible !== false
      const resolvedFechaVigencia = hasNativeFechaVigencia
        ? (r.fecha_vigencia ?? "")
        : (extra?.fechaVigencia ?? "")
      return {
        id: r.id,
        nombre: r.nombre,
        cuenta: r.cuenta,
        password: r.password ?? "",
        fechaVigencia: resolvedFechaVigencia,
        visible: resolvedVisible,
        prioritaria: Boolean(r.prioritaria),
        manana,
        tarde,
        noche,
        mananaRepite: manana
          ? Boolean(r.manana_repite ?? cached?.mananaRepite)
          : false,
        tardeRepite: tarde
          ? Boolean(r.tarde_repite ?? cached?.tardeRepite)
          : false,
        nocheRepite: noche
          ? Boolean(r.noche_repite ?? cached?.nocheRepite)
          : false,
        continuaMesAnt: Boolean(r.continua_mes_ant),
        estadoPassword: r.estado_password || "Vigente",
        enviadoMensaje: Boolean(r.enviado_mensaje),
        llamado: Boolean(r.llamado),
        contesto: Boolean(r.contesto ?? cached?.contesto),
        completado: Boolean(r.completado ?? cached?.completado),
        observaciones: r.observaciones ?? "",
      }
    })
  }

  async create(
    area: Omit<AreaMonitoreo, "id">
  ): Promise<{ id: string } | null> {
    if (!this.isConfigured()) return null
    const tryVisible = this.supportsVisibleColumn !== false
    const tryFecha = this.supportsFechaVigenciaColumn !== false

    if (tryVisible || tryFecha) {
      const res = await supabaseInsert<{ id: string }>(
        "areas_priorizadas",
        mapAreaToDb(area, {
          includeRepiteColumns: true,
          includeVisibleColumn: tryVisible,
          includeFechaVigenciaColumn: tryFecha,
        })
      )
      if (res) {
        updateLocalRepiteMap(res.id, area)
        const fallbackPatch: AreaExtraMeta = {}
        if (!tryVisible && area.visible === false) fallbackPatch.visible = false
        if (!tryFecha && area.fechaVigencia?.trim()) {
          fallbackPatch.fechaVigencia = area.fechaVigencia.trim()
        }
        if (Object.keys(fallbackPatch).length > 0) {
          await this.persistFallbackExtraMeta(res.id, fallbackPatch)
        }
        return res
      }
    }

    const resWithoutOptional = await supabaseInsert<{ id: string }>(
      "areas_priorizadas",
      mapAreaToDb(area, {
        includeRepiteColumns: true,
        includeVisibleColumn: false,
        includeFechaVigenciaColumn: false,
      })
    )
    if (resWithoutOptional) {
      updateLocalRepiteMap(resWithoutOptional.id, area)
      if (area.visible === false || area.fechaVigencia?.trim()) {
        await this.persistFallbackExtraMeta(resWithoutOptional.id, {
          visible: area.visible,
          fechaVigencia: area.fechaVigencia,
        })
      }
      return resWithoutOptional
    }

    const fallback = await supabaseInsert<{ id: string }>(
      "areas_priorizadas",
      mapAreaToDb(area, {
        includeRepiteColumns: false,
        includeVisibleColumn: false,
        includeFechaVigenciaColumn: false,
      })
    )
    if (fallback) {
      updateLocalRepiteMap(fallback.id, area)
      if (area.visible === false || area.fechaVigencia?.trim()) {
        await this.persistFallbackExtraMeta(fallback.id, {
          visible: area.visible,
          fechaVigencia: area.fechaVigencia,
        })
      }
    }
    return fallback
  }

  async update(id: string, partial: Partial<AreaMonitoreo>): Promise<void> {
    updateLocalRepiteMap(id, partial)
    if (!this.isConfigured()) {
      if (
        partial.visible !== undefined ||
        partial.fechaVigencia !== undefined
      ) {
        await this.persistFallbackExtraMeta(id, {
          ...(partial.visible !== undefined
            ? { visible: partial.visible }
            : {}),
          ...(partial.fechaVigencia !== undefined
            ? { fechaVigencia: partial.fechaVigencia }
            : {}),
        })
      }
      return
    }

    const tryVisible = this.supportsVisibleColumn !== false
    const tryFecha = this.supportsFechaVigenciaColumn !== false

    if (tryVisible || tryFecha) {
      const payloadFull = mapAreaToDb(partial, {
        includeRepiteColumns: true,
        includeVisibleColumn: tryVisible,
        includeFechaVigenciaColumn: tryFecha,
      })
      if (Object.keys(payloadFull).length > 0) {
        const updated = await supabaseUpdate(
          "areas_priorizadas",
          "id",
          id,
          payloadFull
        )
        if (updated) {
          if (tryVisible && partial.visible !== undefined) {
            this.supportsVisibleColumn = true
          }
          if (tryFecha && partial.fechaVigencia !== undefined) {
            this.supportsFechaVigenciaColumn = true
          }
          const missingFallback: AreaExtraMeta = {}
          if (!tryVisible && partial.visible !== undefined) {
            missingFallback.visible = partial.visible
          }
          if (!tryFecha && partial.fechaVigencia !== undefined) {
            missingFallback.fechaVigencia = partial.fechaVigencia
          }
          if (Object.keys(missingFallback).length > 0) {
            await this.persistFallbackExtraMeta(id, missingFallback)
          }
          return
        }
      }
      if (partial.visible !== undefined && partial.fechaVigencia === undefined) {
        this.supportsVisibleColumn = false
      } else if (
        partial.fechaVigencia !== undefined &&
        partial.visible === undefined
      ) {
        this.supportsFechaVigenciaColumn = false
      }
    }

    if (partial.visible !== undefined || partial.fechaVigencia !== undefined) {
      await this.persistFallbackExtraMeta(id, {
        ...(partial.visible !== undefined ? { visible: partial.visible } : {}),
        ...(partial.fechaVigencia !== undefined
          ? { fechaVigencia: partial.fechaVigencia }
          : {}),
      })
    }

    const payloadWithoutOptional = mapAreaToDb(partial, {
      includeRepiteColumns: true,
      includeVisibleColumn: false,
      includeFechaVigenciaColumn: false,
    })
    if (Object.keys(payloadWithoutOptional).length === 0) return

    const updatedWithoutOptional = await supabaseUpdate(
      "areas_priorizadas",
      "id",
      id,
      payloadWithoutOptional
    )
    if (!updatedWithoutOptional) {
      const basePayload = mapAreaToDb(partial, {
        includeRepiteColumns: false,
        includeVisibleColumn: false,
        includeFechaVigenciaColumn: false,
      })
      if (Object.keys(basePayload).length > 0) {
        await supabaseUpdate("areas_priorizadas", "id", id, basePayload)
      }
    }
  }

  async delete(id: string): Promise<void> {
    if (
      this.supportsVisibleColumn === false ||
      this.supportsFechaVigenciaColumn === false
    ) {
      void this.persistFallbackExtraMeta(id, null)
    }
    if (!this.isConfigured()) return
    await supabaseDelete("areas_priorizadas", "id", id)
  }

  async iniciarNuevoMes(areas: AreaMonitoreo[]): Promise<void> {
    clearLocalRepiteMap()
    if (!this.isConfigured()) return
    await Promise.all(
      areas.map(async (a) => {
        const res = await supabaseUpdate("areas_priorizadas", "id", a.id, {
          continua_mes_ant: false,
          manana: false,
          tarde: false,
          noche: false,
          manana_repite: false,
          tarde_repite: false,
          noche_repite: false,
          enviado_mensaje: false,
          llamado: false,
          contesto: false,
          completado: false,
        })
        if (!res) {
          await supabaseUpdate("areas_priorizadas", "id", a.id, {
            continua_mes_ant: false,
            manana: false,
            tarde: false,
            noche: false,
            enviado_mensaje: false,
            llamado: false,
          })
        }
      })
    )
  }

  subscribe(onChange: (rows: AreaMonitoreo[]) => void): () => void {
    const refresh = () => {
      const versionBeforeFetch = getTableWriteVersion("areas_priorizadas")
      const configVerBefore = getTableWriteVersion("configuracion_mensajes")
      void this.getAll().then((rows) => {
        if (
          rows &&
          !isTableWriteBusy("areas_priorizadas") &&
          !isTableWriteBusy("configuracion_mensajes") &&
          getTableWriteVersion("areas_priorizadas") === versionBeforeFetch &&
          getTableWriteVersion("configuracion_mensajes") === configVerBefore
        ) {
          onChange(rows)
        }
      })
    }
    const unsubAreas = supabaseSubscribeTable("areas_priorizadas", refresh)
    const unsubConfig = supabaseSubscribeTable("configuracion_mensajes", () => {
      if (
        this.supportsVisibleColumn === false ||
        this.supportsFechaVigenciaColumn === false
      ) {
        refresh()
      }
    })
    return () => {
      unsubAreas()
      unsubConfig()
    }
  }
}

// ----------------------------------------------------------------------------
// 2. Repositorio de Tareas (Calendario)
// ----------------------------------------------------------------------------
type TareaRow = {
  id: string
  fecha: string
  modalidad: ModalidadTarea
  tipo_campo: TipoCampo | "-"
  descripcion: string
  placa: string
  nota_cierre?: string | null
  tecnico: string
  estado: EstadoTarea
}

function mapTareaToDb(
  partial: Partial<TareaItem>,
  includeExtendedColumns = true
): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  if (partial.id !== undefined) payload.id = partial.id
  if (partial.fecha !== undefined) payload.fecha = partial.fecha
  if (partial.modalidad !== undefined) payload.modalidad = partial.modalidad
  if (partial.tipoCampo !== undefined) payload.tipo_campo = partial.tipoCampo
  if (partial.descripcion !== undefined)
    payload.descripcion = partial.descripcion
  if (partial.placa !== undefined) payload.placa = partial.placa
  if (includeExtendedColumns && partial.notaCierre !== undefined) {
    payload.nota_cierre = partial.notaCierre || ""
  }
  if (partial.tecnico !== undefined) payload.tecnico = partial.tecnico
  if (partial.estado !== undefined) payload.estado = partial.estado
  return payload
}

class SupabaseTareaRepository implements ITareaRepository {
  isConfigured(): boolean {
    return isSupabaseConfigured()
  }

  async getAll(): Promise<TareaItem[] | null> {
    if (!this.isConfigured()) return null
    const rows = await supabaseSelect<TareaRow>(
      "tareas",
      "select=*&order=fecha.desc"
    )
    if (!rows) return null
    return rows.map((r) => ({
      id: r.id,
      fecha: r.fecha,
      modalidad: r.modalidad,
      tipoCampo: r.tipo_campo || "-",
      descripcion: r.descripcion,
      placa: r.placa || "-",
      notaCierre: r.nota_cierre || "",
      tecnico: r.tecnico,
      estado: r.estado || "Pendiente",
    }))
  }

  async create(tarea: TareaItem): Promise<void> {
    if (!this.isConfigured()) return
    const res = await supabaseInsert("tareas", mapTareaToDb(tarea, true))
    if (!res) {
      // Fallback si aún no se ejecutó ALTER TABLE para area_nombre / nota_cierre
      await supabaseInsert("tareas", mapTareaToDb(tarea, false))
    }
  }

  async update(id: string, partial: Partial<TareaItem>): Promise<void> {
    if (!this.isConfigured()) return
    const res = await supabaseUpdate(
      "tareas",
      "id",
      id,
      mapTareaToDb(partial, true)
    )
    if (!res) {
      await supabaseUpdate("tareas", "id", id, mapTareaToDb(partial, false))
    }
  }

  async delete(id: string): Promise<void> {
    if (!this.isConfigured()) return
    await supabaseDelete("tareas", "id", id)
  }

  subscribe(onChange: (rows: TareaItem[]) => void): () => void {
    return supabaseSubscribeTable("tareas", () => {
      const versionBeforeFetch = getTableWriteVersion("tareas")
      void this.getAll().then((rows) => {
        if (
          rows &&
          !isTableWriteBusy("tareas") &&
          getTableWriteVersion("tareas") === versionBeforeFetch
        ) {
          onChange(rows)
        }
      })
    })
  }
}

// ----------------------------------------------------------------------------
// 3. Repositorio de Recursos (Metadatos Drive)
// ----------------------------------------------------------------------------
type RecursoRow = {
  drive_id: string
  nombre: string
  mime_type: string
  es_carpeta: boolean
  size: number
  parent_id: string
  web_view_link: string | null
  web_content_link: string | null
  updated_at: string
}

const RECURSO_COLUMNS =
  "drive_id,nombre,mime_type,es_carpeta,size,parent_id,web_view_link,web_content_link,updated_at"

class SupabaseRecursoRepository implements IRecursoRepository {
  isConfigured(): boolean {
    return isSupabaseConfigured()
  }

  async getByFolder(folderId: string): Promise<DriveItem[] | null> {
    if (!this.isConfigured()) return null
    const rows = await supabaseSelect<RecursoRow>(
      "recursos",
      `select=${RECURSO_COLUMNS}&parent_id=eq.${encodeURIComponent(folderId)}&order=es_carpeta.desc,updated_at.desc,nombre.asc`
    )
    if (!rows) return null
    return rows.map((r) => ({
      id: r.drive_id,
      name: r.nombre,
      mimeType: r.mime_type,
      isFolder: Boolean(r.es_carpeta),
      size: Number(r.size ?? 0),
      modifiedTime: r.updated_at,
      parentId: r.parent_id,
      webViewLink: r.web_view_link ?? undefined,
      webContentLink: r.web_content_link ?? undefined,
    }))
  }

  async create(item: DriveItem): Promise<void> {
    if (!this.isConfigured()) return
    await supabaseInsert("recursos", {
      drive_id: item.id,
      nombre: item.name,
      mime_type: item.mimeType,
      es_carpeta: item.isFolder,
      size: item.size,
      parent_id: item.parentId ?? "root",
      web_view_link: item.webViewLink ?? null,
      web_content_link: item.webContentLink ?? null,
    })
  }

  async rename(driveId: string, newName: string): Promise<void> {
    if (!this.isConfigured()) return
    await supabaseUpdate("recursos", "drive_id", driveId, {
      nombre: newName,
    })
  }

  async delete(driveId: string): Promise<void> {
    if (!this.isConfigured()) return
    await supabaseDelete("recursos", "drive_id", driveId)
  }

  subscribeFolder(
    folderId: string,
    onChange: (items: DriveItem[]) => void
  ): () => void {
    return supabaseSubscribeTable("recursos", () => {
      const versionBeforeFetch = getTableWriteVersion("recursos")
      void this.getByFolder(folderId).then((items) => {
        if (
          items &&
          !isTableWriteBusy("recursos") &&
          getTableWriteVersion("recursos") === versionBeforeFetch
        ) {
          onChange(items)
        }
      })
    })
  }
}

// ----------------------------------------------------------------------------
// 4. Repositorio de Personal y Usuarios
// ----------------------------------------------------------------------------
type PersonalUsuarioRow = {
  id: string
  nombre: string
  cargo: string
  rol: RolUsuario
  tiene_acceso: boolean
  username: string | null
  password: string | null
  activo: boolean
}

const PERSONAL_COLUMNS =
  "id,nombre,cargo,rol,tiene_acceso,username,password,activo"

function mapPersonalToDb(
  partial: Partial<PersonalUsuario>
): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  if (partial.nombre !== undefined) payload.nombre = partial.nombre
  if (partial.cargo !== undefined) payload.cargo = partial.cargo
  if (partial.rol !== undefined) payload.rol = partial.rol
  if (partial.tieneAcceso !== undefined)
    payload.tiene_acceso = partial.tieneAcceso
  if (partial.username !== undefined)
    payload.username = partial.username.trim() || null
  if (partial.password !== undefined)
    payload.password = partial.password || null
  if (partial.activo !== undefined) payload.activo = partial.activo
  return payload
}

function mapRowToPersonal(r: PersonalUsuarioRow): PersonalUsuario {
  return {
    id: r.id,
    nombre: r.nombre,
    cargo: r.cargo || "Técnico de Campo",
    rol: r.rol || "Personal",
    tieneAcceso: Boolean(r.tiene_acceso),
    username: r.username ?? "",
    password: r.password ?? "",
    activo: r.activo ?? true,
  }
}

class SupabasePersonalUsuarioRepository implements IPersonalUsuarioRepository {
  isConfigured(): boolean {
    return isSupabaseConfigured()
  }

  async getAll(): Promise<PersonalUsuario[] | null> {
    if (!this.isConfigured()) return null
    const rows = await supabaseSelect<PersonalUsuarioRow>(
      "personal_usuarios",
      `select=${PERSONAL_COLUMNS}&order=rol.asc,nombre.asc`
    )
    if (!rows) return null
    return rows.map(mapRowToPersonal)
  }

  async authenticate(
    usernameInput: string,
    passwordInput: string
  ): Promise<PersonalUsuario | null> {
    if (!this.isConfigured()) return null
    const cleanUser = usernameInput.trim()
    if (!cleanUser || !passwordInput) return null

    const rows = await supabaseSelect<PersonalUsuarioRow>(
      "personal_usuarios",
      `select=${PERSONAL_COLUMNS}&tiene_acceso=eq.true&activo=eq.true&password=eq.${encodeURIComponent(passwordInput)}`
    )
    if (!rows) return null

    const lowerUser = cleanUser.toLowerCase()
    const match = rows.find(
      (r) =>
        r.username?.toLowerCase() === lowerUser ||
        r.nombre.toLowerCase() === lowerUser ||
        (r.rol === "Admin" &&
          (lowerUser === "admin@satelcom.com" || lowerUser === "admin"))
    )
    return match ? mapRowToPersonal(match) : null
  }

  async create(
    usuario: Omit<PersonalUsuario, "id">
  ): Promise<{ id: string } | null> {
    if (!this.isConfigured()) return null
    return supabaseInsert<{ id: string }>(
      "personal_usuarios",
      mapPersonalToDb(usuario)
    )
  }

  async update(id: string, partial: Partial<PersonalUsuario>): Promise<void> {
    if (!this.isConfigured()) return
    await supabaseUpdate(
      "personal_usuarios",
      "id",
      id,
      mapPersonalToDb(partial)
    )
  }

  async delete(id: string): Promise<void> {
    if (!this.isConfigured()) return
    await supabaseDelete("personal_usuarios", "id", id)
  }

  subscribe(onChange: (rows: PersonalUsuario[]) => void): () => void {
    return supabaseSubscribeTable("personal_usuarios", () => {
      const versionBeforeFetch = getTableWriteVersion("personal_usuarios")
      void this.getAll().then((rows) => {
        if (
          rows &&
          !isTableWriteBusy("personal_usuarios") &&
          getTableWriteVersion("personal_usuarios") === versionBeforeFetch
        ) {
          onChange(rows)
        }
      })
    })
  }
}

// ----------------------------------------------------------------------------
// 5. Repositorio de Configuración de Mensajes y Plantillas
// ----------------------------------------------------------------------------
type MensajeConfigRow = {
  id: string
  titulo: string
  mensaje: string
  mes_seleccionado: string | null
  descripcion: string | null
  updated_at: string
}

class SupabaseMensajeConfigRepository implements IMensajeConfigRepository {
  private localKey(id: string) {
    return `satelcom_msg_cfg_${id}`
  }

  isConfigured(): boolean {
    return isSupabaseConfigured()
  }

  async getById(id: string): Promise<MensajeConfig | null> {
    if (this.isConfigured()) {
      const rows = await supabaseSelect<MensajeConfigRow>(
        "configuracion_mensajes",
        `select=id,titulo,mensaje,mes_seleccionado,descripcion,updated_at&id=eq.${encodeURIComponent(id)}`
      )
      if (rows && rows.length > 0) {
        const r = rows[0]
        const config: MensajeConfig = {
          id: r.id,
          titulo: r.titulo,
          mensaje: r.mensaje,
          mesSeleccionado: r.mes_seleccionado ?? undefined,
          descripcion: r.descripcion ?? undefined,
          updatedAt: r.updated_at,
        }
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(this.localKey(id), JSON.stringify(config))
          } catch {}
        }
        return config
      }
    }

    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(this.localKey(id))
        if (cached) return JSON.parse(cached) as MensajeConfig
      } catch {}
    }

    return null
  }

  async save(config: MensajeConfig): Promise<boolean> {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(this.localKey(config.id), JSON.stringify(config))
      } catch {}
    }

    if (!this.isConfigured()) return true

    const payload = {
      id: config.id,
      titulo: config.titulo,
      mensaje: config.mensaje,
      mes_seleccionado: config.mesSeleccionado || null,
      descripcion: config.descripcion || null,
    }

    const upserted = await supabaseUpsert("configuracion_mensajes", payload)
    if (upserted) return true

    const updated = await supabaseUpdate(
      "configuracion_mensajes",
      "id",
      config.id,
      payload
    )
    if (updated) return true

    const inserted = await supabaseInsert("configuracion_mensajes", payload)
    return Boolean(inserted)
  }

  subscribe(id: string, onChange: (config: MensajeConfig) => void): () => void {
    return supabaseSubscribeTable("configuracion_mensajes", () => {
      void this.getById(id).then((conf) => {
        if (conf) onChange(conf)
      })
    })
  }
}

// Instancias Singleton exportadas a través de sus abstracciones (Inversión de Dependencias)
export const areaRepository: IAreaPriorizadaRepository =
  new SupabaseAreaPriorizadaRepository()

export const tareaRepository: ITareaRepository = new SupabaseTareaRepository()

export const recursoRepository: IRecursoRepository =
  new SupabaseRecursoRepository()

export const personalRepository: IPersonalUsuarioRepository =
  new SupabasePersonalUsuarioRepository()

export const mensajeConfigRepository: IMensajeConfigRepository =
  new SupabaseMensajeConfigRepository()

// ----------------------------------------------------------------------------
// 6. Repositorio de Credenciales y Valores Guardados Teltonika (compartido en BD)
// ----------------------------------------------------------------------------
const TELTONIKA_CREDS_ROW_ID = "teltonika_sms_credenciales"
const TELTONIKA_SAVED_ROW_ID = "teltonika_valores_guardados"

function parseTeltonikaCredsJson(
  raw: string | undefined,
  updatedAt?: string
): TeltonikaCredenciales {
  if (!raw) return { login: "", password: "", updatedAt }
  try {
    const parsed = JSON.parse(raw) as { login?: unknown; password?: unknown }
    return {
      login: typeof parsed.login === "string" ? parsed.login : "",
      password: typeof parsed.password === "string" ? parsed.password : "",
      updatedAt,
    }
  } catch {
    return { login: "", password: "", updatedAt }
  }
}

function parseTeltonikaSavedJson(
  raw: string | undefined,
  updatedAt?: string
): TeltonikaSavedData {
  if (!raw) return { paramValues: {}, presets: [], updatedAt }
  try {
    const parsed = JSON.parse(raw) as {
      paramValues?: unknown
      presets?: unknown
    }
    const cleanParamValues: Record<string, string[]> = {}
    if (parsed.paramValues && typeof parsed.paramValues === "object") {
      for (const [k, v] of Object.entries(
        parsed.paramValues as Record<string, unknown>
      )) {
        if (Array.isArray(v)) {
          const strs = v
            .filter((item): item is string => typeof item === "string")
            .map((s) => s.trim())
            .filter(Boolean)
          if (strs.length > 0) cleanParamValues[k] = strs
        }
      }
    }
    const cleanPresets: TeltonikaSavedPreset[] = Array.isArray(parsed.presets)
      ? (parsed.presets as TeltonikaSavedPreset[])
      : []

    return {
      paramValues: cleanParamValues,
      presets: cleanPresets,
      updatedAt,
    }
  } catch {
    return { paramValues: {}, presets: [], updatedAt }
  }
}

class SupabaseTeltonikaConfigRepository implements ITeltonikaConfigRepository {
  isConfigured(): boolean {
    return mensajeConfigRepository.isConfigured()
  }

  async getCredenciales(): Promise<TeltonikaCredenciales> {
    const row = await mensajeConfigRepository.getById(TELTONIKA_CREDS_ROW_ID)
    if (!row) return { login: "", password: "" }
    return parseTeltonikaCredsJson(row.mensaje, row.updatedAt)
  }

  async saveCredenciales(creds: {
    login: string
    password: string
  }): Promise<boolean> {
    const clean = {
      login: creds.login.trim().replace(/\s+/g, ""),
      password: creds.password.trim().replace(/\s+/g, ""),
    }
    return mensajeConfigRepository.save({
      id: TELTONIKA_CREDS_ROW_ID,
      titulo: "Credenciales Comandos Teltonika",
      mensaje: JSON.stringify(clean),
      descripcion:
        "Login y Password compartidos para generación de comandos setparam Teltonika",
    })
  }

  subscribe(onChange: (creds: TeltonikaCredenciales) => void): () => void {
    return mensajeConfigRepository.subscribe(TELTONIKA_CREDS_ROW_ID, (row) => {
      onChange(parseTeltonikaCredsJson(row.mensaje, row.updatedAt))
    })
  }

  async getSavedData(): Promise<TeltonikaSavedData> {
    const row = await mensajeConfigRepository.getById(TELTONIKA_SAVED_ROW_ID)
    if (!row) return { paramValues: {}, presets: [] }
    return parseTeltonikaSavedJson(row.mensaje, row.updatedAt)
  }

  async saveSavedData(data: {
    paramValues: Record<string, string[]>
    presets: TeltonikaSavedPreset[]
  }): Promise<boolean> {
    return mensajeConfigRepository.save({
      id: TELTONIKA_SAVED_ROW_ID,
      titulo: "Valores y Plantillas Comandos Teltonika",
      mensaje: JSON.stringify({
        paramValues: data.paramValues,
        presets: data.presets,
      }),
      descripcion:
        "Valores frecuentes por parámetro (dominios, puertos, APNs) y bloques guardados",
    })
  }

  subscribeSavedData(
    onChange: (data: TeltonikaSavedData) => void
  ): () => void {
    return mensajeConfigRepository.subscribe(TELTONIKA_SAVED_ROW_ID, (row) => {
      onChange(parseTeltonikaSavedJson(row.mensaje, row.updatedAt))
    })
  }
}

export const teltonikaConfigRepository: ITeltonikaConfigRepository =
  new SupabaseTeltonikaConfigRepository()

// ----------------------------------------------------------------------------
// 7. Repositorio de Inventario de Equipos, Estados (Pool) y Generador de Tipos
// ----------------------------------------------------------------------------
export const DEFAULT_TIPOS_CONFIG: TipoEquipoConfig[] = [
  { nombre: "FMB920", modo: "serial" },
  { nombre: "FMC920", modo: "serial" },
  { nombre: "FMC130", modo: "serial" },
  { nombre: "FTC134", modo: "serial" },
  { nombre: "EYE SENSOR", modo: "serial" },
  { nombre: "SENSOR TEMP", modo: "serial" },
  { nombre: "CABLES", modo: "cantidad" },
  { nombre: "CAMARA BALA", modo: "cantidad" },
  { nombre: "DASH CAM", modo: "cantidad" },
  { nombre: "VARILLAS", modo: "cantidad" },
  { nombre: "SD", modo: "cantidad" },
]

export function formatInventarioCodigo(sequence: number): string {
  return `COD.${String(Math.max(0, sequence)).padStart(5, "0")}`
}

export function stripCodigoPrefix(raw: string): string {
  return raw.trim().replace(/^cod\.?\s*/i, "")
}

export function ensureCodigoWithPrefix(raw: string): string {
  const body = stripCodigoPrefix(raw)
  if (!body) return ""
  if (/^\d+$/.test(body)) {
    const parsed = Number.parseInt(body, 10)
    return formatInventarioCodigo(Number.isFinite(parsed) ? parsed : 0)
  }
  return `COD.${body.toUpperCase()}`
}

export function extractInventarioCodigoSeq(codigo: string): number {
  const match = codigo.trim().match(/(\d+)$/)
  if (!match) return 0
  const parsed = Number.parseInt(match[1], 10)
  return Number.isFinite(parsed) ? parsed : 0
}

export function getMaxInventarioCodigoSeq(
  items: Pick<InventarioEquipo, "codigo">[]
): number {
  let max = 0
  for (const item of items) {
    const seq = extractInventarioCodigoSeq(item.codigo)
    if (seq > max) max = seq
  }
  return max
}

export interface CodigoSequencePattern {
  prefix: string
  startSeq: number
  padLength: number
}

export function parseStartingCodigo(
  rawInput: string,
  fallbackNextSeq: number
): CodigoSequencePattern {
  const body = stripCodigoPrefix(rawInput)
  if (!body) {
    return {
      prefix: "COD.",
      startSeq: Math.max(1, fallbackNextSeq),
      padLength: 5,
    }
  }
  if (/^\d+$/.test(body)) {
    const parsed = Number.parseInt(body, 10)
    return {
      prefix: "COD.",
      startSeq: Number.isFinite(parsed) ? Math.max(0, parsed) : fallbackNextSeq,
      padLength: Math.max(5, body.length),
    }
  }
  const match = body.match(/^(.*?)(\d+)$/)
  if (match) {
    const parsed = Number.parseInt(match[2], 10)
    return {
      prefix: `COD.${match[1].toUpperCase()}`,
      startSeq: Number.isFinite(parsed) ? Math.max(0, parsed) : fallbackNextSeq,
      padLength: Math.max(1, match[2].length),
    }
  }
  return {
    prefix: "COD.",
    startSeq: Math.max(1, fallbackNextSeq),
    padLength: 5,
  }
}

export function buildSequentialCodigo(
  pattern: CodigoSequencePattern,
  offset: number
): string {
  return `${pattern.prefix}${String(
    Math.max(0, pattern.startSeq + offset)
  ).padStart(pattern.padLength, "0")}`
}

const INVENTARIO_TIPOS_ROW_ID = "inventario_tipos_equipo"
const INVENTARIO_FALLBACK_ROW_ID = "inventario_equipos_data"
const INVENTARIO_LOCAL_ITEMS_KEY = "satelcom_inventario_items_v2"

type InventarioEquipoRow = {
  id: string
  tipo_equipo: string
  modo: ModoControlTipo
  imei: string
  fecha_ingreso: string
  codigo: string
  estado: EstadoInventario
  cantidad_disponible: number
  cantidad_asignada: number
  placa: string | null
  cliente: string | null
  fecha_asignacion: string | null
}

function normalizeTiposConfigList(raw: unknown): TipoEquipoConfig[] {
  if (!Array.isArray(raw)) return DEFAULT_TIPOS_CONFIG
  const seen = new Set<string>()
  const result: TipoEquipoConfig[] = []
  for (const entry of raw) {
    if (typeof entry === "string") {
      const clean = entry.trim()
      if (!clean) continue
      const key = clean.toUpperCase()
      if (seen.has(key)) continue
      seen.add(key)
      result.push({ nombre: clean, modo: "serial" })
    } else if (entry && typeof entry === "object") {
      const obj = entry as { nombre?: unknown; modo?: unknown }
      if (typeof obj.nombre !== "string") continue
      const clean = obj.nombre.trim()
      if (!clean) continue
      const key = clean.toUpperCase()
      if (seen.has(key)) continue
      seen.add(key)
      const modo: ModoControlTipo =
        obj.modo === "cantidad" ? "cantidad" : "serial"
      result.push({ nombre: clean, modo })
    }
  }
  return result
}

function parseTiposConfigJson(raw: string | undefined): TipoEquipoConfig[] {
  if (!raw) return DEFAULT_TIPOS_CONFIG
  try {
    const parsed = JSON.parse(raw) as { tipos?: unknown } | unknown[]
    if (Array.isArray(parsed)) return normalizeTiposConfigList(parsed)
    if (parsed && typeof parsed === "object" && "tipos" in parsed) {
      return normalizeTiposConfigList(parsed.tipos)
    }
    return DEFAULT_TIPOS_CONFIG
  } catch {
    return DEFAULT_TIPOS_CONFIG
  }
}

function normalizeEquipoRecord(raw: Partial<InventarioEquipo> & { id: string }): InventarioEquipo {
  const modo: ModoControlTipo = raw.modo === "cantidad" ? "cantidad" : "serial"
  const estado: EstadoInventario =
    raw.estado === "Asignado" ? "Asignado" : "Disponible"

  let cantidadDisponible: number
  let cantidadAsignada: number

  if (modo === "cantidad") {
    cantidadDisponible = Math.max(0, Number(raw.cantidadDisponible ?? 0) || 0)
    cantidadAsignada = Math.max(0, Number(raw.cantidadAsignada ?? 0) || 0)
  } else {
    cantidadDisponible = estado === "Disponible" ? 1 : 0
    cantidadAsignada = estado === "Asignado" ? 1 : 0
  }

  const fechaIngreso = String(raw.fechaIngreso ?? "").trim()
  const rawFechaAsig = String(raw.fechaAsignacion ?? "").trim()
  const tieneAsignados =
    modo === "cantidad" ? cantidadAsignada > 0 : estado === "Asignado"

  return {
    id: raw.id,
    codigo: String(raw.codigo ?? "").trim(),
    tipoEquipo: String(raw.tipoEquipo ?? "").trim(),
    modo,
    imei: modo === "cantidad" ? "-" : String(raw.imei ?? "").trim(),
    fechaIngreso,
    estado:
      modo === "cantidad"
        ? cantidadDisponible > 0
          ? "Disponible"
          : "Asignado"
        : estado,
    cantidadDisponible,
    cantidadAsignada,
    placa: String(raw.placa ?? "").trim(),
    cliente: String(raw.cliente ?? "").trim(),
    fechaAsignacion: tieneAsignados ? rawFechaAsig || fechaIngreso : "",
  }
}

function mapDbRowToEquipo(r: InventarioEquipoRow): InventarioEquipo {
  return normalizeEquipoRecord({
    id: r.id,
    codigo: r.codigo ?? "",
    tipoEquipo: r.tipo_equipo,
    modo: r.modo === "cantidad" ? "cantidad" : "serial",
    imei: r.imei ?? "-",
    fechaIngreso: r.fecha_ingreso,
    estado: r.estado === "Asignado" ? "Asignado" : "Disponible",
    cantidadDisponible: Number(r.cantidad_disponible ?? 1),
    cantidadAsignada: Number(r.cantidad_asignada ?? 0),
    placa: r.placa ?? "",
    cliente: r.cliente ?? "",
    fechaAsignacion: r.fecha_asignacion ?? "",
  })
}

function mapEquipoToDbPayload(item: InventarioEquipo): Record<string, unknown> {
  return {
    id: item.id,
    tipo_equipo: item.tipoEquipo,
    modo: item.modo,
    imei: item.imei,
    fecha_ingreso: item.fechaIngreso,
    codigo: item.codigo,
    estado: item.estado,
    cantidad_disponible: item.cantidadDisponible,
    cantidad_asignada: item.cantidadAsignada,
    placa: item.placa,
    cliente: item.cliente,
    fecha_asignacion: item.fechaAsignacion || null,
  }
}

function parseFallbackItemsJson(raw: string | undefined): InventarioEquipo[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (r): r is Partial<InventarioEquipo> & { id: string } =>
          Boolean(r) &&
          typeof r === "object" &&
          typeof (r as InventarioEquipo).id === "string"
      )
      .map(normalizeEquipoRecord)
  } catch {
    return []
  }
}

function readLocalInventarioCache(): InventarioEquipo[] {
  if (typeof window === "undefined") return []
  try {
    const raw =
      window.localStorage.getItem(INVENTARIO_LOCAL_ITEMS_KEY) ??
      window.localStorage.getItem("satelcom_inventario_items_v1")
    return raw ? parseFallbackItemsJson(raw) : []
  } catch {
    return []
  }
}

function writeLocalInventarioCache(items: InventarioEquipo[]): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(
      INVENTARIO_LOCAL_ITEMS_KEY,
      JSON.stringify(items)
    )
  } catch {
    // ignore storage errors
  }
}

function generateClientUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID()
  }
  return `inv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function dedupeEquiposById(items: InventarioEquipo[]): InventarioEquipo[] {
  const seen = new Set<string>()
  const out: InventarioEquipo[] = []
  for (const it of items) {
    if (!it.id || seen.has(it.id)) continue
    seen.add(it.id)
    out.push(it)
  }
  return out
}

async function insertEquiposInChunks(
  items: InventarioEquipo[]
): Promise<InventarioEquipoRow[] | null> {
  if (items.length === 0) return []
  const CHUNK_SIZE = 200
  const allInserted: InventarioEquipoRow[] = []
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE).map(mapEquipoToDbPayload)
    const insertedChunk = await supabaseInsertMany<InventarioEquipoRow>(
      "inventario_equipos",
      chunk
    )
    if (!insertedChunk) return null
    allInserted.push(...insertedChunk)
  }
  return allInserted
}

class SupabaseInventarioRepository implements IInventarioRepository {
  private useTableBackend: boolean | null = null

  isConfigured(): boolean {
    return isSupabaseConfigured()
  }

  private async saveFallbackList(items: InventarioEquipo[]): Promise<void> {
    writeLocalInventarioCache(items)
    await mensajeConfigRepository.save({
      id: INVENTARIO_FALLBACK_ROW_ID,
      titulo: "Inventario de Equipos SATELCOM",
      mensaje: JSON.stringify(items),
      descripcion:
        "Respaldo sincronizado de inventario cuando la tabla inventario_equipos aún no tiene las columnas extendidas",
    })
  }

  async getAll(): Promise<InventarioEquipo[]> {
    if (this.isConfigured() && this.useTableBackend !== false) {
      const rows = await supabaseSelect<InventarioEquipoRow>(
        "inventario_equipos",
        "select=id,tipo_equipo,modo,imei,fecha_ingreso,codigo,estado,cantidad_disponible,cantidad_asignada,placa,cliente,fecha_asignacion&order=fecha_ingreso.desc,created_at.desc"
      )
      if (rows) {
        this.useTableBackend = true
        if (rows.length === 0) {
          // Si recién se creó la tabla SQL en Supabase y había datos previos en el respaldo, migrarlos una sola vez
          const fallbackRow = await mensajeConfigRepository.getById(
            INVENTARIO_FALLBACK_ROW_ID
          )
          const pendingFallback = fallbackRow
            ? parseFallbackItemsJson(fallbackRow.mensaje)
            : []
          if (pendingFallback.length > 0) {
            const uuidRegex =
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            const normalizedForDb = pendingFallback.map((it) => ({
              ...it,
              id: uuidRegex.test(it.id) ? it.id : generateClientUuid(),
            }))
            const migrated = await supabaseInsertMany<InventarioEquipoRow>(
              "inventario_equipos",
              normalizedForDb.map(mapEquipoToDbPayload)
            )
            if (migrated && migrated.length > 0) {
              await this.saveFallbackList([])
              const mappedMigrated = migrated.map(mapDbRowToEquipo)
              writeLocalInventarioCache(mappedMigrated)
              return mappedMigrated
            }
          }
        }
        const mapped = rows.map(mapDbRowToEquipo)
        writeLocalInventarioCache(mapped)
        return mapped
      }
      this.useTableBackend = false
    }

    const fallbackRow = await mensajeConfigRepository.getById(
      INVENTARIO_FALLBACK_ROW_ID
    )
    if (fallbackRow) {
      const items = parseFallbackItemsJson(fallbackRow.mensaje)
      writeLocalInventarioCache(items)
      return items
    }

    return readLocalInventarioCache()
  }

  async createManySerial(
    items: NuevoEquipoSerialInput[]
  ): Promise<InventarioEquipo[]> {
    if (items.length === 0) return []

    const existing = await this.getAll()
    const baseSeq = Math.max(
      getMaxInventarioCodigoSeq(existing),
      existing.length
    )

    let autoCounter = 0
    const prepared: InventarioEquipo[] = items.map((item) => {
      const estado: EstadoInventario =
        item.estado === "Asignado" ? "Asignado" : "Disponible"
      const manualCode = ensureCodigoWithPrefix(item.codigo ?? "")
      const finalCode = manualCode
        ? manualCode
        : formatInventarioCodigo(baseSeq + ++autoCounter)
      return normalizeEquipoRecord({
        id: generateClientUuid(),
        codigo: finalCode,
        tipoEquipo: item.tipoEquipo.trim(),
        modo: "serial",
        imei: item.imei.trim(),
        fechaIngreso: item.fechaIngreso.trim(),
        estado,
        cantidadDisponible: estado === "Disponible" ? 1 : 0,
        cantidadAsignada: estado === "Asignado" ? 1 : 0,
        placa: estado === "Asignado" ? (item.placa?.trim() ?? "") : "",
        cliente: estado === "Asignado" ? (item.cliente?.trim() ?? "") : "",
        fechaAsignacion:
          estado === "Asignado"
            ? (item.fechaAsignacion?.trim() || item.fechaIngreso.trim())
            : "",
      })
    })

    if (this.isConfigured() && this.useTableBackend !== false) {
      const inserted = await insertEquiposInChunks(prepared)
      if (inserted) {
        this.useTableBackend = true
        const mapped = inserted.map(mapDbRowToEquipo)
        writeLocalInventarioCache(dedupeEquiposById([...mapped, ...existing]))
        return mapped
      }
      this.useTableBackend = false
    }

    const merged = dedupeEquiposById([...prepared, ...existing])
    await this.saveFallbackList(merged)
    return prepared
  }

  async saveMixedBatch(input: {
    serialItems: NuevoEquipoSerialInput[]
    cantidadItems: NuevoCantidadBatchInput[]
  }): Promise<{ all: InventarioEquipo[]; createdSerialIds: string[] }> {
    const existing = await this.getAll()
    if (
      input.serialItems.length === 0 &&
      input.cantidadItems.length === 0
    ) {
      return { all: existing, createdSerialIds: [] }
    }

    const workingExisting = [...existing]
    let nextSeqCounter = Math.max(
      getMaxInventarioCodigoSeq(workingExisting),
      workingExisting.length
    )

    // 1. Preparar todas las unidades seriales
    const preparedSerials: InventarioEquipo[] = input.serialItems.map(
      (item) => {
        const estado: EstadoInventario =
          item.estado === "Asignado" ? "Asignado" : "Disponible"
        const manualCode = ensureCodigoWithPrefix(item.codigo ?? "")
        const finalCode = manualCode
          ? manualCode
          : formatInventarioCodigo(++nextSeqCounter)
        if (manualCode) {
          const mSeq = extractInventarioCodigoSeq(manualCode)
          if (mSeq > nextSeqCounter) nextSeqCounter = mSeq
        }
        return normalizeEquipoRecord({
          id: generateClientUuid(),
          codigo: finalCode,
          tipoEquipo: item.tipoEquipo.trim(),
          modo: "serial",
          imei: item.imei.trim(),
          fechaIngreso: item.fechaIngreso.trim(),
          estado,
          cantidadDisponible: estado === "Disponible" ? 1 : 0,
          cantidadAsignada: estado === "Asignado" ? 1 : 0,
          placa: estado === "Asignado" ? (item.placa?.trim() ?? "") : "",
          cliente: estado === "Asignado" ? (item.cliente?.trim() ?? "") : "",
          fechaAsignacion:
            estado === "Asignado"
              ? (item.fechaAsignacion?.trim() || item.fechaIngreso.trim())
              : "",
        })
      }
    )

    // 2. Consolidar e integrar todas las entradas por cantidad en una sola pasada
    const newQtyRecords: InventarioEquipo[] = []
    const updatedQtyPoolRows: InventarioEquipo[] = []

    for (const qtyItem of input.cantidadItems) {
      const addQty = Math.max(0, Math.floor(qtyItem.cantidad))
      if (addQty <= 0) continue
      const cleanTipo = qtyItem.tipoEquipo.trim()
      const esAsignado = qtyItem.estadoInicial === "Asignado"

      if (!esAsignado) {
        // Buscar si ya existe en workingExisting o en newQtyRecords una fila pool disponible para ese tipo
        const existingPoolIdx = workingExisting.findIndex(
          (it) =>
            it.modo === "cantidad" &&
            it.cantidadAsignada === 0 &&
            it.tipoEquipo.toLowerCase() === cleanTipo.toLowerCase()
        )
        if (existingPoolIdx >= 0) {
          const current = workingExisting[existingPoolIdx]
          const updatedPool: InventarioEquipo = {
            ...current,
            cantidadDisponible: current.cantidadDisponible + addQty,
            fechaIngreso: qtyItem.fechaIngreso.trim() || current.fechaIngreso,
            estado: "Disponible",
          }
          workingExisting[existingPoolIdx] = updatedPool
          const alreadyTrackedIdx = updatedQtyPoolRows.findIndex(
            (u) => u.id === updatedPool.id
          )
          if (alreadyTrackedIdx >= 0) {
            updatedQtyPoolRows[alreadyTrackedIdx] = updatedPool
          } else {
            updatedQtyPoolRows.push(updatedPool)
          }
          continue
        }

        const pendingNewPool = newQtyRecords.find(
          (it) =>
            it.cantidadAsignada === 0 &&
            it.tipoEquipo.toLowerCase() === cleanTipo.toLowerCase()
        )
        if (pendingNewPool) {
          pendingNewPool.cantidadDisponible += addQty
          pendingNewPool.fechaIngreso =
            qtyItem.fechaIngreso.trim() || pendingNewPool.fechaIngreso
          continue
        }
      }

      const manualCode = ensureCodigoWithPrefix(qtyItem.codigo ?? "")
      const finalCode = manualCode
        ? manualCode
        : formatInventarioCodigo(++nextSeqCounter)
      if (manualCode) {
        const mSeq = extractInventarioCodigoSeq(manualCode)
        if (mSeq > nextSeqCounter) nextSeqCounter = mSeq
      }

      newQtyRecords.push(
        normalizeEquipoRecord({
          id: generateClientUuid(),
          codigo: finalCode,
          tipoEquipo: cleanTipo,
          modo: "cantidad",
          imei: "-",
          fechaIngreso: qtyItem.fechaIngreso.trim(),
          estado: esAsignado ? "Asignado" : "Disponible",
          cantidadDisponible: esAsignado ? 0 : addQty,
          cantidadAsignada: esAsignado ? addQty : 0,
          placa: "",
          cliente: "",
          fechaAsignacion: esAsignado ? qtyItem.fechaIngreso.trim() : "",
        })
      )
    }

    const recordsToInsert = [...preparedSerials, ...newQtyRecords]
    const createdSerialIds = preparedSerials.map((s) => s.id)

    if (this.isConfigured() && this.useTableBackend !== false) {
      let tableOk = true
      for (const poolRow of updatedQtyPoolRows) {
        const res = await supabaseUpdate(
          "inventario_equipos",
          "id",
          poolRow.id,
          {
            cantidad_disponible: poolRow.cantidadDisponible,
            fecha_ingreso: poolRow.fechaIngreso,
            estado: "Disponible",
          }
        )
        if (!res) {
          tableOk = false
          break
        }
      }

      if (tableOk && recordsToInsert.length > 0) {
        const inserted = await insertEquiposInChunks(recordsToInsert)
        if (!inserted) tableOk = false
      }

      if (tableOk) {
        this.useTableBackend = true
        const finalList = dedupeEquiposById([
          ...recordsToInsert,
          ...workingExisting,
        ])
        writeLocalInventarioCache(finalList)
        return { all: finalList, createdSerialIds }
      }
      this.useTableBackend = false
    }

    const merged = dedupeEquiposById([
      ...recordsToInsert,
      ...workingExisting,
    ])
    await this.saveFallbackList(merged)
    return { all: merged, createdSerialIds }
  }

  async addCantidadStock(input: {
    tipoEquipo: string
    cantidad: number
    fechaIngreso: string
    estadoInicial?: EstadoInventario
    codigo?: string
    placa?: string
    cliente?: string
    fechaAsignacion?: string
  }): Promise<InventarioEquipo[]> {
    const addQty = Math.max(0, Math.floor(input.cantidad))
    if (addQty <= 0) return this.getAll()

    const cleanTipo = input.tipoEquipo.trim()
    const esAsignado = input.estadoInicial === "Asignado"
    const existing = await this.getAll()

    // Si es stock disponible (sin asignar), consolidar en la fila pool disponible de ese tipo
    const foundPool = !esAsignado
      ? existing.find(
          (item) =>
            item.modo === "cantidad" &&
            item.cantidadAsignada === 0 &&
            item.tipoEquipo.toLowerCase() === cleanTipo.toLowerCase()
        )
      : undefined

    if (foundPool) {
      const nextDisp = foundPool.cantidadDisponible + addQty
      await this.update(foundPool.id, {
        cantidadDisponible: nextDisp,
        fechaIngreso: input.fechaIngreso.trim() || foundPool.fechaIngreso,
        estado: "Disponible",
      })

      return existing.map((item) =>
        item.id === foundPool.id
          ? {
              ...item,
              cantidadDisponible: nextDisp,
              fechaIngreso: input.fechaIngreso.trim() || item.fechaIngreso,
              estado: "Disponible",
            }
          : item
      )
    }

    const baseSeq = Math.max(
      getMaxInventarioCodigoSeq(existing),
      existing.length
    )
    const manualCode = ensureCodigoWithPrefix(input.codigo ?? "")
    const newRecord = normalizeEquipoRecord({
      id: generateClientUuid(),
      codigo: manualCode || formatInventarioCodigo(baseSeq + 1),
      tipoEquipo: cleanTipo,
      modo: "cantidad",
      imei: "-",
      fechaIngreso: input.fechaIngreso.trim(),
      estado: esAsignado ? "Asignado" : "Disponible",
      cantidadDisponible: esAsignado ? 0 : addQty,
      cantidadAsignada: esAsignado ? addQty : 0,
      placa: esAsignado ? (input.placa?.trim() ?? "") : "",
      cliente: esAsignado ? (input.cliente?.trim() ?? "") : "",
      fechaAsignacion: esAsignado
        ? (input.fechaAsignacion?.trim() || input.fechaIngreso.trim())
        : "",
    })

    if (this.isConfigured() && this.useTableBackend !== false) {
      const inserted = await supabaseInsertMany<InventarioEquipoRow>(
        "inventario_equipos",
        [mapEquipoToDbPayload(newRecord)]
      )
      if (inserted && inserted[0]) {
        this.useTableBackend = true
        const next = [mapDbRowToEquipo(inserted[0]), ...existing]
        writeLocalInventarioCache(next)
        return next
      }
      this.useTableBackend = false
    }

    const merged = [newRecord, ...existing]
    await this.saveFallbackList(merged)
    return merged
  }

  async setSerialEstado(
    id: string,
    estado: EstadoInventario,
    destino?: { placa: string; cliente: string; fechaAsignacion: string }
  ): Promise<void> {
    await this.update(id, {
      estado,
      cantidadDisponible: estado === "Disponible" ? 1 : 0,
      cantidadAsignada: estado === "Asignado" ? 1 : 0,
      placa: estado === "Asignado" ? (destino?.placa.trim() ?? "") : "",
      cliente: estado === "Asignado" ? (destino?.cliente.trim() ?? "") : "",
      fechaAsignacion:
        estado === "Asignado" ? (destino?.fechaAsignacion.trim() ?? "") : "",
    })
  }

  async asignarCantidadADestino(
    sourceId: string,
    input: {
      cantidad: number
      placa: string
      cliente: string
      fechaAsignacion: string
    }
  ): Promise<InventarioEquipo[]> {
    const qty = Math.max(0, Math.floor(input.cantidad))
    const existing = await this.getAll()
    if (qty <= 0) return existing

    const source = existing.find((item) => item.id === sourceId)
    if (!source || source.modo !== "cantidad" || source.cantidadDisponible <= 0) {
      return existing
    }

    const move = Math.min(qty, source.cantidadDisponible)
    const remainingDisp = source.cantidadDisponible - move

    // Actualizar o eliminar la fila de pool disponible si quedó en 0 y no tenía asignados previos
    if (remainingDisp === 0 && source.cantidadAsignada === 0) {
      await this.delete(source.id)
    } else {
      await this.update(source.id, {
        cantidadDisponible: remainingDisp,
        estado: remainingDisp > 0 ? "Disponible" : "Asignado",
      })
    }

    const baseSeq = Math.max(
      getMaxInventarioCodigoSeq(existing),
      existing.length
    )
    const cleanFechaAsig = input.fechaAsignacion.trim() || source.fechaIngreso
    const assignedRecord = normalizeEquipoRecord({
      id: generateClientUuid(),
      codigo: formatInventarioCodigo(baseSeq + 1),
      tipoEquipo: source.tipoEquipo,
      modo: "cantidad",
      imei: "-",
      fechaIngreso: source.fechaIngreso,
      estado: "Asignado",
      cantidadDisponible: 0,
      cantidadAsignada: move,
      placa: input.placa.trim(),
      cliente: input.cliente.trim(),
      fechaAsignacion: cleanFechaAsig,
    })

    if (this.isConfigured() && this.useTableBackend !== false) {
      const inserted = await supabaseInsertMany<InventarioEquipoRow>(
        "inventario_equipos",
        [mapEquipoToDbPayload(assignedRecord)]
      )
      if (inserted && inserted[0]) {
        this.useTableBackend = true
        return this.getAll()
      }
      this.useTableBackend = false
    }

    const refreshed = await this.getAll()
    const merged = [assignedRecord, ...refreshed]
    await this.saveFallbackList(merged)
    return merged
  }

  async devolverCantidadADisponible(
    assignedId: string,
    cantidad: number
  ): Promise<InventarioEquipo[]> {
    const qty = Math.max(0, Math.floor(cantidad))
    const existing = await this.getAll()
    if (qty <= 0) return existing

    const assignedRow = existing.find((item) => item.id === assignedId)
    if (
      !assignedRow ||
      assignedRow.modo !== "cantidad" ||
      assignedRow.cantidadAsignada <= 0
    ) {
      return existing
    }

    const move = Math.min(qty, assignedRow.cantidadAsignada)
    const remainingAsig = assignedRow.cantidadAsignada - move

    if (remainingAsig === 0 && assignedRow.cantidadDisponible === 0) {
      await this.delete(assignedRow.id)
    } else {
      await this.update(assignedRow.id, {
        cantidadAsignada: remainingAsig,
        estado: assignedRow.cantidadDisponible > 0 ? "Disponible" : "Asignado",
      })
    }

    return this.addCantidadStock({
      tipoEquipo: assignedRow.tipoEquipo,
      cantidad: move,
      fechaIngreso: assignedRow.fechaIngreso,
      estadoInicial: "Disponible",
    })
  }

  async update(
    id: string,
    partial: Partial<Omit<InventarioEquipo, "id">>
  ): Promise<void> {
    if (this.isConfigured() && this.useTableBackend !== false) {
      const payload: Record<string, unknown> = {}
      if (partial.tipoEquipo !== undefined)
        payload.tipo_equipo = partial.tipoEquipo.trim()
      if (partial.modo !== undefined) payload.modo = partial.modo
      if (partial.imei !== undefined) payload.imei = partial.imei.trim()
      if (partial.fechaIngreso !== undefined)
        payload.fecha_ingreso = partial.fechaIngreso.trim()
      if (partial.codigo !== undefined) payload.codigo = partial.codigo.trim()
      if (partial.estado !== undefined) payload.estado = partial.estado
      if (partial.cantidadDisponible !== undefined)
        payload.cantidad_disponible = partial.cantidadDisponible
      if (partial.cantidadAsignada !== undefined)
        payload.cantidad_asignada = partial.cantidadAsignada
      if (partial.placa !== undefined) payload.placa = partial.placa.trim()
      if (partial.cliente !== undefined)
        payload.cliente = partial.cliente.trim()
      if (partial.fechaAsignacion !== undefined)
        payload.fecha_asignacion = partial.fechaAsignacion.trim() || null

      const updated = await supabaseUpdate(
        "inventario_equipos",
        "id",
        id,
        payload
      )
      if (updated) {
        this.useTableBackend = true
        const current = readLocalInventarioCache().map((item) =>
          item.id === id ? normalizeEquipoRecord({ ...item, ...partial }) : item
        )
        writeLocalInventarioCache(current)
        return
      }
    }

    const existing = await this.getAll()
    const next = existing.map((item) =>
      item.id === id ? normalizeEquipoRecord({ ...item, ...partial }) : item
    )
    await this.saveFallbackList(next)
  }

  async delete(id: string): Promise<void> {
    if (this.isConfigured() && this.useTableBackend !== false) {
      const deleted = await supabaseDelete("inventario_equipos", "id", id)
      if (deleted) {
        this.useTableBackend = true
        const next = readLocalInventarioCache().filter((item) => item.id !== id)
        writeLocalInventarioCache(next)
        return
      }
    }

    const existing = await this.getAll()
    const next = existing.filter((item) => item.id !== id)
    await this.saveFallbackList(next)
  }

  subscribe(onChange: (rows: InventarioEquipo[]) => void): () => void {
    const unsubTable = supabaseSubscribeTable("inventario_equipos", () => {
      const versionBeforeFetch = getTableWriteVersion("inventario_equipos")
      void this.getAll().then((rows) => {
        if (
          !isTableWriteBusy("inventario_equipos") &&
          getTableWriteVersion("inventario_equipos") === versionBeforeFetch
        ) {
          onChange(rows)
        }
      })
    })
    const unsubFallback = mensajeConfigRepository.subscribe(
      INVENTARIO_FALLBACK_ROW_ID,
      (row) => {
        if (this.useTableBackend === false) {
          const items = parseFallbackItemsJson(row.mensaje)
          writeLocalInventarioCache(items)
          onChange(items)
        }
      }
    )
    return () => {
      unsubTable()
      unsubFallback()
    }
  }

  async getTiposConfig(): Promise<TipoEquipoConfig[]> {
    const row = await mensajeConfigRepository.getById(INVENTARIO_TIPOS_ROW_ID)
    if (!row) return DEFAULT_TIPOS_CONFIG
    return parseTiposConfigJson(row.mensaje)
  }

  async saveTiposConfig(tipos: TipoEquipoConfig[]): Promise<boolean> {
    const clean = normalizeTiposConfigList(tipos)
    return mensajeConfigRepository.save({
      id: INVENTARIO_TIPOS_ROW_ID,
      titulo: "Tipos de Equipo Predefinidos (Inventario)",
      mensaje: JSON.stringify({ tipos: clean }),
      descripcion:
        "Catálogo de tipos de equipo con modo de control (serial o cantidad)",
    })
  }

  async renameTipoEquipo(oldName: string, newName: string): Promise<void> {
    const cleanOld = oldName.trim()
    const cleanNew = newName.trim()
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) return

    if (this.isConfigured() && this.useTableBackend !== false) {
      const updated = await supabaseUpdate(
        "inventario_equipos",
        "tipo_equipo",
        cleanOld,
        { tipo_equipo: cleanNew }
      )
      if (updated !== null) {
        const cached = readLocalInventarioCache().map((item) =>
          item.tipoEquipo === cleanOld
            ? { ...item, tipoEquipo: cleanNew }
            : item
        )
        writeLocalInventarioCache(cached)
        return
      }
    }

    const existing = await this.getAll()
    const changed = existing.some((item) => item.tipoEquipo === cleanOld)
    if (changed) {
      const next = existing.map((item) =>
        item.tipoEquipo === cleanOld
          ? { ...item, tipoEquipo: cleanNew }
          : item
      )
      await this.saveFallbackList(next)
    }
  }

  subscribeTiposConfig(
    onChange: (tipos: TipoEquipoConfig[]) => void
  ): () => void {
    return mensajeConfigRepository.subscribe(INVENTARIO_TIPOS_ROW_ID, (row) => {
      onChange(parseTiposConfigJson(row.mensaje))
    })
  }
}

export const inventarioRepository: IInventarioRepository =
  new SupabaseInventarioRepository()

export * from "./contracts"

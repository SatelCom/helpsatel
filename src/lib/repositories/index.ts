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
  supabaseSelect,
  supabaseSubscribeTable,
  supabaseUpdate,
  supabaseUpsert,
} from "@/lib/supabase"
import type {
  AreaMonitoreo,
  EstadoPassword,
  EstadoTarea,
  IAreaPriorizadaRepository,
  IMensajeConfigRepository,
  IPersonalUsuarioRepository,
  IRecursoRepository,
  ITareaRepository,
  ITeltonikaConfigRepository,
  MensajeConfig,
  ModalidadTarea,
  PersonalUsuario,
  RolUsuario,
  TareaItem,
  TeltonikaCredenciales,
  TeltonikaSavedData,
  TeltonikaSavedPreset,
  TipoCampo,
} from "./contracts"

// ----------------------------------------------------------------------------
// 1. Repositorio de Áreas Priorizadas
// ----------------------------------------------------------------------------
type AreaRow = {
  id: string
  nombre: string
  cuenta: string
  password: string | null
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
  includeRepiteColumns = true
): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  if (partial.nombre !== undefined) payload.nombre = partial.nombre
  if (partial.cuenta !== undefined) payload.cuenta = partial.cuenta
  if (partial.password !== undefined)
    payload.password = partial.password || null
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
  isConfigured(): boolean {
    return isSupabaseConfigured()
  }

  async getAll(): Promise<AreaMonitoreo[] | null> {
    if (!this.isConfigured()) return null
    const rows = await supabaseSelect<AreaRow>(
      "areas_priorizadas",
      "select=*&order=nombre.asc"
    )
    if (!rows) return null
    const localRepite = getLocalRepiteMap()
    return rows.map((r) => {
      const cached = localRepite[r.id]
      const manana = Boolean(r.manana)
      const tarde = Boolean(r.tarde)
      const noche = Boolean(r.noche)
      return {
        id: r.id,
        nombre: r.nombre,
        cuenta: r.cuenta,
        password: r.password ?? "",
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
    const res = await supabaseInsert<{ id: string }>(
      "areas_priorizadas",
      mapAreaToDb(area, true)
    )
    if (res) {
      updateLocalRepiteMap(res.id, area)
      return res
    }
    const fallback = await supabaseInsert<{ id: string }>(
      "areas_priorizadas",
      mapAreaToDb(area, false)
    )
    if (fallback) updateLocalRepiteMap(fallback.id, area)
    return fallback
  }

  async update(id: string, partial: Partial<AreaMonitoreo>): Promise<void> {
    updateLocalRepiteMap(id, partial)
    if (!this.isConfigured()) return
    const payloadWithRepite = mapAreaToDb(partial, true)
    const updated = await supabaseUpdate(
      "areas_priorizadas",
      "id",
      id,
      payloadWithRepite
    )
    if (!updated) {
      const basePayload = mapAreaToDb(partial, false)
      if (Object.keys(basePayload).length > 0) {
        await supabaseUpdate("areas_priorizadas", "id", id, basePayload)
      }
    }
  }

  async delete(id: string): Promise<void> {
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
    return supabaseSubscribeTable("areas_priorizadas", () => {
      const versionBeforeFetch = getTableWriteVersion("areas_priorizadas")
      void this.getAll().then((rows) => {
        if (
          rows &&
          !isTableWriteBusy("areas_priorizadas") &&
          getTableWriteVersion("areas_priorizadas") === versionBeforeFetch
        ) {
          onChange(rows)
        }
      })
    })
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

export * from "./contracts"

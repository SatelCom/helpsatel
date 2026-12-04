// ============================================================================
// PRINCIPIO "D" DE SOLID (Dependency Inversion Principle - DIP):
// Los componentes de alto nivel (UI en React) dependen exclusivamente de estas
// abstracciones (interfaces de dominio) y NO de detalles de bajo nivel (SQL/Supabase).
// ============================================================================

import type { DriveItem } from "@/lib/google-drive"

// 1. Dominio: Áreas Priorizadas
export type EstadoPassword = "Vigente" | "Actualizada" | "Desactualizada"

export interface AreaMonitoreo {
  id: string
  nombre: string
  cuenta: string
  password: string
  prioritaria: boolean
  manana: boolean
  tarde: boolean
  noche: boolean
  mananaRepite?: boolean
  tardeRepite?: boolean
  nocheRepite?: boolean
  continuaMesAnt: boolean
  estadoPassword: EstadoPassword
  enviadoMensaje: boolean
  llamado: boolean
  contesto: boolean
  completado: boolean
  observaciones: string
}

export interface IAreaPriorizadaRepository {
  isConfigured(): boolean
  getAll(): Promise<AreaMonitoreo[] | null>
  create(area: Omit<AreaMonitoreo, "id">): Promise<{ id: string } | null>
  update(id: string, partial: Partial<AreaMonitoreo>): Promise<void>
  delete(id: string): Promise<void>
  iniciarNuevoMes(areas: AreaMonitoreo[]): Promise<void>
  subscribe(onChange: (rows: AreaMonitoreo[]) => void): () => void
}

// 2. Dominio: Tareas (Calendario)
export type ModalidadTarea = "Campo" | "Oficina"
export type EstadoTarea = "Pendiente" | "Completada"
export type TipoCampo =
  | "Instalación"
  | "Mantenimiento Correctivo"
  | "Mantenimiento Preventivo"
  | "Desinstalación"
  | "Consulta"

export interface TareaItem {
  id: string
  fecha: string
  modalidad: ModalidadTarea
  tipoCampo: TipoCampo | "-"
  descripcion: string
  placa: string
  notaCierre?: string
  tecnico: string
  estado: EstadoTarea
}

export interface ITareaRepository {
  isConfigured(): boolean
  getAll(): Promise<TareaItem[] | null>
  create(tarea: TareaItem): Promise<void>
  update(id: string, partial: Partial<TareaItem>): Promise<void>
  delete(id: string): Promise<void>
  subscribe(onChange: (rows: TareaItem[]) => void): () => void
}

// 3. Dominio: Recursos (Metadatos de Carpetas y Archivos)
export interface IRecursoRepository {
  isConfigured(): boolean
  getByFolder(folderId: string): Promise<DriveItem[] | null>
  create(item: DriveItem): Promise<void>
  rename(driveId: string, newName: string): Promise<void>
  delete(driveId: string): Promise<void>
  subscribeFolder(
    folderId: string,
    onChange: (items: DriveItem[]) => void
  ): () => void
}

// 4. Dominio: Personal y Usuarios (Gestión exclusiva por Admin + Selector en Calendario)
export type RolUsuario = "Admin" | "Personal"

export interface PersonalUsuario {
  id: string
  nombre: string
  cargo: string
  rol: RolUsuario
  tieneAcceso: boolean
  username: string
  password: string
  activo: boolean
}

export interface IPersonalUsuarioRepository {
  isConfigured(): boolean
  getAll(): Promise<PersonalUsuario[] | null>
  authenticate(
    usernameInput: string,
    passwordInput: string
  ): Promise<PersonalUsuario | null>
  create(
    usuario: Omit<PersonalUsuario, "id">
  ): Promise<{ id: string } | null>
  update(id: string, partial: Partial<PersonalUsuario>): Promise<void>
  delete(id: string): Promise<void>
  subscribe(onChange: (rows: PersonalUsuario[]) => void): () => void
}

// 5. Dominio: Configuración de Mensajes y Plantillas
export interface MensajeConfig {
  id: string
  titulo: string
  mensaje: string
  mesSeleccionado?: string
  descripcion?: string
  updatedAt?: string
}

export interface IMensajeConfigRepository {
  isConfigured(): boolean
  getById(id: string): Promise<MensajeConfig | null>
  save(config: MensajeConfig): Promise<boolean>
  subscribe(id: string, onChange: (config: MensajeConfig) => void): () => void
}

// 6. Dominio: Credenciales y valores frecuentes compartidos para comandos Teltonika (en BD)
export interface TeltonikaCredenciales {
  login: string
  password: string
  updatedAt?: string
}

export interface TeltonikaSavedPreset {
  id: string
  nombre: string
  cmdType?: "setparam" | "getparam"
  items: Array<{ id: number; value: string }>
}

export interface TeltonikaSavedData {
  paramValues: Record<string, string[]>
  presets: TeltonikaSavedPreset[]
  updatedAt?: string
}

export interface ITeltonikaConfigRepository {
  isConfigured(): boolean
  getCredenciales(): Promise<TeltonikaCredenciales>
  saveCredenciales(creds: { login: string; password: string }): Promise<boolean>
  subscribe(onChange: (creds: TeltonikaCredenciales) => void): () => void
  getSavedData(): Promise<TeltonikaSavedData>
  saveSavedData(data: {
    paramValues: Record<string, string[]>
    presets: TeltonikaSavedPreset[]
  }): Promise<boolean>
  subscribeSavedData(
    onChange: (data: TeltonikaSavedData) => void
  ): () => void
}

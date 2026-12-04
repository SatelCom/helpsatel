// Motor unificado de búsqueda inteligente y generación de comandos Teltonika (setparam / getparam)

import {
  CORE_PARAMETERS,
  RANGE_PARAMETERS,
  TELTONIKA_CATEGORIES,
  type ParamOption,
  type TeltonikaCategoryId,
  type TeltonikaParamDef,
  type TeltonikaRangeDef,
} from "./teltonika/catalog-core"
import { IO_AND_CAN_PARAMETERS } from "./teltonika/catalog-io-can"

export {
  CORE_PARAMETERS,
  RANGE_PARAMETERS,
  TELTONIKA_CATEGORIES,
  type ParamOption,
  type TeltonikaCategoryId,
  type TeltonikaParamDef,
  type TeltonikaRangeDef,
}

// Catálogo maestro completo (todas las 47 páginas del PDF FMC130)
export const ALL_TELTONIKA_PARAMETERS: TeltonikaParamDef[] = [
  ...CORE_PARAMETERS,
  ...IO_AND_CAN_PARAMETERS,
]

export const PARAM_BY_ID: ReadonlyMap<number, TeltonikaParamDef> = new Map(
  ALL_TELTONIKA_PARAMETERS.map((p) => [p.id, p])
)

// Atajos grupales inteligentes (aplican un mismo valor a Home + Roaming + Unknown de una sola vez)
export interface SmartGroupDef {
  key: string
  name: string
  category: TeltonikaCategoryId
  ids: number[]
  defaultValue: string
  unit?: string
  min?: number
  max?: number
  keywords: string
}

export const SMART_PARAM_GROUPS: SmartGroupDef[] = [
  {
    key: "stop_min_period_all",
    name: "On Stop – Min Period (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10000, 10100, 10200],
    defaultValue: "900",
    unit: "s",
    min: 0,
    max: 2592000,
    keywords: "min period stop detenido parada periodo minimo 10000 10100 10200",
  },
  {
    key: "stop_min_saved_all",
    name: "On Stop – Min Saved Records (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10004, 10104, 10204],
    defaultValue: "1",
    min: 1,
    max: 255,
    keywords: "min saved records stop registros guardados parada 10004 10104 10204",
  },
  {
    key: "stop_send_period_all",
    name: "On Stop – Send Period (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10005, 10105, 10205],
    defaultValue: "120",
    unit: "s",
    min: 0,
    max: 2592000,
    keywords: "send period stop envio detenido parada 10005 10105 10205",
  },
  {
    key: "moving_min_period_all",
    name: "Moving – Min Period (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10050, 10150, 10250],
    defaultValue: "60",
    unit: "s",
    min: 0,
    max: 2592000,
    keywords: "min period moving movimiento periodo minimo 10050 10150 10250",
  },
  {
    key: "moving_min_distance_all",
    name: "Moving – Min Distance (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10051, 10151, 10251],
    defaultValue: "100",
    unit: "m",
    min: 0,
    max: 65535,
    keywords: "min distance moving distancia minima movimiento 10051 10151 10251",
  },
  {
    key: "moving_min_angle_all",
    name: "Moving – Min Angle (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10052, 10152, 10252],
    defaultValue: "20",
    unit: "°",
    min: 0,
    max: 180,
    keywords: "min angle moving angulo giro movimiento 10052 10152 10252",
  },
  {
    key: "moving_speed_delta_all",
    name: "Moving – Min Speed Delta (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10053, 10153, 10253],
    defaultValue: "10",
    unit: "km/h",
    min: 0,
    max: 100,
    keywords: "min speed delta moving velocidad cambio 10053 10153 10253",
  },
  {
    key: "moving_min_saved_all",
    name: "Moving – Min Saved Records (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10054, 10154, 10254],
    defaultValue: "1",
    min: 1,
    max: 255,
    keywords: "min saved records moving registros movimiento 10054 10154 10254",
  },
  {
    key: "moving_send_period_all",
    name: "Moving – Send Period (Home + Roaming + Unknown)",
    category: "data_acquisition",
    ids: [10055, 10155, 10255],
    defaultValue: "120",
    unit: "s",
    min: 0,
    max: 2592000,
    keywords: "send period moving envio movimiento 10055 10155 10255",
  },
]

// Sinónimos Español <-> Inglés para encontrar parámetros sin saber su nombre exacto en inglés ni su ID
const SPANISH_SYNONYMS: Array<[RegExp, string]> = [
  [/\bperiodo\b/g, "period"],
  [/\bminimo\b/g, "min"],
  [/\benvio\b/g, "send"],
  [/\bparada\b|\bdetenido\b|\bestacionado\b/g, "stop"],
  [/\bmovimiento\b|\bruta\b/g, "moving movement"],
  [/\bdistancia\b/g, "distance"],
  [/\bangulo\b|\bgiro\b/g, "angle"],
  [/\bvelocidad\b/g, "speed"],
  [/\bexceso\b/g, "overspeeding max speed"],
  [/\bservidor\b|\bip\b|\bdominio\b/g, "server domain"],
  [/\bpuerto\b/g, "port"],
  [/\bignicion\b|\bcontacto\b|\bmotor\b/g, "ignition engine"],
  [/\bvoltaje\b|\bbateria\b/g, "voltage battery"],
  [/\binmovilizador\b|\bcorte\b|\brele\b|\brelay\b/g, "immobilizer dout output"],
  [/\bsalida\b/g, "dout digital output"],
  [/\bentrada\b/g, "din digital analog input"],
  [/\bodometro\b|\bkilometraje\b/g, "odometer mileage"],
  [/\bahorro\b|\bdormir\b|\bsueno\b/g, "sleep"],
  [/\bremolque\b|\bgrua\b/g, "towing"],
  [/\bchoque\b|\bimpacto\b|\bcolision\b/g, "crash"],
  [/\bdesconexion\b|\bdesenchufe\b/g, "unplug"],
  [/\bralenti\b/g, "idling"],
  [/\bcombustible\b|\bgasolina\b|\bpetroleo\b/g, "fuel lls"],
  [/\bpuerta\b/g, "door"],
  [/\bcinturon\b/g, "seatbelt"],
  [/\bgeocerca\b|\bzona\b/g, "geofence zone"],
  [/\bclave\b|\bcontrasena\b/g, "password"],
  [/\busuario\b/g, "login username"],
  [/\bllamada\b|\btelefono\b|\bnumero\b/g, "call number phone"],
]

function normalizeSearchText(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
}

function expandQueryTokens(rawQuery: string): string[] {
  let normalized = normalizeSearchText(rawQuery)
  if (!normalized) return []

  for (const [pattern, replacement] of SPANISH_SYNONYMS) {
    normalized = normalized.replace(pattern, (match) => `${match} ${replacement}`)
  }

  return normalized.split(/\s+/).filter(Boolean)
}

const SEARCH_INDEX = ALL_TELTONIKA_PARAMETERS.map((param) => ({
  param,
  haystack: normalizeSearchText(
    `${param.id} ${param.name} ${param.group} ${param.category}`
  ),
}))

export function searchTeltonikaParameters(
  query: string,
  categoryFilter: TeltonikaCategoryId | "all",
  limit = 120
): {
  smartGroups: SmartGroupDef[]
  params: TeltonikaParamDef[]
  ranges: TeltonikaRangeDef[]
  totalMatched: number
} {
  const cleanQuery = normalizeSearchText(query)
  const rawTokens = cleanQuery ? cleanQuery.split(/\s+/).filter(Boolean) : []

  // Para cada palabra escrita por el usuario, permitimos coincidir con la palabra original O sus sinónimos
  const tokenAlternatives: string[][] = rawTokens.map((tok) => {
    let expanded = tok
    for (const [pattern, replacement] of SPANISH_SYNONYMS) {
      expanded = expanded.replace(pattern, `${tok} ${replacement}`)
    }
    return Array.from(new Set(expanded.split(/\s+/).filter(Boolean)))
  })

  const matchesAllTokens = (haystack: string): boolean => {
    if (tokenAlternatives.length === 0) return true
    return tokenAlternatives.every((alts) =>
      alts.some((alt) => haystack.includes(alt))
    )
  }

  const matchedSmartGroups = SMART_PARAM_GROUPS.filter((sg) => {
    if (categoryFilter !== "all" && sg.category !== categoryFilter) return false
    if (tokenAlternatives.length === 0) {
      return categoryFilter === "data_acquisition"
    }
    return matchesAllTokens(normalizeSearchText(`${sg.name} ${sg.keywords}`))
  })

  const matchedRanges = RANGE_PARAMETERS.filter((rg) => {
    if (categoryFilter !== "all" && rg.category !== categoryFilter) return false
    return matchesAllTokens(
      normalizeSearchText(
        `${rg.startId} ${rg.endId} ${rg.name} ${rg.group} ${rg.description}`
      )
    )
  })

  const scored: Array<{ param: TeltonikaParamDef; score: number }> = []
  for (const entry of SEARCH_INDEX) {
    if (categoryFilter !== "all" && entry.param.category !== categoryFilter) {
      continue
    }
    if (!matchesAllTokens(entry.haystack)) continue

    let score = 0
    if (cleanQuery) {
      const idStr = String(entry.param.id)
      const lowerName = normalizeSearchText(entry.param.name)
      if (idStr === cleanQuery) score += 1000
      else if (idStr.startsWith(cleanQuery)) score += 400
      if (lowerName === cleanQuery) score += 800
      else if (lowerName.includes(cleanQuery)) score += 300
      // Prioriza parámetros generales sobre banderas CAN secundarias cuando coinciden igual
      if (
        entry.param.category === "data_acquisition" ||
        entry.param.category === "gprs" ||
        entry.param.category === "system" ||
        entry.param.category === "features"
      ) {
        score += 40
      }
    }
    scored.push({ param: entry.param, score })
  }

  if (cleanQuery) {
    scored.sort((a, b) => b.score - a.score || a.param.id - b.param.id)
  }

  return {
    smartGroups: matchedSmartGroups,
    params: scored.slice(0, limit).map((s) => s.param),
    ranges: matchedRanges,
    totalMatched: scored.length,
  }
}

// Presets rápidos para operaciones frecuentes de soporte GPS
export interface QuickCommandPreset {
  id: string
  label: string
  description: string
  pairs: Array<{ id: number; value: string }>
}

export const QUICK_COMMAND_PRESETS: QuickCommandPreset[] = [

]

export interface CommandItem {
  id: number
  name: string
  value: string
}

export function formatTeltonikaCommand(
  items: CommandItem[],
  login: string,
  password: string,
  cmdType: "setparam" | "getparam"
): string {
  if (items.length === 0) return ""
  const l = login.trim()
  const p = password.trim()
  const prefix = l || p ? `${l} ${p} ${cmdType} ` : `  ${cmdType} `
  const body =
    cmdType === "setparam"
      ? items.map((i) => `${i.id}:${i.value}`).join(";")
      : items.map((i) => String(i.id)).join(";")
  return `${prefix}${body}`
}

// Unused helper suppressor export check
export { expandQueryTokens }

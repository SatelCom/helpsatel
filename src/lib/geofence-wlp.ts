export interface SourceJsonZoneRaw {
  group_name?: unknown
  name?: unknown
  desc?: unknown
  color?: unknown
  visible?: unknown
  name_visible?: unknown
  area?: unknown
  vertices?: unknown
}

export interface ParsedGeofencePoint {
  x: number
  y: number
  r: number
}

export interface ParsedGeofenceZone {
  index: number
  name: string
  description: string
  groupName: string
  colorHex: string
  wialonColor: number
  nameVisible: boolean
  points: ParsedGeofencePoint[]
}

export interface InvalidGeofenceZone {
  index: number
  name: string
  error: string
}

export interface GeofenceJsonParseResult {
  zones: ParsedGeofenceZone[]
  invalidZones: InvalidGeofenceZone[]
  markersCount: number
  routesCount: number
  fatalError: string | null
}

export interface WialonResourceZone {
  id: number
  n: string
  d: string
  rid: number
  t: number
  w: number
  f: number
  c: number
  tc: number
  ts: number
  min: number
  max: number
  i: number
  libId: number
  path: string
  b: {
    min_x: number
    min_y: number
    max_x: number
    max_y: number
    cen_x: number
    cen_y: number
  }
  p: ParsedGeofencePoint[]
  ct: number
  mt: number
}

export interface WialonResourceWlp {
  type: "avl_resource"
  version: "b4"
  mu: number
  zones: WialonResourceZone[]
}

const DEFAULT_ZONE_WIDTH_METERS = 50
const DEFAULT_ZONE_COLOR_HEX = "#198730"
const DEFAULT_WIALON_COLOR = 2568583984 // 0x99198730 (60% alpha)
const DEFAULT_WIALON_TEXT_COLOR = 16733440 // 0x00FF5500
const DEFAULT_WIALON_ALPHA = 0x99
const METERS_PER_DEGREE_LAT = 110674

function round10(value: number): number {
  return Number(value.toFixed(10))
}

export function normalizeHexColor(rawColor: unknown): {
  colorHex: string
  wialonColor: number
} {
  if (typeof rawColor !== "string") {
    return {
      colorHex: DEFAULT_ZONE_COLOR_HEX,
      wialonColor: DEFAULT_WIALON_COLOR,
    }
  }

  const cleaned = rawColor.trim().replace(/^#/, "")

  let r: number
  let g: number
  let b: number
  let a = DEFAULT_WIALON_ALPHA

  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    r = parseInt(cleaned[0] + cleaned[0], 16)
    g = parseInt(cleaned[1] + cleaned[1], 16)
    b = parseInt(cleaned[2] + cleaned[2], 16)
  } else if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    r = parseInt(cleaned.slice(0, 2), 16)
    g = parseInt(cleaned.slice(2, 4), 16)
    b = parseInt(cleaned.slice(4, 6), 16)
  } else if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
    a = parseInt(cleaned.slice(0, 2), 16)
    r = parseInt(cleaned.slice(2, 4), 16)
    g = parseInt(cleaned.slice(4, 6), 16)
    b = parseInt(cleaned.slice(6, 8), 16)
  } else {
    return {
      colorHex: DEFAULT_ZONE_COLOR_HEX,
      wialonColor: DEFAULT_WIALON_COLOR,
    }
  }

  const hex = `#${[r, g, b]
    .map((v) => v.toString(16).padStart(2, "0").toUpperCase())
    .join("")}`
  const wialonColor = (((a & 0xff) << 24) | (r << 16) | (g << 8) | b) >>> 0

  return { colorHex: hex, wialonColor }
}

function parseBooleanLike(value: unknown, defaultValue = true): boolean {
  if (typeof value === "boolean") return value
  if (typeof value === "number") return value !== 0
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase()
    if (normalized === "false" || normalized === "0" || normalized === "no") {
      return false
    }
    if (normalized === "true" || normalized === "1" || normalized === "yes") {
      return true
    }
  }
  return defaultValue
}

function parseVertices(
  rawVertices: unknown,
  pointRadius = DEFAULT_ZONE_WIDTH_METERS
): { points: ParsedGeofencePoint[]; error: string | null } {
  const coords: Array<{ lat: number; lng: number }> = []

  if (typeof rawVertices === "string") {
    const trimmed = rawVertices.trim()
    if (!trimmed) {
      return { points: [], error: "no contiene coordenadas en 'vertices'." }
    }

    const parts = trimmed
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)

    if (parts.length < 6) {
      return {
        points: [],
        error: "se requieren al menos 3 vértices (6 valores lat/lng).",
      }
    }

    if (parts.length % 2 !== 0) {
      return {
        points: [],
        error: `cantidad impar de valores en 'vertices' (${parts.length}).`,
      }
    }

    for (let i = 0; i < parts.length; i += 2) {
      const lat = Number(parts[i])
      const lng = Number(parts[i + 1])
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return {
          points: [],
          error: `coordenada inválida (${parts[i]}, ${parts[i + 1]}).`,
        }
      }
      coords.push({ lat, lng })
    }
  } else if (Array.isArray(rawVertices)) {
    for (const item of rawVertices) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>
        const lat = Number(rec.lat ?? rec.y)
        const lng = Number(rec.lng ?? rec.lon ?? rec.x)
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < -90 ||
          lat > 90 ||
          lng < -180 ||
          lng > 180
        ) {
          return {
            points: [],
            error: "vértice con latitud/longitud fuera de rango.",
          }
        }
        coords.push({ lat, lng })
      } else {
        return {
          points: [],
          error: "formato de arreglo 'vertices' no reconocido.",
        }
      }
    }
  } else {
    return {
      points: [],
      error: "falta el campo 'vertices'.",
    }
  }

  // En exportaciones JSON tipo places el último punto suele repetir el primero para cerrar el polígono;
  // en Wialon (t = 2, polígono) los puntos en `p` se listan sin duplicar el vértice de cierre.
  while (
    coords.length > 3 &&
    Math.abs(coords[0].lat - coords[coords.length - 1].lat) < 1e-9 &&
    Math.abs(coords[0].lng - coords[coords.length - 1].lng) < 1e-9
  ) {
    coords.pop()
  }

  if (coords.length < 3) {
    return {
      points: [],
      error: "el polígono debe tener al menos 3 vértices distintos.",
    }
  }

  const points: ParsedGeofencePoint[] = coords.map(({ lat, lng }) => ({
    x: lng,
    y: lat,
    r: pointRadius,
  }))

  return { points, error: null }
}

function extractRawZonesContainer(parsed: unknown): {
  rawZones: unknown[] | null
  markersCount: number
  routesCount: number
  error: string | null
} {
  if (Array.isArray(parsed)) {
    return {
      rawZones: parsed,
      markersCount: 0,
      routesCount: 0,
      error: null,
    }
  }

  if (!parsed || typeof parsed !== "object") {
    return {
      rawZones: null,
      markersCount: 0,
      routesCount: 0,
      error: "El archivo JSON no contiene un objeto válido.",
    }
  }

  const root = parsed as Record<string, unknown>

  if (root.type === "avl_resource" && Array.isArray(root.zones)) {
    return {
      rawZones: null,
      markersCount: 0,
      routesCount: 0,
      error: "Este archivo ya se encuentra en formato WLP (avl_resource).",
    }
  }

  if (root.data && typeof root.data === "object") {
    const dataObj = root.data as Record<string, unknown>
    const markersCount = Array.isArray(dataObj.markers)
      ? dataObj.markers.length
      : 0
    const routesCount = Array.isArray(dataObj.routes)
      ? dataObj.routes.length
      : 0

    if (Array.isArray(dataObj.zones)) {
      return {
        rawZones: dataObj.zones,
        markersCount,
        routesCount,
        error: null,
      }
    }
  }

  if (Array.isArray(root.zones)) {
    return {
      rawZones: root.zones,
      markersCount: Array.isArray(root.markers) ? root.markers.length : 0,
      routesCount: Array.isArray(root.routes) ? root.routes.length : 0,
      error: null,
    }
  }

  return {
    rawZones: null,
    markersCount: 0,
    routesCount: 0,
    error:
      "No se encontró la lista de geocercas ('data.zones' o 'zones') en el JSON.",
  }
}

export function parseGeofenceJsonText(jsonText: string): GeofenceJsonParseResult {
  const trimmed = jsonText.trim()
  if (!trimmed) {
    return {
      zones: [],
      invalidZones: [],
      markersCount: 0,
      routesCount: 0,
      fatalError: "El archivo JSON está vacío.",
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return {
      zones: [],
      invalidZones: [],
      markersCount: 0,
      routesCount: 0,
      fatalError: "El archivo no tiene un formato JSON válido.",
    }
  }

  const { rawZones, markersCount, routesCount, error } =
    extractRawZonesContainer(parsed)

  if (error || !rawZones) {
    return {
      zones: [],
      invalidZones: [],
      markersCount,
      routesCount,
      fatalError: error ?? "No se encontraron geocercas en el JSON.",
    }
  }

  if (rawZones.length === 0) {
    return {
      zones: [],
      invalidZones: [],
      markersCount,
      routesCount,
      fatalError: "El archivo JSON no contiene ninguna geocerca en 'zones'.",
    }
  }

  const zones: ParsedGeofenceZone[] = []
  const invalidZones: InvalidGeofenceZone[] = []

  rawZones.forEach((rawItem, idx) => {
    const zoneNum = idx + 1
    if (!rawItem || typeof rawItem !== "object") {
      invalidZones.push({
        index: zoneNum,
        name: `Geocerca #${zoneNum}`,
        error: `Geocerca #${zoneNum}: elemento inválido.`,
      })
      return
    }

    const z = rawItem as SourceJsonZoneRaw
    const rawName = typeof z.name === "string" ? z.name.trim() : ""
    const name = rawName || `Geocerca ${zoneNum}`
    const groupName =
      typeof z.group_name === "string" ? z.group_name.trim() : ""
    const rawDesc = typeof z.desc === "string" ? z.desc.trim() : ""
    const description = rawDesc || groupName

    const { points, error: verticesError } = parseVertices(
      z.vertices,
      DEFAULT_ZONE_WIDTH_METERS
    )

    if (verticesError) {
      invalidZones.push({
        index: zoneNum,
        name,
        error: `Geocerca "${name}": ${verticesError}`,
      })
      return
    }

    const { colorHex, wialonColor } = normalizeHexColor(z.color)
    const nameVisible = parseBooleanLike(z.name_visible, true)

    zones.push({
      index: zoneNum,
      name,
      description,
      groupName,
      colorHex,
      wialonColor,
      nameVisible,
      points,
    })
  })

  return {
    zones,
    invalidZones,
    markersCount,
    routesCount,
    fatalError:
      zones.length === 0 && invalidZones.length > 0
        ? "Ninguna geocerca del archivo tiene vértices válidos."
        : null,
  }
}

function computeZoneBounds(
  points: ParsedGeofencePoint[],
  widthMeters = DEFAULT_ZONE_WIDTH_METERS
): WialonResourceZone["b"] {
  let rawMinX = Infinity
  let rawMaxX = -Infinity
  let rawMinY = Infinity
  let rawMaxY = -Infinity

  for (const pt of points) {
    if (pt.x < rawMinX) rawMinX = pt.x
    if (pt.x > rawMaxX) rawMaxX = pt.x
    if (pt.y < rawMinY) rawMinY = pt.y
    if (pt.y > rawMaxY) rawMaxY = pt.y
  }

  const midLatRad = (((rawMinY + rawMaxY) / 2) * Math.PI) / 180
  const padY = widthMeters / METERS_PER_DEGREE_LAT
  const cosLat = Math.max(Math.cos(midLatRad), 0.01)
  const padX = padY / cosLat

  const min_x = round10(rawMinX - padX)
  const min_y = round10(rawMinY - padY)
  const max_x = round10(rawMaxX + padX)
  const max_y = round10(rawMaxY + padY)
  const cen_x = round10((min_x + max_x) / 2)
  const cen_y = round10((min_y + max_y) / 2)

  return { min_x, min_y, max_x, max_y, cen_x, cen_y }
}

export function buildGeofenceWlpObject(
  zones: ParsedGeofenceZone[],
  timestampSec = Math.floor(Date.now() / 1000)
): WialonResourceWlp {
  const wlpZones: WialonResourceZone[] = zones.map((zone, idx) => ({
    id: idx + 1,
    n: zone.name,
    d: zone.description,
    rid: 0,
    t: 2,
    w: DEFAULT_ZONE_WIDTH_METERS,
    f: zone.nameVisible ? 112 : 48,
    c: zone.wialonColor,
    tc: DEFAULT_WIALON_TEXT_COLOR,
    ts: 12,
    min: 0,
    max: 18,
    i: 4294967295,
    libId: 0,
    path: "",
    b: computeZoneBounds(zone.points, DEFAULT_ZONE_WIDTH_METERS),
    p: zone.points,
    ct: timestampSec,
    mt: timestampSec,
  }))

  return {
    type: "avl_resource",
    version: "b4",
    mu: 3,
    zones: wlpZones,
  }
}

export function buildGeofenceWlpString(
  zones: ParsedGeofenceZone[],
  timestampSec = Math.floor(Date.now() / 1000)
): string {
  return JSON.stringify(buildGeofenceWlpObject(zones, timestampSec))
}

export function toWlpFileName(sourceFileName: string): string {
  const withoutExt = sourceFileName.trim().replace(/\.json$/i, "")
  const sanitized = withoutExt
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, "_")
    .trim()
  return `${sanitized || "geocercas"}.wlp`
}

export function downloadGeofenceWlp(
  zones: ParsedGeofenceZone[],
  sourceFileName: string
): void {
  if (zones.length === 0) return

  const content = buildGeofenceWlpString(zones)
  const blob = new Blob([content], { type: "application/octet-stream" })
  const downloadName = toWlpFileName(sourceFileName)

  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = downloadName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

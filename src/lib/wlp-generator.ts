export const WLP_SUPPORTED_MODELS = [
  "FMB920",
  "FMC125",
  "FMC130",
  "FMC920",
  "FMU130",
] as const

export type WlpSupportedModel = (typeof WLP_SUPPORTED_MODELS)[number]

export interface WlpUnitInputRow {
  lineNumber: number
  rawLine: string
  placa: string
  equipoRaw: string
  modelo: WlpSupportedModel | null
  imei: string
  telefono: string
  isValid: boolean
  error: string | null
}

interface WlpTemplateJson {
  general: {
    n: string
    uid: string
    uid2: string
    ph: string
    ph2: string
    psw: string
    hw: string
  }
  hwConfig: {
    hw: string
    [key: string]: unknown
  }
  profile?: Array<{
    id: number
    n: string
    v: string
    ct: number
    mt: number
  }>
  [key: string]: unknown
}

const templateCache = new Map<WlpSupportedModel, string>()

export function normalizeTeltonikaModel(
  raw: string
): WlpSupportedModel | null {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/^TELTONIKA/i, "")
    .replace(/^MODEL_/i, "")
    .replace(/\.WLP$/i, "")
    .replace(/[\s\-_]+/g, "")

  if ((WLP_SUPPORTED_MODELS as readonly string[]).includes(cleaned)) {
    return cleaned as WlpSupportedModel
  }
  return null
}

export function normalizePhoneForWlp(rawPhone: string): string {
  const cleaned = rawPhone.trim().replace(/[\s\-()]+/g, "")
  if (!cleaned) return ""
  return cleaned.startsWith("+") ? cleaned : `+${cleaned}`
}

function isHeaderRow(cells: string[]): boolean {
  if (cells.length < 2) return false
  const c0 = cells[0].trim().toLowerCase()
  const c1 = cells[1].trim().toLowerCase()
  const headerCol0 = ["placa", "placas", "unidad", "unidades", "vehiculo"]
  const headerCol1 = ["equipo", "equipos", "modelo", "modelos", "gps", "hw"]
  return headerCol0.includes(c0) && headerCol1.includes(c1)
}

function splitRowCells(line: string): string[] {
  if (line.includes("\t")) {
    return line.split("\t").map((c) => c.trim())
  }
  if (line.includes(";")) {
    return line.split(";").map((c) => c.trim())
  }
  if (line.includes(",")) {
    return line.split(",").map((c) => c.trim())
  }
  return line
    .trim()
    .split(/\s+/)
    .map((c) => c.trim())
}

export function parseWlpBulkText(text: string): WlpUnitInputRow[] {
  const rawLines = text.split(/\r?\n/)
  const rows: WlpUnitInputRow[] = []
  let firstContentLineChecked = false

  rawLines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim()
    if (!trimmed) return

    const cells = splitRowCells(trimmed)
    if (!firstContentLineChecked) {
      firstContentLineChecked = true
      if (isHeaderRow(cells)) {
        return
      }
    }

    const lineNumber = idx + 1
    if (cells.length < 3) {
      rows.push({
        lineNumber,
        rawLine: trimmed,
        placa: cells[0] || "",
        equipoRaw: cells[1] || "",
        modelo: null,
        imei: cells[2] || "",
        telefono: cells[3] || "",
        isValid: false,
        error: `Línea ${lineNumber}: faltan columnas (se requiere PLACA, EQUIPO, IMEI y TELÉFONO).`,
      })
      return
    }

    const placa = cells[0].trim().toUpperCase()
    const equipoRaw = cells[1].trim()
    const imei = cells[2].trim().replace(/\s+/g, "")
    const telefono = normalizePhoneForWlp(cells[3] || "")
    const modelo = normalizeTeltonikaModel(equipoRaw)

    if (!placa) {
      rows.push({
        lineNumber,
        rawLine: trimmed,
        placa,
        equipoRaw,
        modelo,
        imei,
        telefono,
        isValid: false,
        error: `Línea ${lineNumber}: la placa está vacía.`,
      })
      return
    }

    if (!modelo) {
      rows.push({
        lineNumber,
        rawLine: trimmed,
        placa,
        equipoRaw,
        modelo: null,
        imei,
        telefono,
        isValid: false,
        error: `Línea ${lineNumber} (${placa}): equipo "${equipoRaw}" no soportado (${WLP_SUPPORTED_MODELS.join(", ")}).`,
      })
      return
    }

    if (!/^\d{8,20}$/.test(imei)) {
      rows.push({
        lineNumber,
        rawLine: trimmed,
        placa,
        equipoRaw,
        modelo,
        imei,
        telefono,
        isValid: false,
        error: `Línea ${lineNumber} (${placa}): IMEI "${imei}" inválido.`,
      })
      return
    }

    rows.push({
      lineNumber,
      rawLine: trimmed,
      placa,
      equipoRaw,
      modelo,
      imei,
      telefono,
      isValid: true,
      error: null,
    })
  })

  return rows
}

async function fetchModelTemplateText(
  model: WlpSupportedModel
): Promise<string> {
  const cached = templateCache.get(model)
  if (cached) return cached

  const res = await fetch(`/template_wialon_lite/MODEL_${model}.wlp`)
  if (!res.ok) {
    throw new Error(`No se pudo cargar la plantilla MODEL_${model}.wlp`)
  }
  const text = await res.text()
  templateCache.set(model, text)
  return text
}

export function buildWlpJsonString(
  templateText: string,
  row: WlpUnitInputRow,
  timestampSec = Math.floor(Date.now() / 1000)
): string {
  const hwName = `Teltonika ${row.modelo}`
  const escapeJsonVal = (val: string) => JSON.stringify(val).slice(1, -1)

  const replacedText = templateText
    .replaceAll("{{PLACA}}", escapeJsonVal(row.placa))
    .replaceAll("{{IMEI}}", escapeJsonVal(row.imei))
    .replaceAll("{{TELEFONO}}", escapeJsonVal(row.telefono))
    .replaceAll("{{EQUIPO}}", escapeJsonVal(hwName))

  const parsed = JSON.parse(replacedText) as WlpTemplateJson

  parsed.general = {
    ...parsed.general,
    n: row.placa,
    uid: row.imei,
    ph: row.telefono,
    hw: hwName,
  }

  parsed.hwConfig = {
    ...parsed.hwConfig,
    hw: hwName,
  }

  if (Array.isArray(parsed.profile) && parsed.profile.length > 0) {
    parsed.profile = parsed.profile.map((item) => ({
      ...item,
      ct: timestampSec,
      mt: timestampSec,
    }))
  }

  return JSON.stringify(parsed)
}

function sanitizeFileName(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1F]+/g, "_").trim() || "UNIDAD"
}

// Tabla CRC-32 estándar (IEEE 802.3) para empaquetado ZIP sin dependencias externas
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function getDosDateTime(date = new Date()): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear())
  const dosDate =
    ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  const dosTime =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    Math.floor(date.getSeconds() / 2)
  return { dosTime, dosDate }
}

export function createZipBlob(
  files: Array<{ fileName: string; content: string }>
): Blob {
  const encoder = new TextEncoder()
  const { dosTime, dosDate } = getDosDateTime()

  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const file of files) {
    const nameBytes = encoder.encode(file.fileName)
    const dataBytes = encoder.encode(file.content)
    const fileCrc = crc32(dataBytes)

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(localHeader.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(6, 0x0800, true) // UTF-8 filename flag
    lv.setUint16(8, 0, true) // STORE (sin compresión)
    lv.setUint16(10, dosTime, true)
    lv.setUint16(12, dosDate, true)
    lv.setUint32(14, fileCrc, true)
    lv.setUint32(18, dataBytes.length, true)
    lv.setUint32(22, dataBytes.length, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true)
    localHeader.set(nameBytes, 30)

    // Central directory file header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(centralHeader.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(8, 0x0800, true)
    cv.setUint16(10, 0, true)
    cv.setUint16(12, dosTime, true)
    cv.setUint16(14, dosDate, true)
    cv.setUint32(16, fileCrc, true)
    cv.setUint32(20, dataBytes.length, true)
    cv.setUint32(24, dataBytes.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true)
    cv.setUint16(32, 0, true)
    cv.setUint16(34, 0, true)
    cv.setUint16(36, 0, true)
    cv.setUint32(38, 0, true)
    cv.setUint32(42, offset, true)
    centralHeader.set(nameBytes, 46)

    localParts.push(localHeader, dataBytes)
    centralParts.push(centralHeader)
    offset += localHeader.length + dataBytes.length
  }

  const centralDirSize = centralParts.reduce((acc, p) => acc + p.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, files.length, true)
  ev.setUint16(10, files.length, true)
  ev.setUint32(12, centralDirSize, true)
  ev.setUint32(16, offset, true)
  ev.setUint16(20, 0, true)

  const totalSize = offset + centralDirSize + eocd.length
  const zipBytes = new Uint8Array(totalSize)
  let pos = 0
  for (const part of localParts) {
    zipBytes.set(part, pos)
    pos += part.length
  }
  for (const part of centralParts) {
    zipBytes.set(part, pos)
    pos += part.length
  }
  zipBytes.set(eocd, pos)

  return new Blob([zipBytes], { type: "application/zip" })
}

export async function generateWlpDownload(
  validRows: WlpUnitInputRow[]
): Promise<void> {
  if (validRows.length === 0) return

  const uniqueModels = Array.from(
    new Set(
      validRows
        .map((r) => r.modelo)
        .filter((m): m is WlpSupportedModel => m !== null)
    )
  )

  await Promise.all(uniqueModels.map((m) => fetchModelTemplateText(m)))

  const nowSec = Math.floor(Date.now() / 1000)
  const usedNames = new Map<string, number>()

  const generatedFiles = validRows.map((row) => {
    const templateText = templateCache.get(row.modelo!)!
    const content = buildWlpJsonString(templateText, row, nowSec)
    const base = sanitizeFileName(row.placa)
    const count = (usedNames.get(base) ?? 0) + 1
    usedNames.set(base, count)
    const fileName = count === 1 ? `${base}.wlp` : `${base}_${count}.wlp`
    return { fileName, content }
  })

  let blob: Blob
  let downloadName: string

  if (generatedFiles.length === 1) {
    blob = new Blob([generatedFiles[0].content], {
      type: "application/octet-stream",
    })
    downloadName = generatedFiles[0].fileName
  } else {
    blob = createZipBlob(generatedFiles)
    const dateTag = new Date().toISOString().slice(0, 10)
    downloadName = `wialon_wlp_${generatedFiles.length}_unidades_${dateTag}.zip`
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = downloadName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

import {
  extractInventarioCodigoSeq,
  type EstadoInventario,
  type InventarioEquipo,
  type ModoControlTipo,
} from "@/lib/repositories"

export interface ParsedInventarioRow {
  tipoEquipo: string
  imeiOrQty: string
  fechaIngreso: string
  estado: EstadoInventario
  codigo: string
}

export interface ResumenEquipoExportItem {
  tipo: string
  modo: ModoControlTipo
  disponible: number
  asignadoMes: number
  historico: number
}

// ============================================================================
// 1. UTILIDADES ZIP / CRC32 LIGERAS PARA GENERAR Y LEER ARCHIVOS .XLSX NATIVOS
// ============================================================================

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

function buildStoredZip(
  files: Array<{ name: string; content: string }>,
  mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
): Blob {
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const file of files) {
    const nameBytes = encoder.encode(file.name)
    const dataBytes = encoder.encode(file.content)
    const checksum = crc32(dataBytes)

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(localHeader.buffer)
    lv.setUint32(0, 0x04034b50, true) // signature
    lv.setUint16(4, 20, true) // version needed (2.0)
    lv.setUint16(6, 0x0800, true) // UTF-8 flag
    lv.setUint16(8, 0, true) // compression = 0 (stored)
    lv.setUint16(10, 0, true) // mod time
    lv.setUint16(12, 0x5921, true) // mod date
    lv.setUint32(14, checksum, true)
    lv.setUint32(18, dataBytes.length, true)
    lv.setUint32(22, dataBytes.length, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true)
    localHeader.set(nameBytes, 30)

    // Central Directory Header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(centralHeader.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true) // version made by
    cv.setUint16(6, 20, true) // version needed
    cv.setUint16(8, 0x0800, true) // UTF-8 flag
    cv.setUint16(10, 0, true) // compression = 0
    cv.setUint16(12, 0, true)
    cv.setUint16(14, 0x5921, true)
    cv.setUint32(16, checksum, true)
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

  let centralSize = 0
  for (const part of centralParts) centralSize += part.length

  // End of Central Directory (22 bytes)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, files.length, true)
  ev.setUint16(10, files.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)
  ev.setUint16(20, 0, true)

  return new Blob(
    [...localParts, ...centralParts, eocd] as BlobPart[],
    {
      type: mimeType,
    }
  )
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

/**
 * Descarga una plantilla Excel (.xlsx) real con:
 * - Hoja 1 (Inventario): TIPO DE EQUIPO | IMEI | FECHA DE INGRESO (el código COD.00000 se genera automáticamente)
 * - Hoja 2 (Tipos): Catálogo completo de tipos predefinidos sin límite de cantidad para la lista desplegable
 * - Formato Texto (@) en IMEI y FECHA DE INGRESO para que Excel no convierta IMEIs de 15 dígitos a notación científica
 */
export function downloadInventarioExcelTemplate(tiposEquipo: string[]): void {
  if (typeof window === "undefined") return

  const cleanTipos = Array.from(
    new Set(tiposEquipo.map((t) => t.trim()).filter(Boolean))
  )

  // Pre-formatear filas 2..101 con estilo Texto (s="2") para proteger IMEIs y Códigos al escribir o pegar en Excel
  const preformattedRows: string[] = []
  for (let r = 2; r <= 101; r++) {
    preformattedRows.push(
      `<row r="${r}"><c r="A${r}" s="2"/><c r="B${r}" s="2"/><c r="C${r}" s="2"/><c r="D${r}" s="2"/><c r="E${r}" s="2"/></row>`
    )
  }

  // Validaciones desplegables en Excel: Columna A -> Tipos!$A$2:$A$(N+1), Columna D -> Sin asignar / Asignado
  const validations: string[] = []
  if (cleanTipos.length > 0) {
    validations.push(
      `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="0" sqref="A2:A500"><formula1>Tipos!$A$2:$A$${cleanTipos.length + 1}</formula1></dataValidation>`
    )
  }
  validations.push(
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="0" sqref="D2:D500"><formula1>&quot;Sin asignar,Asignado&quot;</formula1></dataValidation>`
  )
  const dataValidationXml = `<dataValidations count="${validations.length}">${validations.join("")}</dataValidations>`

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="26" customWidth="1" style="2"/>
    <col min="2" max="2" width="26" customWidth="1" style="2"/>
    <col min="3" max="3" width="18" customWidth="1" style="2"/>
    <col min="4" max="4" width="16" customWidth="1" style="2"/>
    <col min="5" max="5" width="22" customWidth="1" style="2"/>
  </cols>
  <sheetData>
    <row r="1" ht="22" customHeight="1">
      <c r="A1" s="1" t="inlineStr"><is><t>TIPO DE EQUIPO</t></is></c>
      <c r="B1" s="1" t="inlineStr"><is><t>IMEI / CANTIDAD</t></is></c>
      <c r="C1" s="1" t="inlineStr"><is><t>FECHA DE INGRESO</t></is></c>
      <c r="D1" s="1" t="inlineStr"><is><t>ESTADO</t></is></c>
      <c r="E1" s="1" t="inlineStr"><is><t>CODIGO (OPCIONAL)</t></is></c>
    </row>
    ${preformattedRows.join("")}
  </sheetData>
  ${dataValidationXml}
</worksheet>`

  const tiposRowsXml = cleanTipos
    .map(
      (tipo, idx) =>
        `<row r="${idx + 2}"><c r="A${idx + 2}" s="2" t="inlineStr"><is><t>${escapeXml(tipo)}</t></is></c></row>`
    )
    .join("")

  const sheet2Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="28" customWidth="1" style="2"/>
  </cols>
  <sheetData>
    <row r="1" ht="22" customHeight="1">
      <c r="A1" s="1" t="inlineStr"><is><t>TIPOS PREDEFINIDOS</t></is></c>
    </row>
    ${tiposRowsXml}
  </sheetData>
</worksheet>`

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF18181B"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF4F4F5"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left/>
      <right/>
      <top/>
      <bottom style="thin"><color rgb="FFD4D4D8"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center"/>
    </xf>
    <xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Inventario" sheetId="1" r:id="rId1"/>
    <sheet name="Tipos" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`

  const blob = buildStoredZip([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: rootRelsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: stylesXml },
    { name: "xl/worksheets/sheet1.xml", content: sheet1Xml },
    { name: "xl/worksheets/sheet2.xml", content: sheet2Xml },
  ])

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "plantilla_inventario_satelcom.xlsx"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Descarga el reporte completo de Inventario en Excel (.xlsx) con 3 hojas:
 * - Hoja 1 ("Resumen Sencillo"): N° | TIPO DE EQUIPO | SIN ASIGNAR
 * - Hoja 2 ("Resumen"): N° | TIPO DE EQUIPO | MODO DE CONTROL | SIN ASIGNAR | ASIGNADOS | TOTAL + fila TOTAL GENERAL
 * - Hoja 3 ("Inventario"): CODIGO | TIPO DE EQUIPO | MODO | IMEI / SERIE | SIN ASIGNAR | ASIGNADOS | ESTADO | FECHA DE INGRESO
 */
export function downloadInventarioReporteExcel(
  resumen: ResumenEquipoExportItem[],
  equipos: InventarioEquipo[],
  fechaReporte?: string
): void {
  if (typeof window === "undefined") return

  // 1. Construir Hoja 1 ("Resumen Sencillo": solo N°, TIPO DE EQUIPO, SIN ASIGNAR) y Hoja 2 ("Resumen" detallado con Mes Actual e Histórico)
  let totalDisp = 0
  let totalAsigMes = 0
  let totalHist = 0
  const resumenSencilloRowsXml: string[] = []
  const resumenRowsXml: string[] = []

  resumen.forEach((item, idx) => {
    const rowNum = idx + 2
    const subtotal = item.disponible + item.asignadoMes + item.historico
    totalDisp += item.disponible
    totalAsigMes += item.asignadoMes
    totalHist += item.historico
    const modoLabel =
      item.modo === "cantidad" ? "Solo Cantidad" : "Con IMEI / Serie"

    resumenSencilloRowsXml.push(
      `<row r="${rowNum}">` +
        `<c r="A${rowNum}" s="3" t="n"><v>${idx + 1}</v></c>` +
        `<c r="B${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(item.tipo)}</t></is></c>` +
        `<c r="C${rowNum}" s="3" t="n"><v>${item.disponible}</v></c>` +
        `</row>`
    )

    resumenRowsXml.push(
      `<row r="${rowNum}">` +
        `<c r="A${rowNum}" s="3" t="n"><v>${idx + 1}</v></c>` +
        `<c r="B${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(item.tipo)}</t></is></c>` +
        `<c r="C${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(modoLabel)}</t></is></c>` +
        `<c r="D${rowNum}" s="3" t="n"><v>${item.disponible}</v></c>` +
        `<c r="E${rowNum}" s="3" t="n"><v>${item.asignadoMes}</v></c>` +
        `<c r="F${rowNum}" s="3" t="n"><v>${item.historico}</v></c>` +
        `<c r="G${rowNum}" s="3" t="n"><v>${subtotal}</v></c>` +
        `</row>`
    )
  })

  const totalRowNum = resumen.length + 2
  const granTotal = totalDisp + totalAsigMes + totalHist
  resumenRowsXml.push(
    `<row r="${totalRowNum}" ht="20" customHeight="1">` +
      `<c r="A${totalRowNum}" s="1" t="inlineStr"><is><t></t></is></c>` +
      `<c r="B${totalRowNum}" s="1" t="inlineStr"><is><t>TOTAL GENERAL</t></is></c>` +
      `<c r="C${totalRowNum}" s="1" t="inlineStr"><is><t></t></is></c>` +
      `<c r="D${totalRowNum}" s="4" t="n"><v>${totalDisp}</v></c>` +
      `<c r="E${totalRowNum}" s="4" t="n"><v>${totalAsigMes}</v></c>` +
      `<c r="F${totalRowNum}" s="4" t="n"><v>${totalHist}</v></c>` +
      `<c r="G${totalRowNum}" s="4" t="n"><v>${granTotal}</v></c>` +
      `</row>`
  )

  const sheetResumenSencilloXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="8" customWidth="1"/>
    <col min="2" max="2" width="28" customWidth="1"/>
    <col min="3" max="3" width="18" customWidth="1"/>
  </cols>
  <sheetData>
    <row r="1" ht="22" customHeight="1">
      <c r="A1" s="1" t="inlineStr"><is><t>N°</t></is></c>
      <c r="B1" s="1" t="inlineStr"><is><t>TIPO DE EQUIPO</t></is></c>
      <c r="C1" s="1" t="inlineStr"><is><t>SIN ASIGNAR</t></is></c>
    </row>
    ${resumenSencilloRowsXml.join("")}
  </sheetData>
</worksheet>`

  const sheetResumenXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="8" customWidth="1"/>
    <col min="2" max="2" width="28" customWidth="1"/>
    <col min="3" max="3" width="20" customWidth="1"/>
    <col min="4" max="4" width="18" customWidth="1"/>
    <col min="5" max="5" width="22" customWidth="1"/>
    <col min="6" max="6" width="22" customWidth="1"/>
    <col min="7" max="7" width="14" customWidth="1"/>
  </cols>
  <sheetData>
    <row r="1" ht="22" customHeight="1">
      <c r="A1" s="1" t="inlineStr"><is><t>N°</t></is></c>
      <c r="B1" s="1" t="inlineStr"><is><t>TIPO DE EQUIPO</t></is></c>
      <c r="C1" s="1" t="inlineStr"><is><t>MODO DE CONTROL</t></is></c>
      <c r="D1" s="1" t="inlineStr"><is><t>SIN ASIGNAR</t></is></c>
      <c r="E1" s="1" t="inlineStr"><is><t>ASIGNADOS (MES)</t></is></c>
      <c r="F1" s="1" t="inlineStr"><is><t>HISTORICO</t></is></c>
      <c r="G1" s="1" t="inlineStr"><is><t>TOTAL</t></is></c>
    </row>
    ${resumenRowsXml.join("")}
  </sheetData>
</worksheet>`

  // 2. Construir Hoja 2: Datos completos del Inventario ordenados por COD.00001
  const orderedEquipos = [...equipos].sort(
    (a, b) =>
      extractInventarioCodigoSeq(a.codigo) -
      extractInventarioCodigoSeq(b.codigo)
  )

  const inventarioRowsXml = orderedEquipos.map((eq, idx) => {
    const rowNum = idx + 2
    const modoLabel =
      eq.modo === "cantidad" ? "Solo Cantidad" : "Con IMEI / Serie"
    const isDisponible =
      eq.modo === "cantidad"
        ? eq.cantidadDisponible > 0
        : eq.estado === "Disponible"
    const estadoLabel =
      eq.modo === "cantidad"
        ? eq.cantidadDisponible > 0
          ? "Con stock"
          : "Todo asignado"
        : eq.estado === "Disponible"
          ? "Sin asignar"
          : "Asignado"
    const estadoStyle = isDisponible ? "5" : "6"

    return (
      `<row r="${rowNum}">` +
      `<c r="A${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(eq.codigo)}</t></is></c>` +
      `<c r="B${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(eq.tipoEquipo)}</t></is></c>` +
      `<c r="C${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(modoLabel)}</t></is></c>` +
      `<c r="D${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(eq.imei || "-")}</t></is></c>` +
      `<c r="E${rowNum}" s="3" t="n"><v>${eq.cantidadDisponible}</v></c>` +
      `<c r="F${rowNum}" s="3" t="n"><v>${eq.cantidadAsignada}</v></c>` +
      `<c r="G${rowNum}" s="${estadoStyle}" t="inlineStr"><is><t>${escapeXml(estadoLabel)}</t></is></c>` +
      `<c r="H${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(eq.placa || "-")}</t></is></c>` +
      `<c r="I${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(eq.cliente || "-")}</t></is></c>` +
      `<c r="J${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(eq.fechaIngreso)}</t></is></c>` +
      `<c r="K${rowNum}" s="2" t="inlineStr"><is><t>${escapeXml(eq.fechaAsignacion || "-")}</t></is></c>` +
      `</row>`
    )
  })

  const sheetInventarioXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="16" customWidth="1" style="2"/>
    <col min="2" max="2" width="26" customWidth="1" style="2"/>
    <col min="3" max="3" width="18" customWidth="1" style="2"/>
    <col min="4" max="4" width="24" customWidth="1" style="2"/>
    <col min="5" max="5" width="16" customWidth="1"/>
    <col min="6" max="6" width="16" customWidth="1"/>
    <col min="7" max="7" width="16" customWidth="1" style="2"/>
    <col min="8" max="8" width="16" customWidth="1" style="2"/>
    <col min="9" max="9" width="24" customWidth="1" style="2"/>
    <col min="10" max="10" width="18" customWidth="1" style="2"/>
    <col min="11" max="11" width="20" customWidth="1" style="2"/>
  </cols>
  <sheetData>
    <row r="1" ht="22" customHeight="1">
      <c r="A1" s="1" t="inlineStr"><is><t>CODIGO</t></is></c>
      <c r="B1" s="1" t="inlineStr"><is><t>TIPO DE EQUIPO</t></is></c>
      <c r="C1" s="1" t="inlineStr"><is><t>MODO</t></is></c>
      <c r="D1" s="1" t="inlineStr"><is><t>IMEI / SERIE</t></is></c>
      <c r="E1" s="1" t="inlineStr"><is><t>SIN ASIGNAR</t></is></c>
      <c r="F1" s="1" t="inlineStr"><is><t>ASIGNADOS</t></is></c>
      <c r="G1" s="1" t="inlineStr"><is><t>ESTADO</t></is></c>
      <c r="H1" s="1" t="inlineStr"><is><t>PLACA</t></is></c>
      <c r="I1" s="1" t="inlineStr"><is><t>CLIENTE</t></is></c>
      <c r="J1" s="1" t="inlineStr"><is><t>FECHA DE INGRESO</t></is></c>
      <c r="K1" s="1" t="inlineStr"><is><t>FECHA DE ASIGNACION</t></is></c>
    </row>
    ${inventarioRowsXml.join("")}
  </sheetData>
</worksheet>`

  // Estilos:
  // s=0 base | s=1 cabecera texto negrita | s=2 texto (@) | s=3 entero | s=4 total entero negrita | s=5 verde | s=6 rojo
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF18181B"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF065F46"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF9F1239"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF4F4F5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFE4E6"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left/>
      <right/>
      <top style="thin"><color rgb="FFD4D4D8"/></top>
      <bottom style="thin"><color rgb="FFD4D4D8"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center"/>
    </xf>
    <xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="1" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="49" fontId="2" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>
    <xf numFmtId="49" fontId="3" fillId="4" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Resumen Sencillo" sheetId="1" r:id="rId1"/>
    <sheet name="Resumen" sheetId="2" r:id="rId2"/>
    <sheet name="Inventario" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`

  const blob = buildStoredZip([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: rootRelsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: stylesXml },
    { name: "xl/worksheets/sheet1.xml", content: sheetResumenSencilloXml },
    { name: "xl/worksheets/sheet2.xml", content: sheetResumenXml },
    { name: "xl/worksheets/sheet3.xml", content: sheetInventarioXml },
  ])

  const suffix = fechaReporte ? `_${fechaReporte}` : ""
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `inventario_satelcom${suffix}.xlsx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Descarga un documento Word (.docx) nativo con tabla de rotulado para imprimir,
 * recortar y pegar en los equipos (filas alternadas: IMEI seguido de su Código COD.00001).
 */
export function downloadInventarioRotuladoWord(
  equipos: InventarioEquipo[],
  fechaReporte?: string
): void {
  if (typeof window === "undefined") return

  const serialItems = [...equipos]
    .filter(
      (eq) =>
        eq.modo === "serial" &&
        eq.imei.trim().length > 0 &&
        eq.imei.trim() !== "-"
    )
    .sort(
      (a, b) =>
        extractInventarioCodigoSeq(a.codigo) -
        extractInventarioCodigoSeq(b.codigo)
    )

  if (serialItems.length === 0) return

  // Ancho de columna para etiqueta compacta: ~5.5 cm (3120 dxa, donde 1440 dxa = 1 pulgada = 2.54 cm)
  const colWidthDxa = 3120

  const makeRowXml = (text: string) => `
    <w:tr>
      <w:trPr>
        <w:cantSplit/>
      </w:trPr>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${colWidthDxa}" w:type="dxa"/>
        </w:tcPr>
        <w:p>
          <w:pPr>
            <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
          </w:pPr>
          <w:r>
            <w:rPr>
              <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
              <w:b/>
              <w:bCs/>
              <w:sz w:val="22"/>
              <w:szCs w:val="22"/>
              <w:noProof/>
            </w:rPr>
            <w:t>${escapeXml(text)}</w:t>
          </w:r>
        </w:p>
      </w:tc>
    </w:tr>`

  const tableRowsXml: string[] = []
  for (const item of serialItems) {
    tableRowsXml.push(makeRowXml(item.imei))
    tableRowsXml.push(makeRowXml(item.codigo))
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="${colWidthDxa}" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>
          <w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>
          <w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>
          <w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        </w:tblBorders>
        <w:tblCellMar>
          <w:top w:w="50" w:type="dxa"/>
          <w:left w:w="110" w:type="dxa"/>
          <w:bottom w:w="50" w:type="dxa"/>
          <w:right w:w="110" w:type="dxa"/>
        </w:tblCellMar>
      </w:tblPr>
      <w:tblGrid>
        <w:gridCol w:w="${colWidthDxa}"/>
      </w:tblGrid>
      ${tableRowsXml.join("")}
    </w:tbl>
    <w:p/>
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`

  const blob = buildStoredZip(
    [
      { name: "[Content_Types].xml", content: contentTypesXml },
      { name: "_rels/.rels", content: rootRelsXml },
      { name: "word/document.xml", content: documentXml },
    ],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  )

  const suffix = fechaReporte ? `_${fechaReporte}` : ""
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `rotulado_equipos${suffix}.docx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// ============================================================================
// 2. LECTOR DE ARCHIVOS EXCEL (.XLSX) Y TEXTO DELIMITADO (.CSV / .TSV)
// ============================================================================

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(compressed.byteLength)
  copy.set(compressed)
  const stream = new Blob([copy])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
  const ab = await new Response(stream).arrayBuffer()
  return new Uint8Array(ab)
}

async function extractZipEntries(
  buffer: ArrayBuffer
): Promise<Map<string, string>> {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const decoder = new TextDecoder("utf-8")

  // Buscar firma End of Central Directory (0x06054b50)
  let eocdOffset = -1
  const minSearch = Math.max(0, bytes.length - 65557)
  for (let i = bytes.length - 22; i >= minSearch; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset < 0) {
    throw new Error("El archivo .xlsx no tiene un formato ZIP válido.")
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true)
  const centralDirOffset = view.getUint32(eocdOffset + 16, true)

  const entries = new Map<string, string>()
  let ptr = centralDirOffset

  for (let idx = 0; idx < totalEntries; idx++) {
    if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) {
      break
    }
    const compressionMethod = view.getUint16(ptr + 10, true)
    const compressedSize = view.getUint32(ptr + 20, true)
    const fileNameLen = view.getUint16(ptr + 28, true)
    const extraLen = view.getUint16(ptr + 30, true)
    const commentLen = view.getUint16(ptr + 32, true)
    const localHeaderOffset = view.getUint32(ptr + 42, true)

    const fileName = decoder.decode(
      bytes.subarray(ptr + 46, ptr + 46 + fileNameLen)
    )
    ptr += 46 + fileNameLen + extraLen + commentLen

    // Solo descomprimir archivos XML necesarios de Excel
    if (
      !fileName.endsWith(".xml") &&
      !fileName.endsWith(".rels")
    ) {
      continue
    }

    if (
      localHeaderOffset + 30 > bytes.length ||
      view.getUint32(localHeaderOffset, true) !== 0x04034b50
    ) {
      continue
    }
    const localNameLen = view.getUint16(localHeaderOffset + 26, true)
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true)
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen
    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize)

    let contentBytes: Uint8Array
    if (compressionMethod === 0) {
      contentBytes = rawSlice
    } else if (compressionMethod === 8) {
      contentBytes = await inflateRawBytes(rawSlice)
    } else {
      continue
    }

    entries.set(fileName.replace(/^\/+/, ""), decoder.decode(contentBytes))
  }

  return entries
}

function columnLettersToIndex(cellRef: string): number {
  const match = cellRef.match(/^[A-Za-z]+/)
  if (!match) return -1
  const letters = match[0].toUpperCase()
  let col = 0
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64)
  }
  return col - 1
}

function queryTagLocal(
  parent: Document | Element,
  localName: string
): Element[] {
  const byNs = parent.getElementsByTagNameNS("*", localName)
  if (byNs && byNs.length > 0) return Array.from(byNs)
  return Array.from(parent.getElementsByTagName(localName))
}

function resolveFirstWorksheetXml(
  entries: Map<string, string>,
  parser: DOMParser
): string | undefined {
  const workbookXml = entries.get("xl/workbook.xml")
  const relsXml = entries.get("xl/_rels/workbook.xml.rels")
  if (workbookXml && relsXml) {
    const wbDoc = parser.parseFromString(workbookXml, "application/xml")
    const sheets = queryTagLocal(wbDoc, "sheet")
    const firstSheet = sheets[0]
    const rId =
      firstSheet?.getAttribute("r:id") ||
      firstSheet?.getAttributeNS(
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "id"
      )
    if (rId) {
      const relsDoc = parser.parseFromString(relsXml, "application/xml")
      const relNodes = queryTagLocal(relsDoc, "Relationship")
      const targetRel = relNodes.find((n) => n.getAttribute("Id") === rId)
      const target = targetRel?.getAttribute("Target")
      if (target) {
        const cleanPath = target.startsWith("/")
          ? target.replace(/^\/+/, "")
          : `xl/${target.replace(/^\.\/+/, "")}`
        const found = entries.get(cleanPath)
        if (found) return found
      }
    }
  }

  return (
    entries.get("xl/worksheets/sheet1.xml") ??
    Array.from(entries.entries()).find(
      ([key]) => key.startsWith("xl/worksheets/") && key.endsWith(".xml")
    )?.[1]
  )
}

function parseXmlGridFromXlsx(entries: Map<string, string>): string[][] {
  const parser = new DOMParser()

  // 1. Shared Strings (soporta prefijos de namespace XML como <x:si>, <x:t>)
  const sharedStrings: string[] = []
  const sharedXml = entries.get("xl/sharedStrings.xml")
  if (sharedXml) {
    const doc = parser.parseFromString(sharedXml, "application/xml")
    const siNodes = queryTagLocal(doc, "si")
    for (const si of siNodes) {
      const tNodes = queryTagLocal(si, "t")
      sharedStrings.push(tNodes.map((t) => t.textContent ?? "").join(""))
    }
  }

  // 2. Determinar la primera hoja real del libro
  const sheetXml = resolveFirstWorksheetXml(entries, parser)
  if (!sheetXml) {
    throw new Error("No se encontró ninguna hoja de datos en el archivo Excel.")
  }

  const sheetDoc = parser.parseFromString(sheetXml, "application/xml")
  const rowNodes = queryTagLocal(sheetDoc, "row")
  const grid: string[][] = []

  for (const rowNode of rowNodes) {
    const cellNodes = queryTagLocal(rowNode, "c")
    const rowValues: string[] = []
    let sequentialCol = 0

    for (const cell of cellNodes) {
      const ref = cell.getAttribute("r") || ""
      const parsedCol = ref ? columnLettersToIndex(ref) : -1
      const colIdx = parsedCol >= 0 ? parsedCol : sequentialCol
      sequentialCol = colIdx + 1

      const cellType = cell.getAttribute("t") || ""
      let textValue = ""

      if (cellType === "inlineStr") {
        const tNodes = queryTagLocal(cell, "t")
        textValue = tNodes.map((t) => t.textContent ?? "").join("")
      } else {
        const vNode = queryTagLocal(cell, "v")[0]
        const rawVal = vNode?.textContent ?? ""
        if (cellType === "s") {
          const sIdx = Number(rawVal)
          textValue =
            Number.isFinite(sIdx) && sharedStrings[sIdx] !== undefined
              ? sharedStrings[sIdx]
              : rawVal
        } else {
          textValue = rawVal
        }
      }

      while (rowValues.length <= colIdx) rowValues.push("")
      rowValues[colIdx] = textValue.trim()
    }

    grid.push(rowValues)
  }

  return grid
}

function parseDelimitedText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n")
  const lines = clean.split("\n").filter((l) => l.trim().length > 0)
  if (lines.length === 0) return []

  // Detectar delimitador predominante en la primera línea: tabulador, punto y coma (Excel ES) o coma
  const first = lines[0]
  const tabCount = (first.match(/\t/g) || []).length
  const semiCount = (first.match(/;/g) || []).length
  const commaCount = (first.match(/,/g) || []).length
  const delimiter =
    tabCount >= semiCount && tabCount >= commaCount && tabCount > 0
      ? "\t"
      : semiCount >= commaCount && semiCount > 0
        ? ";"
        : ","

  return lines.map((line) => {
    const row: string[] = []
    let current = ""
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (ch === delimiter && !inQuotes) {
        row.push(current.trim())
        current = ""
      } else {
        current += ch
      }
    }
    row.push(current.trim())
    return row
  })
}

function normalizeDateValue(raw: string, fallbackDate: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return fallbackDate

  // 1. YYYY-MM-DD o YYYY/MM/DD
  const isoMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (isoMatch) {
    const [, y, m, d] = isoMatch
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`
  }

  // 2. DD/MM/YYYY o DD-MM-YYYY
  const latamMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/)
  if (latamMatch) {
    const [, d, m, y] = latamMatch
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`
  }

  // 3. Serial numérico de fecha de Excel (ej. 45292 -> fecha)
  if (/^\d{5}(\.\d+)?$/.test(trimmed)) {
    const serial = Number(trimmed)
    if (serial > 30000 && serial < 70000) {
      const utcMs = Math.round((serial - 25569) * 86400 * 1000)
      const dt = new Date(utcMs)
      if (!Number.isNaN(dt.getTime())) {
        const y = dt.getUTCFullYear()
        const m = String(dt.getUTCMonth() + 1).padStart(2, "0")
        const d = String(dt.getUTCDate()).padStart(2, "0")
        return `${y}-${m}-${d}`
      }
    }
  }

  return fallbackDate
}

function normalizeImeiValue(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ""
  // Si Excel guardó un número entero en notación científica (ej. 3.5401811641282E+14), expandir si es posible
  if (/^\d+(\.\d+)?[eE]\+\d+$/.test(trimmed)) {
    const num = Number(trimmed)
    if (Number.isFinite(num)) {
      return Math.round(num).toString()
    }
  }
  // Quitar ".0" final si Excel trató un entero como flotante
  return trimmed.replace(/\.0+$/, "")
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function parseEstadoValue(raw: string): EstadoInventario {
  const clean = normalizeHeaderKey(raw)
  if (
    clean.includes("asignad") ||
    clean.includes("utilizad") ||
    clean.includes("usad") ||
    clean === "rojo"
  ) {
    return "Asignado"
  }
  return "Disponible"
}

function mapGridToInventarioRows(
  grid: string[][],
  defaultDate: string
): ParsedInventarioRow[] {
  const nonEmptyRows = grid.filter((row) =>
    row.some((cell) => cell.trim().length > 0)
  )
  if (nonEmptyRows.length === 0) return []

  // Detectar si la primera fila es cabecera
  const firstNormalized = nonEmptyRows[0].map(normalizeHeaderKey)
  const looksLikeHeader = firstNormalized.some(
    (h) =>
      h.includes("tipo") ||
      h.includes("equipo") ||
      h.includes("modelo") ||
      h.includes("imei") ||
      h.includes("cantidad") ||
      h.includes("fecha") ||
      h.includes("estado")
  )

  let tipoIdx = 0
  let imeiIdx = 1
  let fechaIdx = 2
  let estadoIdx = 3
  let codigoIdx = 4

  if (looksLikeHeader) {
    const foundTipo = firstNormalized.findIndex(
      (h) => h.includes("tipo") || h.includes("equipo") || h.includes("modelo")
    )
    const foundImei = firstNormalized.findIndex(
      (h) =>
        h.includes("imei") ||
        h.includes("serie") ||
        h.includes("cantidad")
    )
    const foundFecha = firstNormalized.findIndex(
      (h) => h.includes("fecha") || h.includes("ingreso")
    )
    const foundEstado = firstNormalized.findIndex((h) => h.includes("estado"))
    const foundCodigo = firstNormalized.findIndex(
      (h) => h.includes("codigo") || h === "cod"
    )

    if (foundTipo >= 0) tipoIdx = foundTipo
    if (foundImei >= 0) imeiIdx = foundImei
    if (foundFecha >= 0) fechaIdx = foundFecha
    if (foundEstado >= 0) estadoIdx = foundEstado
    if (foundCodigo >= 0) codigoIdx = foundCodigo
    else codigoIdx = -1
  }

  const dataRows = looksLikeHeader ? nonEmptyRows.slice(1) : nonEmptyRows
  const result: ParsedInventarioRow[] = []

  for (const row of dataRows) {
    const tipoEquipo = (row[tipoIdx] ?? "").trim()
    const imeiOrQty = normalizeImeiValue(row[imeiIdx] ?? "")
    const rawFecha = (row[fechaIdx] ?? "").trim()
    const rawEstado = (row[estadoIdx] ?? "").trim()
    const codigo = codigoIdx >= 0 ? (row[codigoIdx] ?? "").trim() : ""

    // Ignorar filas completamente en blanco
    if (!tipoEquipo && !imeiOrQty && !rawFecha && !codigo) continue

    result.push({
      tipoEquipo,
      imeiOrQty,
      fechaIngreso: normalizeDateValue(rawFecha, defaultDate),
      estado: parseEstadoValue(rawEstado),
      codigo,
    })
  }

  return result
}

export async function parseInventarioExcelFile(
  file: File,
  defaultDate: string
): Promise<ParsedInventarioRow[]> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)

  // Firma PK\x03\x04 -> Archivo .xlsx (ZIP OOXML)
  const isZipXlsx =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04

  if (isZipXlsx) {
    const entries = await extractZipEntries(buffer)
    const grid = parseXmlGridFromXlsx(entries)
    return mapGridToInventarioRows(grid, defaultDate)
  }

  // Fallback para .csv / .tsv / .txt
  const text = new TextDecoder("utf-8").decode(bytes)
  const grid = parseDelimitedText(text)
  return mapGridToInventarioRows(grid, defaultDate)
}

"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  type GeofenceJsonParseResult,
  downloadGeofenceWlp,
  parseGeofenceJsonText,
  toWlpFileName,
} from "@/lib/geofence-wlp"
import {
  AlertCircle,
  Download,
  FileJson,
  MapPin,
  Upload,
  X,
} from "lucide-react"

export function GeofenceJsonToWlp() {
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = React.useState<string>("")
  const [parseResult, setParseResult] =
    React.useState<GeofenceJsonParseResult | null>(null)
  const [isDragging, setIsDragging] = React.useState(false)
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null)

  const validZones = parseResult?.zones ?? []
  const invalidZones = parseResult?.invalidZones ?? []
  const fatalError = runtimeError ?? parseResult?.fatalError ?? null

  async function processFile(file: File) {
    setRuntimeError(null)
    setFileName(file.name)
    try {
      const text = await file.text()
      const result = parseGeofenceJsonText(text)
      setParseResult(result)
    } catch (err) {
      setParseResult(null)
      setRuntimeError(
        err instanceof Error
          ? err.message
          : "No se pudo leer el archivo seleccionado."
      )
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    void processFile(file)
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (!file) return
    void processFile(file)
  }

  function handleClear() {
    setFileName("")
    setParseResult(null)
    setRuntimeError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  function handleDownload() {
    if (validZones.length === 0) return
    setRuntimeError(null)
    try {
      downloadGeofenceWlp(validZones, fileName || "geocercas.json")
    } catch (err) {
      setRuntimeError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al generar el archivo .wlp."
      )
    }
  }

  const outputFileName = fileName ? toWlpFileName(fileName) : "geocercas.wlp"

  return (
    <div className="flex flex-col justify-between rounded-xl border bg-card p-6 shadow-xs">
      <div>
        <div className="mb-5 flex items-center gap-3 border-b pb-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <MapPin className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Conversor Geocercas JSON a WLP
            </h2>
            <p className="text-xs text-muted-foreground">
              Sube tu archivo .json de geocercas para exportarlas en un .wlp de
              Wialon.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor="geofence-json-input"
              className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
            >
              Archivo JSON
            </Label>
            {fileName && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
                Limpiar
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            id="geofence-json-input"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="sr-only"
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                fileInputRef.current?.click()
              }
            }}
            onDragOver={(e) => {
              e.preventDefault()
              if (!isDragging) setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex min-h-[104px] cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-3 text-center transition-colors ${
              isDragging
                ? "border-emerald-500 bg-emerald-500/10"
                : fileName
                  ? "border-border bg-muted/20 hover:bg-muted/35"
                  : "border-border bg-muted/10 hover:border-emerald-500/50 hover:bg-muted/25"
            }`}
          >
            {!fileName ? (
              <div className="flex flex-col items-center gap-1.5">
                <Upload className="size-5 text-muted-foreground" />
                <p className="text-xs font-medium text-foreground">
                  Haz clic o arrastra tu archivo{" "}
                  <span className="font-mono font-semibold">.json</span> aquí
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Convierte una o múltiples geocercas en un solo archivo .wlp
                </p>
              </div>
            ) : (
              <div className="flex w-full flex-col items-center gap-2">
                <div className="flex max-w-full items-center gap-2 text-xs font-semibold text-foreground">
                  <FileJson className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate font-mono">{fileName}</span>
                </div>

                {validZones.length > 0 && (
                  <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
                    {validZones.slice(0, 5).map((zone) => (
                      <span
                        key={`${zone.index}-${zone.name}`}
                        className="inline-flex max-w-[150px] items-center gap-1.5 rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-2xs"
                        title={`${zone.name} (${zone.points.length} vértices)`}
                      >
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: zone.colorHex }}
                        />
                        <span className="truncate">{zone.name}</span>
                      </span>
                    ))}
                    {validZones.length > 5 && (
                      <span className="rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        +{validZones.length - 5} más
                      </span>
                    )}
                  </div>
                )}

                <span className="text-[11px] text-muted-foreground">
                  Haz clic para seleccionar otro archivo
                </span>
              </div>
            )}
          </div>

          {(fatalError || invalidZones.length > 0) && (
            <div className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {fatalError && (
                <div className="flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{fatalError}</span>
                </div>
              )}
              {invalidZones.slice(0, 3).map((inv) => (
                <div key={inv.index} className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  <span>{inv.error}</span>
                </div>
              ))}
              {invalidZones.length > 3 && (
                <p className="pl-5 text-[11px] opacity-80">
                  +{invalidZones.length - 3} geocerca(s) más con observación.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3.5 py-2.5">
        <div className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {validZones.length > 0 ? (
            <span>
              <strong className="font-semibold text-foreground">
                {validZones.length}
              </strong>{" "}
              {validZones.length === 1
                ? `geocerca lista (${outputFileName})`
                : `geocercas listas (${outputFileName})`}
            </span>
          ) : (
            <span>Formato: JSON (zones) → WLP (avl_resource)</span>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          disabled={validZones.length === 0}
          onClick={handleDownload}
          className="bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <Download className="size-3.5" />
          {validZones.length <= 1
            ? "Descargar .WLP"
            : `Descargar .WLP (${validZones.length})`}
        </Button>
      </div>
    </div>
  )
}

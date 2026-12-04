"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  WLP_SUPPORTED_MODELS,
  generateWlpDownload,
  parseWlpBulkText,
} from "@/lib/wlp-generator"
import { AlertCircle, Download, FileCode2, Loader2, X } from "lucide-react"

export function WlpGenerator() {
  const [wlpInput, setWlpInput] = React.useState("")
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null)

  const wlpRows = React.useMemo(() => parseWlpBulkText(wlpInput), [wlpInput])
  const validRows = React.useMemo(
    () => wlpRows.filter((r) => r.isValid),
    [wlpRows]
  )
  const invalidRows = React.useMemo(
    () => wlpRows.filter((r) => !r.isValid),
    [wlpRows]
  )

  async function handleGenerate() {
    if (validRows.length === 0 || isGenerating) return
    setRuntimeError(null)
    setIsGenerating(true)
    try {
      await generateWlpDownload(validRows)
    } catch (err) {
      setRuntimeError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al generar los archivos .wlp."
      )
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="flex flex-col justify-between rounded-xl border bg-card p-6 shadow-xs">
      <div>
        <div className="mb-5 flex items-center gap-3 border-b pb-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <FileCode2 className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Generador Masivo WLP
            </h2>
            <p className="text-xs text-muted-foreground">
              Pega tus filas (PLACA · EQUIPO · IMEI · TELÉFONO) para generar los
              archivos .wlp.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor="wlp-bulk-input"
              className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
            >
              Listado de Unidades
            </Label>
            {wlpInput && (
              <button
                type="button"
                onClick={() => {
                  setWlpInput("")
                  setRuntimeError(null)
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
                Limpiar
              </button>
            )}
          </div>

          <Textarea
            id="wlp-bulk-input"
            value={wlpInput}
            onChange={(e) => {
              setWlpInput(e.target.value)
              if (runtimeError) setRuntimeError(null)
            }}
            placeholder={"B0L-765\tFMB920\t354018116412820\t345901014225739"}
            rows={4}
            className="min-h-[104px] resize-y font-mono text-xs leading-relaxed"
            spellCheck={false}
          />

          {(invalidRows.length > 0 || runtimeError) && (
            <div className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {runtimeError && (
                <div className="flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{runtimeError}</span>
                </div>
              )}
              {invalidRows.slice(0, 3).map((errRow) => (
                <div
                  key={errRow.lineNumber}
                  className="flex items-start gap-2"
                >
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  <span>{errRow.error}</span>
                </div>
              ))}
              {invalidRows.length > 3 && (
                <p className="pl-5 text-[11px] opacity-80">
                  +{invalidRows.length - 3} línea(s) más con observación.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3.5 py-2.5">
        <div className="text-xs text-muted-foreground">
          {validRows.length > 0 ? (
            <span>
              <strong className="font-semibold text-foreground">
                {validRows.length}
              </strong>{" "}
              {validRows.length === 1
                ? `unidad lista (${validRows[0].placa}.wlp)`
                : "unidades listas para exportar"}
            </span>
          ) : (
            <span>Modelos: {WLP_SUPPORTED_MODELS.join(", ")}</span>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          disabled={validRows.length === 0 || isGenerating}
          onClick={() => void handleGenerate()}
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          {isGenerating ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Generando...
            </>
          ) : (
            <>
              <Download className="size-3.5" />
              {validRows.length <= 1
                ? "Descargar .WLP"
                : `Descargar ${validRows.length} .WLP (.ZIP)`}
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, Check, Copy, Cpu, X } from "lucide-react"

interface IbuttonResult {
  isReady: boolean
  error: string | null
  normal: string
  inversa: string
}

function transformIbuttonHex(input: string): IbuttonResult {
  const trimmed = input.trim()
  if (!trimmed) {
    return { isReady: false, error: null, normal: "", inversa: "" }
  }

  const stripped = trimmed
    .replace(/^0x/i, "")
    .replace(/[\s\-:.,;_]+/g, "")
    .toUpperCase()

  if (!stripped || !/^[0-9A-F]+$/.test(stripped)) {
    return {
      isReady: false,
      error: "Solo se permiten caracteres hexadecimales (0-9, A-F).",
      normal: "",
      inversa: "",
    }
  }

  if (stripped.length % 2 !== 0) {
    return {
      isReady: false,
      error: `Cantidad impar (${stripped.length} caracteres). Completa el par hexadecimal.`,
      normal: "",
      inversa: "",
    }
  }

  const bytes: string[] = []
  for (let i = 0; i < stripped.length; i += 2) {
    bytes.push(stripped.slice(i, i + 2))
  }

  return {
    isReady: true,
    error: null,
    normal: bytes.join(""),
    inversa: [...bytes].reverse().join(""),
  }
}

export function IbuttonTransformer() {
  const [inputCode, setInputCode] = React.useState("")
  const [copiedField, setCopiedField] = React.useState<
    "normal" | "inversa" | null
  >(null)

  const result = React.useMemo(
    () => transformIbuttonHex(inputCode),
    [inputCode]
  )

  function handleCopy(field: "normal" | "inversa", value: string) {
    if (!value) return
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(value)
    }
    setCopiedField(field)
    setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev))
    }, 1500)
  }

  return (
    <div className="flex flex-col justify-between rounded-xl border bg-card p-6 shadow-xs">
      <div>
        <div className="mb-5 flex items-center gap-3 border-b pb-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Cpu className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Transformador iButton
            </h2>
            <p className="text-xs text-muted-foreground">
              Convierte el código hexadecimal a su formato normal e inverso.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="ibutton-input"
            className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
          >
            Código iButton
          </Label>
          <div className="relative">
            <Input
              id="ibutton-input"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Ej: 4C00000025F753"
              className="h-11 pr-9 font-mono text-base font-semibold tracking-wider uppercase"
              autoComplete="off"
              spellCheck={false}
            />
            {inputCode && (
              <button
                type="button"
                onClick={() => setInputCode("")}
                title="Limpiar"
                className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {result.error && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertCircle className="size-4 shrink-0" />
              <span>{result.error}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col justify-between gap-2.5 rounded-lg border bg-muted/20 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Normal
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={!result.isReady}
              onClick={() => handleCopy("normal", result.normal)}
            >
              {copiedField === "normal" ? (
                <>
                  <Check className="size-3 text-emerald-600" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  Copiar
                </>
              )}
            </Button>
          </div>
          <span
            className={`truncate font-mono text-base font-bold tracking-wider ${result.isReady
              ? "select-all text-foreground"
              : "text-muted-foreground/40"
              }`}
          >
            {result.isReady ? result.normal : "—"}
          </span>
        </div>

        <div className="flex flex-col justify-between gap-2.5 rounded-lg border bg-muted/20 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Inversa
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={!result.isReady}
              onClick={() => handleCopy("inversa", result.inversa)}
            >
              {copiedField === "inversa" ? (
                <>
                  <Check className="size-3 text-emerald-600" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  Copiar
                </>
              )}
            </Button>
          </div>
          <span
            className={`truncate font-mono text-base font-bold tracking-wider ${result.isReady
              ? "select-all text-emerald-600 dark:text-emerald-400"
              : "text-muted-foreground/40"
              }`}
          >
            {result.isReady ? result.inversa : "—"}
          </span>
        </div>
      </div>
    </div>
  )
}

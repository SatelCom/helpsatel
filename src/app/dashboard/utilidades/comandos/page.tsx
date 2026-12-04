"use client"

import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  teltonikaConfigRepository,
  type TeltonikaCredenciales,
  type TeltonikaSavedData,
  type TeltonikaSavedPreset,
} from "@/lib/repositories"
import {
  ALL_TELTONIKA_PARAMETERS,
  PARAM_BY_ID,
  QUICK_COMMAND_PRESETS,
  TELTONIKA_CATEGORIES,
  formatTeltonikaCommand,
  searchTeltonikaParameters,
  type CommandItem,
  type QuickCommandPreset,
  type SmartGroupDef,
  type TeltonikaCategoryId,
  type TeltonikaParamDef,
  type TeltonikaRangeDef,
} from "@/lib/teltonika-parameters"
import {
  Bookmark,
  BookmarkPlus,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from "lucide-react"

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  TELTONIKA_CATEGORIES.map((c) => [c.id, c.label])
)

export default function ComandosUtilidadPage() {
  // Credenciales compartidas en Supabase (accesibles por todo el personal)
  const [creds, setCreds] = React.useState<TeltonikaCredenciales>({
    login: "",
    password: "",
  })
  const [credsDialogOpen, setCredsDialogOpen] = React.useState(false)
  const [draftLogin, setDraftLogin] = React.useState("")
  const [draftPassword, setDraftPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(true)
  const [savingCreds, setSavingCreds] = React.useState(false)

  // Valores frecuentes por parámetro y bloques guardados en Supabase
  const [savedData, setSavedData] = React.useState<TeltonikaSavedData>({
    paramValues: {},
    presets: [],
  })
  const [presetDialogOpen, setPresetDialogOpen] = React.useState(false)
  const [presetNameDraft, setPresetNameDraft] = React.useState("")
  const [savingPreset, setSavingPreset] = React.useState(false)

  // Buscador inteligente (Panel Izquierdo)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<
    TeltonikaCategoryId | "all"
  >("all")

  // Borradores rápidos de valor por fila en el buscador
  const [rowDrafts, setRowDrafts] = React.useState<Record<number, string>>({})
  const [groupDrafts, setGroupDrafts] = React.useState<Record<string, string>>(
    {}
  )
  const [rangeDrafts, setRangeDrafts] = React.useState<Record<number, string>>(
    {}
  )

  // Constructor de comando activo (Panel Derecho)
  const [commandItems, setCommandItems] = React.useState<CommandItem[]>([])
  const [cmdType, setCmdType] = React.useState<"setparam" | "getparam">(
    "setparam"
  )
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    let active = true
    void teltonikaConfigRepository.getCredenciales().then((loaded) => {
      if (active) setCreds(loaded)
    })
    void teltonikaConfigRepository.getSavedData().then((loaded) => {
      if (active) setSavedData(loaded)
    })

    const unsubCreds = teltonikaConfigRepository.subscribe((updated) => {
      if (active) setCreds(updated)
    })
    const unsubSaved = teltonikaConfigRepository.subscribeSavedData(
      (updated) => {
        if (active) setSavedData(updated)
      }
    )

    return () => {
      active = false
      unsubCreds()
      unsubSaved()
    }
  }, [])

  const searchResults = React.useMemo(
    () => searchTeltonikaParameters(searchQuery, selectedCategory, 100),
    [searchQuery, selectedCategory]
  )

  const queuedMap = React.useMemo(
    () => new Map(commandItems.map((item) => [item.id, item.value])),
    [commandItems]
  )

  function openCredsDialog() {
    setDraftLogin(creds.login)
    setDraftPassword(creds.password)
    setCredsDialogOpen(true)
  }

  async function handleSaveCreds(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const cleanLogin = draftLogin.trim().replace(/\s+/g, "")
    const cleanPassword = draftPassword.trim().replace(/\s+/g, "")
    setSavingCreds(true)
    try {
      await teltonikaConfigRepository.saveCredenciales({
        login: cleanLogin,
        password: cleanPassword,
      })
      setCreds({
        login: cleanLogin,
        password: cleanPassword,
        updatedAt: new Date().toISOString(),
      })
      setCredsDialogOpen(false)
    } finally {
      setSavingCreds(false)
    }
  }

  // Guardar / quitar un valor frecuente para un Parameter ID específico (ej. dominio #2004 o puerto #2005)
  function toggleSavedParamValue(paramId: number, rawValue: string) {
    const cleanVal = rawValue.trim()
    if (!cleanVal) return

    const key = String(paramId)
    const currentList = savedData.paramValues[key] ?? []
    const exists = currentList.includes(cleanVal)
    const nextList = exists
      ? currentList.filter((v) => v !== cleanVal)
      : [...currentList, cleanVal]

    const nextParamValues = { ...savedData.paramValues }
    if (nextList.length > 0) {
      nextParamValues[key] = nextList
    } else {
      delete nextParamValues[key]
    }

    const nextData: TeltonikaSavedData = {
      ...savedData,
      paramValues: nextParamValues,
    }
    setSavedData(nextData)
    void teltonikaConfigRepository.saveSavedData({
      paramValues: nextData.paramValues,
      presets: nextData.presets,
    })
  }

  function removeSavedParamValue(paramId: number, valToRemove: string) {
    const key = String(paramId)
    const currentList = savedData.paramValues[key] ?? []
    const nextList = currentList.filter((v) => v !== valToRemove)
    const nextParamValues = { ...savedData.paramValues }
    if (nextList.length > 0) {
      nextParamValues[key] = nextList
    } else {
      delete nextParamValues[key]
    }

    const nextData: TeltonikaSavedData = {
      ...savedData,
      paramValues: nextParamValues,
    }
    setSavedData(nextData)
    void teltonikaConfigRepository.saveSavedData({
      paramValues: nextData.paramValues,
      presets: nextData.presets,
    })
  }

  // Guardar combinación actual del Constructor como bloque reutilizable en BD
  async function handleSavePreset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const cleanName = presetNameDraft.trim()
    if (!cleanName || commandItems.length === 0) return

    setSavingPreset(true)
    try {
      const newPreset: TeltonikaSavedPreset = {
        id: `prs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nombre: cleanName,
        cmdType,
        items: commandItems.map((i) => ({ id: i.id, value: i.value })),
      }
      const nextPresets = [...savedData.presets, newPreset]
      const nextData: TeltonikaSavedData = {
        ...savedData,
        presets: nextPresets,
      }
      setSavedData(nextData)
      await teltonikaConfigRepository.saveSavedData({
        paramValues: nextData.paramValues,
        presets: nextPresets,
      })
      setPresetNameDraft("")
      setPresetDialogOpen(false)
    } finally {
      setSavingPreset(false)
    }
  }

  function handleApplySavedPreset(preset: TeltonikaSavedPreset) {
    if (preset.cmdType) {
      setCmdType(preset.cmdType)
    }
    const entries = preset.items.map((p) => ({
      id: p.id,
      name: PARAM_BY_ID.get(p.id)?.name ?? `Parámetro #${p.id}`,
      value: p.value,
    }))
    upsertCommandEntries(entries)
  }

  function handleDeleteSavedPreset(presetId: string) {
    const nextPresets = savedData.presets.filter((p) => p.id !== presetId)
    const nextData: TeltonikaSavedData = {
      ...savedData,
      presets: nextPresets,
    }
    setSavedData(nextData)
    void teltonikaConfigRepository.saveSavedData({
      paramValues: nextData.paramValues,
      presets: nextPresets,
    })
  }

  function upsertCommandEntries(
    entries: Array<{ id: number; name: string; value: string }>
  ) {
    setCommandItems((prev) => {
      const next = [...prev]
      for (const entry of entries) {
        const idx = next.findIndex((i) => i.id === entry.id)
        if (idx >= 0) {
          next[idx] = { ...next[idx], value: entry.value }
        } else {
          next.push(entry)
        }
      }
      return next
    })
  }

  function handleAddSingleParam(
    param: TeltonikaParamDef,
    overrideValue?: string
  ) {
    const rawVal =
      overrideValue ??
      rowDrafts[param.id] ??
      queuedMap.get(param.id) ??
      param.defaultValue

    if (overrideValue !== undefined) {
      setRowDrafts((prev) => ({ ...prev, [param.id]: overrideValue }))
    }

    upsertCommandEntries([
      {
        id: param.id,
        name: param.name,
        value: rawVal.trim(),
      },
    ])
  }

  function handleAddSmartGroup(group: SmartGroupDef) {
    const val = (groupDrafts[group.key] ?? group.defaultValue).trim()
    const entries = group.ids.map((id) => {
      const def = PARAM_BY_ID.get(id)
      return {
        id,
        name: def?.name ?? `Parámetro #${id}`,
        value: val,
      }
    })
    upsertCommandEntries(entries)
  }

  function handleAddRangeList(range: TeltonikaRangeDef) {
    const raw = rangeDrafts[range.startId] ?? ""
    const lines = raw
      .split(/[\r\n,;]+/)
      .map((l) => l.trim())
      .filter(Boolean)

    if (lines.length === 0) return

    const maxCount = range.endId - range.startId + 1
    const entries = lines.slice(0, maxCount).map((lineVal, idx) => {
      const id = range.startId + idx
      const cleanVal =
        range.category === "ibutton_list"
          ? lineVal.replace(/^0x/i, "").replace(/[\s\-:]+/g, "").toUpperCase()
          : lineVal
      return {
        id,
        name: `${range.group} #${idx + 1}`,
        value: cleanVal,
      }
    })

    upsertCommandEntries(entries)
    setRangeDrafts((prev) => ({ ...prev, [range.startId]: "" }))
  }

  function handleApplyPreset(preset: QuickCommandPreset) {
    const entries = preset.pairs.map((p) => ({
      id: p.id,
      name: PARAM_BY_ID.get(p.id)?.name ?? `Parámetro #${p.id}`,
      value: p.value,
    }))
    upsertCommandEntries(entries)
  }

  function handleUpdateQueuedValue(id: number, newValue: string) {
    setCommandItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, value: newValue } : item))
    )
  }

  function handleRemoveQueuedItem(id: number) {
    setCommandItems((prev) => prev.filter((item) => item.id !== id))
  }

  const finalCommand = React.useMemo(
    () =>
      formatTeltonikaCommand(
        commandItems,
        creds.login,
        creds.password,
        cmdType
      ),
    [commandItems, creds.login, creds.password, cmdType]
  )

  function handleCopyCommand() {
    if (!finalCommand) return
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(finalCommand)
    }
    setCopied(true)
    setTimeout(() => {
      setCopied(false)
    }, 1500)
  }

  const hasCreds = Boolean(creds.login || creds.password)

  return (
    <div className="grid h-full min-h-0 gap-4 overflow-hidden lg:grid-cols-[1.25fr_1fr]">
      {/* ==================== PANEL IZQUIERDO: BUSCADOR INTELIGENTE ==================== */}
      <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Buscador y Filtros */}
        <div className="shrink-0 space-y-2.5 border-b p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-sm font-bold tracking-tight">
                Buscador de Parámetros Teltonika
              </h1>
              <p className="text-xs text-muted-foreground">
                Escribe lo que deseas configurar (ej.{" "}
                <span className="font-mono font-medium text-foreground">
                  domain
                </span>
                ,{" "}
                <span className="font-mono font-medium text-foreground">
                  port
                </span>
                ,{" "}
                <span className="font-mono font-medium text-foreground">
                  min period
                </span>
                ,{" "}
                <span className="font-mono font-medium text-foreground">
                  apn
                </span>
                ) y guarda tus valores frecuentes con el marcador.
              </p>
            </div>
            <Badge
              variant="secondary"
              className="shrink-0 font-mono text-[10px]"
            >
              {ALL_TELTONIKA_PARAMETERS.length} params
            </Badge>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar parámetro en inglés o español (ej: domain, puerto, min period, apn, dout...)"
              className="h-10 pr-9 pl-9 text-sm"
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                title="Limpiar búsqueda"
                className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Categorías desplazables */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                selectedCategory === "all"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              Todos
            </button>
            {TELTONIKA_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedCategory === cat.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Bloques guardados en BD + bloques rápidos */}
          {!searchQuery.trim() && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-medium text-muted-foreground">
                Bloques:
              </span>
              {savedData.presets.map((preset) => (
                <span
                  key={preset.id}
                  className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50/70 text-[11px] font-medium text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  <button
                    type="button"
                    onClick={() => handleApplySavedPreset(preset)}
                    title={`Cargar ${preset.items.length} parámetro(s)`}
                    className="inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 hover:underline"
                  >
                    <Bookmark className="size-3 fill-current" />
                    {preset.nombre}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedPreset(preset.id)}
                    title="Eliminar bloque guardado"
                    className="cursor-pointer border-l border-blue-200 px-1 py-0.5 text-blue-600/70 hover:text-destructive dark:border-blue-900 dark:text-blue-400"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}

              {selectedCategory === "all" &&
                QUICK_COMMAND_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    title={preset.description}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed bg-muted/30 px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:bg-primary/5"
                  >
                    <Sparkles className="size-3 text-amber-500" />
                    {preset.label}
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Lista de Resultados */}
        <div className="min-h-0 flex-1 divide-y overflow-y-auto">
          {/* 1. Atajos Grupales (Home + Roaming + Unknown en 1 paso) */}
          {searchResults.smartGroups.map((sg) => {
            const draftVal = groupDrafts[sg.key] ?? sg.defaultValue
            const allQueued = sg.ids.every((id) => queuedMap.has(id))
            return (
              <div
                key={sg.key}
                className="flex flex-col gap-2 bg-blue-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:bg-blue-950/20"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-blue-600 px-1.5 py-0 text-[10px] text-white hover:bg-blue-600">
                      Atajo Triple
                    </Badge>
                    <span className="truncate text-xs font-bold text-foreground">
                      {sg.name}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Aplica el mismo valor a los 3 perfiles de red (IDs{" "}
                    <span className="font-mono">{sg.ids.join(", ")}</span>)
                    {sg.unit ? ` • Unidad: ${sg.unit}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <Input
                    type="number"
                    min={sg.min}
                    max={sg.max}
                    value={draftVal}
                    onChange={(e) =>
                      setGroupDrafts((prev) => ({
                        ...prev,
                        [sg.key]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        handleAddSmartGroup(sg)
                      }
                    }}
                    className="h-8 w-28 bg-background font-mono text-xs font-semibold"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleAddSmartGroup(sg)}
                    className="h-8 bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {allQueued ? (
                      <>
                        <Check className="size-3.5" />
                        Actualizar 3
                      </>
                    ) : (
                      <>
                        <Layers className="size-3.5" />
                        Agregar los 3
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )
          })}

          {/* 2. Listas por Rango (iButtons 30000+, Autorizados 4000+, Beacons 1600+, etc.) */}
          {searchResults.ranges.map((rg) => (
            <div key={rg.startId} className="space-y-2 bg-muted/15 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-foreground">
                    {rg.name}
                  </span>
                  <p className="text-[11px] text-muted-foreground">
                    {rg.description}
                  </p>
                </div>
                <Badge variant="outline" className="font-mono text-[10px]">
                  #{rg.startId}–{rg.endId}
                </Badge>
              </div>
              <div className="flex items-end gap-2">
                <Textarea
                  value={rangeDrafts[rg.startId] ?? ""}
                  onChange={(e) =>
                    setRangeDrafts((prev) => ({
                      ...prev,
                      [rg.startId]: e.target.value,
                    }))
                  }
                  placeholder={rg.placeholder}
                  rows={2}
                  className="min-h-[56px] flex-1 bg-background font-mono text-xs"
                  spellCheck={false}
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!(rangeDrafts[rg.startId] ?? "").trim()}
                  onClick={() => handleAddRangeList(rg)}
                >
                  <Plus className="size-3.5" />
                  Cargar Lista
                </Button>
              </div>
            </div>
          ))}

          {/* 3. Parámetros Individuales */}
          {searchResults.params.length === 0 &&
          searchResults.smartGroups.length === 0 &&
          searchResults.ranges.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1 p-8 text-center text-xs text-muted-foreground">
              <p className="font-medium">
                No se encontraron parámetros para &ldquo;{searchQuery}&rdquo;.
              </p>
              <p>
                Prueba con palabras como <code>domain</code>, <code>port</code>,{" "}
                <code>min period</code>, <code>apn</code>, <code>speed</code> o
                un número de ID.
              </p>
            </div>
          ) : (
            searchResults.params.map((param) => {
              const isQueued = queuedMap.has(param.id)
              const currentInputVal =
                rowDrafts[param.id] ??
                queuedMap.get(param.id) ??
                param.defaultValue
              const savedValuesForParam =
                savedData.paramValues[String(param.id)] ?? []
              const isCurrentValSaved =
                Boolean(currentInputVal.trim()) &&
                savedValuesForParam.includes(currentInputVal.trim())

              return (
                <div
                  key={param.id}
                  className={`flex flex-col gap-2 px-4 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isQueued
                      ? "bg-emerald-50/50 dark:bg-emerald-950/20"
                      : "hover:bg-muted/30"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground">
                        {param.name}
                      </span>
                      <span className="rounded border bg-muted/60 px-1.5 py-0 font-mono text-[10px] text-muted-foreground">
                        #{param.id}
                      </span>
                      {isQueued && (
                        <Badge
                          variant="outline"
                          className="border-emerald-300 bg-emerald-50 px-1.5 py-0 text-[10px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        >
                          En comando
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {CATEGORY_LABELS[param.category] ?? param.category} •{" "}
                      {param.group}
                      {param.unit ? ` • Unidad: ${param.unit}` : ""}
                      {param.min !== undefined && param.max !== undefined
                        ? ` • Rango: ${param.min}..${param.max}`
                        : ""}
                    </p>

                    {/* Valores frecuentes guardados en BD para este parámetro (1 clic para usar) */}
                    {savedValuesForParam.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {savedValuesForParam.map((sv) => (
                          <span
                            key={sv}
                            className="inline-flex items-center rounded border border-amber-300/80 bg-amber-50/80 font-mono text-[11px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                          >
                            <button
                              type="button"
                              onClick={() => handleAddSingleParam(param, sv)}
                              title="Clic para usar este valor y agregarlo al comando"
                              className="cursor-pointer px-1.5 py-0.5 hover:underline"
                            >
                              {sv}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                removeSavedParamValue(param.id, sv)
                              }
                              title="Quitar de valores guardados"
                              className="cursor-pointer border-l border-amber-300/70 px-1 py-0.5 text-amber-700/70 hover:text-destructive dark:border-amber-800 dark:text-amber-400"
                            >
                              <X className="size-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {cmdType === "setparam" &&
                      (param.inputType === "select" && param.options ? (
                        <Select
                          items={param.options}
                          value={currentInputVal}
                          onValueChange={(val) => {
                            if (val !== null) {
                              setRowDrafts((prev) => ({
                                ...prev,
                                [param.id]: val,
                              }))
                            }
                          }}
                        >
                          <SelectTrigger className="h-8 w-44 bg-background text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {param.options.map((opt) => (
                                <SelectItem
                                  key={opt.value}
                                  value={opt.value}
                                  className="text-xs"
                                >
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      ) : (
                        <>
                          <Input
                            type={
                              param.inputType === "number" ? "number" : "text"
                            }
                            min={param.min}
                            max={param.max}
                            value={currentInputVal}
                            onChange={(e) =>
                              setRowDrafts((prev) => ({
                                ...prev,
                                [param.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault()
                                handleAddSingleParam(param)
                              }
                            }}
                            placeholder={
                              param.defaultValue === ""
                                ? "Valor..."
                                : param.defaultValue
                            }
                            className="h-8 w-36 bg-background font-mono text-xs"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={!currentInputVal.trim()}
                            onClick={() =>
                              toggleSavedParamValue(param.id, currentInputVal)
                            }
                            title={
                              isCurrentValSaved
                                ? "Valor guardado en BD (clic para quitar)"
                                : "Guardar este valor en BD para usarlo rápido después"
                            }
                            className={
                              isCurrentValSaved
                                ? "text-amber-500 hover:text-amber-600"
                                : "text-muted-foreground hover:text-foreground"
                            }
                          >
                            <Bookmark
                              className={`size-3.5 ${
                                isCurrentValSaved ? "fill-current" : ""
                              }`}
                            />
                          </Button>
                        </>
                      ))}

                    <Button
                      type="button"
                      variant={isQueued ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => handleAddSingleParam(param)}
                      className="h-8 shrink-0"
                    >
                      {isQueued ? (
                        <>
                          <Check className="size-3.5 text-emerald-600" />
                          OK
                        </>
                      ) : (
                        <>
                          <Plus className="size-3.5" />
                          Agregar
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )
            })
          )}

          {searchResults.totalMatched > searchResults.params.length && (
            <div className="bg-muted/20 px-4 py-2.5 text-center text-[11px] text-muted-foreground">
              Mostrando los primeros {searchResults.params.length} de{" "}
              {searchResults.totalMatched} parámetros coincidentes. Escribe una
              palabra más específica para afinar la búsqueda.
            </div>
          )}
        </div>
      </div>

      {/* ==================== PANEL DERECHO: CONSTRUCTOR DEL COMANDO ==================== */}
      <div className="flex min-h-0 flex-col justify-between overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Cabecera: Tipo de comando + Credenciales BD */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Terminal className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight">
                Constructor de Comando
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {commandItems.length}{" "}
                {commandItems.length === 1
                  ? "parámetro seleccionado"
                  : "parámetros seleccionados"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setCmdType("setparam")}
                className={`cursor-pointer rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                  cmdType === "setparam"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                setparam
              </button>
              <button
                type="button"
                onClick={() => setCmdType("getparam")}
                className={`cursor-pointer rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                  cmdType === "getparam"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                getparam
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openCredsDialog}
              title="Configurar Login y Password compartidos en la Base de Datos"
              className="h-8"
            >
              <KeyRound className="size-3.5 text-amber-500" />
              <span className="text-xs">
                {hasCreds ? `${creds.login || "—"} / •••` : "Login / Pass"}
              </span>
            </Button>
          </div>
        </div>

        {/* Lista de parámetros agregados al comando */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {commandItems.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-1.5 p-6 text-center text-xs text-muted-foreground">
              <Terminal className="size-7 text-muted-foreground/40" />
              <p className="font-medium text-foreground/80">
                Tu comando está vacío
              </p>
              <p className="max-w-xs">
                Busca cualquier parámetro a la izquierda (por ejemplo{" "}
                <code>domain</code> o <code>port</code>), escribe o elige un
                valor guardado y presiona <strong>Enter</strong> o{" "}
                <strong>Agregar</strong>.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between border-b bg-muted/20 px-4 py-1.5">
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Parámetros incluidos
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPresetNameDraft("")
                      setPresetDialogOpen(true)
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <BookmarkPlus className="size-3" />
                    Guardar bloque
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommandItems([])}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-destructive hover:underline"
                  >
                    <Trash2 className="size-3" />
                    Vaciar todo
                  </button>
                </div>
              </div>
              <div className="divide-y">
                {commandItems.map((item) => {
                  const def = PARAM_BY_ID.get(item.id)
                  const savedList =
                    savedData.paramValues[String(item.id)] ?? []
                  const isValSaved =
                    Boolean(item.value.trim()) &&
                    savedList.includes(item.value.trim())

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-4 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground">
                          {item.name}
                        </p>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          ID #{item.id}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {cmdType === "setparam" &&
                          (def?.inputType === "select" && def.options ? (
                            <Select
                              items={def.options}
                              value={item.value}
                              onValueChange={(val) => {
                                if (val !== null) {
                                  handleUpdateQueuedValue(item.id, val)
                                }
                              }}
                            >
                              <SelectTrigger className="h-7 w-36 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectGroup>
                                  {def.options.map((opt) => (
                                    <SelectItem
                                      key={opt.value}
                                      value={opt.value}
                                      className="text-xs"
                                    >
                                      {opt.label}
                                    </SelectItem>
                                  ))}
                                </SelectGroup>
                              </SelectContent>
                            </Select>
                          ) : (
                            <>
                              <Input
                                value={item.value}
                                onChange={(e) =>
                                  handleUpdateQueuedValue(
                                    item.id,
                                    e.target.value
                                  )
                                }
                                className="h-7 w-32 font-mono text-xs font-semibold"
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                disabled={!item.value.trim()}
                                onClick={() =>
                                  toggleSavedParamValue(item.id, item.value)
                                }
                                title={
                                  isValSaved
                                    ? "Valor guardado en BD (clic para quitar)"
                                    : "Guardar este valor en BD"
                                }
                                className={
                                  isValSaved
                                    ? "text-amber-500 hover:text-amber-600"
                                    : "text-muted-foreground hover:text-foreground"
                                }
                              >
                                <Bookmark
                                  className={`size-3 ${
                                    isValSaved ? "fill-current" : ""
                                  }`}
                                />
                              </Button>
                            </>
                          ))}

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => handleRemoveQueuedItem(item.id)}
                          title="Quitar parámetro"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Zona única de comando (clic directo para copiar) */}
        <div className="shrink-0 space-y-1.5 border-t bg-muted/20 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold tracking-wider text-muted-foreground uppercase">
              Comando resultante
            </span>
            {finalCommand && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                  copied
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="size-3.5" />
                    ¡Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="size-3" />
                    Clic en el cuadro para copiar ({finalCommand.length} caract.)
                  </>
                )}
              </span>
            )}
          </div>

          {finalCommand ? (
            <button
              type="button"
              onClick={handleCopyCommand}
              title="Haz clic para copiar el comando"
              className={`w-full cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                copied
                  ? "border-emerald-400 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                  : "bg-background hover:border-primary/50 hover:bg-muted/40"
              }`}
            >
              <code className="block max-h-28 overflow-y-auto break-all font-mono text-xs leading-relaxed font-semibold text-foreground">
                {finalCommand}
              </code>
            </button>
          ) : (
            <div className="rounded-lg border bg-background px-3 py-3 font-mono text-xs text-muted-foreground/50">
              {hasCreds
                ? `${creds.login} ${creds.password} ${cmdType} ...`
                : `  ${cmdType} ...`}
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: Credenciales Compartidas en Base de Datos */}
      <Dialog open={credsDialogOpen} onOpenChange={setCredsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={(e) => void handleSaveCreds(e)} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="size-4 text-amber-500" />
                Login y Password de Comandos (BD)
              </DialogTitle>
              <DialogDescription className="text-xs">
                Se guardan en Supabase para que cualquier usuario del sistema
                genere los comandos con las mismas credenciales. Si quedan
                vacíos, se usará el formato sin clave.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cmd-login" className="text-xs font-semibold">
                  Login (ID 3003)
                </Label>
                <Input
                  id="cmd-login"
                  value={draftLogin}
                  onChange={(e) => setDraftLogin(e.target.value)}
                  placeholder="Vacío = sin login"
                  maxLength={16}
                  className="font-mono text-sm"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cmd-password" className="text-xs font-semibold">
                  Password (ID 3004)
                </Label>
                <div className="relative">
                  <Input
                    id="cmd-password"
                    type={showPassword ? "text" : "password"}
                    value={draftPassword}
                    onChange={(e) => setDraftPassword(e.target.value)}
                    placeholder="Vacío = sin clave"
                    maxLength={16}
                    className="pr-8 font-mono text-sm"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 px-3 py-2 text-xs">
              <span className="block text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Vista previa del encabezado:
              </span>
              <code className="font-mono text-xs font-bold text-foreground">
                {draftLogin.trim() || draftPassword.trim()
                  ? `"${draftLogin.trim()} ${draftPassword.trim()} ${cmdType} ..."`
                  : `"  ${cmdType} ..."`}
              </code>
            </div>

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                Cancelar
              </DialogClose>
              <Button
                type="submit"
                disabled={savingCreds}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {savingCreds ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Database className="size-3.5" />
                    Guardar en BD
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: Guardar combinación actual como bloque rápido en BD */}
      <Dialog open={presetDialogOpen} onOpenChange={setPresetDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <form onSubmit={(e) => void handleSavePreset(e)} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BookmarkPlus className="size-4 text-blue-600" />
                Guardar Bloque en BD
              </DialogTitle>
              <DialogDescription className="text-xs">
                Guarda estos {commandItems.length} parámetro(s) con sus valores
                actuales (por ejemplo, Servidor + Puerto + APN) para cargarlos
                con un clic.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <Label htmlFor="preset-name" className="text-xs font-semibold">
                Nombre del bloque
              </Label>
              <Input
                id="preset-name"
                value={presetNameDraft}
                onChange={(e) => setPresetNameDraft(e.target.value)}
                placeholder="Ej: Servidor Wialon Principal"
                autoComplete="off"
                required
              />
            </div>

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                Cancelar
              </DialogClose>
              <Button
                type="submit"
                disabled={!presetNameDraft.trim() || savingPreset}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {savingPreset ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Database className="size-3.5" />
                    Guardar
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

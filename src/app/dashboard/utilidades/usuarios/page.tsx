"use client"

import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TablePagination } from "@/components/table-pagination"
import { BaseDialog } from "@/components/model/base-dialog"
import { useSessionUser } from "@/lib/auth-session"
import {
  personalRepository,
  type PersonalUsuario,
  type RolUsuario,
} from "@/lib/repositories"
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react"

const emptyForm: Omit<PersonalUsuario, "id"> = {
  nombre: "",
  cargo: "Técnico de Campo",
  rol: "Personal",
  tieneAcceso: false,
  username: "",
  password: "",
  activo: true,
}

export default function PersonalUsuariosPage() {
  const { user: currentUser, isAdmin, setSessionUser } = useSessionUser()
  const [personal, setPersonal] = React.useState<PersonalUsuario[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [filterMode, setFilterMode] = React.useState<
    "TODOS" | "CON_ACCESO" | "SOLO_PERSONAL"
  >("TODOS")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)

  const [visiblePasswords, setVisiblePasswords] = React.useState<
    Record<string, boolean>
  >({})
  const [copiedId, setCopiedId] = React.useState<string | null>(null)

  // Modal de Crear / Editar (Exclusivo Admin)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingItem, setEditingItem] = React.useState<PersonalUsuario | null>(
    null
  )
  const [form, setForm] = React.useState<Omit<PersonalUsuario, "id">>(emptyForm)
  const [showFormPassword, setShowFormPassword] = React.useState(true)

  // Modal de Confirmar Eliminación (Exclusivo Admin)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deletingItem, setDeletingItem] =
    React.useState<PersonalUsuario | null>(null)

  React.useEffect(() => {
    personalRepository
      .getAll()
      .then((rows) => {
        if (rows) setPersonal(rows)
      })
      .finally(() => setLoading(false))
    const unsubscribe = personalRepository.subscribe((rows) => {
      setPersonal(rows)
    })
    return () => unsubscribe()
  }, [])

  const totalPersonal = personal.length
  const totalConCredenciales = personal.filter((p) => p.tieneAcceso).length
  const totalSoloPersonal = personal.filter((p) => !p.tieneAcceso).length
  const totalAdmins = personal.filter((p) => p.rol === "Admin").length

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return personal.filter((p) => {
      if (
        q &&
        !p.nombre.toLowerCase().includes(q) &&
        !p.cargo.toLowerCase().includes(q) &&
        !p.username.toLowerCase().includes(q)
      ) {
        return false
      }
      if (filterMode === "CON_ACCESO" && !p.tieneAcceso) return false
      if (filterMode === "SOLO_PERSONAL" && p.tieneAcceso) return false
      return true
    })
  }, [personal, search, filterMode])

  const paginatedPersonal = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, currentPage, pageSize])

  function togglePasswordVisibility(id: string) {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function handleCopyCredentials(item: PersonalUsuario) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(
        `Usuario: ${item.username} | Contraseña: ${item.password}`
      )
    }
    setCopiedId(item.id)
    setTimeout(() => {
      setCopiedId((prev) => (prev === item.id ? null : prev))
    }, 1500)
  }

  function openCreate() {
    if (!isAdmin) return
    setEditingItem(null)
    setForm(emptyForm)
    setShowFormPassword(true)
    setDialogOpen(true)
  }

  function openEdit(item: PersonalUsuario) {
    if (!isAdmin) return
    setEditingItem(item)
    setForm({
      nombre: item.nombre,
      cargo: item.cargo,
      rol: item.rol,
      tieneAcceso: item.tieneAcceso,
      username: item.username,
      password: item.password,
      activo: item.activo,
    })
    setShowFormPassword(true)
    setDialogOpen(true)
  }

  function openDelete(item: PersonalUsuario) {
    if (!isAdmin) return
    setDeletingItem(item)
    setDeleteDialogOpen(true)
  }

  function toggleActivo(item: PersonalUsuario) {
    if (!isAdmin) return
    const nextVal = !item.activo
    setPersonal((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, activo: nextVal } : p))
    )
    void personalRepository.update(item.id, { activo: nextVal })
  }

  function handleSave() {
    if (!isAdmin) return
    const cleanNombre = form.nombre.trim()
    if (!cleanNombre) return

    const cleanUsername = form.tieneAcceso
      ? (form.username.trim() || cleanNombre.toUpperCase().replace(/\s+/g, ""))
      : ""
    const cleanPassword = form.tieneAcceso ? form.password.trim() : ""

    const payload: Omit<PersonalUsuario, "id"> = {
      nombre: cleanNombre,
      cargo: form.cargo.trim() || "Técnico de Campo",
      rol: form.rol,
      tieneAcceso: form.tieneAcceso,
      username: cleanUsername,
      password: cleanPassword,
      activo: form.activo,
    }

    if (editingItem) {
      const updated: PersonalUsuario = { ...payload, id: editingItem.id }
      setPersonal((prev) =>
        prev.map((p) => (p.id === editingItem.id ? updated : p))
      )
      void personalRepository.update(editingItem.id, payload)
      if (currentUser.nombre === editingItem.nombre) {
        setSessionUser(updated)
      }
    } else {
      const tempId = `temp-${Date.now()}`
      const optimistic: PersonalUsuario = { ...payload, id: tempId }
      setPersonal((prev) => [...prev, optimistic])
      void personalRepository.create(payload).then((inserted) => {
        if (inserted?.id) {
          setPersonal((prev) =>
            prev.map((p) => (p.id === tempId ? { ...p, id: inserted.id } : p))
          )
        }
      })
    }
  }

  function handleConfirmDelete() {
    if (!isAdmin || !deletingItem) return
    const id = deletingItem.id
    setDeletingItem(null)
    setPersonal((prev) => prev.filter((p) => p.id !== id))
    void personalRepository.delete(id)
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      {/* KPI Cards */}
      <div className="grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-xl border bg-card px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Total Personal
            </span>
            <Users className="size-4 text-primary" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold">{totalPersonal}</span>
            <span className="text-xs text-muted-foreground">
              En selector de Calendario
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 shadow-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-emerald-800 uppercase dark:text-emerald-300">
              Con Credenciales
            </span>
            <KeyRound className="size-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
              {totalConCredenciales}
            </span>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Usuario + Contraseña
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border bg-card px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Solo Personal (Calendario)
            </span>
            <UserCheck className="size-4 text-blue-600" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold">{totalSoloPersonal}</span>
            <span className="text-xs text-muted-foreground">
              Sin login al sistema
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 shadow-xs dark:border-amber-900 dark:bg-amber-950/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase dark:text-amber-300">
              Administradores
            </span>
            <ShieldCheck className="size-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold text-amber-700 dark:text-amber-300">
              {totalAdmins}
            </span>
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              Gestión total ({currentUser.nombre})
            </span>
          </div>
        </div>
      </div>

      {/* Aviso si el usuario actual no es Admin */}
      {!isAdmin && (
        <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 shrink-0" />
            <span>
              <strong>Modo Solo Lectura:</strong> Estás conectado como{" "}
              <strong>{currentUser.nombre}</strong> ({currentUser.rol}). Solo el{" "}
              <strong>Administrador</strong> puede crear usuarios y asignar credenciales.
            </span>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Header Bar */}
        <div className="flex shrink-0 flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <UserCog className="size-4 text-primary" />
              <h1 className="text-sm font-bold">
                Gestión de Personal y Credenciales de Usuario
              </h1>
              <Badge
                variant="outline"
                className={
                  isAdmin
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-muted"
                }
              >
                Sesión: {currentUser.nombre} ({currentUser.rol})
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Todo el personal activo aparece en el selector de Responsable del Calendario. Como Admin puedes decidir a quién otorgarle Usuario y Contraseña.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Button
                size="sm"
                onClick={openCreate}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                <Plus className="size-3.5" />
                Nuevo Personal / Usuario
              </Button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex shrink-0 flex-col gap-2 border-b px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, cargo o usuario..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setCurrentPage(1)
              }}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "TODOS", label: "Todos" },
                { id: "CON_ACCESO", label: "Con Credenciales" },
                { id: "SOLO_PERSONAL", label: "Solo Personal" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilterMode(tab.id)
                  setCurrentPage(1)
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${filterMode === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-4 pb-2.5">
          {loading ? (
            <div className="flex h-64 flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="size-7 animate-spin text-primary" />
              <p className="text-xs font-medium">
                Cargando personal y usuarios desde la base de datos...
              </p>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <Table className="min-w-[920px] table-fixed [&_td]:py-1.5 [&_th]:h-8">
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="w-[210px] text-xs font-bold uppercase">
                        Nombre (Selector Calendario)
                      </TableHead>
                      <TableHead className="w-[165px] text-xs font-bold uppercase">
                        Cargo / Área
                      </TableHead>
                      <TableHead className="w-[110px] text-center text-xs font-bold uppercase">
                        Rol
                      </TableHead>
                      <TableHead className="w-[140px] text-center text-xs font-bold uppercase">
                        Acceso Plataforma
                      </TableHead>
                      <TableHead className="w-[135px] text-center text-xs font-bold uppercase">
                        Usuario Login
                      </TableHead>
                      <TableHead className="w-[190px] text-center text-xs font-bold uppercase">
                        Contraseña Asignada
                      </TableHead>
                      <TableHead className="w-[90px] text-center text-xs font-bold uppercase">
                        En Calendario
                      </TableHead>
                      {isAdmin && (
                        <TableHead className="w-[95px] text-center text-xs font-bold uppercase">
                          Acciones
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedPersonal.map((item) => {
                  const isVisible = Boolean(visiblePasswords[item.id])
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-bold">
                        <div className="flex items-center gap-2">
                          <span className="truncate">{item.nombre}</span>
                          {item.nombre === currentUser.nombre && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-bold"
                            >
                              Tú
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs text-muted-foreground">
                        {item.cargo}
                      </TableCell>

                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={
                            item.rol === "Admin"
                              ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                              : "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
                          }
                        >
                          {item.rol === "Admin" ? (
                            <ShieldCheck className="mr-1 size-3" />
                          ) : null}
                          {item.rol}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-center">
                        {item.tieneAcceso ? (
                          <Badge
                            variant="outline"
                            className="border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                          >
                            <KeyRound className="mr-1 size-3" />
                            Con Credenciales
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-muted-foreground"
                          >
                            Solo Personal
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-center">
                        {item.tieneAcceso && item.username ? (
                          <span className="inline-block rounded border bg-muted/60 px-2.5 py-0.5 font-mono text-xs font-semibold">
                            {item.username}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-center">
                        {!isAdmin ? (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Lock className="size-3" /> Solo Admin
                          </span>
                        ) : item.tieneAcceso && item.password ? (
                          <div className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5">
                            <span className="w-28 truncate font-mono text-xs">
                              {isVisible ? item.password : "••••••••••••"}
                            </span>
                            <button
                              type="button"
                              onClick={() => togglePasswordVisibility(item.id)}
                              className="cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground"
                              title={
                                isVisible
                                  ? "Ocultar contraseña"
                                  : "Ver contraseña"
                              }
                            >
                              {isVisible ? (
                                <EyeOff className="size-3.5" />
                              ) : (
                                <Eye className="size-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyCredentials(item)}
                              className="cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground"
                              title="Copiar usuario y contraseña"
                            >
                              {copiedId === item.id ? (
                                <Check className="size-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Sin asignar
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="text-center">
                        <Switch
                          checked={item.activo}
                          disabled={!isAdmin}
                          onCheckedChange={() => toggleActivo(item)}
                        />
                      </TableCell>

                      {isAdmin && (
                        <TableCell className="text-center">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => openEdit(item)}
                              title="Editar personal o asignar credenciales"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => openDelete(item)}
                              title="Eliminar usuario"
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
              </div>

              <TablePagination
                currentPage={currentPage}
                totalItems={filtered.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
              />
            </>
          )}
        </div>
      </div>

      {/* DIALOG 1: CREAR / EDITAR PERSONAL Y CREDENCIALES (SOLO ADMIN) */}
      <BaseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={
          editingItem
            ? `Editar Personal: ${editingItem.nombre}`
            : "Registrar Nuevo Personal / Usuario"
        }
        description="Como Administrador puedes registrar personal para el selector del Calendario y decidir si otorgarle credenciales (usuario + contraseña) para entrar a la plataforma."
        submitLabel={editingItem ? "Guardar Cambios" : "Crear Personal"}
        onSubmit={handleSave}
      >
        <div className="grid gap-4">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pers-nombre">
                Nombre o Identificador <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pers-nombre"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Nombre completo o usuario"
                required
                autoFocus
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="pers-cargo">Cargo / Especialidad</Label>
              <Input
                id="pers-cargo"
                value={form.cargo}
                onChange={(e) => setForm({ ...form, cargo: e.target.value })}
                placeholder="Ej. Técnico de Campo"
              />
            </div>
          </div>

          <div className="grid items-start gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pers-rol">Rol en el Sistema</Label>
              <Select
                value={form.rol}
                onValueChange={(val) => {
                  if (val) {
                    const nextRol = val as RolUsuario
                    setForm({
                      ...form,
                      rol: nextRol,
                      tieneAcceso: nextRol === "Admin" ? true : form.tieneAcceso,
                    })
                  }
                }}
              >
                <SelectTrigger id="pers-rol" className="w-full">
                  <SelectValue placeholder="Seleccionar rol" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Nivel de Permisos</SelectLabel>
                    <SelectItem value="Personal">
                      Personal
                    </SelectItem>
                    <SelectItem value="Admin">
                      Administrador
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="pers-activo">Selector de Calendario</Label>
              <div className="flex h-8 w-full items-center justify-between rounded-lg border border-input bg-transparent px-2.5">
                <span className="truncate text-sm text-foreground">
                  Disponible para tareas
                </span>
                <Switch
                  id="pers-activo"
                  checked={form.activo}
                  onCheckedChange={(checked) =>
                    setForm({ ...form, activo: Boolean(checked) })
                  }
                />
              </div>
            </div>
          </div>

          {/* Switch para decidir si darle credenciales de acceso */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-foreground">
                ¿Otorgar credenciales de acceso a la plataforma?
              </span>
              <span className="text-[11px] leading-relaxed text-muted-foreground">
                Actívalo para asignarle un Usuario y Contraseña de inicio de sesión. Si lo desactivas, solo aparecerá en la lista de Personal del Calendario.
              </span>
            </div>
            <Switch
              checked={form.tieneAcceso}
              onCheckedChange={(checked) => {
                const enabled = Boolean(checked)
                const suggestedUser =
                  form.username ||
                  form.nombre.trim().toUpperCase().replace(/\s+/g, "")
                setForm({
                  ...form,
                  tieneAcceso: enabled,
                  username: enabled ? suggestedUser : "",
                  password: enabled ? form.password : "",
                })
              }}
            />
          </div>

          {form.tieneAcceso && (
            <div className="grid items-start gap-4 rounded-xl border bg-muted/20 p-3.5 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="pers-username">
                  Usuario de Acceso <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="pers-username"
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value })
                  }
                  placeholder="Ej. CMENDOZA"
                  required={form.tieneAcceso}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="pers-password">
                  Contraseña Asignada <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="pers-password"
                    type={showFormPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder="Contraseña del usuario"
                    className="pr-9"
                    required={form.tieneAcceso}
                  />
                  <button
                    type="button"
                    onClick={() => setShowFormPassword((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    {showFormPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </BaseDialog>

      {/* DIALOG 2: CONFIRMAR ELIMINACIÓN */}
      <BaseDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Eliminar Personal / Usuario"
        description="¿Estás seguro de que deseas eliminar este registro de la base de datos?"
        submitLabel="Sí, Eliminar"
        submitVariant="destructive"
        onSubmit={handleConfirmDelete}
      >
        {deletingItem && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <p className="font-bold text-foreground">{deletingItem.nombre}</p>
            <p className="text-muted-foreground">
              {deletingItem.cargo} • Rol: {deletingItem.rol}
            </p>
          </div>
        )}
      </BaseDialog>
    </div>
  )
}

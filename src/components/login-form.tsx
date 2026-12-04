"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { setActiveSessionUser } from "@/lib/auth-session"
import { personalRepository } from "@/lib/repositories"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter()
  const [username, setUsername] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    const handleSessionReset = () => {
      setLoading(false)
      setErrorMsg(null)
      setPassword("")
    }
    window.addEventListener("satelcom_session_changed", handleSessionReset)
    window.addEventListener("storage", handleSessionReset)
    return () => {
      window.removeEventListener("satelcom_session_changed", handleSessionReset)
      window.removeEventListener("storage", handleSessionReset)
    }
  }, [])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErrorMsg(null)
    setLoading(true)
    try {
      const authUser = await personalRepository.authenticate(username, password)
      if (!authUser) {
        setErrorMsg(
          "Usuario o contraseña incorrectos, o el Administrador aún no te ha habilitado credenciales de acceso."
        )
        return
      }
      setActiveSessionUser(authUser)
      setUsername("")
      setPassword("")
      setLoading(false)
      router.replace("/dashboard")
    } catch {
      setErrorMsg("No se pudo verificar las credenciales.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form onSubmit={handleSubmit} className="p-6 md:p-8">
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-bold">Bienvenido a SATELCOM</h1>
                <p className="text-balance text-muted-foreground text-sm">
                  Ingrese el Usuario y Contraseña asignados por el Administrador
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                  {errorMsg}
                </div>
              )}

              <Field>
                <FieldLabel htmlFor="username">Usuario</FieldLabel>
                <Input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ingrese su usuario"
                  required
                  autoFocus
                />
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                </div>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                />
              </Field>
              <Field>
                <Button type="submit" disabled={loading}>
                  {loading ? "Verificando..." : "Iniciar Sesión"}
                </Button>
              </Field>
            </FieldGroup>
          </form>
          <div className="relative hidden flex-col items-center justify-center gap-4 border-l bg-muted/40 p-8 text-center md:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo_1.webp"
              alt="SATELCOM"
              className="h-20 w-auto object-contain"
            />
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Plataforma Operativa SATELCOM
              </h2>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                Gestión centralizada de monitoreo de municipalidades, calendario de soporte técnico y repositorio en Google Drive.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

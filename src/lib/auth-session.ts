"use client"

import * as React from "react"
import type { PersonalUsuario, RolUsuario } from "@/lib/repositories"

export interface SessionUser {
  id: string
  nombre: string
  cargo: string
  rol: RolUsuario
  username: string
}

const SESSION_STORAGE_KEY = "satelcom_active_user"
const LOGGED_OUT_KEY = "satelcom_logged_out"
export const SESSION_EVENT_NAME = "satelcom_session_changed"
export const SESSION_COOKIE_NAME = "satelcom_session"

export const EMPTY_SESSION_USER: SessionUser = {
  id: "",
  nombre: "",
  cargo: "",
  rol: "Personal",
  username: "",
}

function writeSessionCookie(): void {
  if (typeof document === "undefined") return
  document.cookie = `${SESSION_COOKIE_NAME}=1; path=/; max-age=2592000; SameSite=Lax`
}

export function clearSessionCookie(): void {
  if (typeof document === "undefined") return
  document.cookie = `${SESSION_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`
}

export function isExplicitlyLoggedOut(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(LOGGED_OUT_KEY) === "true"
  } catch {
    return false
  }
}

export function getStoredSessionUser(): SessionUser | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SessionUser
    if (!parsed || !parsed.nombre || !parsed.rol) return null
    return parsed
  } catch {
    return null
  }
}

export function setActiveSessionUser(
  user: PersonalUsuario | SessionUser
): void {
  if (typeof window === "undefined") return
  const session: SessionUser = {
    id: user.id,
    nombre: user.nombre,
    cargo: user.cargo,
    rol: user.rol,
    username: user.username || user.nombre,
  }
  try {
    window.localStorage.removeItem(LOGGED_OUT_KEY)
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    writeSessionCookie()
    window.dispatchEvent(new Event(SESSION_EVENT_NAME))
  } catch {
    // ignore storage errors
  }
}

export function clearActiveSessionUser(): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY)
    window.localStorage.setItem(LOGGED_OUT_KEY, "true")
    clearSessionCookie()
    window.dispatchEvent(new Event(SESSION_EVENT_NAME))
  } catch {
    // ignore
  }
}

// Caché estable para useSyncExternalStore (evita re-renders infinitos y errores de hidratación)
let cachedRawSession: string | null | undefined = undefined
let cachedSessionSnapshot: SessionUser = EMPTY_SESSION_USER

function getSessionSnapshot(): SessionUser {
  if (typeof window === "undefined") return EMPTY_SESSION_USER
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (raw === cachedRawSession) return cachedSessionSnapshot
    cachedRawSession = raw
    if (!raw) {
      cachedSessionSnapshot = EMPTY_SESSION_USER
      return cachedSessionSnapshot
    }
    const parsed = JSON.parse(raw) as SessionUser
    if (!parsed || !parsed.nombre || !parsed.rol) {
      cachedSessionSnapshot = EMPTY_SESSION_USER
      return cachedSessionSnapshot
    }
    cachedSessionSnapshot = parsed
    return cachedSessionSnapshot
  } catch {
    return EMPTY_SESSION_USER
  }
}

function getServerSessionSnapshot(): SessionUser {
  return EMPTY_SESSION_USER
}

export function subscribeSessionStore(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  const handler = () => onStoreChange()
  window.addEventListener(SESSION_EVENT_NAME, handler)
  window.addEventListener("storage", handler)
  return () => {
    window.removeEventListener(SESSION_EVENT_NAME, handler)
    window.removeEventListener("storage", handler)
  }
}

export function useSessionUser(): {
  user: SessionUser
  isAdmin: boolean
  setSessionUser: (u: PersonalUsuario | SessionUser) => void
} {
  const user = React.useSyncExternalStore(
    subscribeSessionStore,
    getSessionSnapshot,
    getServerSessionSnapshot
  )

  return {
    user,
    isAdmin: user.rol === "Admin",
    setSessionUser: setActiveSessionUser,
  }
}

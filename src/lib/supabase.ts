// Cliente ligero para Supabase PostgREST + Sincronización en Vivo (Realtime WebSocket + Live Sync)

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || ""
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  ""

// Control de concurrencia por tabla para que ninguna lectura en segundo plano
// pise un clic o cambio optimista que el usuario acaba de hacer
const lastWriteTimestampByTable: Record<string, number> = {}
const inFlightWritesByTable: Record<string, number> = {}
const writeVersionByTable: Record<string, number> = {}
const TAB_SYNC_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `tab-${Math.random().toString(36).slice(2)}`

export function getTableWriteVersion(table: string): number {
  return writeVersionByTable[table] ?? 0
}

export function isTableWriteBusy(table: string): boolean {
  const inFlight = inFlightWritesByTable[table] ?? 0
  const lastWrite = lastWriteTimestampByTable[table] ?? 0
  return inFlight > 0 || Date.now() - lastWrite < 2500
}

function beginTableWrite(table: string) {
  writeVersionByTable[table] = (writeVersionByTable[table] ?? 0) + 1
  inFlightWritesByTable[table] = (inFlightWritesByTable[table] ?? 0) + 1
  lastWriteTimestampByTable[table] = Date.now()
}

function endTableWrite(table: string) {
  inFlightWritesByTable[table] = Math.max(
    0,
    (inFlightWritesByTable[table] ?? 1) - 1
  )
  lastWriteTimestampByTable[table] = Date.now()
  if (typeof window !== "undefined" && "BroadcastChannel" in window) {
    try {
      const bc = new BroadcastChannel("satelcom_realtime_sync")
      bc.postMessage({ table, timestamp: Date.now(), tabId: TAB_SYNC_ID })
      bc.close()
    } catch {
      // ignore BroadcastChannel errors
    }
  }
}

export function isSupabaseConfigured(): boolean {
  return (
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_KEY) &&
    !SUPABASE_URL.includes("your-project.supabase.co") &&
    !SUPABASE_KEY.includes("your-anon-key-here") &&
    !SUPABASE_KEY.includes("your-publishable-key-here")
  )
}

function getHeaders(prefer?: string): HeadersInit {
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json",
  }
  if (SUPABASE_KEY.startsWith("eyJ")) {
    headers["Authorization"] = `Bearer ${SUPABASE_KEY}`
  }
  if (prefer) {
    headers["Prefer"] = prefer
  }
  return headers
}

export async function supabaseSelect<T>(
  table: string,
  query = "select=*&order=created_at.asc"
): Promise<T[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
      method: "GET",
      headers: getHeaders(),
      cache: "no-store",
    })
    if (!res.ok) return null
    return (await res.json()) as T[]
  } catch {
    return null
  }
}

export async function supabaseInsert<T>(
  table: string,
  payload: Record<string, unknown>
): Promise<T | null> {
  if (!isSupabaseConfigured()) return null
  beginTableWrite(table)
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: getHeaders("return=representation"),
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null
    const data = (await res.json()) as T[]
    return data?.[0] ?? null
  } catch {
    return null
  } finally {
    endTableWrite(table)
  }
}

export async function supabaseInsertMany<T>(
  table: string,
  payloads: Record<string, unknown>[]
): Promise<T[] | null> {
  if (!isSupabaseConfigured() || payloads.length === 0) return null
  beginTableWrite(table)
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: getHeaders("return=representation"),
      body: JSON.stringify(payloads),
    })
    if (!res.ok) return null
    return (await res.json()) as T[]
  } catch {
    return null
  } finally {
    endTableWrite(table)
  }
}


export async function supabaseUpdate<T>(
  table: string,
  idColumn: string,
  idValue: string,
  payload: Record<string, unknown>
): Promise<T | null> {
  if (!isSupabaseConfigured()) return null
  beginTableWrite(table)
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?${idColumn}=eq.${encodeURIComponent(idValue)}`,
      {
        method: "PATCH",
        headers: getHeaders("return=representation"),
        body: JSON.stringify(payload),
      }
    )
    if (!res.ok) return null
    const data = (await res.json()) as T[]
    return data?.[0] ?? null
  } catch {
    return null
  } finally {
    endTableWrite(table)
  }
}


export async function supabaseDelete(
  table: string,
  idColumn: string,
  idValue: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false
  beginTableWrite(table)
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?${idColumn}=eq.${encodeURIComponent(idValue)}`,
      {
        method: "DELETE",
        headers: getHeaders(),
      }
    )
    return res.ok
  } catch {
    return false
  } finally {
    endTableWrite(table)
  }
}

export async function supabaseUpsert<T>(
  table: string,
  payload: Record<string, unknown>
): Promise<T | null> {
  if (!isSupabaseConfigured()) return null
  beginTableWrite(table)
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: getHeaders("resolution=merge-duplicates,return=representation"),
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null
    const data = (await res.json()) as T[]
    return data?.[0] ?? null
  } catch {
    return null
  } finally {
    endTableWrite(table)
  }
}

/**
 * Suscribe una tabla en tiempo real combinando:
 * 1. Supabase Realtime WebSocket (postgres_changes: INSERT, UPDATE, DELETE)
 * 2. BroadcastChannel entre pestañas abiertas del mismo navegador
 * 3. Sincronización automática al enfocar la ventana + sondeo ligero en vivo
 */
export function supabaseSubscribeTable(
  table: string,
  onRemoteChange: () => void
): () => void {
  if (typeof window === "undefined" || !isSupabaseConfigured()) {
    return () => {}
  }

  let disposed = false
  let ws: WebSocket | null = null
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  const triggerSafeSync = () => {
    if (disposed) return
    if (isTableWriteBusy(table)) return
    onRemoteChange()
  }

  // 1. Conexión WebSocket a Supabase Realtime (Phoenix Protocol)
  const connectWebSocket = () => {
    if (disposed) return
    try {
      const wsBase = SUPABASE_URL.replace(/^http/, "ws")
      const wsUrl = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_KEY)}&vsn=1.0.0`
      ws = new WebSocket(wsUrl)

      ws.onopen = () => {
        if (disposed || !ws) return
        const joinPayload = {
          topic: `realtime:public:${table}`,
          event: "phx_join",
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: "" },
              postgres_changes: [
                {
                  event: "*",
                  schema: "public",
                  table,
                },
              ],
            },
          },
          ref: "1",
        }
        ws.send(JSON.stringify(joinPayload))

        heartbeatTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                topic: "phoenix",
                event: "heartbeat",
                payload: {},
                ref: String(Date.now()),
              })
            )
          }
        }, 25000)
      }

      ws.onmessage = (event) => {
        if (disposed) return
        try {
          const msg = JSON.parse(String(event.data)) as {
            event?: string
            payload?: unknown
          }
          if (
            msg.event === "postgres_changes" ||
            msg.event === "INSERT" ||
            msg.event === "UPDATE" ||
            msg.event === "DELETE"
          ) {
            triggerSafeSync()
          }
        } catch {
          // ignore malformed messages
        }
      }

      ws.onclose = () => {
        if (heartbeatTimer) clearInterval(heartbeatTimer)
        if (!disposed) {
          reconnectTimer = setTimeout(connectWebSocket, 5000)
        }
      }

      ws.onerror = () => {
        ws?.close()
      }
    } catch {
      // fallback a polling/focus si WebSocket no está disponible
    }
  }

  connectWebSocket()

  // 2. Sincronización instantánea entre pestañas con BroadcastChannel
  let bc: BroadcastChannel | null = null
  if ("BroadcastChannel" in window) {
    try {
      bc = new BroadcastChannel("satelcom_realtime_sync")
      bc.onmessage = (ev) => {
        if (ev.data?.table === table && ev.data?.tabId !== TAB_SYNC_ID) {
          onRemoteChange()
        }
      }
    } catch {
      bc = null
    }
  }

  // 3. Sincronización al volver a la pestaña + Sondeo ligero en vivo (cada 3.5s cuando la pestaña está visible)
  const handleFocusOrVisibility = () => {
    if (document.visibilityState === "visible") {
      triggerSafeSync()
    }
  }

  window.addEventListener("focus", handleFocusOrVisibility)
  document.addEventListener("visibilitychange", handleFocusOrVisibility)

  const pollTimer = setInterval(() => {
    if (document.visibilityState === "visible") {
      triggerSafeSync()
    }
  }, 3500)

  return () => {
    disposed = true
    if (heartbeatTimer) clearInterval(heartbeatTimer)
    if (reconnectTimer) clearTimeout(reconnectTimer)
    clearInterval(pollTimer)
    window.removeEventListener("focus", handleFocusOrVisibility)
    document.removeEventListener("visibilitychange", handleFocusOrVisibility)
    bc?.close()
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.close()
    }
  }
}

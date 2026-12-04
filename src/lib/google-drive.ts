import crypto from "crypto"

export type DriveItem = {
  id: string
  name: string
  mimeType: string
  isFolder: boolean
  size: number
  modifiedTime: string
  parentId: string
  webViewLink?: string
  webContentLink?: string
}

const FOLDER_MIME = "application/vnd.google-apps.folder"

function isPlaceholder(val?: string): boolean {
  if (!val) return true
  const trimmed = val.trim()
  return (
    trimmed === "" ||
    trimmed.includes("your-oauth2-") ||
    trimmed.includes("your-service-account") ||
    trimmed.includes("your-google-drive-folder-id") ||
    trimmed.includes("...\n")
  )
}

export function getRootFolderId(): string {
  const raw = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim()
  if (!raw || isPlaceholder(raw)) return "root"
  return raw
}

export function isGoogleDriveConfigured(): boolean {
  const hasOAuth =
    !isPlaceholder(process.env.GOOGLE_CLIENT_ID) &&
    !isPlaceholder(process.env.GOOGLE_CLIENT_SECRET) &&
    !isPlaceholder(process.env.GOOGLE_REFRESH_TOKEN)

  const hasServiceAccount =
    !isPlaceholder(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL) &&
    !isPlaceholder(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)

  return hasOAuth || hasServiceAccount
}

async function getOAuthAccessToken(): Promise<string> {
  const clientId = process.env.GOOGLE_CLIENT_ID!.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET!.trim()
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN!.trim()

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  })

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Error OAuth2 Google Drive: ${errText}`)
  }

  const data = (await res.json()) as { access_token: string }
  return data.access_token
}

async function getServiceAccountAccessToken(): Promise<string> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL!.trim()
  const privateKey = process.env
    .GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY!.replace(/\\n/g, "\n")
    .trim()

  const now = Math.floor(Date.now() / 1000)
  const header = { alg: "RS256", typ: "JWT" }
  const claimSet = {
    iss: email,
    scope: "https://www.googleapis.com/auth/drive",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  }

  const b64Header = Buffer.from(JSON.stringify(header)).toString("base64url")
  const b64Claim = Buffer.from(JSON.stringify(claimSet)).toString("base64url")
  const signatureInput = `${b64Header}.${b64Claim}`

  const signer = crypto.createSign("RSA-SHA256")
  signer.update(signatureInput)
  const signature = signer.sign(privateKey, "base64url")
  const jwt = `${signatureInput}.${signature}`

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: jwt,
  })

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Error Service Account Google Drive: ${errText}`)
  }

  const data = (await res.json()) as { access_token: string }
  return data.access_token
}

export async function getDriveAccessToken(): Promise<string> {
  const hasOAuth =
    !isPlaceholder(process.env.GOOGLE_CLIENT_ID) &&
    !isPlaceholder(process.env.GOOGLE_CLIENT_SECRET) &&
    !isPlaceholder(process.env.GOOGLE_REFRESH_TOKEN)

  const hasServiceAccount =
    !isPlaceholder(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL) &&
    !isPlaceholder(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)

  if (hasOAuth) {
    try {
      return await getOAuthAccessToken()
    } catch {
      if (hasServiceAccount) {
        return await getServiceAccountAccessToken()
      }
      throw new Error(
        "El GOOGLE_REFRESH_TOKEN de OAuth2 expiró o es inválido (invalid_grant)."
      )
    }
  }

  return getServiceAccountAccessToken()
}

export async function listDriveFolderItems(
  folderId?: string
): Promise<DriveItem[]> {
  const token = await getDriveAccessToken()
  const targetFolderId =
    !folderId || folderId === "root" ? getRootFolderId() : folderId

  const q = `'${targetFolderId}' in parents and trashed = false`
  const params = new URLSearchParams({
    q,
    fields:
      "files(id,name,mimeType,size,modifiedTime,webViewLink,webContentLink)",
    orderBy: "folder,modifiedTime desc",
    pageSize: "100",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  })

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  )

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Error al listar Google Drive: ${errText}`)
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string
      name: string
      mimeType: string
      size?: string
      modifiedTime?: string
      webViewLink?: string
      webContentLink?: string
    }>
  }

  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    isFolder: f.mimeType === FOLDER_MIME,
    size: Number(f.size ?? 0),
    modifiedTime: f.modifiedTime ?? new Date().toISOString(),
    parentId: folderId || "root",
    webViewLink: f.webViewLink,
    webContentLink: f.webContentLink,
  }))
}

export async function createDriveFolder(
  name: string,
  parentFolderId?: string
): Promise<DriveItem> {
  const token = await getDriveAccessToken()
  const targetParent =
    !parentFolderId || parentFolderId === "root"
      ? getRootFolderId()
      : parentFolderId

  const metadata = {
    name: name.trim(),
    mimeType: FOLDER_MIME,
    parents: [targetParent],
  }

  const res = await fetch(
    "https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name,mimeType,modifiedTime,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(metadata),
    }
  )

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Error al crear carpeta en Drive: ${errText}`)
  }

  const f = (await res.json()) as {
    id: string
    name: string
    mimeType: string
    modifiedTime?: string
    webViewLink?: string
  }

  return {
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    isFolder: true,
    size: 0,
    modifiedTime: f.modifiedTime ?? new Date().toISOString(),
    parentId: parentFolderId || "root",
    webViewLink: f.webViewLink,
  }
}

export async function uploadFileToDrive(params: {
  fileBuffer: Buffer
  fileName: string
  mimeType: string
  parentFolderId?: string
}): Promise<DriveItem> {
  const token = await getDriveAccessToken()
  const targetParent =
    !params.parentFolderId || params.parentFolderId === "root"
      ? getRootFolderId()
      : params.parentFolderId

  const boundary = `----SatelcomDriveBoundary${Date.now()}`
  const metadata = {
    name: params.fileName,
    parents: [targetParent],
  }

  const multipartHeader = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${params.mimeType || "application/octet-stream"}\r\n\r\n`,
    "utf-8"
  )
  const multipartFooter = Buffer.from(`\r\n--${boundary}--`, "utf-8")
  const bodyBuffer = Buffer.concat([
    multipartHeader,
    params.fileBuffer,
    multipartFooter,
  ])

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,modifiedTime,webViewLink,webContentLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: bodyBuffer,
    }
  )

  if (!res.ok) {
    const errText = await res.text()
    if (errText.includes("storageQuotaExceeded")) {
      throw new Error(
        "Google Drive bloqueó la subida porque la Service Account no tiene cuota de almacenamiento en cuentas @gmail.com personales (solo puede crear carpetas). Para subir archivos usando tus 15 GB de Gmail, debes renovar tu GOOGLE_REFRESH_TOKEN en .env.local (el actual expiró: 'Token has been expired or revoked')."
      )
    }
    throw new Error(`Error al subir archivo a Drive: ${errText}`)
  }

  const f = (await res.json()) as {
    id: string
    name: string
    mimeType: string
    size?: string
    modifiedTime?: string
    webViewLink?: string
    webContentLink?: string
  }

  return {
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    isFolder: false,
    size: Number(f.size ?? params.fileBuffer.length),
    modifiedTime: f.modifiedTime ?? new Date().toISOString(),
    parentId: params.parentFolderId || "root",
    webViewLink: f.webViewLink,
    webContentLink: f.webContentLink,
  }
}

async function getCandidateTokens(): Promise<string[]> {
  const tokens: string[] = []
  const hasOAuth =
    !isPlaceholder(process.env.GOOGLE_CLIENT_ID) &&
    !isPlaceholder(process.env.GOOGLE_CLIENT_SECRET) &&
    !isPlaceholder(process.env.GOOGLE_REFRESH_TOKEN)

  const hasServiceAccount =
    !isPlaceholder(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL) &&
    !isPlaceholder(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)

  if (hasOAuth) {
    try {
      tokens.push(await getOAuthAccessToken())
    } catch {
      // ignore and try service account next
    }
  }
  if (hasServiceAccount) {
    try {
      tokens.push(await getServiceAccountAccessToken())
    } catch {
      // ignore
    }
  }
  if (tokens.length === 0) {
    throw new Error("No se pudo obtener ningún token válido de Google Drive.")
  }
  return tokens
}

export async function renameDriveItem(
  fileId: string,
  newName: string
): Promise<boolean> {
  const tokens = await getCandidateTokens()
  for (const token of tokens) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: newName.trim() }),
      }
    )
    if (res.ok) return true
  }
  return false
}

export async function deleteDriveItem(fileId: string): Promise<boolean> {
  const tokens = await getCandidateTokens()
  const encodedId = encodeURIComponent(fileId)

  for (const token of tokens) {
    // 1. Intentar eliminación permanente (si el token actual es propietario)
    const delRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodedId}?supportsAllDrives=true`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    )
    if (delRes.ok || delRes.status === 404) return true

    // 2. Fallback: Enviar a la papelera (trashed = true) si es editor pero no propietario
    const trashRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodedId}?supportsAllDrives=true`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ trashed: true }),
      }
    )
    if (trashRes.ok) return true
  }

  return false
}

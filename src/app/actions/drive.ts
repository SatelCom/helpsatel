"use server"

import {
  createDriveFolder,
  deleteDriveItem,
  isGoogleDriveConfigured,
  listDriveFolderItems,
  renameDriveItem,
  uploadFileToDrive,
  type DriveItem,
} from "@/lib/google-drive"

export async function getDriveStatusAndItemsAction(folderId = "root"): Promise<{
  configured: boolean
  items: DriveItem[]
  error?: string
}> {
  if (!isGoogleDriveConfigured()) {
    return { configured: false, items: [] }
  }
  try {
    const items = await listDriveFolderItems(folderId)
    return { configured: true, items }
  } catch (err) {
    return {
      configured: true,
      items: [],
      error: err instanceof Error ? err.message : "Error desconocido en Drive",
    }
  }
}

export async function createFolderAction(
  name: string,
  parentFolderId = "root"
): Promise<{
  configured: boolean
  item?: DriveItem
  error?: string
}> {
  if (!isGoogleDriveConfigured()) {
    return { configured: false }
  }
  try {
    const item = await createDriveFolder(name, parentFolderId)
    return { configured: true, item }
  } catch (err) {
    return {
      configured: true,
      error: err instanceof Error ? err.message : "No se pudo crear la carpeta",
    }
  }
}

export async function uploadFileAction(formData: FormData): Promise<{
  configured: boolean
  item?: DriveItem
  error?: string
}> {
  if (!isGoogleDriveConfigured()) {
    return { configured: false }
  }
  try {
    const file = formData.get("file") as File | null
    const customName = (formData.get("customName") as string | null)?.trim()
    const parentFolderId =
      (formData.get("parentFolderId") as string | null)?.trim() || "root"

    if (!file) {
      return { configured: true, error: "No se seleccionó ningún archivo." }
    }

    const originalExt = file.name.includes(".")
      ? `.${file.name.split(".").pop()}`
      : ""
    let finalName = customName || file.name
    if (
      originalExt &&
      !finalName.toLowerCase().endsWith(originalExt.toLowerCase())
    ) {
      finalName = `${finalName}${originalExt}`
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const item = await uploadFileToDrive({
      fileBuffer: buffer,
      fileName: finalName,
      mimeType: file.type || "application/octet-stream",
      parentFolderId,
    })

    return { configured: true, item }
  } catch (err) {
    return {
      configured: true,
      error: err instanceof Error ? err.message : "No se pudo subir el archivo",
    }
  }
}

export async function renameItemAction(
  fileId: string,
  newName: string
): Promise<{ configured: boolean; ok: boolean }> {
  if (!isGoogleDriveConfigured()) {
    return { configured: false, ok: true }
  }
  const ok = await renameDriveItem(fileId, newName)
  return { configured: true, ok }
}

export async function deleteItemAction(
  fileId: string
): Promise<{ configured: boolean; ok: boolean }> {
  if (!isGoogleDriveConfigured()) {
    return { configured: false, ok: true }
  }
  const ok = await deleteDriveItem(fileId)
  return { configured: true, ok }
}

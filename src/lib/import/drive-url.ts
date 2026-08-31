export type DriveResourceType = 'file' | 'folder'

export interface DriveResource {
  type: DriveResourceType
  id: string
}

const FOLDER_PATTERN = /\/(?:drive\/(?:u\/\d+\/)?)?folders\/([a-zA-Z0-9_-]+)/i
const FILE_PATTERN = /\/file\/d\/([a-zA-Z0-9_-]+)/i
const ID_QUERY_PATTERN = /(?:^|[?&])id=([a-zA-Z0-9_-]+)/i
const RAW_ID_PATTERN = /^[a-zA-Z0-9_-]{25,}$/

export function parseDriveUrl(input: string): DriveResource | null {
  const value = input.trim()
  if (!value) return null

  const folder = value.match(FOLDER_PATTERN)
  if (folder) return { type: 'folder', id: folder[1] }

  const file = value.match(FILE_PATTERN)
  if (file) return { type: 'file', id: file[1] }

  const queryId = value.match(ID_QUERY_PATTERN)
  if (queryId) return { type: 'file', id: queryId[1] }

  if (RAW_ID_PATTERN.test(value)) return { type: 'file', id: value }

  return null
}

export function isDriveUrl(input: string): boolean {
  return parseDriveUrl(input) !== null
}

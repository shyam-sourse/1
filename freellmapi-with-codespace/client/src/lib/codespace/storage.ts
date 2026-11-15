import { demoProjects } from './demo-projects'

/** A Coding Space project: a name, the prompt that made it and its files. */
export interface CodeProject {
  id: string
  name: string
  prompt: string
  files: Record<string, string>
  createdAt: number
  updatedAt: number
  model: string
}

export const PROJECTS_STORAGE_KEY = 'freellmapi_codespace_projects'

/** The dashboard keeps everything in localStorage, so this is an indicative cap. */
const STORAGE_BUDGET = 5 * 1024 * 1024

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export function loadProjects(): CodeProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as CodeProject[]
    }
  } catch {
    // Corrupted or unavailable storage: fall through to the seeded projects.
  }
  const seeded = demoProjects()
  persistProjects(seeded)
  return seeded
}

export function persistProjects(projects: CodeProject[]): void {
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects))
  } catch {
    // Quota exceeded; the rail shows the usage bar so this is not silent forever.
  }
}

export function makeProject(
  name: string,
  prompt: string,
  files: Record<string, string>,
  model = 'auto',
): CodeProject {
  const now = Date.now()
  return { id: uid(), name, prompt, files, createdAt: now, updatedAt: now, model }
}

export function usedBytes(): number {
  try {
    return new Blob([localStorage.getItem(PROJECTS_STORAGE_KEY) ?? '']).size
  } catch {
    return 0
  }
}

export function storageBudget(): number {
  return STORAGE_BUDGET
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function timeAgo(ts: number): string {
  const diff = Math.max(0, Date.now() - ts)
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}

export function fileCount(files: Record<string, string>): number {
  return Object.keys(files).length
}

export function countLines(files: Record<string, string>): number {
  return Object.values(files).reduce((sum, content) => sum + content.split('\n').length, 0)
}

export function totalChars(files: Record<string, string>): number {
  return Object.values(files).reduce((sum, content) => sum + content.length, 0)
}

export function projectSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  return slug || 'project'
}

import { useEffect, useRef, useState } from 'react'
import {
  Copy,
  FileCode2,
  HardDrive,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  fileCount,
  formatBytes,
  storageBudget,
  timeAgo,
  usedBytes,
  type CodeProject,
} from '@/lib/codespace/storage'

interface ProjectRailProps {
  projects: CodeProject[]
  activeId: string
  onSelect: (id: string) => void
  onNew: () => void
  onRename: (id: string, name: string) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}

export function ProjectRail({
  projects,
  activeId,
  onSelect,
  onNew,
  onRename,
  onDuplicate,
  onDelete,
}: ProjectRailProps) {
  const [query, setQuery] = useState('')
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  const wrapperRef = useRef<HTMLDivElement>(null)

  const used = usedBytes()
  const percent = Math.min(100, Math.round((used / storageBudget()) * 100))

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setMenuFor(null)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const filtered = projects.filter(
    (project) =>
      project.name.toLowerCase().includes(query.toLowerCase()) ||
      project.prompt.toLowerCase().includes(query.toLowerCase()),
  )

  const startRename = (project: CodeProject) => {
    setRenaming(project.id)
    setDraftName(project.name)
    setMenuFor(null)
  }

  return (
    <aside ref={wrapperRef} className="flex h-full w-[264px] shrink-0 flex-col border-e bg-card/40">
      <div className="p-3">
        <button
          type="button"
          onClick={onNew}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          <Plus className="size-4" />
          New project
        </button>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects"
            className="w-full rounded-lg border bg-background py-2 pe-3 ps-8 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <div className="px-2 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Projects · {filtered.length}
        </div>

        {filtered.map((project) => {
          const active = project.id === activeId
          return (
            <div
              key={project.id}
              onClick={() => onSelect(project.id)}
              className={cn(
                'group relative mb-1 cursor-pointer rounded-xl border px-3 py-2.5 transition',
                active ? 'border-primary/40 bg-primary/5' : 'border-transparent hover:bg-muted/60',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                {renaming === project.id ? (
                  <input
                    autoFocus
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onBlur={() => {
                      if (draftName.trim()) onRename(project.id, draftName.trim())
                      setRenaming(null)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        if (draftName.trim()) onRename(project.id, draftName.trim())
                        setRenaming(null)
                      }
                      if (event.key === 'Escape') setRenaming(null)
                    }}
                    className="w-full rounded border bg-background px-1.5 py-0.5 text-sm outline-none focus-visible:border-ring"
                  />
                ) : (
                  <span className="truncate text-sm font-medium">{project.name}</span>
                )}
                <button
                  type="button"
                  aria-label={`${project.name} menu`}
                  onClick={(event) => {
                    event.stopPropagation()
                    setMenuFor(menuFor === project.id ? null : project.id)
                  }}
                  className="shrink-0 rounded p-1 text-muted-foreground opacity-0 transition hover:bg-muted group-hover:opacity-100"
                >
                  <MoreVertical className="size-3.5" />
                </button>
              </div>

              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                {project.prompt || 'No prompt yet'}
              </p>

              <div className="mt-2 flex items-center gap-2.5 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <FileCode2 className="size-3" />
                  {fileCount(project.files)} files
                </span>
                <span>{timeAgo(project.updatedAt)}</span>
              </div>

              {menuFor === project.id && (
                <div
                  onClick={(event) => event.stopPropagation()}
                  className="absolute end-2 top-9 z-20 w-36 overflow-hidden rounded-lg border bg-popover py-1 shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => startRename(project)}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs hover:bg-muted"
                  >
                    <Pencil className="size-3" /> Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicate(project.id)
                      setMenuFor(null)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs hover:bg-muted"
                  >
                    <Copy className="size-3" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(project.id)
                      setMenuFor(null)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3" /> Delete
                  </button>
                </div>
              )}
            </div>
          )
        })}

        {filtered.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">No projects match.</p>
        )}
      </div>

      <div className="border-t p-3">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <HardDrive className="size-3" /> Storage
          </span>
          <span>
            {formatBytes(used)} / {formatBytes(storageBudget())}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${Math.max(2, percent)}%` }}
          />
        </div>
      </div>
    </aside>
  )
}

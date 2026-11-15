import { useMemo, useState, type ReactElement } from 'react'
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileJson,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface FileTreeProps {
  files: Record<string, string>
  activeFile: string | null
  onSelect: (path: string) => void
  onCreate: (path: string) => void
  onDelete: (path: string) => void
}

interface TreeNode {
  name: string
  path: string
  isFile: boolean
  children: TreeNode[]
}

function buildTree(files: Record<string, string>): TreeNode[] {
  const root: TreeNode = { name: '', path: '', isFile: false, children: [] }

  Object.keys(files)
    .sort()
    .forEach((path) => {
      const parts = path.split('/')
      let cursor = root
      parts.forEach((part, index) => {
        const isFile = index === parts.length - 1
        const childPath = parts.slice(0, index + 1).join('/')
        let next = cursor.children.find((child) => child.name === part && child.isFile === isFile)
        if (!next) {
          next = { name: part, path: childPath, isFile, children: [] }
          cursor.children.push(next)
        }
        cursor = next
      })
    })

  const sortNodes = (nodes: TreeNode[]): TreeNode[] =>
    nodes
      .sort((a, b) => (a.isFile === b.isFile ? a.name.localeCompare(b.name) : a.isFile ? 1 : -1))
      .map((node) => ({ ...node, children: sortNodes(node.children) }))

  return sortNodes(root.children)
}

function fileIcon(name: string) {
  if (/\.json$/.test(name)) return <FileJson className="size-3.5 text-amber-500" />
  if (/\.(md|txt)$/.test(name)) return <FileText className="size-3.5 text-muted-foreground" />
  return <FileCode2 className="size-3.5 text-primary" />
}

export function FileTree({ files, activeFile, onSelect, onCreate, onDelete }: FileTreeProps) {
  const tree = useMemo(() => buildTree(files), [files])
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState('')

  const toggle = (path: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })

  const submit = () => {
    const path = draft.trim().replace(/^\/+/, '')
    if (path) onCreate(path)
    setDraft('')
    setCreating(false)
  }

  const renderNode = (node: TreeNode, depth: number): ReactElement => {
    const isCollapsed = collapsed.has(node.path)

    if (!node.isFile) {
      return (
        <div key={node.path}>
          <button
            type="button"
            onClick={() => toggle(node.path)}
            className="flex w-full items-center gap-1 rounded-md py-1 pe-2 text-start text-[11.5px] text-muted-foreground hover:bg-muted hover:text-foreground"
            style={{ paddingInlineStart: 6 + depth * 12 }}
          >
            {isCollapsed ? <ChevronRight className="size-3 shrink-0" /> : <ChevronDown className="size-3 shrink-0" />}
            {isCollapsed ? <Folder className="size-3.5 shrink-0" /> : <FolderOpen className="size-3.5 shrink-0" />}
            <span className="truncate">{node.name}</span>
          </button>
          {!isCollapsed && node.children.map((child) => renderNode(child, depth + 1))}
        </div>
      )
    }

    const active = node.path === activeFile
    return (
      <div
        key={node.path}
        className={cn('group flex items-center rounded-md', active ? 'bg-primary/10' : 'hover:bg-muted')}
        style={{ paddingInlineStart: 6 + depth * 12 }}
      >
        <button
          type="button"
          onClick={() => onSelect(node.path)}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-1.5 py-1 pe-1 text-start text-[11.5px]',
            active ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground',
          )}
        >
          {fileIcon(node.name)}
          <span className="truncate">{node.name}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (confirm(`Delete ${node.path}?`)) onDelete(node.path)
          }}
          title="Delete file"
          className="me-1 rounded p-1 text-muted-foreground opacity-0 transition hover:text-destructive group-hover:opacity-100"
        >
          <Trash2 className="size-3" />
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center justify-between border-b px-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Files ({Object.keys(files).length})
        </span>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <FilePlus2 className="size-3" /> New file
        </button>
      </div>

      {creating && (
        <div className="flex items-center gap-1 border-b p-2">
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit()
              if (event.key === 'Escape') {
                setCreating(false)
                setDraft('')
              }
            }}
            placeholder="src/components/Hero.tsx"
            className="w-full rounded-md border bg-background px-2 py-1 font-mono text-[11px] outline-none focus-visible:border-ring"
          />
          <button
            type="button"
            onClick={submit}
            className="rounded-md bg-primary px-2 py-1 text-[10.5px] font-semibold text-primary-foreground"
          >
            Add
          </button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {tree.map((node) => renderNode(node, 0))}
        {tree.length === 0 && (
          <p className="px-3 py-6 text-center text-[11px] text-muted-foreground">
            No files yet. Create one or upload a ZIP.
          </p>
        )}
      </div>
    </div>
  )
}

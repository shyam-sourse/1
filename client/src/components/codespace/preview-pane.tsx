import { useMemo } from 'react'
import {
  Code2,
  Cpu,
  ExternalLink,
  Eye,
  FileCode2,
  FolderTree,
  Hash,
  Lock,
  RotateCw,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  countLines,
  fileCount,
  projectSlug,
  totalChars,
  type CodeProject,
} from '@/lib/codespace/storage'
import { buildHTML } from '@/lib/codespace/preview'
import { CodeEditor } from './code-editor'
import { FileTree } from './file-tree'

export type CodeTab = 'preview' | 'code' | 'files'
export type Device = 'desktop' | 'tablet' | 'mobile'

interface PreviewPaneProps {
  project: CodeProject
  tab: CodeTab
  onTabChange: (tab: CodeTab) => void
  device: Device
  activeFile: string | null
  onSelectFile: (path: string) => void
  streaming: { path: string; text: string } | null
  refreshKey: number
  onRefresh: () => void
  onSaveFile: (path: string, content: string) => void
  onNewFile: (path: string) => void
  onDeleteFile: (path: string) => void
}

const WIDTHS: Record<Device, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '375px',
}

const TABS: { id: CodeTab; label: string; icon: typeof Eye }[] = [
  { id: 'preview', label: 'Preview', icon: Eye },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'files', label: 'Files', icon: FolderTree },
]

export function PreviewPane({
  project,
  tab,
  onTabChange,
  device,
  activeFile,
  onSelectFile,
  streaming,
  refreshKey,
  onRefresh,
  onSaveFile,
  onNewFile,
  onDeleteFile,
}: PreviewPaneProps) {
  // `refreshKey` is intentionally a dependency: Refresh remounts the frame.
  const html = useMemo(() => buildHTML(project.files), [project.files, refreshKey])
  const currentContent = activeFile ? project.files[activeFile] ?? '' : ''
  const streamingText = streaming && streaming.path === activeFile ? streaming.text : null
  const host = `${projectSlug(project.name)}.codespace.local`

  const openInNewTab = () => {
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    const win = window.open(url, '_blank')
    if (!win) URL.revokeObjectURL(url)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b px-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onTabChange(id)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium transition',
              tab === id
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'preview' && (
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
            <div className="flex h-9 shrink-0 items-center gap-2 border-b bg-muted/40 px-2.5">
              <div className="flex gap-1.5">
                <span className="size-2.5 rounded-full bg-[#ff5f57]" />
                <span className="size-2.5 rounded-full bg-[#febc2e]" />
                <span className="size-2.5 rounded-full bg-[#28c840]" />
              </div>
              <div className="mx-1 flex min-w-0 flex-1 items-center gap-1.5 rounded-md border bg-background px-2 py-1">
                <Lock className="size-2.5 shrink-0 text-emerald-500" />
                <span className="truncate font-mono text-[10.5px] text-muted-foreground">{host}</span>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                title="Refresh preview"
                className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <RotateCw className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={openInNewTab}
                title="Open in a new tab"
                className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <ExternalLink className="size-3.5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-muted/30 p-2">
              <div
                className="mx-auto h-full overflow-hidden rounded-lg border bg-white shadow-sm transition-all duration-300"
                style={{ width: WIDTHS[device] }}
              >
                <iframe
                  key={refreshKey}
                  title="Project preview"
                  srcDoc={html}
                  sandbox="allow-scripts allow-popups allow-modals allow-forms"
                  className="h-full min-h-[320px] w-full border-0"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'code' && (
        <div className="min-h-0 flex-1">
          <CodeEditor
            path={activeFile}
            content={currentContent}
            streamingText={streamingText}
            onSave={onSaveFile}
          />
        </div>
      )}

      {tab === 'files' && (
        <div className="flex min-h-0 flex-1">
          <div className="w-[230px] shrink-0 border-e">
            <FileTree
              files={project.files}
              activeFile={activeFile}
              onSelect={onSelectFile}
              onCreate={onNewFile}
              onDelete={onDeleteFile}
            />
          </div>
          <div className="min-h-0 min-w-0 flex-1">
            <CodeEditor
              path={activeFile}
              content={currentContent}
              streamingText={streamingText}
              onSave={onSaveFile}
            />
          </div>
        </div>
      )}

      <div className="flex h-7 shrink-0 items-center gap-4 border-t bg-muted/40 px-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <FileCode2 className="size-3" /> {fileCount(project.files)} files
        </span>
        <span className="flex items-center gap-1">
          <Hash className="size-3" /> {countLines(project.files).toLocaleString()} lines
        </span>
        <span className="flex items-center gap-1">
          <Cpu className="size-3" /> {Math.round(totalChars(project.files) / 4).toLocaleString()} tokens
        </span>
        <span className="ms-auto hidden font-mono sm:block">
          {project.model === 'auto' ? 'auto' : project.model}
        </span>
      </div>
    </section>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Copy,
  Download,
  GitBranch,
  Monitor,
  Rocket,
  Share2,
  Smartphone,
  Tablet,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from '@/lib/toast'
import {
  loadProjects,
  makeProject,
  persistProjects,
  projectSlug,
  timeAgo,
  type CodeProject,
} from '@/lib/codespace/storage'
import { generateProject, listCodeModels, AUTO_MODEL } from '@/lib/codespace/ai'
import { buildZip, downloadBlob, readZip } from '@/lib/codespace/zip'
import { ChatPane } from '@/components/codespace/chat-pane'
import { PreviewPane, type CodeTab, type Device } from '@/components/codespace/preview-pane'
import { ProjectRail } from '@/components/codespace/project-rail'
import { ImportDialog, type ImportState } from '@/components/codespace/import-dialog'

const STARTER = `export default function App() {
  return (
    <div className="grid min-h-screen place-items-center bg-neutral-950 text-neutral-400">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-neutral-200">New project</h1>
        <p className="mt-2 text-sm">Describe what you want in the chat and it appears here.</p>
      </div>
    </div>
  )
}
`

function deriveName(prompt: string): string {
  const words = prompt.replace(/[^a-zA-Z0-9 ]+/g, ' ').trim().split(/\s+/).slice(0, 4)
  const name = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  return name || 'Untitled project'
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path below.
  }
  try {
    const el = document.createElement('textarea')
    el.value = text
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok
  } catch {
    return false
  }
}

const DEVICES: { id: Device; icon: typeof Monitor; label: string }[] = [
  { id: 'desktop', icon: Monitor, label: 'Desktop' },
  { id: 'tablet', icon: Tablet, label: 'Tablet' },
  { id: 'mobile', icon: Smartphone, label: 'Mobile' },
]

export default function CodeSpacePage() {
  const [boot] = useState<CodeProject[]>(() => loadProjects())
  const [projects, setProjects] = useState<CodeProject[]>(boot)
  const [activeId, setActiveId] = useState<string>(boot[0]?.id ?? '')
  const [device, setDevice] = useState<Device>('desktop')
  const [tab, setTab] = useState<CodeTab>('preview')
  const [activeFile, setActiveFile] = useState<string | null>(
    boot[0] ? Object.keys(boot[0].files)[0] ?? null : null,
  )
  const [streaming, setStreaming] = useState<{ path: string; text: string } | null>(null)
  const [lastSaved, setLastSaved] = useState<number>(boot[0]?.updatedAt ?? Date.now())
  const [refreshKey, setRefreshKey] = useState(0)
  const [importState, setImportState] = useState<ImportState | null>(null)
  const [deployOpen, setDeployOpen] = useState(false)
  const [railOpen, setRailOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [, setTick] = useState(0)
  const dragDepth = useRef(0)
  const zipInput = useRef<HTMLInputElement>(null)

  const { data: keyData } = useQuery<{ apiKey: string }>({
    queryKey: ['unified-key'],
    queryFn: () => apiFetch('/api/settings/api-key'),
  })
  const { data: models = [] } = useQuery<string[]>({
    queryKey: ['codespace-models'],
    queryFn: listCodeModels,
    staleTime: 60_000,
    retry: false,
  })

  const active = useMemo(
    () => projects.find((project) => project.id === activeId) ?? projects[0],
    [projects, activeId],
  )

  useEffect(() => {
    persistProjects(projects)
  }, [projects])

  // Relative "saved" label has to age without a state change on every second.
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 30_000)
    return () => clearInterval(timer)
  }, [])

  const patch = (id: string, updater: (project: CodeProject) => CodeProject) =>
    setProjects((prev) =>
      prev.map((project) => (project.id === id ? { ...updater(project), updatedAt: Date.now() } : project)),
    )

  const selectProject = (id: string) => {
    setActiveId(id)
    const project = projects.find((item) => item.id === id)
    setActiveFile(project ? Object.keys(project.files)[0] ?? null : null)
    setLastSaved(project?.updatedAt ?? Date.now())
    setRailOpen(false)
  }

  const createProject = () => {
    const project = makeProject('Untitled project', '', { 'App.tsx': STARTER })
    setProjects((prev) => [project, ...prev])
    setActiveId(project.id)
    setActiveFile('App.tsx')
    setTab('preview')
    setLastSaved(Date.now())
    setRailOpen(false)
    toast.success('New project created')
  }

  const duplicateProject = (id: string) => {
    const source = projects.find((project) => project.id === id)
    if (!source) return
    const copy = makeProject(`${source.name} copy`, source.prompt, { ...source.files }, source.model)
    setProjects((prev) => [copy, ...prev])
    setActiveId(copy.id)
    setActiveFile(Object.keys(copy.files)[0] ?? null)
    toast.success('Project duplicated')
  }

  const deleteProject = (id: string) => {
    const target = projects.find((project) => project.id === id)
    if (!target) return
    if (!confirm(`Delete "${target.name}"? This cannot be undone.`)) return
    const remaining = projects.filter((project) => project.id !== id)
    if (remaining.length === 0) {
      const fresh = makeProject('Untitled project', '', { 'App.tsx': STARTER })
      setProjects([fresh])
      setActiveId(fresh.id)
      setActiveFile('App.tsx')
    } else {
      setProjects(remaining)
      if (id === activeId) {
        setActiveId(remaining[0].id)
        setActiveFile(Object.keys(remaining[0].files)[0] ?? null)
      }
    }
    toast.info('Project deleted')
  }

  const saveFile = (path: string, content: string) => {
    if (!active) return
    patch(active.id, (project) => ({ ...project, files: { ...project.files, [path]: content } }))
    setLastSaved(Date.now())
    setRefreshKey((value) => value + 1)
  }

  const newFile = (path: string) => {
    if (!active) return
    if (active.files[path] !== undefined) {
      toast.error('A file with that path already exists')
      return
    }
    const base = path.split('/').pop() ?? 'Component'
    const componentName = base.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_$]/g, '') || 'Component'
    const content = /\.(tsx|jsx)$/.test(path)
      ? `export default function ${componentName}() {\n  return <div className="p-6">${componentName}</div>\n}\n`
      : /\.css$/.test(path)
        ? '/* custom styles */\n'
        : /\.json$/.test(path)
          ? '{}\n'
          : ''
    patch(active.id, (project) => ({ ...project, files: { ...project.files, [path]: content } }))
    setActiveFile(path)
    setTab('code')
    toast.success(`Created ${path}`)
  }

  const deleteFile = (path: string) => {
    if (!active) return
    patch(active.id, (project) => {
      const files = { ...project.files }
      delete files[path]
      return { ...project, files }
    })
    if (activeFile === path) {
      setActiveFile(Object.keys(active.files).find((file) => file !== path) ?? null)
    }
    setRefreshKey((value) => value + 1)
    toast.info(`Deleted ${path}`)
  }

  const streamFile = (path: string, text: string) =>
    new Promise<void>((resolve) => {
      setTab('code')
      setActiveFile(path)
      let index = 0
      const step = Math.max(24, Math.round(text.length / 140))
      const timer = setInterval(() => {
        index = Math.min(text.length, index + step)
        setStreaming({ path, text: text.slice(0, index) })
        if (index >= text.length) {
          clearInterval(timer)
          setStreaming(null)
          resolve()
        }
      }, 16)
    })

  const handleGenerate = async (prompt: string, model: string): Promise<string> => {
    if (!active) throw new Error('No project selected')
    const result = await generateProject(prompt, model)
    const primary =
      Object.keys(result.files).find((file) => /(^|\/)App\.(tsx|jsx)$/.test(file)) ??
      Object.keys(result.files)[0]

    if (primary && result.files[primary]) await streamFile(primary, result.files[primary])

    setProjects((prev) =>
      prev.map((project) =>
        project.id === active.id
          ? {
              ...project,
              name: project.name === 'Untitled project' ? deriveName(prompt) : project.name,
              prompt,
              model,
              files: result.files,
              updatedAt: Date.now(),
            }
          : project,
      ),
    )
    setActiveFile(primary ?? null)
    setTab('preview')
    setRefreshKey((value) => value + 1)
    setLastSaved(Date.now())

    if (result.source === 'fallback') {
      toast.info('FreeLLMAPI could not answer — used the local template')
      return `${result.explanation}\n\n_Local template: ${result.fallbackReason ?? 'router unavailable'}_`
    }
    toast.success('Project generated')
    return result.explanation
  }

  const handleZip = async (file: File) => {
    if (!/\.zip$/i.test(file.name)) {
      toast.error('Please choose a .zip archive')
      return
    }
    setImportState({ extracting: true, percent: 0, files: {}, skipped: 0, fileName: file.name })
    try {
      const extracted = await readZip(file, (percent) =>
        setImportState((state) => (state ? { ...state, percent } : state)),
      )
      setImportState({
        extracting: false,
        percent: 100,
        files: extracted.files,
        skipped: extracted.skipped,
        fileName: file.name,
      })
    } catch {
      setImportState(null)
      toast.error('Could not read that ZIP archive')
    }
  }

  const confirmImport = () => {
    if (!active || !importState) return
    const paths = Object.keys(importState.files)
    patch(active.id, (project) => ({
      ...project,
      name:
        project.name === 'Untitled project'
          ? importState.fileName.replace(/\.zip$/i, '')
          : project.name,
      files: importState.files,
    }))
    setActiveFile(paths.find((path) => /(^|\/)App\.(tsx|jsx)$/.test(path)) ?? paths[0] ?? null)
    setImportState(null)
    setTab('preview')
    setRefreshKey((value) => value + 1)
    toast.success(`Imported ${paths.length} files`)
  }

  const downloadZip = async () => {
    if (!active) return
    try {
      const blob = await buildZip(active.name, active.files)
      downloadBlob(blob, `${projectSlug(active.name)}.zip`)
      toast.success('Downloaded successfully')
    } catch {
      toast.error('Export failed')
    }
  }

  const share = async () => {
    if (!active) return
    const ok = await copyText(`https://${projectSlug(active.name)}.codespace.local`)
    if (ok) toast.success('Share link copied')
    else toast.error('Could not access the clipboard')
  }

  // Drag a ZIP anywhere on the page to import it.
  useEffect(() => {
    const hasFiles = (event: DragEvent) =>
      Boolean(event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files'))

    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepth.current += 1
      setDragging(true)
    }
    const onOver = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
    }
    const onLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setDragging(false)
    }
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      const file = event.dataTransfer?.files?.[0]
      if (file) void handleZip(file)
    }

    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  })

  if (!active) return null

  const deployUrl = `https://${projectSlug(active.name)}.codespace.local`
  const actionClass =
    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground'

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b px-2 sm:px-3">
        <button
          type="button"
          onClick={() => setRailOpen((value) => !value)}
          className="rounded-lg border px-2 py-1.5 text-xs lg:hidden"
          aria-label="Toggle projects"
        >
          Projects
        </button>

        <input
          value={active.name}
          onChange={(event) => patch(active.id, (project) => ({ ...project, name: event.target.value }))}
          spellCheck={false}
          aria-label="Project name"
          className="w-full max-w-[220px] truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-medium outline-none transition hover:border-border focus-visible:border-ring"
        />
        <span className="hidden shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Saved · {timeAgo(lastSaved)}
        </span>

        <div className="ms-auto flex items-center gap-1.5">
          <div className="hidden items-center gap-0.5 rounded-lg border bg-background p-0.5 md:flex">
            {DEVICES.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                title={label}
                aria-label={label}
                className={cn(
                  'rounded-md p-1.5 transition',
                  device === id ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>

          <button type="button" onClick={() => zipInput.current?.click()} className={actionClass} title="Upload ZIP">
            <Upload className="size-3.5" />
            <span className="hidden xl:inline">Upload ZIP</span>
          </button>
          <button type="button" onClick={() => void downloadZip()} className={actionClass} title="Download ZIP">
            <Download className="size-3.5" />
            <span className="hidden xl:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={() => void copyText(`git init && git add . && git commit -m "Initial commit"`).then((ok) => ok ? toast.success('Git commands copied') : toast.error('Could not copy'))}
            className={cn(actionClass, 'hidden sm:flex')}
            title="Copy git commands to push this project to GitHub"
          >
            <GitBranch className="size-3.5" />
            <span className="hidden 2xl:inline">GitHub</span>
          </button>
          <button type="button" onClick={() => void share()} className={actionClass} title="Share">
            <Share2 className="size-3.5" />
            <span className="hidden xl:inline">Share</span>
          </button>
          <button
            type="button"
            onClick={() => setDeployOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            <Rocket className="size-3.5" />
            Deploy
          </button>
        </div>
      </div>

      <input
        ref={zipInput}
        type="file"
        accept=".zip"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void handleZip(file)
          event.target.value = ''
        }}
      />

      <div className="flex min-h-0 flex-1">
        <div className="hidden lg:flex">
          <ProjectRail
            projects={projects}
            activeId={active.id}
            onSelect={selectProject}
            onNew={createProject}
            onRename={(id, name) => patch(id, (project) => ({ ...project, name }))}
            onDuplicate={duplicateProject}
            onDelete={deleteProject}
          />
        </div>

        {railOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setRailOpen(false)} />
            <div className="relative h-full">
              <ProjectRail
                projects={projects}
                activeId={active.id}
                onSelect={selectProject}
                onNew={createProject}
                onRename={(id, name) => patch(id, (project) => ({ ...project, name }))}
                onDuplicate={duplicateProject}
                onDelete={deleteProject}
              />
            </div>
          </div>
        )}

        <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div className="h-[46%] min-h-0 shrink-0 lg:h-full lg:w-[360px]">
            <ChatPane
              key={active.id}
              model={active.model ?? AUTO_MODEL}
              models={models}
              onModelChange={(model) => patch(active.id, (project) => ({ ...project, model }))}
              onGenerate={handleGenerate}
              keyReady={Boolean(keyData?.apiKey)}
            />
          </div>
          <div className="min-h-0 min-w-0 flex-1">
            <PreviewPane
              project={active}
              tab={tab}
              onTabChange={setTab}
              device={device}
              activeFile={activeFile}
              onSelectFile={(path) => {
                setActiveFile(path)
                setTab('code')
              }}
              streaming={streaming}
              refreshKey={refreshKey}
              onRefresh={() => setRefreshKey((value) => value + 1)}
              onSaveFile={saveFile}
              onNewFile={newFile}
              onDeleteFile={deleteFile}
            />
          </div>
        </main>
      </div>

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-8 backdrop-blur-sm">
          <div className="flex h-[70%] w-[80%] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-primary/60 bg-card/80">
            <UploadCloud className="size-10 text-primary" />
            <p className="text-lg font-semibold">Drop ZIP to import</p>
            <p className="text-xs text-muted-foreground">.tsx, .ts, .jsx, .js, .css, .html, .json</p>
          </div>
        </div>
      )}

      {importState && (
        <ImportDialog
          state={importState}
          onConfirm={confirmImport}
          onCancel={() => setImportState(null)}
        />
      )}

      {deployOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border bg-popover shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <Rocket className="size-4 text-primary" />
                <span className="text-sm font-semibold">Deploy to Cloudflare Pages</span>
              </div>
              <button
                type="button"
                onClick={() => setDeployOpen(false)}
                aria-label="Close"
                className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="px-4 py-4">
              <p className="text-xs text-muted-foreground">Your project will be live at this address:</p>
              <div className="mt-2 flex items-center gap-2 rounded-lg border bg-background p-2">
                <span className="truncate font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  {deployUrl}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(deployUrl).then((ok) =>
                      ok ? toast.success('Deploy URL copied') : toast.error('Could not copy'),
                    )
                  }
                  className="ms-auto flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] transition hover:bg-muted"
                >
                  <Copy className="size-3" /> Copy
                </button>
              </div>

              <ol className="mt-4 space-y-2.5">
                {[
                  'Download the project ZIP.',
                  'Create a Cloudflare Pages project and upload the archive (or connect your repo).',
                  'Done — Cloudflare serves it on your own domain.',
                ].map((step, index) => (
                  <li key={step} className="flex gap-2.5 text-xs text-muted-foreground">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>

              <button
                type="button"
                onClick={() => void downloadZip()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                <Download className="size-3.5" /> Download ZIP
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

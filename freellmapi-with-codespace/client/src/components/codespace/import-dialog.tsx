import { CheckCircle2, FileArchive, X } from 'lucide-react'

export interface ImportState {
  extracting: boolean
  percent: number
  files: Record<string, string>
  skipped: number
  fileName: string
}

interface ImportDialogProps {
  state: ImportState
  onConfirm: () => void
  onCancel: () => void
}

export function ImportDialog({ state, onConfirm, onCancel }: ImportDialogProps) {
  const paths = Object.keys(state.files)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border bg-popover shadow-2xl">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <FileArchive className="size-4 text-primary" />
            <span className="text-sm font-semibold">
              {state.extracting ? 'Extracting…' : `Imported ${paths.length} files`}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="px-4 py-4">
          <p className="truncate text-xs text-muted-foreground">{state.fileName}</p>

          {state.extracting ? (
            <>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-200"
                  style={{ width: `${Math.max(4, state.percent)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">Extracting… {state.percent}%</p>
            </>
          ) : (
            <>
              <div className="mt-3 max-h-52 overflow-y-auto rounded-lg border bg-background p-2">
                {paths.map((path) => (
                  <div key={path} className="flex items-center gap-1.5 py-0.5">
                    <CheckCircle2 className="size-3 shrink-0 text-emerald-500" />
                    <span className="truncate font-mono text-[11px]">{path}</span>
                  </div>
                ))}
                {paths.length === 0 && (
                  <p className="py-4 text-center text-[11px] text-muted-foreground">
                    No supported source files were found in that archive.
                  </p>
                )}
              </div>
              {state.skipped > 0 && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {state.skipped} unsupported or binary files skipped.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border px-3 py-1.5 text-xs transition hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={state.extracting || paths.length === 0}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
          >
            Import into project
          </button>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Save, FileCode2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from '@/lib/toast'

interface CodeEditorProps {
  path: string | null
  content: string
  streamingText?: string | null
  onSave: (path: string, content: string) => void
}

const KEYWORDS =
  'const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|import|from|export|default|class|extends|new|await|async|interface|type|enum|implements|try|catch|finally|throw|typeof|instanceof|true|false|null|undefined|this|void|as|of|in|useState|useEffect|useMemo|useRef|useCallback'

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function highlight(code: string): string {
  const escaped = escapeHtml(code)
  const pattern = new RegExp(
    `(\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*)|("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)|\\b(${KEYWORDS})\\b|\\b(\\d+(?:\\.\\d+)?)\\b|(&lt;\\/?[A-Za-z][\\w.]*)`,
    'g',
  )
  return escaped.replace(pattern, (match, comment, str, kw, num, tag) => {
    if (comment) return `<span class="italic text-muted-foreground">${comment}</span>`
    if (str) return `<span class="text-emerald-600 dark:text-emerald-400">${str}</span>`
    if (kw) return `<span class="text-sky-600 dark:text-sky-400">${kw}</span>`
    if (num) return `<span class="text-amber-600 dark:text-amber-400">${num}</span>`
    if (tag) return `<span class="text-violet-600 dark:text-violet-400">${tag}</span>`
    return match
  })
}

export function CodeEditor({ path, content, streamingText, onSave }: CodeEditorProps) {
  const [value, setValue] = useState(content)
  const [dirty, setDirty] = useState(false)
  const [copied, setCopied] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setValue(content)
    setDirty(false)
  }, [path, content])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const flush = (next: string) => {
    if (!path) return
    setDirty(false)
    onSave(path, next)
  }

  const schedule = (next: string) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => flush(next), 1000)
  }

  const display = streamingText ?? value
  const html = useMemo(() => highlight(display) + '\n', [display])
  const lines = display.split('\n').length

  if (!path) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
        <FileCode2 className="size-7" />
        <p className="text-xs">Select a file to start editing.</p>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex h-9 shrink-0 items-center justify-between border-b bg-muted/40 px-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <FileCode2 className="size-3.5 shrink-0 text-primary" />
          <span className="truncate font-mono text-[11px]">{path}</span>
          {dirty && <span className="ms-1 size-1.5 rounded-full bg-amber-500" title="Unsaved" />}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(display)
                .then(() => {
                  setCopied(true)
                  toast.success('Code copied')
                  setTimeout(() => setCopied(false), 1500)
                })
                .catch(() => toast.error('Could not copy'))
            }}
            className="flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
            Copy
          </button>
          <button
            type="button"
            onClick={() => {
              if (timer.current) clearTimeout(timer.current)
              flush(value)
              toast.success('File saved')
            }}
            className="flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[10.5px] font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            <Save className="size-3" />
            Save
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <div
          ref={gutterRef}
          className="w-11 shrink-0 select-none overflow-hidden border-e bg-muted/30 py-3 text-end font-mono text-[11px] leading-[22px] text-muted-foreground/70"
        >
          {Array.from({ length: lines }, (_, index) => (
            <div key={index} className="pe-2">
              {index + 1}
            </div>
          ))}
        </div>

        <div
          ref={scrollRef}
          onScroll={(event) => {
            if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop
          }}
          className="relative min-w-0 flex-1 overflow-auto"
        >
          <div className="relative w-max min-w-full" style={{ minHeight: '100%' }}>
            <pre
              aria-hidden
              className="pointer-events-none whitespace-pre px-3 py-3 font-mono text-[12.5px] leading-[22px]"
              dangerouslySetInnerHTML={{ __html: html }}
            />
            <textarea
              value={display}
              readOnly={Boolean(streamingText)}
              spellCheck={false}
              wrap="off"
              aria-label={`Editing ${path}`}
              onChange={(event) => {
                const next = event.target.value
                setValue(next)
                setDirty(true)
                schedule(next)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Tab') {
                  event.preventDefault()
                  const el = event.currentTarget
                  const start = el.selectionStart
                  const end = el.selectionEnd
                  const next = `${value.slice(0, start)}  ${value.slice(end)}`
                  setValue(next)
                  setDirty(true)
                  schedule(next)
                  requestAnimationFrame(() => {
                    el.selectionStart = start + 2
                    el.selectionEnd = start + 2
                  })
                }
                if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                  event.preventDefault()
                  if (timer.current) clearTimeout(timer.current)
                  flush(value)
                  toast.success('File saved')
                }
              }}
              onBlur={() => {
                if (dirty && !streamingText) {
                  if (timer.current) clearTimeout(timer.current)
                  flush(value)
                }
              }}
              className={cn(
                'absolute inset-0 h-full w-full resize-none overflow-hidden whitespace-pre bg-transparent px-3 py-3',
                'font-mono text-[12.5px] leading-[22px] text-transparent caret-foreground outline-none',
                'selection:bg-primary/25',
              )}
            />
            {streamingText && (
              <div className="pointer-events-none absolute end-3 top-2 rounded-md bg-primary/15 px-2 py-0.5 text-[10px] text-primary">
                streaming…
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

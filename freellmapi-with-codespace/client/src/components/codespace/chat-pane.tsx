import { useEffect, useRef, useState } from 'react'
import { Sparkles, Paperclip, Mic, ArrowUp, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from '@/lib/toast'
import { AUTO_MODEL, FALLBACK_MODELS } from '@/lib/codespace/ai'

export interface CodeMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  isError?: boolean
  meta?: string
}

interface ChatPaneProps {
  model: string
  models: string[]
  onModelChange: (model: string) => void
  onGenerate: (prompt: string, model: string) => Promise<string>
  keyReady: boolean
}

const SUGGESTIONS = [
  'Landing page for coffee shop',
  'Todo app with dark mode',
  'Portfolio for designer',
  'E-commerce homepage',
]

function MessageBody({ content }: { content: string }) {
  return (
    <>
      {content.split('```').map((part, index) =>
        index % 2 === 1 ? (
          <pre
            key={index}
            className="mt-2 max-h-64 overflow-auto rounded-lg border bg-background/60 p-2.5 font-mono text-[11px] leading-relaxed"
          >
            <code>{part.replace(/^[a-zA-Z]+\n/, '')}</code>
          </pre>
        ) : (
          <p key={index} className="whitespace-pre-wrap">
            {part}
          </p>
        ),
      )}
    </>
  )
}

export function ChatPane({ model, models, onModelChange, onGenerate, keyReady }: ChatPaneProps) {
  const [messages, setMessages] = useState<CodeMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, busy])

  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [input])

  const send = async (override?: string) => {
    const prompt = (override ?? input).trim()
    if (!prompt || busy) return
    setInput('')
    setMessages((prev) => [...prev, { id: `u${Date.now()}`, role: 'user', content: prompt }])
    setBusy(true)
    try {
      const explanation = await onGenerate(prompt, model)
      setMessages((prev) => [
        ...prev,
        { id: `a${Date.now()}`, role: 'assistant', content: explanation },
      ])
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e${Date.now()}`,
          role: 'assistant',
          isError: true,
          content: error instanceof Error ? error.message : String(error),
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  const attach = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result ?? '').slice(0, 20000)
      setInput((prev) => `${prev}${prev ? '\n\n' : ''}Reference file ${file.name}:\n${text}`)
      toast.info(`Attached ${file.name}`)
    }
    reader.readAsText(file)
  }

  const mic = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition
    if (!SpeechRecognition) {
      toast.error('Voice input is not supported in this browser')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.interimResults = false
    recognition.onresult = (event: any) => {
      const transcript: string = event.results[0][0].transcript
      setInput((prev) => `${prev}${prev ? ' ' : ''}${transcript}`)
    }
    recognition.onerror = () => toast.error('Could not capture audio')
    recognition.onend = () => setListening(false)
    recognition.start()
    setListening(true)
  }

  const modelOptions = [AUTO_MODEL, ...(models.length > 0 ? models : FALLBACK_MODELS)]

  return (
    <section className="flex h-full min-h-0 w-full shrink-0 flex-col border-b lg:w-[360px] lg:border-b-0 lg:border-e">
      <div className="flex h-11 shrink-0 items-center justify-between border-b px-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          <span className="text-sm font-semibold">AI assistant</span>
        </div>
        <div className="relative">
          <select
            value={model}
            onChange={(event) => onModelChange(event.target.value)}
            aria-label="Model"
            className="max-w-[9.5rem] appearance-none truncate rounded-lg border bg-background py-1 pe-6 ps-2 text-[11px] text-muted-foreground outline-none focus-visible:border-ring"
          >
            {modelOptions.map((option) => (
              <option key={option} value={option}>
                {option === AUTO_MODEL ? 'Auto (best available)' : option}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute end-1.5 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4">
        {messages.length === 0 && (
          <div className="rounded-xl border bg-card/60 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Sparkles className="size-3.5 text-primary" />
              Describe what you want to build
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              The answer is written straight into the project files and rendered in the preview.
              Generation goes through this dashboard's own <code>/v1</code> endpoint.
            </p>
          </div>
        )}

        {messages.map((message) =>
          message.role === 'user' ? (
            <div key={message.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[13px] leading-relaxed text-primary-foreground">
                {message.content}
              </div>
            </div>
          ) : (
            <div key={message.id} className="flex items-start gap-2">
              <div className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Sparkles className="size-3" />
              </div>
              <div
                className={cn(
                  'max-w-[86%] rounded-2xl rounded-tl-md border bg-card px-3.5 py-2.5 text-[13px] leading-relaxed',
                  message.isError ? 'border-destructive/40 text-destructive' : 'text-foreground/90',
                )}
              >
                <MessageBody content={message.content} />
              </div>
            </div>
          ),
        )}

        {busy && (
          <div className="flex items-start gap-2">
            <div className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Sparkles className="size-3" />
            </div>
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border bg-card px-3.5 py-3">
              <span className="flex gap-1">
                {[0, 0.15, 0.3].map((delay) => (
                  <span
                    key={delay}
                    className="size-1.5 animate-bounce rounded-full bg-primary"
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </span>
              <span className="text-[11px] text-muted-foreground">Generating code…</span>
            </div>
          </div>
        )}
      </div>

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-1.5 px-3 pb-2">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              onClick={() => send(suggestion)}
              disabled={busy}
              className="rounded-full border bg-background px-2.5 py-1 text-[10.5px] text-muted-foreground transition hover:border-ring hover:text-foreground disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className="shrink-0 border-t p-2.5">
        <div className="rounded-xl border bg-background p-1.5 focus-within:border-ring">
          <textarea
            ref={areaRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                void send()
              }
            }}
            rows={1}
            placeholder="Ask the assistant to build something…"
            className="max-h-40 w-full resize-none bg-transparent px-2 py-1.5 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground"
          />
          <div className="flex items-center justify-between px-1 pb-0.5">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Attach a file"
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <Paperclip className="size-4" />
              </button>
              <button
                type="button"
                onClick={mic}
                title="Voice input"
                className={cn(
                  'rounded-lg p-1.5 transition hover:bg-muted',
                  listening ? 'text-destructive' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Mic className="size-4" />
              </button>
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept=".txt,.md,.json,.ts,.tsx,.js,.jsx,.css,.html"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) attach(file)
                  event.target.value = ''
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => void send()}
              disabled={!input.trim() || busy}
              className="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowUp className="size-3.5" />
              Send
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
          <span className={cn('size-1.5 rounded-full', keyReady ? 'bg-emerald-500' : 'bg-amber-500')} />
          {keyReady ? 'Connected to FreeLLMAPI' : 'No unified key yet'} · /v1/chat/completions
        </div>
      </div>
    </section>
  )
}

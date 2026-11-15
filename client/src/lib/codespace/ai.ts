import { apiFetch } from '@/lib/api'

/**
 * Generation goes through this dashboard's own proxy instead of a key the page
 * asks the user for: the unified key is already stored in Settings, and the
 * client talks to `/v1/chat/completions` on the same origin the Playground uses.
 */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

export const AUTO_MODEL = 'auto'

/** Shown in the picker when `/v1/models` cannot be read. */
export const FALLBACK_MODELS = ['gpt-oss-120b', 'gemini-2.0-flash', 'llama-3.3-70b']

export interface GenerationResult {
  files: Record<string, string>
  explanation: string
  source: 'api' | 'fallback'
  model?: string | null
  fallbackReason?: string
}

const SYSTEM_PROMPT = `You are an expert React developer. Return ONLY JSON, no markdown fences and no prose outside the JSON, in this exact shape:
{"files":{"App.tsx":"full component source","index.css":"extra css"},"explanation":"one or two sentences"}
Rules:
- App.tsx must export default function App() and be a complete, modern React + Tailwind UI.
- Only import from "react" (useState/useEffect/useMemo are fine). Never import icon libraries or other packages.
- Use real, specific copy. No lorem ipsum, no placeholder text, no <img> tags.
- Dark, premium aesthetic with real sections and working interactions.
- index.css may hold a few lines of custom css, or be empty.`

/** The unified key the dashboard already holds, read from its own API. */
export async function unifiedKey(): Promise<string> {
  const data = await apiFetch<{ apiKey?: string }>('/api/settings/api-key')
  return data?.apiKey ?? ''
}

/** Models the proxy can route right now, for the picker. */
export async function listCodeModels(): Promise<string[]> {
  const key = await unifiedKey()
  const res = await fetch(`${BASE}/v1/models`, {
    headers: key ? { Authorization: `Bearer ${key}` } : undefined,
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const rows = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : []
  return rows
    .map((row: unknown) =>
      typeof row === 'string'
        ? row
        : (row as { id?: string })?.id,
    )
    .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
    .slice(0, 80)
}

function extractJSON(text: string): { files?: Record<string, unknown>; explanation?: string } | null {
  if (!text) return null
  let body = text.trim()
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) body = fence[1].trim()
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(body.slice(start, end + 1))
  } catch {
    return null
  }
}

function normalizeFiles(raw: Record<string, unknown>): Record<string, string> {
  const files: Record<string, string> = {}
  for (const [path, content] of Object.entries(raw)) {
    if (typeof content !== 'string' || !content.trim()) continue
    files[path.replace(/^\.?\//, '').replace(/\\/g, '/')] = content
  }
  if (Object.keys(files).length > 0 && files['index.css'] === undefined && files['src/index.css'] === undefined) {
    files['index.css'] = ''
  }
  return files
}

export async function generateProject(prompt: string, model: string): Promise<GenerationResult> {
  try {
    const key = await unifiedKey()
    if (!key) throw new Error('No unified key is configured yet')

    const body: Record<string, unknown> = {
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      stream: false,
      temperature: 0.7,
    }
    if (model !== AUTO_MODEL) body.model = model

    const res = await fetch(`${BASE}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => null)
      throw new Error(err?.error?.message ?? `HTTP ${res.status}`)
    }

    const routedVia = res.headers.get('X-Routed-Via')
    const data = await res.json()
    const content: string = data?.choices?.[0]?.message?.content ?? ''
    const parsed = extractJSON(content)
    if (!parsed || !parsed.files || typeof parsed.files !== 'object') {
      throw new Error('The model did not return the expected JSON')
    }

    const files = normalizeFiles(parsed.files)
    if (Object.keys(files).length === 0) throw new Error('The model returned no files')

    return {
      files,
      explanation:
        typeof parsed.explanation === 'string' && parsed.explanation.trim()
          ? parsed.explanation.trim()
          : 'Project generated.',
      source: 'api',
      model: routedVia ?? (typeof data?.model === 'string' ? data.model : null),
    }
  } catch (error) {
    const template = fallbackGenerate(prompt)
    return {
      ...template,
      source: 'fallback',
      fallbackReason: error instanceof Error ? error.message : String(error),
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Local template used when the router is unavailable, so the page still works */
/* -------------------------------------------------------------------------- */

const todoApp = `import { useState } from 'react'

interface Task {
  id: number
  text: string
  done: boolean
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([
    { id: 1, text: 'Review the Q4 roadmap', done: false },
    { id: 2, text: 'Ship the new onboarding flow', done: true },
    { id: 3, text: 'Reply to design feedback', done: false },
  ])
  const [draft, setDraft] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all')
  const [dark, setDark] = useState(true)

  const add = () => {
    const text = draft.trim()
    if (!text) return
    setTasks([...tasks, { id: Date.now(), text, done: false }])
    setDraft('')
  }

  const filtered = tasks.filter((t) =>
    filter === 'all' ? true : filter === 'active' ? !t.done : t.done,
  )

  const wrap = dark ? 'bg-neutral-950 text-neutral-100' : 'bg-neutral-50 text-neutral-900'
  const card = dark ? 'bg-neutral-900 border-white/10' : 'bg-white border-neutral-200 shadow-sm'

  return (
    <div className={\`min-h-screen \${wrap} transition-colors\`}>
      <div className="mx-auto max-w-xl px-6 py-16">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Tasks</h1>
            <p className="mt-1 text-sm opacity-60">
              {tasks.filter((t) => !t.done).length} remaining of {tasks.length}
            </p>
          </div>
          <button onClick={() => setDark(!dark)} className={\`rounded-lg border px-3 py-2 text-sm \${card}\`}>
            {dark ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        <div className="mt-8 flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="What needs doing?"
            className={\`flex-1 rounded-xl border px-4 py-3 text-sm outline-none \${card}\`}
          />
          <button
            onClick={add}
            className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white"
          >
            Add
          </button>
        </div>

        <div className="mt-6 flex gap-2 text-sm">
          {(['all', 'active', 'done'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={\`rounded-lg px-3 py-1.5 capitalize transition \${
                filter === f ? 'bg-violet-600 text-white' : 'opacity-60 hover:opacity-100'
              }\`}
            >
              {f}
            </button>
          ))}
        </div>

        <ul className="mt-4 space-y-2">
          {filtered.map((t) => (
            <li key={t.id} className={\`flex items-center gap-3 rounded-xl border px-4 py-3 \${card}\`}>
              <input
                type="checkbox"
                checked={t.done}
                onChange={() =>
                  setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))
                }
                className="h-4 w-4 accent-violet-600"
              />
              <span className={\`flex-1 text-sm \${t.done ? 'line-through opacity-50' : ''}\`}>
                {t.text}
              </span>
              <button
                onClick={() => setTasks(tasks.filter((x) => x.id !== t.id))}
                className="text-xs opacity-50 transition hover:text-red-400 hover:opacity-100"
              >
                Delete
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm opacity-50">
              Nothing here yet.
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
`

function heroTemplate(heading: string, tagline: string, blurb: string): string {
  return `import { useState } from 'react'

export default function App() {
  const [open, setOpen] = useState(false)
  const nav = ['Product', 'Features', 'Pricing', 'Docs']

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-neutral-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="font-semibold text-white">${heading}</span>
          <nav className="hidden gap-7 text-sm text-neutral-400 md:flex">
            {nav.map((item) => (
              <a key={item} href="#" className="transition hover:text-white">{item}</a>
            ))}
          </nav>
          <button
            onClick={() => setOpen(!open)}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-sm md:hidden"
          >
            Menu
          </button>
        </div>
        {open && (
          <div className="border-t border-white/10 px-6 py-3 md:hidden">
            {nav.map((item) => (
              <a key={item} href="#" className="block py-2 text-sm text-neutral-300">{item}</a>
            ))}
          </div>
        )}
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[46rem] -translate-x-1/2 rounded-full bg-violet-600/20 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-6 py-24 text-center">
          <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
            Now in public beta
          </span>
          <h1 className="mt-6 text-5xl font-bold leading-tight tracking-tight text-white md:text-6xl">
            ${tagline}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-neutral-400">
            ${blurb}
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button className="w-full rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white transition hover:bg-violet-500 sm:w-auto">
              Start free
            </button>
            <button className="w-full rounded-xl border border-white/15 px-6 py-3 font-semibold text-white transition hover:bg-white/5 sm:w-auto">
              Watch the demo
            </button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-6 pb-24 md:grid-cols-3">
        {[
          ['Fast by default', 'One component, no runtime dependencies, instant loads.'],
          ['Designed to convert', 'Clear hierarchy, real copy, one obvious next step.'],
          ['Ready to extend', 'Download the source and keep building in your own repo.'],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <h3 className="text-lg font-semibold text-white">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-400">{body}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-neutral-500">
        © 2026 ${heading}
      </footer>
    </div>
  )
}
`
}

function titleFromPrompt(prompt: string): string {
  const words = prompt.replace(/[^a-zA-Z0-9 ]+/g, ' ').trim().split(/\s+/).slice(0, 4)
  const title = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  return title || 'New Project'
}

export function fallbackGenerate(prompt: string): Omit<GenerationResult, 'source' | 'fallbackReason'> {
  const lower = prompt.toLowerCase()

  if (/(todo|task|checklist|kanban|note)/.test(lower)) {
    return {
      files: { 'App.tsx': todoApp, 'index.css': '' },
      explanation: 'Built a working todo app with add, complete, delete, filters and a light/dark toggle.',
    }
  }
  if (/(coffee|cafe|café|bakery|restaurant)/.test(lower)) {
    return {
      files: {
        'App.tsx': heroTemplate(
          'Roastery',
          'Slow roasted coffee, bagged the morning it ships.',
          'Single origin beans from small farms, roasted in small batches and shipped within 24 hours.',
        ),
        'index.css': '',
      },
      explanation: 'Built a coffee roastery landing page with hero, feature grid and footer.',
    }
  }

  const title = titleFromPrompt(prompt)
  return {
    files: {
      'App.tsx': heroTemplate(
        title,
        `${title}, built from one prompt.`,
        prompt.trim() || 'Describe what you want and the assistant writes it as a React component.',
      ),
      'index.css': '',
    },
    explanation: `Built a starting point for “${prompt.trim().slice(0, 80)}”.`,
  }
}

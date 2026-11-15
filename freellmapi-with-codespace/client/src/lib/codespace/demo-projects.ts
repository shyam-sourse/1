import type { CodeProject } from './storage'

const coffeeLanding = `import { useState } from 'react'

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const drinks = [
    { name: 'Ethiopia Guji', note: 'Bergamot, jasmine, stone fruit', price: '$19' },
    { name: 'Colombia Huila', note: 'Caramel, red apple, cocoa', price: '$17' },
    { name: 'House Espresso', note: 'Dark chocolate, hazelnut', price: '$15' },
  ]

  return (
    <div className="min-h-screen bg-[#0E0B09] text-amber-50">
      <header className="border-b border-amber-100/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-amber-200 text-sm font-bold text-amber-950">
              R
            </div>
            <span className="text-lg font-semibold tracking-tight">Roastery</span>
          </div>
          <nav className="hidden gap-8 text-sm text-amber-100/70 md:flex">
            <a href="#menu" className="hover:text-amber-50">Menu</a>
            <a href="#story" className="hover:text-amber-50">Our story</a>
            <a href="#reviews" className="hover:text-amber-50">Reviews</a>
          </nav>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="rounded-lg border border-amber-100/20 px-4 py-2 text-sm md:block"
          >
            Order beans
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-amber-100/10 bg-amber-950/60 px-6 py-4 text-sm text-amber-100/80">
            Free shipping on orders over $40. Roasted Tuesdays and Fridays.
          </div>
        )}
      </header>

      <section id="story" className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-2 md:items-center">
        <div>
          <span className="rounded-full border border-amber-200/30 px-3 py-1 text-xs uppercase tracking-widest text-amber-200">
            Portland, Oregon
          </span>
          <h1 className="mt-6 text-5xl font-bold leading-[1.05] tracking-tight">
            Slow roasted coffee, bagged the morning it ships.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-amber-100/70">
            We buy small lots from six farms, roast them on a 12kg drum, and ship within
            24 hours. No blends you cannot trace, no coffee older than a week.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#menu" className="rounded-xl bg-amber-200 px-6 py-3 font-semibold text-amber-950 transition hover:bg-amber-100">
              Browse this week's lots
            </a>
            <a href="#" className="rounded-xl border border-amber-100/25 px-6 py-3 font-semibold transition hover:bg-amber-100/10">
              Subscribe and save 15%
            </a>
          </div>
          <div className="mt-10 flex gap-8 text-sm text-amber-100/60">
            <div><span className="block text-2xl font-bold text-amber-50">6</span>partner farms</div>
            <div><span className="block text-2xl font-bold text-amber-50">24h</span>roast to ship</div>
            <div><span className="block text-2xl font-bold text-amber-50">4.9</span>average rating</div>
          </div>
        </div>
        <div className="relative">
          <div className="aspect-[4/5] rounded-3xl border border-amber-100/15 bg-gradient-to-br from-amber-700/40 via-amber-900/40 to-neutral-900 p-8">
            <div className="flex h-full flex-col justify-between">
              <div className="text-sm uppercase tracking-[0.3em] text-amber-200/70">This week</div>
              <div>
                <div className="text-3xl font-semibold">Ethiopia Guji</div>
                <p className="mt-2 text-sm text-amber-100/70">
                  Washed, 1,950m, picked 11 days ago. Floral and bright.
                </p>
                <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-amber-200/15 px-3 py-1 text-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> 42 bags left
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="menu" className="border-t border-amber-100/10 bg-[#120E0B] px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-bold tracking-tight">On the menu</h2>
          <p className="mt-2 text-amber-100/60">Whole bean, 250g bags. Ground to order if you ask.</p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {drinks.map((d) => (
              <div key={d.name} className="rounded-2xl border border-amber-100/10 bg-amber-950/20 p-6 transition hover:border-amber-200/40">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-semibold">{d.name}</h3>
                  <span className="text-amber-200">{d.price}</span>
                </div>
                <p className="mt-2 text-sm text-amber-100/60">{d.note}</p>
                <button className="mt-5 w-full rounded-lg border border-amber-100/20 py-2 text-sm transition hover:bg-amber-100/10">
                  Add to bag
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="reviews" className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="text-3xl font-bold tracking-tight">What people say</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            ['“The Guji tastes like it was roasted yesterday. Because it was.”', 'Dana R., subscriber since 2022'],
            ['“I stopped buying supermarket beans entirely. The espresso blend pulls beautifully.”', 'Marcus L., home barista'],
            ['“Ordered Tuesday, drinking it Thursday. Packaging is compostable too.”', 'Priya S., Portland'],
          ].map(([quote, who]) => (
            <figure key={who} className="rounded-2xl border border-amber-100/10 p-6">
              <blockquote className="text-amber-100/85">{quote}</blockquote>
              <figcaption className="mt-4 text-xs uppercase tracking-widest text-amber-200/60">{who}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <footer className="border-t border-amber-100/10 px-6 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 text-sm text-amber-100/50 sm:flex-row">
          <span>© 2026 Roastery Coffee Co.</span>
          <div className="flex gap-6">
            <a href="#" className="hover:text-amber-100">Shipping</a>
            <a href="#" className="hover:text-amber-100">Subscriptions</a>
            <a href="#" className="hover:text-amber-100">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
`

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

  const wrap = dark ? 'bg-[#0B0B0D] text-neutral-100' : 'bg-neutral-50 text-neutral-900'
  const card = dark ? 'bg-[#151518] border-white/10' : 'bg-white border-neutral-200 shadow-sm'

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
          <button
            onClick={() => setDark(!dark)}
            className={\`rounded-lg border px-3 py-2 text-sm \${card}\`}
          >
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
            className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white"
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

export function demoProjects(): CodeProject[] {
  const now = Date.now()
  return [
    {
      id: 'demo-coffee',
      name: 'Coffee Shop Landing',
      prompt:
        'A landing page for a small batch coffee roastery in Portland with a menu and testimonials',
      files: { 'App.tsx': coffeeLanding, 'index.css': '' },
      createdAt: now - 1000 * 60 * 60 * 26,
      updatedAt: now - 1000 * 60 * 2,
      model: 'auto',
    },
    {
      id: 'demo-todo',
      name: 'Todo App',
      prompt: 'A todo app with add, delete, filters and a dark mode toggle',
      files: { 'App.tsx': todoApp, 'index.css': '' },
      createdAt: now - 1000 * 60 * 60 * 50,
      updatedAt: now - 1000 * 60 * 60 * 5,
      model: 'auto',
    },
  ]
}

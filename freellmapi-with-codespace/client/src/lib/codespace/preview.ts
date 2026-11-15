/**
 * Turns a project's file map into a self-contained HTML document for the
 * preview iframe. React/TSX files are combined, imports are rewritten to use
 * the CDN globals, and Babel (loaded in the iframe) transpiles them at runtime.
 */

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function transformImports(code: string): string {
  return code
    .replace(
      /^[ \t]*import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm,
      (_m, spec: string, src: string) => {
        if (src === 'react') {
          const s = spec.trim()
          const named = s.match(/\{([^}]*)\}/)
          const def = s.replace(/\{[^}]*\}/, '').replace(/,/g, '').trim()
          const out: string[] = []
          if (def && def !== 'React') out.push(`const ${def} = React;`)
          if (named) out.push(`const {${named[1]}} = React;`)
          return out.join(' ') || '/* react import */'
        }
        return '/* external import removed */'
      },
    )
    .replace(/^[ \t]*import\s+['"][^'"]+['"];?[ \t]*$/gm, '')
    .replace(/^[ \t]*export\s+default\s+/gm, '')
    .replace(/^[ \t]*export\s+\{[^}]*\};?[ \t]*$/gm, '')
    .replace(/^[ \t]*export\s+(const|let|var|function|class|interface|type|enum)\s/gm, '$1 ')
}

function isComponentFile(path: string): boolean {
  return /\.(tsx|jsx)$/i.test(path)
}

function findFile(files: Record<string, string>, names: string[]): string | null {
  for (const n of names) if (files[n] !== undefined) return n
  for (const key of Object.keys(files)) {
    const base = key.split('/').pop()!
    if (names.some((n) => base === n.split('/').pop())) return key
  }
  return null
}

function looksLikeHtmlDoc(source: string): boolean {
  return /<html[\s>]/i.test(source) || /<!doctype/i.test(source)
}

function injectCss(html: string, css: string): string {
  if (!css.trim()) return html
  const style = `<style>\n${css}\n</style>`
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${style}\n</head>`)
  return style + html
}

const EMPTY_DOC = `<!doctype html><html><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0A0A0B;color:#71717a;font-family:Inter,sans-serif;font-size:14px">
<div style="text-align:center">
  <div style="font-weight:600;color:#e4e4e7;margin-bottom:6px">Nothing to preview yet</div>
  <div>Add an App.tsx or index.html file to see it here.</div>
</div></body></html>`

export function buildHTML(files: Record<string, string>): string {
  const cssPath = findFile(files, ['index.css', 'src/index.css', 'styles.css', 'src/styles.css'])
  const css = cssPath ? files[cssPath] : ''
  const appPaths = Object.keys(files).filter(isComponentFile)
  const htmlPath = findFile(files, ['index.html'])

  // A hand written index.html wins, unless it is the Vite shell with an empty root.
  if (htmlPath) {
    const html = files[htmlPath]
    if (looksLikeHtmlDoc(html) && !appPaths.length) return injectCss(html, css)
    if (looksLikeHtmlDoc(html) && /<body[^>]*>\s*(<div id="root">\s*<\/div>|<div id="app">\s*<\/div>|<script)/i.test(html)) {
      // fall through to the React runtime, which renders into #root
      if (!appPaths.length) return injectCss(html, css)
      if (!appPaths.some((p) => /App\.(tsx|jsx)$/i.test(p))) {
        const other = appPaths.find((p) => !/main\.(tsx|jsx)$/i.test(p))
        if (!other) return injectCss(html, css)
      }
    } else {
      return injectCss(html, css)
    }
  }

  const appPath = findFile(files, ['App.tsx', 'src/App.tsx', 'App.jsx', 'src/App.jsx'])
  if (!appPath) {
    const candidates = appPaths.filter((p) => !/main\.(tsx|jsx)$/i.test(p))
    if (!candidates.length) return EMPTY_DOC
  }

  const order = appPaths
    .filter((p) => !/main\.(tsx|jsx)$/i.test(p) && !/vite-env/.test(p))
    .sort((a, b) => {
      const aApp = /App\.(tsx|jsx)$/i.test(a) ? 1 : 0
      const bApp = /App\.(tsx|jsx)$/i.test(b) ? 1 : 0
      return aApp - bApp
    })

  const combined = order
    .map((path) => `/* ---- ${path} ---- */\n${transformImports(files[path])}`)
    .join('\n\n')

  const safeFiles = JSON.stringify({ css })
    .replace(/<\/script/gi, '<\\/script')
    .replace(/\u2028/g, '\\u2028')

  const safeCode = JSON.stringify(combined)
    .replace(/<\/script/gi, '<\\/script')
    .replace(/\u2028/g, '\\u2028')

  const indexHtml = htmlPath && looksLikeHtmlDoc(files[htmlPath]) ? files[htmlPath] : null
  const bodyHead = indexHtml && /<head>([\s\S]*?)<\/head>/i.test(indexHtml)
    ? (indexHtml.match(/<head>([\s\S]*?)<\/head>/i)![1] || '')
    : ''

  return `<!doctype html>
<html lang="en" class="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Preview</title>
${bodyHead.replace(/<script[^>]*src="[^"]*main[^"]*"[^>]*><\/script>/gi, '')}
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
<script src="https://cdn.tailwindcss.com"></script>
<script>window.tailwind && (tailwind.config = { darkMode: 'class' });</script>
<script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
<script src="https://unpkg.com/@babel/standalone@7/babel.min.js"></script>
<style>
  html, body { margin: 0; min-height: 100%; }
  body { font-family: Inter, system-ui, sans-serif; }
  ${css}
</style>
<style id="__codespace_error"></style>
</head>
<body>
<div id="root"></div>
<script>
  var __META__ = ${safeFiles};
  var __CODE__ = ${safeCode};
  (function () {
    function fail(msg) {
      var root = document.getElementById('root');
      root.innerHTML =
        '<div style="font-family:ui-monospace,monospace;padding:24px;color:#fca5a5;background:#111113;min-height:100vh">' +
        '<div style="font-weight:700;margin-bottom:8px">Preview error</div>' +
        '<pre style="white-space:pre-wrap;font-size:12px;line-height:1.6;color:#fecaca">' +
        String(msg).replace(/</g, '&lt;') +
        '</pre><div style="margin-top:16px;color:#71717a;font-size:12px">Fix the code in the Code tab and save to retry.</div></div>';
    }
    window.addEventListener('error', function (e) { /* surfaced below */ });
    try {
      if (!window.Babel) throw new Error('Babel failed to load (no network access).');
      var compiled = Babel.transform(__CODE__, {
        presets: [['react', { runtime: 'classic' }], 'typescript'],
        filename: 'App.tsx',
      }).code;
      var factory = new Function('React', compiled + '\\n;return typeof App === "function" ? App : null;');
      var App = factory(window.React);
      if (!App) throw new Error('No App component found. Export a default App function.');
      var root = ReactDOM.createRoot(document.getElementById('root'));
      root.render(React.createElement(App));
    } catch (err) {
      fail((err && err.message) || err);
    }
  })();
</script>
</body>
</html>`
}

export function projectUrl(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  return `${slug || 'project'}.codespace.app`
}

export { escapeRegExp }

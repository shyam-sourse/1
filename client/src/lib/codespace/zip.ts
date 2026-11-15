import JSZip from 'jszip'

const ALLOWED = /\.(tsx|ts|jsx|js|css|html|json|md|svg)$/i

export interface ExtractResult {
  files: Record<string, string>
  skipped: number
}

export async function readZip(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ExtractResult> {
  onProgress?.(5)
  const zip = await JSZip.loadAsync(file)

  const files: Record<string, string> = {}
  let skipped = 0
  const entries = Object.values(zip.files).filter((e) => !e.dir)

  // Strip a single shared top level folder (the usual "my-app/" wrapper).
  const paths = entries.map((e) => e.name.replace(/\\/g, '/'))
  const firstSegments = new Set(paths.map((p) => p.split('/')[0]))
  const hasSingleRoot =
    firstSegments.size === 1 && paths.every((p) => p.includes('/')) && !paths.some((p) => p.split('/')[0].includes('.'))

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    const raw = paths[i]
    let path = hasSingleRoot ? raw.slice(raw.indexOf('/') + 1) : raw
    path = path.replace(/^\.?\//, '')
    if (!path || path.includes('node_modules/') || path.startsWith('.')) {
      skipped++
      continue
    }
    if (!ALLOWED.test(path)) {
      skipped++
      continue
    }
    const content = await entry.async('string')
    if (content.length > 400_000) {
      skipped++
      continue
    }
    files[path] = content
    onProgress?.(Math.min(99, Math.max(5, Math.round(((i + 1) / entries.length) * 100))))
  }

  return { files, skipped }
}

export async function buildZip(
  projectName: string,
  files: Record<string, string>,
): Promise<Blob> {
  const zip = new JSZip()
  Object.entries(files).forEach(([path, content]) => zip.file(path, content))

  const hasHtml = Object.keys(files).some((f) => f.endsWith('index.html'))
  if (!hasHtml) {
    zip.file(
      'index.html',
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${projectName}</title>
    <script src="https://cdn.tailwindcss.com"></script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
    )
  }

  zip.file(
    'README.md',
    `# ${projectName}

Exported from CodeSpace AI.

## Run locally

\`\`\`bash
npm install
npm run dev
\`\`\`

Files in this archive: ${Object.keys(files).length}
`,
  )

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

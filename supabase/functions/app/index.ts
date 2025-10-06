// Serves static files from a public Storage bucket and SPA-fallbacks to index.html

// Type declarations for Deno
declare const Deno: {
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
};

const PROJECT_REF = 'ivzpadontddelxulgvtm'
const BUCKET = 'web'
const ORIGIN = `https://${PROJECT_REF}.supabase.co`
const PUBLIC_BASE = `${ORIGIN}/storage/v1/object/public/${BUCKET}`

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json'
}

function extType(pathname: string) {
  const dot = pathname.lastIndexOf('.')
  const ext = dot >= 0 ? pathname.slice(dot).toLowerCase() : ''
  return contentTypes[ext] || 'application/octet-stream'
}

Deno.serve(async (req) => {
  // Allow CORS and skip auth verification for static hosting
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self' https://*.supabase.co; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.supabase.co; style-src 'self' 'unsafe-inline' https://*.supabase.co; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; manifest-src 'self'"
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const url = new URL(req.url)
  let key = url.pathname
  if (key.startsWith('/')) key = key.slice(1)
  const isFile = key.includes('.')
  const target = isFile ? `${PUBLIC_BASE}/${key}` : `${PUBLIC_BASE}/index.html`

  const res = await fetch(target)
  if (!res.ok) {
    const fallback = await fetch(`${PUBLIC_BASE}/index.html`)
    return new Response(fallback.body, {
      status: fallback.status,
      headers: { 
        ...corsHeaders, 
        'content-type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache'
      }
    })
  }
  
  const headers = { 
    ...corsHeaders, 
    'content-type': extType(target),
    'Cache-Control': isFile && (key.includes('/assets/') || key.includes('.js') || key.includes('.css')) 
      ? 'public, max-age=31536000, immutable' 
      : 'no-cache'
  }
  
  return new Response(res.body, {
    status: res.status,
    headers
  })
})

// Cloudflare Workers API Handler
// src/workers/index.ts

interface Env {
    DB: D1Database;
    ASSETS: R2Bucket;
    CACHE: KVNamespace;
    TURNSTILE_SECRET_KEY?: string;
    NEXT_PUBLIC_API_URL?: string;
    INDEXNOW_KEY?: string;
}

export default {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
        const url = new URL(request.url);
        const path = url.pathname;

        // CORS headers
        const corsHeaders = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
        };

        if (request.method === 'OPTIONS') {
            return new Response(null, { headers: corsHeaders });
        }

        try {
            // RSS Feed
            if (path === '/rss.xml' || path === '/feed') {
                return handleRSS(env, corsHeaders);
            }

            // Subscribe API
            if (path === '/api/subscribe' && request.method === 'POST') {
                return handleSubscribe(request, env, corsHeaders);
            }

            // Tools API
            if (path.startsWith('/api/tools')) {
                return handleTools(request, env, url, corsHeaders);
            }

            // Posts API
            if (path.startsWith('/api/posts')) {
                return handlePosts(request, env, url, corsHeaders);
            }

            // Track API
            if (path === '/api/track' && request.method === 'POST') {
                return handleTrack(request, env, corsHeaders);
            }

            // IndexNow push (Bing/Seznam/Yandex)
            if (path === '/api/indexnow' && request.method === 'POST') {
                return handleIndexNow(request, env, corsHeaders);
            }

            // Advent With Friends API
            if (path.startsWith('/api/advent')) {
                return handleAdvent(request, env, url, corsHeaders);
            }

            // R2 Assets
            if (path.startsWith('/assets/')) {
                return handleAssets(request, env, url);
            }

            return new Response('Not Found', { status: 404 });
        } catch (error) {
            const errorInfo = {
                error: error?.message || String(error),
                errorName: error?.name,
                errorStack: error?.stack?.slice(0, 500)
            };
            return new Response(JSON.stringify(errorInfo), {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }
    }
};

// Tools Handler
async function handleTools(request: Request, env: Env, url: URL, corsHeaders: Record<string, string>) {
    const pathParts = url.pathname.split('/');
    const slug = pathParts[3]; // /api/tools/[slug]

    if (slug) {
        // Get single tool
        const result = await env.DB.prepare(
            'SELECT * FROM tools WHERE slug = ?'
        ).bind(slug).first();

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }

    // Get all tools
    const result = await env.DB.prepare('SELECT * FROM tools ORDER BY created_at DESC').all();
    return new Response(JSON.stringify(result?.results ?? []), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
}

// Posts Handler
async function handlePosts(request: Request, env: Env, url: URL, corsHeaders: Record<string, string>) {
    const pathParts = url.pathname.split('/');
    const slug = pathParts[3];

    if (slug) {
        const result = await env.DB.prepare(
            'SELECT * FROM posts WHERE slug = ? AND published = 1'
        ).bind(slug).first();

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }

    const result = await env.DB.prepare(
        'SELECT slug, title, excerpt, author, categories, reading_time, created_at FROM posts WHERE published = 1 ORDER BY created_at DESC'
    ).all();

    return new Response(JSON.stringify(result?.results ?? []), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
}

// Track Handler
async function handleTrack(request: Request, env: Env, corsHeaders: Record<string, string>) {
    const { tool_slug, source } = await request.json();

    await env.DB.prepare(
        'INSERT INTO clicks (tool_slug, source) VALUES (?, ?)'
    ).bind(tool_slug, source).run();

    return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
}

// R2 Assets Handler
async function handleAssets(request: Request, env: Env, url: URL): Promise<Response> {
    const key = url.pathname.replace('/assets/', '');

    const object = await env.ASSETS.get(key);

    if (!object) {
        return new Response('Not Found', { status: 404 });
    }

    return new Response(object.body, {
        headers: {
            'Cache-Control': 'public, max-age=31536000',
            'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
        }
    });
}

// Subscribe Handler
async function handleSubscribe(request: Request, env: Env, corsHeaders: Record<string, string>) {
    try {
        const { email, token } = await request.json();

        // Validate email
        if (!email || !email.includes('@')) {
            return new Response(JSON.stringify({ error: 'Invalid email' }), {
                status: 400,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // Verify Turnstile token (if secret is configured)
        if (env.TURNSTILE_SECRET_KEY && token) {
            const verifyResponse = await fetch(
                'https://challenges.cloudflare.com/turnstile/v0/siteverify',
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        secret: env.TURNSTILE_SECRET_KEY,
                        response: token,
                    }),
                }
            );

            const result = await verifyResponse.json();
            if (!result.success) {
                return new Response(JSON.stringify({ error: 'Verification failed' }), {
                    status: 400,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                });
            }
        }

        // TODO: Store subscriber (could add subscribers table)
        // For now, just return success
        return new Response(JSON.stringify({ success: true }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    } catch (error) {
        return new Response(JSON.stringify({ error: 'Internal server error' }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
}

// IndexNow Handler — push updated URLs to Bing/Seznam/Yandex.
// POST /api/indexnow { "urls": ["https://aidevhub.net/blog/...", ...] }
// Requires INDEXNOW_KEY var (must match /{key}.txt at the site root).
async function handleIndexNow(request: Request, env: Env, corsHeaders: Record<string, string>) {
    if (!env.INDEXNOW_KEY) {
        return new Response(JSON.stringify({ error: 'INDEXNOW_KEY not configured' }), {
            status: 501,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }

    let urls: string[] = [];
    try {
        const body = await request.json();
        urls = Array.isArray(body.urls) ? body.urls.filter((u: unknown) => typeof u === 'string') : [];
    } catch {
        return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }

    if (urls.length === 0 || urls.length > 100) {
        return new Response(JSON.stringify({ error: 'Provide 1-100 urls' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }

    // Only allow pushing this site's own URLs
    const own = urls.filter((u) => {
        try { return new URL(u).host === 'aidevhub.net'; } catch { return false; }
    });
    if (own.length === 0) {
        return new Response(JSON.stringify({ error: 'No valid aidevhub.net URLs' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }

    const resp = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
            host: 'aidevhub.net',
            key: env.INDEXNOW_KEY,
            keyLocation: `https://aidevhub.net/${env.INDEXNOW_KEY}.txt`,
            urlList: own,
        }),
    });

    return new Response(JSON.stringify({ submitted: own.length, status: resp.status }), {
        status: resp.ok ? 200 : 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
}

// RSS Feed Handler
async function handleRSS(env: Env, corsHeaders: Record<string, string>) {
    const result = await env.DB.prepare(
        'SELECT slug, title, excerpt, author, categories, created_at FROM posts WHERE published = 1 ORDER BY created_at DESC LIMIT 20'
    ).all();

    const posts = (result.results || []) as any[];
    const lastBuildDate = new Date().toUTCString();

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>aidevhub.net</title>
    <link>https://aidevhub.net</link>
    <description>AI Developer Hub - Discover the best AI tools and resources for developers</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="https://aidevhub-api.fds2003.workers.dev/rss.xml" rel="self" type="application/rss+xml"/>
    ${posts.map((post: any) => `
    <item>
      <title><![CDATA[${post.title || ''}]]></title>
      <link>https://aidevhub.net/blog/${post.slug}</link>
      <guid>https://aidevhub.net/blog/${post.slug}</guid>
      <pubDate>${new Date(post.created_at).toUTCString()}</pubDate>
      <description><![CDATA[${post.excerpt || ''}]]></description>
    </item>`).join('')}
  </channel>
</rss>`;

    return new Response(rss, {
        headers: {
            ...corsHeaders,
            'Content-Type': 'application/xml',
            'Cache-Control': 'public, max-age=3600',
        }
    });
}

// --- Advent With Friends Helpers & Handler ---

function jsonResponse(data: unknown, status: number, corsHeaders: Record<string, string>) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
}

function randomToken(length: number): string {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < length; i++) {
        out += chars[bytes[i] % chars.length];
    }
    return out;
}

function getUnlockedMaxDay(tzOffsetParam: string | null): number {
    const parsed = tzOffsetParam ? Number(tzOffsetParam) : 0;
    const offsetMins = Number.isFinite(parsed) ? Math.max(-720, Math.min(840, Math.trunc(parsed))) : 0;
    const localNow = new Date(Date.now() - offsetMins * 60_000);
    const month = localNow.getUTCMonth(); // 0-indexed: 11 is December
    if (month === 11) {
        return Math.min(24, localNow.getUTCDate());
    }
    return localNow.getUTCFullYear() > 2026 ? 24 : 0;
}

async function handleAdvent(request: Request, env: Env, url: URL, corsHeaders: Record<string, string>) {
    const path = url.pathname;

    // 1. Create calendar: POST /api/advent
    if (path === '/api/advent' && request.method === 'POST') {
        const body = await request.json().catch(() => null) as Record<string, unknown> | null;
        const ownerName = typeof body?.owner_name === 'string' ? body.owner_name.trim().slice(0, 40) : '';
        if (!ownerName) {
            return jsonResponse({ error: 'Please enter your name.' }, 400, corsHeaders);
        }

        const rawTheme = typeof body?.theme === 'string' ? body.theme : 'cozy';
        const theme = ['cozy', 'cyber', 'frost'].includes(rawTheme) ? rawTheme : 'cozy';
        const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 120) : '';

        const id = randomToken(8);
        const ownerKey = randomToken(16);

        await env.DB.prepare(
            'INSERT INTO advent_calendars (id, owner_key, owner_name, theme, prompt) VALUES (?, ?, ?, ?, ?)'
        ).bind(id, ownerKey, ownerName, theme, prompt).run();

        return jsonResponse({ id, owner_key: ownerKey, owner_name: ownerName, theme, prompt }, 201, corsHeaders);
    }

    // 2. Fill a door: POST /api/advent/fill
    if (path === '/api/advent/fill' && request.method === 'POST') {
        const body = await request.json().catch(() => null) as Record<string, unknown> | null;
        const calendarId = typeof body?.calendar_id === 'string' ? body.calendar_id.trim() : '';
        const day = Number(body?.day);
        const authorName = typeof body?.author_name === 'string' ? body.author_name.trim().slice(0, 40) : '';
        const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 500) : '';
        const emoji = typeof body?.emoji === 'string' && body.emoji.trim() ? body.emoji.trim().slice(0, 8) : '🎁';

        if (!calendarId || !Number.isInteger(day) || day < 1 || day > 24 || !authorName || !message) {
            return jsonResponse({ error: 'Missing required fields or invalid day (1-24).' }, 400, corsHeaders);
        }

        const cal = await env.DB.prepare('SELECT id FROM advent_calendars WHERE id = ?').bind(calendarId).first();
        if (!cal) {
            return jsonResponse({ error: 'Calendar not found.' }, 404, corsHeaders);
        }

        try {
            await env.DB.prepare(
                'INSERT INTO advent_doors (calendar_id, day, author_name, message, emoji) VALUES (?, ?, ?, ?, ?)'
            ).bind(calendarId, day, authorName, message, emoji).run();
        } catch (err: any) {
            if (String(err?.message || err).includes('UNIQUE')) {
                return jsonResponse({ error: 'This door is already filled. Pick another one!' }, 409, corsHeaders);
            }
            throw err;
        }

        return jsonResponse({ success: true, day }, 201, corsHeaders);
    }

    // 3. Get calendar state: GET /api/advent?c=<id>[&key=<owner_key>][&tz=<offset_mins>]
    if (path === '/api/advent' && request.method === 'GET') {
        const id = url.searchParams.get('c')?.trim() || '';
        const key = url.searchParams.get('key')?.trim() || '';
        if (!id) {
            return jsonResponse({ error: 'Missing calendar id.' }, 400, corsHeaders);
        }

        const cal = await env.DB.prepare(
            'SELECT id, owner_key, owner_name, theme, prompt, created_at FROM advent_calendars WHERE id = ?'
        ).bind(id).first<any>();

        if (!cal) {
            return jsonResponse({ error: 'Calendar not found.' }, 404, corsHeaders);
        }

        const isOwner = Boolean(key && key === cal.owner_key);
        const unlockedMaxDay = getUnlockedMaxDay(url.searchParams.get('tz'));

        const doorsResult = await env.DB.prepare(
            'SELECT day, author_name, message, emoji, created_at FROM advent_doors WHERE calendar_id = ? ORDER BY day ASC'
        ).bind(id).all<any>();
        const rows = doorsResult.results || [];

        const publicCalendar = {
            id: cal.id,
            owner_name: cal.owner_name,
            theme: cal.theme,
            prompt: cal.prompt,
            created_at: cal.created_at,
        };

        if (!isOwner) {
            return jsonResponse({
                calendar: publicCalendar,
                is_owner: false,
                unlocked_max_day: unlockedMaxDay,
                filled_days: rows.map((r: any) => r.day),
            }, 200, corsHeaders);
        }

        const doors = rows.map((r: any) => {
            const unlocked = r.day <= unlockedMaxDay;
            return {
                day: r.day,
                filled: true,
                unlocked,
                emoji: r.emoji,
                author_name: unlocked ? r.author_name : null,
                message: unlocked ? r.message : null,
                created_at: r.created_at,
            };
        });

        return jsonResponse({
            calendar: publicCalendar,
            is_owner: true,
            unlocked_max_day: unlockedMaxDay,
            filled_days: rows.map((r: any) => r.day),
            doors,
        }, 200, corsHeaders);
    }

    return jsonResponse({ error: 'Method or route not allowed' }, 405, corsHeaders);
}

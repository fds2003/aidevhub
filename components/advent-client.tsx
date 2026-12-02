'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Calendar,
  Check,
  Copy,
  Gift,
  Lock,
  Plus,
  Share2,
  Shuffle,
  Sparkles,
  Unlock,
} from 'lucide-react'

type ThemeKey = 'cozy' | 'cyber' | 'frost'

interface PublicCalendar {
  id: string
  owner_name: string
  theme: ThemeKey
  prompt: string
  created_at: string
}

interface OwnerDoor {
  day: number
  filled: boolean
  unlocked: boolean
  emoji: string
  author_name: string | null
  message: string | null
}

interface CalendarStateResponse {
  calendar: PublicCalendar
  is_owner: boolean
  unlocked_max_day: number
  filled_days: number[]
  doors?: OwnerDoor[]
}

interface SavedCalendar {
  id: string
  owner_key: string
  owner_name: string
}

const STORAGE_KEY = 'aidevhub_advent_calendars'

const THEME_STYLES: Record<
  ThemeKey,
  { label: string; badge: string; doorFilled: string; doorUnlocked: string; accent: string }
> = {
  cozy: {
    label: 'Cozy Holiday',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    doorFilled: 'border-amber-500/30 bg-amber-500/10 hover:border-amber-400/50',
    doorUnlocked: 'border-emerald-500/40 bg-emerald-500/10 hover:border-emerald-400/60',
    accent: 'from-amber-500/20 via-rose-500/10 to-transparent',
  },
  cyber: {
    label: 'Cyber Neon',
    badge: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
    doorFilled: 'border-cyan-500/30 bg-cyan-500/10 hover:border-cyan-400/50',
    doorUnlocked: 'border-violet-500/40 bg-violet-500/10 hover:border-violet-400/60',
    accent: 'from-cyan-500/20 via-violet-500/10 to-transparent',
  },
  frost: {
    label: 'Winter Frost',
    badge: 'border-sky-400/30 bg-sky-400/10 text-sky-200',
    doorFilled: 'border-sky-400/30 bg-sky-400/10 hover:border-sky-300/50',
    doorUnlocked: 'border-teal-400/40 bg-teal-400/10 hover:border-teal-300/60',
    accent: 'from-sky-400/20 via-indigo-500/10 to-transparent',
  },
}

const PROMPT_PRESETS = [
  'Share a favorite memory of us from this year',
  'Leave a tiny piece of advice or inside joke for December',
  'Recommend a song, movie, or AI tool I should try',
]

const EMOJI_CHOICES = ['🎁', '🎄', '❄️', '✨', '🧦', '🍪', '🥂', '💌']

export function AdventClient() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const calendarId = searchParams.get('c')?.trim() || ''
  const ownerKey = searchParams.get('key')?.trim() || ''
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || ''

  // Create form state
  const [ownerName, setOwnerName] = useState('')
  const [theme, setTheme] = useState<ThemeKey>('cozy')
  const [prompt, setPrompt] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [savedCalendars, setSavedCalendars] = useState<SavedCalendar[]>([])

  // Calendar view state
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [data, setData] = useState<CalendarStateResponse | null>(null)

  // Friend fill state
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [authorName, setAuthorName] = useState('')
  const [message, setMessage] = useState('')
  const [emoji, setEmoji] = useState('🎁')
  const [submitting, setSubmitting] = useState(false)
  const [fillError, setFillError] = useState('')
  const [justFilledDay, setJustFilledDay] = useState<number | null>(null)

  // Owner reveal state
  const [activeDoor, setActiveDoor] = useState<OwnerDoor | null>(null)
  const [copiedType, setCopiedType] = useState<'friend' | 'owner' | 'note' | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) setSavedCalendars(parsed)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const fetchCalendar = useCallback(async () => {
    if (!calendarId) {
      setData(null)
      return
    }
    setLoading(true)
    setLoadError('')
    try {
      const tz = new Date().getTimezoneOffset()
      const qs = new URLSearchParams({ c: calendarId, tz: String(tz) })
      if (ownerKey) qs.set('key', ownerKey)
      const res = await fetch(`${apiUrl}/api/advent?${qs.toString()}`)
      const json = await res.json()
      if (!res.ok) {
        setLoadError(json.error || 'Could not load this advent calendar.')
        setData(null)
      } else {
        setData(json)
      }
    } catch {
      setLoadError('Network error while loading calendar.')
    } finally {
      setLoading(false)
    }
  }, [apiUrl, calendarId, ownerKey])

  useEffect(() => {
    setSelectedDay(null)
    setActiveDoor(null)
    setJustFilledDay(null)
    fetchCalendar()
  }, [fetchCalendar])

  const copyText = async (text: string, type: 'friend' | 'owner' | 'note') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedType(type)
      setTimeout(() => setCopiedType(null), 2000)
    } catch {
      // ignore clipboard error
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ownerName.trim()) return
    setCreating(true)
    setCreateError('')
    try {
      const res = await fetch(`${apiUrl}/api/advent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner_name: ownerName.trim(),
          theme,
          prompt: prompt.trim(),
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setCreateError(json.error || 'Failed to create calendar.')
        return
      }
      const nextSaved = [
        { id: json.id, owner_key: json.owner_key, owner_name: json.owner_name },
        ...savedCalendars.filter((item) => item.id !== json.id),
      ].slice(0, 10)
      setSavedCalendars(nextSaved)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSaved))
      } catch {
        // ignore
      }
      router.push(`/advent-with-friends?c=${json.id}&key=${json.owner_key}`)
    } catch {
      setCreateError('Network error. Please try again.')
    } finally {
      setCreating(false)
    }
  }

  const emptyDays = useMemo(() => {
    const filled = new Set(data?.filled_days || [])
    return Array.from({ length: 24 }, (_, i) => i + 1).filter((d) => !filled.has(d))
  }, [data])

  const pickRandomDoor = () => {
    if (emptyDays.length === 0) return
    const random = emptyDays[Math.floor(Math.random() * emptyDays.length)]
    setSelectedDay(random)
    setFillError('')
  }

  const handleFillDoor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDay || !calendarId) return
    setSubmitting(true)
    setFillError('')
    try {
      const res = await fetch(`${apiUrl}/api/advent/fill`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calendar_id: calendarId,
          day: selectedDay,
          author_name: authorName.trim() || 'Anonymous Friend',
          message: message.trim(),
          emoji,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setFillError(json.error || 'Could not save your note.')
        if (res.status === 409) {
          await fetchCalendar()
        }
        return
      }
      setJustFilledDay(selectedDay)
      setSelectedDay(null)
      setMessage('')
      await fetchCalendar()
    } catch {
      setFillError('Network error while saving note.')
    } finally {
      setSubmitting(false)
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://aidevhub.net'
  const friendShareUrl = calendarId ? `${origin}/advent-with-friends?c=${calendarId}` : ''
  const ownerShareUrl =
    calendarId && ownerKey ? `${origin}/advent-with-friends?c=${calendarId}&key=${ownerKey}` : ''

  // 1. CREATE MODE
  if (!calendarId) {
    return (
      <div className="rounded-2xl border border-border bg-surface/80 p-6 sm:p-8 shadow-xl">
        <form onSubmit={handleCreate} className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Your Name (shown to friends)
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary/60"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Calendar Theme
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(THEME_STYLES) as ThemeKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTheme(key)}
                    className={`h-11 px-2 rounded-xl border text-xs font-medium transition-all ${
                      theme === key
                        ? `${THEME_STYLES[key].badge} ring-1 ring-current`
                        : 'border-border bg-background text-zinc-400 hover:text-foreground'
                    }`}
                  >
                    {THEME_STYLES[key].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Optional Prompt for Friends
            </label>
            <input
              type="text"
              maxLength={120}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Leave a note, inside joke, or memory for me to open in December!"
              className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary/60"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {PROMPT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPrompt(preset)}
                  className="text-xs px-2.5 py-1 rounded-full border border-border bg-background/70 text-zinc-400 hover:text-foreground hover:border-border-hover transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {createError && <p className="text-sm text-rose-400">{createError}</p>}

          <button
            type="submit"
            disabled={creating || !ownerName.trim()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 disabled:opacity-50 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            {creating ? 'Creating Your 24 Doors...' : 'Create My Advent Calendar'}
          </button>
        </form>

        {savedCalendars.length > 0 && (
          <div className="mt-8 pt-6 border-t border-border">
            <p className="text-xs uppercase tracking-wider text-zinc-400 mb-3">
              Your Saved Calendars (This Browser)
            </p>
            <div className="flex flex-wrap gap-2">
              {savedCalendars.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    router.push(`/advent-with-friends?c=${item.id}&key=${item.owner_key}`)
                  }
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground hover:border-primary/50 transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  {item.owner_name}&apos;s Calendar
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // 2. LOADING / ERROR
  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-border bg-surface/80 p-10 text-center text-sm text-zinc-400">
        Loading advent calendar...
      </div>
    )
  }

  if (loadError || !data) {
    return (
      <div className="rounded-2xl border border-border bg-surface/80 p-8 text-center space-y-4">
        <p className="text-rose-400 text-sm">{loadError || 'Calendar not found.'}</p>
        <button
          type="button"
          onClick={() => router.push('/advent-with-friends')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Create a New Calendar
        </button>
      </div>
    )
  }

  const themeStyle = THEME_STYLES[data.calendar.theme] || THEME_STYLES.cozy
  const filledSet = new Set(data.filled_days)
  const doorMap = new Map((data.doors || []).map((d) => [d.day, d]))

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div
        className={`rounded-2xl border border-border bg-gradient-to-br ${themeStyle.accent} bg-surface/90 p-6 sm:p-7`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs px-2.5 py-0.5 rounded-full border ${themeStyle.badge}`}>
                {data.is_owner ? 'Owner View' : 'Friend Fill View'}
              </span>
              <span className="text-xs text-zinc-400">
                {data.filled_days.length} / 24 doors filled
              </span>
            </div>
            <h2 className="text-2xl font-bold text-foreground">
              {data.calendar.owner_name}&apos;s Advent Calendar
            </h2>
            {data.calendar.prompt && (
              <p className="text-sm text-zinc-300">Prompt: &ldquo;{data.calendar.prompt}&rdquo;</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {data.is_owner ? (
              <>
                <button
                  type="button"
                  onClick={() => copyText(friendShareUrl, 'friend')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90"
                >
                  {copiedType === 'friend' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                  {copiedType === 'friend' ? 'Friend Link Copied!' : 'Copy Link for Friends'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(ownerShareUrl, 'owner')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-background text-xs font-medium text-foreground hover:border-primary/50"
                >
                  {copiedType === 'owner' ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copiedType === 'owner' ? 'Saved!' : 'Copy Secret Owner Link'}
                </button>
              </>
            ) : (
              <>
                {emptyDays.length > 0 && (
                  <button
                    type="button"
                    onClick={pickRandomDoor}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90"
                  >
                    <Shuffle className="w-4 h-4" /> Pick a Random Empty Door
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => router.push('/advent-with-friends')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-background text-xs font-medium text-foreground hover:border-primary/50"
                >
                  <Plus className="w-4 h-4" /> Make Your Own
                </button>
              </>
            )}
          </div>
        </div>

        {data.is_owner && (
          <p className="mt-4 text-xs text-zinc-400">
            Bookmark your Secret Owner Link to come back every day in December. Friends only get the
            Friend Link and cannot peek at each other&apos;s notes.
          </p>
        )}
      </div>

      {/* Friend Success Banner + Viral CTA */}
      {justFilledDay && !data.is_owner && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-emerald-300">
              Door #{justFilledDay} is sealed for {data.calendar.owner_name}!
            </p>
            <p className="text-xs text-zinc-300 mt-0.5">
              They&apos;ll unlock your surprise on December {justFilledDay}. Want friends to fill one
              for you too?
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/advent-with-friends')}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-bold hover:opacity-90"
          >
            <Sparkles className="w-4 h-4" /> Create Your Own Calendar →
          </button>
        </div>
      )}

      {/* 24 Doors Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
        {Array.from({ length: 24 }, (_, idx) => {
          const day = idx + 1
          const isFilled = filledSet.has(day)
          const ownerDoor = doorMap.get(day)

          if (data.is_owner) {
            const unlocked = Boolean(ownerDoor?.unlocked)
            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  if (ownerDoor && unlocked) setActiveDoor(ownerDoor)
                }}
                disabled={!ownerDoor || !unlocked}
                className={`group relative flex flex-col items-center justify-center rounded-xl border p-4 min-h-[104px] transition-all text-center ${
                  ownerDoor && unlocked
                    ? `${themeStyle.doorUnlocked} cursor-pointer`
                    : isFilled
                      ? `${themeStyle.doorFilled} cursor-not-allowed opacity-90`
                      : 'border-border bg-surface/50 opacity-60 cursor-default'
                }`}
              >
                <span className="text-xs font-mono text-zinc-400 mb-1">DEC {day}</span>
                {ownerDoor && unlocked ? (
                  <>
                    <span className="text-2xl mb-1">{ownerDoor.emoji || '🎁'}</span>
                    <span className="text-[11px] font-medium text-emerald-300 inline-flex items-center gap-1">
                      <Unlock className="w-3 h-3" /> Open
                    </span>
                  </>
                ) : isFilled ? (
                  <>
                    <Lock className="w-5 h-5 text-amber-300 mb-1" />
                    <span className="text-[11px] text-zinc-300">Filled · Locked</span>
                  </>
                ) : (
                  <span className="text-[11px] text-zinc-500">Empty</span>
                )}
              </button>
            )
          }

          // Friend fill mode
          const isSelected = selectedDay === day
          return (
            <button
              key={day}
              type="button"
              disabled={isFilled}
              onClick={() => {
                setSelectedDay(day)
                setFillError('')
              }}
              className={`flex flex-col items-center justify-center rounded-xl border p-4 min-h-[104px] transition-all text-center ${
                isFilled
                  ? 'border-border bg-surface/40 opacity-55 cursor-not-allowed'
                  : isSelected
                    ? 'border-primary bg-primary/15 ring-1 ring-primary'
                    : 'border-border bg-surface/80 hover:border-primary/50 cursor-pointer'
              }`}
            >
              <span className="text-xs font-mono text-zinc-400 mb-1">DEC {day}</span>
              {isFilled ? (
                <>
                  <Gift className="w-5 h-5 text-zinc-400 mb-1" />
                  <span className="text-[11px] text-zinc-400">Sealed</span>
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5 text-primary mb-1" />
                  <span className="text-[11px] font-medium text-foreground">Fill Door</span>
                </>
              )}
            </button>
          )
        })}
      </div>

      {/* Friend Fill Form Panel */}
      {!data.is_owner && selectedDay && (
        <form
          onSubmit={handleFillDoor}
          className="rounded-2xl border border-primary/40 bg-surface p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">
              Write a Surprise Note for December {selectedDay}
            </h3>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-xs text-zinc-400 hover:text-foreground"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Your Name (or leave as Anonymous)
              </label>
              <input
                type="text"
                maxLength={40}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name"
                className="w-full h-10 px-3.5 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary/60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Pick an Icon</label>
              <div className="flex flex-wrap gap-1.5">
                {EMOJI_CHOICES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setEmoji(item)}
                    className={`w-9 h-9 rounded-lg border text-base transition-all ${
                      emoji === item
                        ? 'border-primary bg-primary/15'
                        : 'border-border bg-background hover:border-border-hover'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Your Note</label>
            <textarea
              required
              rows={3}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write something funny, kind, or memorable..."
              className="w-full p-3.5 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary/60"
            />
          </div>

          {fillError && <p className="text-xs text-rose-400">{fillError}</p>}

          <button
            type="submit"
            disabled={submitting || !message.trim()}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Gift className="w-4 h-4" />
            {submitting ? 'Sealing Door...' : `Seal Door #${selectedDay}`}
          </button>
        </form>
      )}

      {/* Owner Opened Door Card */}
      {data.is_owner && activeDoor && (
        <div className="rounded-2xl border border-emerald-500/40 bg-surface p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">{activeDoor.emoji}</span>
              <div>
                <p className="text-xs font-mono text-emerald-300">DECEMBER {activeDoor.day}</p>
                <p className="text-sm font-semibold text-foreground">
                  From {activeDoor.author_name}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                copyText(
                  `Day ${activeDoor.day} of my Advent Calendar from ${activeDoor.author_name}: "${activeDoor.message}" — Make yours at ${origin}/advent-with-friends`,
                  'note'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-zinc-300 hover:text-foreground"
            >
              {copiedType === 'note' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedType === 'note' ? 'Copied!' : 'Share Quote'}
            </button>
          </div>
          <p className="text-base text-zinc-100 leading-relaxed whitespace-pre-wrap pt-1">
            {activeDoor.message}
          </p>
        </div>
      )}
    </div>
  )
}

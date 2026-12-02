import { Suspense } from 'react'
import type { Metadata } from 'next'
import { AdventClient } from '@/components/advent-client'

const PAGE_TITLE = 'Advent With Friends: Free Online Advent Calendar Your Friends Fill'
const PAGE_DESCRIPTION =
  'Advent With Friends is a free online advent calendar your friends fill: share one link, friends leave surprise notes behind 24 doors, and you open one every day.'

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    'advent with friends',
    'online advent calendar for friends',
    'advent calendar your friends fill',
    'fill my advent calendar',
    'digital advent calendar maker',
    'virtual advent calendar for couples',
  ],
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: 'https://aidevhub.net/advent-with-friends',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
  },
  alternates: {
    canonical: '/advent-with-friends',
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: 'Advent With Friends',
      url: 'https://aidevhub.net/advent-with-friends',
      applicationCategory: 'SocialNetworkingApplication',
      operatingSystem: 'Any',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      description: PAGE_DESCRIPTION,
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How does Advent With Friends work?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Enter your name to generate an online advent calendar in seconds. Share the friend link so friends can fill the 24 doors with notes, inside jokes, or recommendations, then open one door each day in December using your private owner link.',
          },
        },
        {
          '@type': 'Question',
          name: 'Do my friends need to sign up to fill my advent calendar?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No signup or app download is required. Anyone with your friend link can pick an empty door and leave a note in under 30 seconds.',
          },
        },
        {
          '@type': 'Question',
          name: 'Can friends see what other people wrote?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No. Friends only see which doors are already sealed and which ones are still open to fill. Only your secret owner link can unlock the messages on their scheduled December day.',
          },
        },
      ],
    },
  ],
}

export default function AdventWithFriendsPage() {
  return (
    <div className="container mx-auto max-w-5xl px-4 py-12 sm:py-16 space-y-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="text-center max-w-2xl mx-auto space-y-3">
        <p className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
          24 Days of Surprise Notes
        </p>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground">
          Advent With Friends
        </h1>
        <p className="text-base sm:text-lg text-zinc-400">
          Create a free online advent calendar your friends fill. Share one link, collect 24
          surprise notes behind locked doors, and unwrap one every day in December.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="rounded-2xl border border-border bg-surface/80 p-10 text-center text-sm text-zinc-400">
            Loading Advent With Friends...
          </div>
        }
      >
        <AdventClient />
      </Suspense>

      {/* SEO Content & FAQ */}
      <section className="grid gap-6 md:grid-cols-3 pt-4 border-t border-border">
        <div className="rounded-xl border border-border bg-surface/50 p-5 space-y-2">
          <h2 className="text-base font-semibold text-foreground">1. Create in 10 Seconds</h2>
          <p className="text-sm text-zinc-400">
            No account needed. Enter your name, pick a holiday theme, and get both a public friend
            invite link and your private owner link.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface/50 p-5 space-y-2">
          <h2 className="text-base font-semibold text-foreground">2. Friends Fill 24 Doors</h2>
          <p className="text-sm text-zinc-400">
            Drop your link in a group chat or Instagram Story. Friends pick an empty December door
            and seal a note, memory, or recommendation inside.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface/50 p-5 space-y-2">
          <h2 className="text-base font-semibold text-foreground">3. Unwrap One Each Day</h2>
          <p className="text-sm text-zinc-400">
            Every day from December 1 to 24, a new door unlocks for you to read and share — keeping
            the surprise intact until the day arrives.
          </p>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-bold text-foreground">
          Frequently Asked Questions
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface/40 p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-foreground">
              How do I ask friends to fill my advent calendar?
            </h3>
            <p className="text-sm text-zinc-400">
              After creating your calendar, copy your Friend Link and share it in WhatsApp,
              iMessage, Discord, or social stories. Friends can pick any empty door without signing
              up.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface/40 p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-foreground">
              Can I use this as a virtual advent calendar for couples or remote teams?
            </h3>
            <p className="text-sm text-zinc-400">
              Yes! Many people use it as a long-distance couples advent calendar or a virtual team
              advent calendar for coworkers to leave daily shoutouts and holiday wishes.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface/40 p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-foreground">
              What if I lose my secret owner link?
            </h3>
            <p className="text-sm text-zinc-400">
              Your browser automatically remembers calendars you created here, and we also recommend
              bookmarking your Secret Owner Link so you can open doors from any device.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface/40 p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-foreground">
              Is this digital advent calendar maker completely free?
            </h3>
            <p className="text-sm text-zinc-400">
              Yes, creating and filling an online advent calendar for friends is 100% free with no
              paywalls or account limits.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

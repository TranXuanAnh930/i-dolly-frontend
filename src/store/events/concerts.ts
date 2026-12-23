import { defineStore } from 'pinia'

import type { ApiError } from '@/services/apiError'
import { ConcertsService } from '@/services/events/concerts.service'
import type { Concert } from '@/types/api'

// One in-flight request per concert id. Several callers routinely ask for the
// same concert in the same tick — HistoryPage resolves every lottery entry's
// context in parallel and a fan's entries often share a concert — so they wait
// on one request instead of each firing their own.
const inFlightById = new Map<string, Promise<Concert | null>>()

// A by-id cache of individual concerts, and nothing else. Every list view has
// its own page-shaped endpoint (concerts.service.ts's getEventsPagePublic /
// getDetailPublic / getManagerEventsPage), and the settings pages call
// ConcertsService directly for mutations — so the only job left for this store
// is answering "which concert is this ticket/lottery entry for?", a single-row
// lookup. That's TicketDetailsPage and lotteryEntries.resolveContext; it used
// to answer them by pulling /concerts/all plus /venues/all, a pair of full
// table reads for one title.
export const useConcertsStore = defineStore('concerts', {
  state: () => ({
    concertsById: {} as Record<string, Concert>,
    error: null as string | null
  }),

  getters: {
    concertById: (state) => (id: string): Concert | null => state.concertsById[id] || null
  },

  actions: {
    // Loads one concert unless it's already cached. Resolves either way, so a
    // caller can await it and then read concertById without branching.
    ensureConcert (id: string | null | undefined): Promise<Concert | null> {
      if (!id) return Promise.resolve(null)

      const cached = this.concertsById[id]
      if (cached) return Promise.resolve(cached)
      const inFlight = inFlightById.get(id)
      if (inFlight) return inFlight

      const request = ConcertsService.getByIdPublic(id)
        .then(response => {
          this.concertsById[id] = response.data
          return response.data
        })
        .catch((error: ApiError) => {
          this.error = error.message
          return null
        })
        .finally(() => inFlightById.delete(id))

      inFlightById.set(id, request)
      return request
    }
  }
})

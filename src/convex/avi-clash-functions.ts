import { makeFunctionReference } from "convex/server";
import type { FunctionReference } from "convex/server";
import type { AviClashMatch, MatchMode, MatchmakingTicket, PlayerInputPayload } from "@/types/avi-clash";

export const ensureGuestSession = makeFunctionReference<
  "mutation",
  { guestPlayerId: string; nickname: string; sessionId?: string },
  { sessionId: string; guestPlayerId: string; expiresAt: number }
>("aviClash:ensureGuestSession");

export const joinQueue = makeFunctionReference<
  "mutation",
  { sessionId: string; guestPlayerId: string; nickname: string; mode: MatchMode },
  { ticketId: string; matchId?: string }
>("aviClash:joinQueue");

export const cancelQueue = makeFunctionReference<
  "mutation",
  { sessionId: string; guestPlayerId: string; ticketId: string },
  null
>("aviClash:cancelQueue");

export const advanceTicket = makeFunctionReference<
  "mutation",
  { sessionId: string; guestPlayerId: string; ticketId: string },
  { ticketId: string; matchId?: string }
>("aviClash:advanceTicket");

export const advanceMatch = makeFunctionReference<
  "mutation",
  { sessionId: string; guestPlayerId: string; matchId: string },
  AviClashMatch | null
>("aviClash:advanceMatch");

export const submitInput = makeFunctionReference<
  "mutation",
  { sessionId: string; guestPlayerId: string; matchId: string; payload: PlayerInputPayload },
  AviClashMatch | null
>("aviClash:submitInput");

export const getTicket = makeFunctionReference<
  "query",
  { sessionId: string; guestPlayerId: string; ticketId: string },
  MatchmakingTicket | null
>("aviClash:getTicket");

export const getMatch = makeFunctionReference<
  "query",
  { sessionId: string; guestPlayerId: string; matchId: string },
  (AviClashMatch & { serverNow: number }) | null
>("aviClash:getMatch");

export const convexQueries = {
  getTicket: getTicket as FunctionReference<"query">,
  getMatch: getMatch as FunctionReference<"query">
};

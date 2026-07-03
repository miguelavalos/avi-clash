import { ConvexReactClient } from "convex/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  advanceMatch as advanceLocalMatch,
  createHumanPlayer,
  createMatch,
  MATCHMAKING_TIMEOUT_MS,
  makeHumanInput,
  applyInput
} from "@/game/avi-clash-engine";
import * as convexApi from "@/convex/avi-clash-functions";
import type { AviClashMatch, MatchMode, MatchmakingTicket, PlayerInputPayload } from "@/types/avi-clash";

type Transport = "convex" | "local";

export interface AviClashController {
  transport: Transport;
  guestPlayerId: string | null;
  nickname: string;
  setNickname: (value: string) => void;
  isReady: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  now: number;
  ticket: MatchmakingTicket | null;
  match: AviClashMatch | null;
  sessionId: string | null;
  findMatch: (mode: MatchMode) => Promise<void>;
  cancelMatchmaking: () => Promise<void>;
  submitInput: (payload: PlayerInputPayload) => Promise<void>;
  playAgain: () => void;
}

interface GuestIdentity {
  guestPlayerId: string | null;
  nickname: string;
  setNickname: (value: string) => void;
  isReady: boolean;
}

const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL ?? "";

function makeLocalTicket(mode: MatchMode, guestPlayerId: string, nickname: string, now: number): MatchmakingTicket {
  const human = createHumanPlayer(guestPlayerId, nickname, now);
  return {
    ticketId: `ticket-${guestPlayerId}-${now}`,
    mode,
    status: "waiting",
    guestPlayerId,
    nickname,
    humanPlayers: [human],
    fillBotsAt: now + MATCHMAKING_TIMEOUT_MS,
    createdAt: now,
    updatedAt: now,
    expiresAt: now + 15 * 60 * 1000
  };
}

function makePendingMatch(ticket: MatchmakingTicket, matchId: string, now: number): AviClashMatch {
  return {
    matchId,
    mode: ticket.mode,
    phase: "matchmaking",
    players: ticket.humanPlayers,
    round: {
      roundIndex: 0,
      kind: "green_light",
      seed: 0,
      startsAt: now,
      endsAt: now,
      inputs: []
    },
    roundResults: [],
    createdAt: now,
    updatedAt: now,
    expiresAt: ticket.expiresAt
  };
}

export function useAviClash(identity: GuestIdentity): AviClashController {
  const transport: Transport = convexUrl ? "convex" : "local";
  const convexClient = useMemo(() => (convexUrl ? new ConvexReactClient(convexUrl) : null), []);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [ticket, setTicket] = useState<MatchmakingTicket | null>(null);
  const [match, setMatch] = useState<AviClashMatch | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const ticketRef = useRef<MatchmakingTicket | null>(null);
  const matchRef = useRef<AviClashMatch | null>(null);

  useEffect(() => {
    ticketRef.current = ticket;
  }, [ticket]);

  useEffect(() => {
    matchRef.current = match;
  }, [match]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      void convexClient?.close();
    };
  }, [convexClient]);

  useEffect(() => {
    if (!convexClient || !identity.guestPlayerId || !identity.isReady) {
      return;
    }
    let cancelled = false;
    convexClient
      .mutation(convexApi.ensureGuestSession, {
        guestPlayerId: identity.guestPlayerId,
        nickname: identity.nickname,
        sessionId: sessionId ?? undefined
      })
      .then((session) => {
        if (!cancelled) {
          setSessionId(session.sessionId);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : String(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [convexClient, identity.guestPlayerId, identity.isReady, identity.nickname, sessionId]);

  useEffect(() => {
    if (!convexClient || !sessionId || !identity.guestPlayerId || !ticket?.ticketId || ticket.status !== "waiting") {
      return;
    }
    const watch = convexClient.watchQuery(convexApi.getTicket, {
      sessionId,
      guestPlayerId: identity.guestPlayerId,
      ticketId: ticket.ticketId
    });
    const unsubscribe = watch.onUpdate(() => {
      const updated = watch.localQueryResult();
      setTicket(updated ?? null);
      const updatedMatchId = updated?.matchId;
      if (updated && updatedMatchId) {
        setMatch((current) => current ?? makePendingMatch(updated, updatedMatchId, Date.now()));
      }
    });
    return () => unsubscribe();
  }, [convexClient, identity.guestPlayerId, sessionId, ticket?.ticketId, ticket?.status]);

  useEffect(() => {
    if (!convexClient || !sessionId || !identity.guestPlayerId || !match?.matchId) {
      return;
    }
    const watch = convexClient.watchQuery(convexApi.getMatch, {
      sessionId,
      guestPlayerId: identity.guestPlayerId,
      matchId: match.matchId
    });
    const unsubscribe = watch.onUpdate(() => {
      const updated = watch.localQueryResult();
      if (updated) {
        setMatch(updated);
      }
    });
    return () => unsubscribe();
  }, [convexClient, identity.guestPlayerId, match?.matchId, sessionId]);

  useEffect(() => {
    if (transport !== "local") {
      return;
    }
    const timer = setInterval(() => {
      const currentNow = Date.now();
      const currentTicket = ticketRef.current;
      if (currentTicket?.status === "waiting" && currentNow >= currentTicket.fillBotsAt) {
        const seed = currentNow + currentTicket.mode * 31;
        const created = createMatch(currentTicket.mode, currentTicket.humanPlayers, currentNow, seed);
        setTicket({ ...currentTicket, status: "matched", matchId: created.matchId, updatedAt: currentNow });
        setMatch(created);
        return;
      }
      const currentMatch = matchRef.current;
      if (currentMatch && currentMatch.phase !== "final") {
        const advanced = advanceLocalMatch(currentMatch, currentNow);
        if (advanced !== currentMatch) {
          setMatch(advanced);
        }
      }
    }, 180);
    return () => clearInterval(timer);
  }, [transport]);

  useEffect(() => {
    if (!convexClient || !sessionId || !identity.guestPlayerId) {
      return;
    }
    const guestPlayerId = identity.guestPlayerId;
    const activeSessionId = sessionId;
    const timer = setInterval(() => {
      const currentTicket = ticketRef.current;
      const currentMatch = matchRef.current;
      if (currentTicket?.status === "waiting") {
        convexClient
          .mutation(convexApi.advanceTicket, {
            sessionId: activeSessionId,
            guestPlayerId,
            ticketId: currentTicket.ticketId
          })
          .then((result) => {
            const resultMatchId = result.matchId;
            if (resultMatchId) {
              setTicket((previous) => (previous ? { ...previous, status: "matched", matchId: resultMatchId } : previous));
              setMatch((previous) => previous ?? makePendingMatch(currentTicket, resultMatchId, Date.now()));
            }
          })
          .catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : String(error)));
      }
      if (currentMatch?.matchId && currentMatch.phase !== "final" && currentMatch.phase !== "matchmaking") {
        convexClient
          .mutation(convexApi.advanceMatch, {
            sessionId: activeSessionId,
            guestPlayerId,
            matchId: currentMatch.matchId
          })
          .then((updated) => {
            if (updated) {
              setMatch(updated);
            }
          })
          .catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : String(error)));
      }
    }, 600);
    return () => clearInterval(timer);
  }, [convexClient, identity.guestPlayerId, sessionId]);

  const findMatch = useCallback(async (mode: MatchMode) => {
    if (!identity.guestPlayerId) {
      return;
    }
    setIsBusy(true);
    setErrorMessage(null);
    try {
      if (convexClient && sessionId) {
        const result = await convexClient.mutation(convexApi.joinQueue, {
          sessionId,
          guestPlayerId: identity.guestPlayerId,
          nickname: identity.nickname,
          mode
        });
        const createdAt = Date.now();
        setTicket({
          ticketId: result.ticketId,
          mode,
          status: result.matchId ? "matched" : "waiting",
          guestPlayerId: identity.guestPlayerId,
          nickname: identity.nickname,
          humanPlayers: [createHumanPlayer(identity.guestPlayerId, identity.nickname, createdAt)],
          fillBotsAt: createdAt + MATCHMAKING_TIMEOUT_MS,
          matchId: result.matchId,
          createdAt,
          updatedAt: createdAt,
          expiresAt: createdAt + 15 * 60 * 1000
        });
        const resultMatchId = result.matchId;
        if (resultMatchId) {
          const pendingTicket = ticketRef.current ?? makeLocalTicket(mode, identity.guestPlayerId, identity.nickname, createdAt);
          setMatch((previous) => previous ?? makePendingMatch(pendingTicket, resultMatchId, createdAt));
        }
      } else {
        setTicket(makeLocalTicket(mode, identity.guestPlayerId, identity.nickname, Date.now()));
        setMatch(null);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setIsBusy(false);
    }
  }, [convexClient, identity.guestPlayerId, identity.nickname, sessionId]);

  const cancelMatchmaking = useCallback(async () => {
    const currentTicket = ticketRef.current;
    if (!currentTicket || !identity.guestPlayerId) {
      return;
    }
    setIsBusy(true);
    try {
      if (convexClient && sessionId) {
        await convexClient.mutation(convexApi.cancelQueue, {
          sessionId,
          guestPlayerId: identity.guestPlayerId,
          ticketId: currentTicket.ticketId
        });
      }
      setTicket(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setIsBusy(false);
    }
  }, [convexClient, identity.guestPlayerId, sessionId]);

  const submitInput = useCallback(async (payload: PlayerInputPayload) => {
    const currentMatch = matchRef.current;
    if (!currentMatch || !identity.guestPlayerId) {
      return;
    }
    if (convexClient && sessionId) {
      const updated = await convexClient.mutation(convexApi.submitInput, {
        sessionId,
        guestPlayerId: identity.guestPlayerId,
        matchId: currentMatch.matchId,
        payload
      });
      if (updated) {
        setMatch(updated);
      }
      return;
    }

    const input = makeHumanInput(currentMatch, identity.guestPlayerId, payload, Date.now());
    if (input) {
      setMatch(advanceLocalMatch(applyInput(currentMatch, input), Date.now()));
    }
  }, [convexClient, identity.guestPlayerId, sessionId]);

  const playAgain = useCallback(() => {
    setTicket(null);
    setMatch(null);
    setErrorMessage(null);
  }, []);

  return {
    transport,
    guestPlayerId: identity.guestPlayerId,
    nickname: identity.nickname,
    setNickname: identity.setNickname,
    isReady: identity.isReady && (!convexUrl || Boolean(sessionId) || !convexClient),
    isBusy,
    errorMessage,
    now,
    ticket,
    match,
    sessionId,
    findMatch,
    cancelMatchmaking,
    submitInput,
    playAgain
  };
}

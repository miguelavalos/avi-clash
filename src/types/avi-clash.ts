export type MatchMode = 2 | 4;

export type RoundKind = "green_light" | "perfect_stop" | "sequence";

export type MatchPhase = "home" | "matchmaking" | "countdown" | "playing" | "round_result" | "final";

export interface BotProfile {
  profileId: string;
  reactionMs: number;
  accuracy: number;
  memoryStrength: number;
  riskTolerance: number;
}

export interface AviClashPlayer {
  playerId: string;
  guestPlayerId: string;
  nickname: string;
  isBot: boolean;
  score: number;
  roundWins: number;
  botProfile?: BotProfile;
  joinedAt: number;
}

export interface RoundInput {
  playerId: string;
  submittedAt: number;
  kind: RoundKind;
  value?: number;
  sequence?: string[];
  early?: boolean;
  valid: boolean;
  metric: number;
}

export interface RoundPointDelta {
  playerId: string;
  delta: number;
  reason: string;
  metric: number;
}

export interface RoundResult {
  roundIndex: number;
  kind: RoundKind;
  winnerPlayerIds: string[];
  pointDeltas: RoundPointDelta[];
  aviComment: string;
  completedAt: number;
}

export interface RoundState {
  roundIndex: number;
  kind: RoundKind;
  seed: number;
  startsAt: number;
  endsAt: number;
  greenAt?: number;
  targetValue?: number;
  sequence?: string[];
  inputs: RoundInput[];
  result?: RoundResult;
}

export interface AviClashMatch {
  matchId: string;
  mode: MatchMode;
  phase: MatchPhase;
  players: AviClashPlayer[];
  round: RoundState;
  roundResults: RoundResult[];
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  countdownEndsAt?: number;
  phaseEndsAt?: number;
}

export interface MatchmakingTicket {
  ticketId: string;
  mode: MatchMode;
  status: "waiting" | "matched" | "cancelled" | "expired";
  guestPlayerId: string;
  nickname: string;
  humanPlayers: AviClashPlayer[];
  fillBotsAt: number;
  matchId?: string;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

export type PlayerInputPayload =
  | { kind: "green_light"; clientNow: number }
  | { kind: "perfect_stop"; value: number; clientNow: number }
  | { kind: "sequence"; sequence: string[]; clientNow: number };

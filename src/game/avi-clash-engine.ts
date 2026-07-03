import type {
  AviClashMatch,
  AviClashPlayer,
  BotProfile,
  MatchMode,
  PlayerInputPayload,
  RoundInput,
  RoundKind,
  RoundPointDelta,
  RoundResult,
  RoundState
} from "@/types/avi-clash";

export const TOTAL_ROUNDS = 9;
export const ROUND_RESULT_MS = 2600;
export const COUNTDOWN_MS = 2400;
export const MATCH_EXPIRY_MS = 45 * 60 * 1000;
export const MATCHMAKING_TIMEOUT_MS = 10 * 1000;

const roundKinds: RoundKind[] = ["green_light", "perfect_stop", "sequence"];
const sequencePalette = ["green", "ink", "paper", "signal"];

export function roundKindAt(roundIndex: number): RoundKind {
  return roundKinds[roundIndex % roundKinds.length] ?? "green_light";
}

export function stableHash(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function seededUnit(seed: number, salt: string): number {
  const hash = stableHash(`${seed}:${salt}`);
  return (hash % 100000) / 100000;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function createBotProfile(slot: number, seed: number): BotProfile {
  const reactionBase = 380 + slot * 95;
  return {
    profileId: `avi-bot-${slot + 1}`,
    reactionMs: Math.round(reactionBase + seededUnit(seed, `reaction-${slot}`) * 520),
    accuracy: clamp(0.54 + seededUnit(seed, `accuracy-${slot}`) * 0.34, 0.35, 0.92),
    memoryStrength: clamp(0.5 + seededUnit(seed, `memory-${slot}`) * 0.38, 0.35, 0.9),
    riskTolerance: clamp(0.28 + seededUnit(seed, `risk-${slot}`) * 0.56, 0.1, 0.95)
  };
}

export function createBotPlayer(slot: number, now: number, seed: number): AviClashPlayer {
  const names = ["Avi Node", "Avi Spark", "Avi Loop", "Avi Byte", "Avi Pulse", "Avi Signal"];
  const profile = createBotProfile(slot, seed);
  return {
    playerId: `bot-${slot + 1}-${seed}`,
    guestPlayerId: `bot-${slot + 1}-${seed}`,
    nickname: names[slot % names.length] ?? `Avi Bot ${slot + 1}`,
    isBot: true,
    score: 0,
    roundWins: 0,
    botProfile: profile,
    joinedAt: now
  };
}

export function createHumanPlayer(guestPlayerId: string, nickname: string, now: number): AviClashPlayer {
  return {
    playerId: guestPlayerId,
    guestPlayerId,
    nickname: nickname.trim() || "Invitado Avi",
    isBot: false,
    score: 0,
    roundWins: 0,
    joinedAt: now
  };
}

export function fillWithBots(players: AviClashPlayer[], mode: MatchMode, now: number, seed: number): AviClashPlayer[] {
  const filled = [...players];
  while (filled.length < mode) {
    filled.push(createBotPlayer(filled.length, now, seed + filled.length * 997));
  }
  return filled;
}

export function createRound(roundIndex: number, now: number, seed: number): RoundState {
  const kind = roundKindAt(roundIndex);
  const startsAt = now + COUNTDOWN_MS;
  const durationMs = kind === "green_light" ? 4300 : kind === "perfect_stop" ? 5200 : 6200;
  const targetValue = Math.round(18 + seededUnit(seed, `target-${roundIndex}`) * 72);
  const sequenceLength = 3 + Math.floor(roundIndex / 3);
  const sequence = Array.from({ length: sequenceLength }, (_, index) => {
    const paletteIndex = Math.floor(seededUnit(seed, `sequence-${roundIndex}-${index}`) * sequencePalette.length);
    return sequencePalette[paletteIndex] ?? "green";
  });

  return {
    roundIndex,
    kind,
    seed,
    startsAt,
    endsAt: startsAt + durationMs,
    greenAt: kind === "green_light" ? startsAt + 850 + Math.round(seededUnit(seed, `green-${roundIndex}`) * 1450) : undefined,
    targetValue: kind === "perfect_stop" ? targetValue : undefined,
    sequence: kind === "sequence" ? sequence : undefined,
    inputs: []
  };
}

export function createMatch(mode: MatchMode, humanPlayers: AviClashPlayer[], now: number, seed: number): AviClashMatch {
  const players = fillWithBots(humanPlayers, mode, now, seed);
  const round = createRound(0, now, seed);
  return {
    matchId: `match-${seed}-${now}`,
    mode,
    phase: "countdown",
    players,
    round,
    roundResults: [],
    createdAt: now,
    updatedAt: now,
    expiresAt: now + MATCH_EXPIRY_MS,
    countdownEndsAt: round.startsAt
  };
}

export function meterValueAt(now: number, startsAt: number): number {
  const elapsed = Math.max(0, now - startsAt);
  const radians = (elapsed / 980) * Math.PI;
  return Math.round((Math.sin(radians) * 0.5 + 0.5) * 100);
}

export function playerHasInput(round: RoundState, playerId: string): boolean {
  return round.inputs.some((input) => input.playerId === playerId);
}

export function makeHumanInput(match: AviClashMatch, playerId: string, payload: PlayerInputPayload, now: number): RoundInput | null {
  const round = match.round;
  if (match.phase !== "playing" || payload.kind !== round.kind || playerHasInput(round, playerId)) {
    return null;
  }

  if (round.kind === "green_light") {
    const submittedAt = Math.max(now, payload.clientNow);
    const early = round.greenAt !== undefined && submittedAt < round.greenAt;
    return {
      playerId,
      submittedAt,
      kind: round.kind,
      early,
      valid: !early,
      metric: early ? -999999 : submittedAt - (round.greenAt ?? round.startsAt)
    };
  }

  if (round.kind === "perfect_stop" && payload.kind === "perfect_stop") {
    const value = clamp(Math.round(payload.value), 0, 100);
    const distance = Math.abs(value - (round.targetValue ?? 50));
    return {
      playerId,
      submittedAt: Math.max(now, payload.clientNow),
      kind: round.kind,
      value,
      valid: true,
      metric: distance
    };
  }

  if (round.kind === "sequence" && payload.kind === "sequence") {
    const expected = round.sequence ?? [];
    const exact = expected.reduce((score, item, index) => score + (payload.sequence[index] === item ? 1 : 0), 0);
    return {
      playerId,
      submittedAt: Math.max(now, payload.clientNow),
      kind: round.kind,
      sequence: payload.sequence.slice(0, expected.length),
      valid: true,
      metric: exact
    };
  }

  return null;
}

export function makeBotInput(match: AviClashMatch, bot: AviClashPlayer, now: number): RoundInput | null {
  const profile = bot.botProfile;
  const round = match.round;
  if (!profile || playerHasInput(round, bot.playerId) || match.phase !== "playing") {
    return null;
  }

  if (round.kind === "green_light") {
    const riskRoll = seededUnit(round.seed, `${bot.playerId}-early`);
    const goesEarly = profile.riskTolerance > 0.72 && riskRoll < profile.riskTolerance - 0.66;
    const plannedAt = goesEarly
      ? (round.greenAt ?? round.startsAt) - Math.round(80 + seededUnit(round.seed, `${bot.playerId}-jump`) * 240)
      : (round.greenAt ?? round.startsAt) + profile.reactionMs + Math.round((seededUnit(round.seed, `${bot.playerId}-jitter`) - 0.5) * 90);
    if (now < plannedAt) {
      return null;
    }
    const early = round.greenAt !== undefined && plannedAt < round.greenAt;
    return {
      playerId: bot.playerId,
      submittedAt: plannedAt,
      kind: round.kind,
      early,
      valid: !early,
      metric: early ? -999999 : plannedAt - (round.greenAt ?? round.startsAt)
    };
  }

  if (round.kind === "perfect_stop") {
    const plannedAt = round.startsAt + 1200 + Math.round((1 - profile.riskTolerance) * 1700);
    if (now < plannedAt && now < round.endsAt) {
      return null;
    }
    const noise = (seededUnit(round.seed, `${bot.playerId}-stop`) - 0.5) * (58 * (1 - profile.accuracy));
    const value = clamp(Math.round((round.targetValue ?? 50) + noise), 0, 100);
    return {
      playerId: bot.playerId,
      submittedAt: Math.min(now, round.endsAt),
      kind: round.kind,
      value,
      valid: true,
      metric: Math.abs(value - (round.targetValue ?? 50))
    };
  }

  const sequence = round.sequence ?? [];
  const plannedAt = round.startsAt + 1700 + Math.round((1 - profile.memoryStrength) * 2100);
  if (now < plannedAt && now < round.endsAt) {
    return null;
  }
  const answer = sequence.map((item, index) => {
    const remembers = seededUnit(round.seed, `${bot.playerId}-memory-${index}`) <= profile.memoryStrength;
    if (remembers) {
      return item;
    }
    const fallbackIndex = Math.floor(seededUnit(round.seed, `${bot.playerId}-miss-${index}`) * sequencePalette.length);
    return sequencePalette[fallbackIndex] ?? "green";
  });
  const exact = sequence.reduce((score, item, index) => score + (answer[index] === item ? 1 : 0), 0);
  return {
    playerId: bot.playerId,
    submittedAt: Math.min(now, round.endsAt),
    kind: round.kind,
    sequence: answer,
    valid: true,
    metric: exact
  };
}

export function applyInput(match: AviClashMatch, input: RoundInput): AviClashMatch {
  if (playerHasInput(match.round, input.playerId)) {
    return match;
  }
  return {
    ...match,
    updatedAt: input.submittedAt,
    round: {
      ...match.round,
      inputs: [...match.round.inputs, input]
    }
  };
}

function lowestMetricWinners(inputs: RoundInput[]): RoundInput[] {
  const valid = inputs.filter((input) => input.valid);
  const best = Math.min(...valid.map((input) => input.metric));
  return valid.filter((input) => input.metric === best);
}

function highestMetricWinners(inputs: RoundInput[]): RoundInput[] {
  const valid = inputs.filter((input) => input.valid);
  const best = Math.max(...valid.map((input) => input.metric));
  const bestInputs = valid.filter((input) => input.metric === best);
  const fastestAt = Math.min(...bestInputs.map((input) => input.submittedAt));
  return bestInputs.filter((input) => input.submittedAt === fastestAt);
}

export function shouldResolveRound(match: AviClashMatch, now: number): boolean {
  if (match.phase !== "playing") {
    return false;
  }
  const round = match.round;
  const validGreenInput = round.kind === "green_light" && round.inputs.some((input) => input.valid);
  if (validGreenInput) {
    return true;
  }
  const allPlayersSubmitted = match.players.every((player) => playerHasInput(round, player.playerId));
  return allPlayersSubmitted || now >= round.endsAt;
}

export function evaluateRound(match: AviClashMatch, now: number): RoundResult {
  const round = match.round;
  const inputs = round.inputs;
  const earlyDeltas: RoundPointDelta[] = inputs
    .filter((input) => input.kind === "green_light" && input.early)
    .map((input) => ({ playerId: input.playerId, delta: -1, reason: "early tap", metric: input.metric }));

  let winners: RoundInput[] = [];
  if (round.kind === "green_light" || round.kind === "perfect_stop") {
    const valid = inputs.filter((input) => input.valid);
    winners = valid.length > 0 ? lowestMetricWinners(inputs) : [];
  } else {
    const valid = inputs.filter((input) => input.valid);
    winners = valid.length > 0 ? highestMetricWinners(inputs) : [];
  }

  const winnerIds = winners.map((input) => input.playerId);
  const winnerDeltas: RoundPointDelta[] = winnerIds.map((playerId) => ({
    playerId,
    delta: winnerIds.length > 1 ? 2 : 3,
    reason: winnerIds.length > 1 ? "shared round win" : "round win",
    metric: winners.find((input) => input.playerId === playerId)?.metric ?? 0
  }));
  const kindLabel = round.kind === "green_light" ? "Luz Verde" : round.kind === "perfect_stop" ? "Stop Perfecto" : "Secuencia";
  const aviComment = winnerIds.length > 0
    ? `Avi: ${kindLabel} cerrado. ${winnerIds.length > 1 ? "Puntos compartidos." : "Punto limpio."}`
    : `Avi: ${kindLabel} sin tiempo. No hay ganador limpio.`;

  return {
    roundIndex: round.roundIndex,
    kind: round.kind,
    winnerPlayerIds: winnerIds,
    pointDeltas: [...earlyDeltas, ...winnerDeltas],
    aviComment,
    completedAt: now
  };
}

export function applyRoundResult(match: AviClashMatch, result: RoundResult, now: number): AviClashMatch {
  const deltas = new Map(result.pointDeltas.map((delta) => [delta.playerId, delta.delta]));
  const winnerIds = new Set(result.winnerPlayerIds);
  return {
    ...match,
    phase: "round_result",
    phaseEndsAt: now + ROUND_RESULT_MS,
    updatedAt: now,
    players: match.players.map((player) => ({
      ...player,
      score: player.score + (deltas.get(player.playerId) ?? 0),
      roundWins: player.roundWins + (winnerIds.has(player.playerId) ? 1 : 0)
    })),
    round: {
      ...match.round,
      result
    },
    roundResults: [...match.roundResults, result]
  };
}

export function startNextRound(match: AviClashMatch, now: number): AviClashMatch {
  const nextIndex = match.round.roundIndex + 1;
  if (nextIndex >= TOTAL_ROUNDS) {
    return {
      ...match,
      phase: "final",
      updatedAt: now,
      phaseEndsAt: undefined,
      countdownEndsAt: undefined
    };
  }
  const round = createRound(nextIndex, now, match.round.seed + 7919 + nextIndex);
  return {
    ...match,
    phase: "countdown",
    round,
    updatedAt: now,
    countdownEndsAt: round.startsAt,
    phaseEndsAt: undefined
  };
}

export function advanceMatch(match: AviClashMatch, now: number): AviClashMatch {
  let next = match;
  if (next.phase === "countdown" && now >= (next.countdownEndsAt ?? next.round.startsAt)) {
    next = { ...next, phase: "playing", updatedAt: now };
  }

  if (next.phase === "playing") {
    for (const bot of next.players.filter((player) => player.isBot)) {
      const botInput = makeBotInput(next, bot, now);
      if (botInput) {
        next = applyInput(next, botInput);
      }
    }
    if (shouldResolveRound(next, now)) {
      next = applyRoundResult(next, evaluateRound(next, now), now);
    }
  }

  if (next.phase === "round_result" && now >= (next.phaseEndsAt ?? now + 1)) {
    next = startNextRound(next, now);
  }

  return next;
}

export function ranking(players: AviClashPlayer[]): AviClashPlayer[] {
  return [...players].sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }
    return right.roundWins - left.roundWins;
  });
}

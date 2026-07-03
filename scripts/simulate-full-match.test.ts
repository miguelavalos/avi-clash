import { describe, expect, test } from "vite-plus/test";
import {
  advanceMatch,
  applyInput,
  createHumanPlayer,
  createMatch,
  makeHumanInput,
  meterValueAt,
  TOTAL_ROUNDS
} from "../src/game/avi-clash-engine";
import type { AviClashMatch, PlayerInputPayload } from "../src/types/avi-clash";

function playHumanInput(match: AviClashMatch, playerId: string, now: number): PlayerInputPayload {
  if (match.round.kind === "green_light") {
    return { kind: "green_light", clientNow: Math.max(now, (match.round.greenAt ?? now) + 45) };
  }
  if (match.round.kind === "perfect_stop") {
    return {
      kind: "perfect_stop",
      value: meterValueAt(now, match.round.startsAt),
      clientNow: now
    };
  }
  return {
    kind: "sequence",
    sequence: match.round.sequence ?? [],
    clientNow: now
  };
}

describe("Avi Clash local match simulation", () => {
  test("plays a full nine-round 4P match against bots", () => {
    const start = 1782940000000;
    const human = createHumanPlayer("guest-test", "Tester", start);
    let match = createMatch(4, [human], start, 991);
    let now = start;
    let guard = 0;

    while (match.phase !== "final" && guard < 400) {
      now += 450;
      match = advanceMatch(match, now);
      if (match.phase === "playing" && !match.round.inputs.some((input) => input.playerId === human.playerId)) {
        const payload = playHumanInput(match, human.playerId, Math.max(now, match.round.startsAt + 900));
        const input = makeHumanInput(match, human.playerId, payload, Math.max(now, match.round.startsAt + 900));
        if (input) {
          match = advanceMatch(applyInput(match, input), Math.max(now, input.submittedAt));
        }
      }
      guard += 1;
    }

    expect(match.phase).toBe("final");
    expect(match.roundResults).toHaveLength(TOTAL_ROUNDS);
    expect(match.players).toHaveLength(4);
    expect(match.players.some((player) => player.isBot)).toBe(true);
    expect(match.players.reduce((total, player) => total + player.score, 0)).toBeGreaterThan(0);
  });
});

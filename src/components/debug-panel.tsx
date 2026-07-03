import { StyleSheet, Text, View } from "react-native";
import { aviClashBrand, colors } from "@/theme/tokens";
import type { AviClashMatch, MatchmakingTicket } from "@/types/avi-clash";

interface DebugPanelProps {
  transport: "local" | "convex";
  guestPlayerId: string | null;
  sessionId: string | null;
  ticket: MatchmakingTicket | null;
  match: AviClashMatch | null;
  now: number;
}

function row(label: string, value: string | number | null | undefined) {
  return (
    <View style={styles.row} key={label}>
      <Text style={styles.label} selectable>{label}</Text>
      <Text style={styles.value} selectable numberOfLines={2}>{value ?? "-"}</Text>
    </View>
  );
}

export function DebugPanel({ transport, guestPlayerId, sessionId, ticket, match, now }: DebugPanelProps) {
  const latency = match ? Math.max(0, now - match.updatedAt) : 0;
  const players = match?.players.map((player) => `${player.nickname}${player.isBot ? " bot" : " human"}`).join(", ");
  return (
    <View style={styles.panel}>
      <Text style={styles.title} selectable>Debug</Text>
      {row("transport", transport)}
      {row("identity", aviClashBrand.identityMode)}
      {row("account", aviClashBrand.accountMode)}
      {row("guestPlayerId", guestPlayerId)}
      {row("sessionId", sessionId)}
      {row("ticketId", ticket?.ticketId)}
      {row("matchId", match?.matchId ?? ticket?.matchId)}
      {row("mode", match?.mode ?? ticket?.mode)}
      {row("players", players)}
      {row("round", match ? `${match.round.roundIndex + 1}/9` : null)}
      {row("round kind", match?.round.kind)}
      {row("phase", match?.phase ?? ticket?.status)}
      {row("startsAt", match?.round.startsAt)}
      {row("endsAt", match?.round.endsAt)}
      {row("updated lag", match ? `${latency} ms` : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    borderCurve: "continuous",
    padding: 12,
    gap: 7,
    backgroundColor: colors.white
  },
  title: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12
  },
  label: {
    color: colors.muted,
    fontSize: 12,
    minWidth: 96
  },
  value: {
    flex: 1,
    color: colors.ink,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"]
  }
});

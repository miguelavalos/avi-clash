import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import { AviHost } from "@/components/avi-host";
import { DebugPanel } from "@/components/debug-panel";
import { meterValueAt, ranking, TOTAL_ROUNDS } from "@/game/avi-clash-engine";
import { useAviClash } from "@/hooks/use-avi-clash";
import { useGuestIdentity } from "@/hooks/use-guest-identity";
import { aviClashBrand, colors } from "@/theme/tokens";
import type { AviClashMatch, MatchMode, PlayerInputPayload, RoundKind } from "@/types/avi-clash";

const colorSwatches: Record<string, { backgroundColor: string; foregroundColor: string; label: string }> = {
  green: { backgroundColor: colors.green, foregroundColor: colors.ink, label: "Verde" },
  ink: { backgroundColor: colors.ink, foregroundColor: colors.white, label: "Grafito" },
  paper: { backgroundColor: colors.paperDeep, foregroundColor: colors.ink, label: "Claro" },
  signal: { backgroundColor: colors.signal, foregroundColor: colors.white, label: "Senal" }
};

function roundLabel(kind: RoundKind) {
  if (kind === "green_light") return "Luz Verde";
  if (kind === "perfect_stop") return "Stop Perfecto";
  return "Secuencia";
}

function Button({
  label,
  onPress,
  tone = "primary",
  disabled = false
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  const backgroundColor = tone === "primary" ? colors.green : tone === "danger" ? colors.red : colors.white;
  const borderColor = tone === "secondary" ? colors.line : backgroundColor;
  const color = tone === "danger" ? colors.white : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, borderColor, opacity: disabled ? 0.45 : pressed ? 0.78 : 1 }
      ]}
    >
      <Text style={[styles.buttonText, { color }]} selectable>
        {label}
      </Text>
    </Pressable>
  );
}

function StatusPill({ label }: { label: string }) {
  return (
    <View style={styles.statusPill}>
      <View style={styles.statusDot} />
      <Text style={styles.statusText} selectable>{label}</Text>
    </View>
  );
}

function BrandHeader() {
  return (
    <View style={styles.header}>
      <View style={styles.avMark}>
        <Text style={styles.avMarkText} selectable>AV</Text>
      </View>
      <View style={styles.headerCopy}>
        <Text style={styles.suiteName} selectable>{aviClashBrand.suiteName}</Text>
        <Text style={styles.brand} selectable>{aviClashBrand.productName}</Text>
        <Text style={styles.subhead} selectable>Micro-retos multiplayer con Avi</Text>
      </View>
    </View>
  );
}

function Scoreboard({ match }: { match: AviClashMatch }) {
  return (
    <View style={styles.scoreboard}>
      {ranking(match.players).map((player, index) => (
        <View key={player.playerId} style={styles.scoreRow}>
          <Text style={styles.scoreName} selectable numberOfLines={1}>
            {index + 1}. {player.nickname}{player.isBot ? " bot" : ""}
          </Text>
          <Text style={styles.scoreValue} selectable>{player.score}</Text>
        </View>
      ))}
    </View>
  );
}

function MatchmakingView({
  controller
}: {
  controller: ReturnType<typeof useAviClash>;
}) {
  const remaining = controller.ticket ? Math.max(0, Math.ceil((controller.ticket.fillBotsAt - controller.now) / 1000)) : 0;
  return (
    <View style={styles.section}>
      <AviHost mood="matchmaking" line={remaining > 0 ? `Avi busca una sala ${controller.ticket?.mode}P. Los bots entran en ${remaining}s.` : "Avi rellena los huecos con bots."} />
      <View style={styles.card}>
        <Text style={styles.cardTitle} selectable>Matchmaking</Text>
        <Text style={styles.meta} selectable>Sala {controller.ticket?.mode}P</Text>
        {(controller.ticket?.humanPlayers ?? []).map((player) => (
          <View key={player.playerId} style={styles.playerChip}>
            <Text style={styles.playerChipText} selectable>{player.nickname} humano</Text>
          </View>
        ))}
        <Button label="Cancelar" tone="secondary" onPress={() => void controller.cancelMatchmaking()} />
      </View>
    </View>
  );
}

function GreenLightRound({
  match,
  now,
  ownPlayerId,
  onSubmit
}: {
  match: AviClashMatch;
  now: number;
  ownPlayerId: string | null;
  onSubmit: (payload: PlayerInputPayload) => void;
}) {
  const isGreen = now >= (match.round.greenAt ?? match.round.endsAt);
  const ownInput = match.round.inputs.find((input) => input.playerId === ownPlayerId);
  return (
    <View style={styles.challenge}>
      <View style={[styles.signalLamp, { backgroundColor: isGreen ? colors.green : colors.red }]}>
        <Text style={[styles.signalText, { color: isGreen ? colors.ink : colors.white }]} selectable>{isGreen ? "VERDE" : "ROJO"}</Text>
      </View>
      <Button
        label={ownInput ? "Enviado" : "Tocar"}
        disabled={Boolean(ownInput)}
        onPress={() => onSubmit({ kind: "green_light", clientNow: Date.now() })}
      />
    </View>
  );
}

function PerfectStopRound({
  match,
  now,
  ownPlayerId,
  onSubmit
}: {
  match: AviClashMatch;
  now: number;
  ownPlayerId: string | null;
  onSubmit: (payload: PlayerInputPayload) => void;
}) {
  const value = meterValueAt(now, match.round.startsAt);
  const ownInput = match.round.inputs.find((input) => input.playerId === ownPlayerId);
  return (
    <View style={styles.challenge}>
      <Text style={styles.targetText} selectable>Objetivo {match.round.targetValue}</Text>
      <View style={styles.meterTrack}>
        <View style={[styles.meterFill, { width: `${value}%` }]} />
      </View>
      <Text style={styles.meta} selectable>Valor {value}</Text>
      <Button
        label={ownInput ? "Parado" : "Parar"}
        disabled={Boolean(ownInput)}
        onPress={() => onSubmit({ kind: "perfect_stop", value, clientNow: Date.now() })}
      />
    </View>
  );
}

function SequenceRound({
  match,
  ownPlayerId,
  onSubmit
}: {
  match: AviClashMatch;
  ownPlayerId: string | null;
  onSubmit: (payload: PlayerInputPayload) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const sequence = match.round.sequence ?? [];
  const ownInput = match.round.inputs.find((input) => input.playerId === ownPlayerId);
  const canSend = selected.length === sequence.length && !ownInput;
  return (
    <View style={styles.challenge}>
      <View style={styles.sequenceRow}>
        {sequence.map((item, index) => {
          const swatch = colorSwatches[item] ?? colorSwatches.paper;
          return (
          <View key={`${item}-${index}`} style={[styles.sequenceDot, { backgroundColor: swatch.backgroundColor }]}>
            <Text style={[styles.sequenceDotText, { color: swatch.foregroundColor }]} selectable>{index + 1}</Text>
          </View>
          );
        })}
      </View>
      <View style={styles.palette}>
        {Object.entries(colorSwatches).map(([name, swatch]) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            disabled={Boolean(ownInput)}
            onPress={() => setSelected((items) => (items.length >= sequence.length ? items : [...items, name]))}
            style={[styles.colorButton, { backgroundColor: swatch.backgroundColor }]}
          >
            <Text style={[styles.colorButtonText, { color: swatch.foregroundColor }]} selectable>{swatch.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.meta} selectable>{selected.join("  ") || "..."}</Text>
      <View style={styles.rowActions}>
        <Button label="Borrar" tone="secondary" disabled={Boolean(ownInput)} onPress={() => setSelected([])} />
        <Button label={ownInput ? "Enviado" : "Enviar"} disabled={!canSend} onPress={() => onSubmit({ kind: "sequence", sequence: selected, clientNow: Date.now() })} />
      </View>
    </View>
  );
}

function RoundView({
  match,
  now,
  ownPlayerId,
  onSubmit
}: {
  match: AviClashMatch;
  now: number;
  ownPlayerId: string | null;
  onSubmit: (payload: PlayerInputPayload) => void;
}) {
  const remaining = Math.max(0, Math.ceil((match.round.endsAt - now) / 1000));
  return (
    <View style={styles.section}>
      <AviHost mood="focus" line={`Ronda ${match.round.roundIndex + 1}/${TOTAL_ROUNDS}: ${roundLabel(match.round.kind)}. Quedan ${remaining}s.`} />
      <View style={styles.card}>
        <View style={styles.roundHeader}>
          <Text style={styles.cardTitle} selectable>{roundLabel(match.round.kind)}</Text>
          <Text style={styles.roundCounter} selectable>{match.round.roundIndex + 1}/9</Text>
        </View>
        <Scoreboard match={match} />
        {match.phase === "countdown" ? (
          <View style={styles.countdown}>
            <Text style={styles.countdownText} selectable>{Math.max(1, Math.ceil(((match.countdownEndsAt ?? match.round.startsAt) - now) / 1000))}</Text>
          </View>
        ) : match.round.kind === "green_light" ? (
          <GreenLightRound match={match} now={now} ownPlayerId={ownPlayerId} onSubmit={onSubmit} />
        ) : match.round.kind === "perfect_stop" ? (
          <PerfectStopRound match={match} now={now} ownPlayerId={ownPlayerId} onSubmit={onSubmit} />
        ) : (
          <SequenceRound match={match} ownPlayerId={ownPlayerId} onSubmit={onSubmit} />
        )}
      </View>
    </View>
  );
}

function RoundResultView({ match }: { match: AviClashMatch }) {
  const result = match.round.result;
  const winners = result?.winnerPlayerIds
    .map((id) => match.players.find((player) => player.playerId === id)?.nickname)
    .filter(Boolean)
    .join(", ");
  return (
    <View style={styles.section}>
      <AviHost mood={winners ? "celebrate" : "warning"} line={result?.aviComment ?? "Avi revisa la ronda."} />
      <View style={styles.card}>
        <Text style={styles.cardTitle} selectable>Resultado</Text>
        <Text style={styles.resultWinner} selectable>{winners || "Sin ganador"}</Text>
        <Scoreboard match={match} />
      </View>
    </View>
  );
}

function FinalView({ match, onPlayAgain }: { match: AviClashMatch; onPlayAgain: () => void }) {
  const ordered = ranking(match.players);
  return (
    <View style={styles.section}>
      <AviHost mood="celebrate" line={`Marcador final listo. ${ordered[0]?.nickname ?? "Avi"} gana el clash.`} />
      <View style={styles.card}>
        <Text style={styles.cardTitle} selectable>Final</Text>
        {ordered.map((player, index) => (
          <View key={player.playerId} style={styles.finalRow}>
            <Text style={styles.finalRank} selectable>{index + 1}</Text>
            <Text style={styles.finalName} selectable numberOfLines={1}>{player.nickname}{player.isBot ? " bot" : ""}</Text>
            <Text style={styles.finalScore} selectable>{player.score}</Text>
          </View>
        ))}
        <Button label="Otra partida" onPress={onPlayAgain} />
      </View>
    </View>
  );
}

function HomeView({ controller }: { controller: ReturnType<typeof useAviClash> }) {
  return (
    <View style={styles.section}>
      <AviHost mood="neutral" line="Avi presenta nueve rondas rapidas. En esta build juegas como invitado." />
      <View style={styles.card}>
        <View style={styles.homeIntro}>
          <Text style={styles.homeKicker} selectable>Sin registro · entras y juegas</Text>
          <Text style={styles.homeTitle} selectable>Salta dentro.</Text>
          <Text style={styles.homeDescription} selectable>Reacciona, recuerda y afina el pulso en nueve micro-retos rápidos.</Text>
        </View>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle} selectable>Jugador</Text>
          <StatusPill label="Invitado local" />
        </View>
        <TextInput
          value={controller.nickname}
          onChangeText={controller.setNickname}
          placeholder="Nickname"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={22}
          autoCapitalize="words"
        />
        <Text style={styles.meta} selectable>ID local: {controller.guestPlayerId ?? "preparando"}</Text>
        <View style={styles.rowActions}>
          <Button label="Buscar 2P" disabled={!controller.isReady || controller.isBusy} onPress={() => void controller.findMatch(2)} />
          <Button label="Buscar 4P" disabled={!controller.isReady || controller.isBusy} onPress={() => void controller.findMatch(4)} />
        </View>
      </View>
    </View>
  );
}

export default function AviClashScreen() {
  const identity = useGuestIdentity();
  const controller = useAviClash(identity);
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [showDebug, setShowDebug] = useState(false);
  const match = controller.match;
  const content = useMemo(() => {
    if (match?.phase === "final") {
      return <FinalView match={match} onPlayAgain={controller.playAgain} />;
    }
    if (match?.phase === "round_result") {
      return <RoundResultView match={match} />;
    }
    if (match) {
      return <RoundView match={match} now={controller.now} ownPlayerId={controller.guestPlayerId} onSubmit={(payload) => void controller.submitInput(payload)} />;
    }
    if (controller.ticket?.status === "waiting") {
      return <MatchmakingView controller={controller} />;
    }
    return <HomeView controller={controller} />;
  }, [controller, match]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={styles.root} contentContainerStyle={styles.content}>
      <StatusBar style="dark" />
      <View style={[styles.shell, isWide && showDebug && styles.shellWide]}>
        <View style={styles.mainColumn}>
          <BrandHeader />
          {controller.errorMessage ? <Text style={styles.error} selectable>{controller.errorMessage}</Text> : null}
          {content}
          <Pressable accessibilityRole="button" onPress={() => setShowDebug((value) => !value)} style={styles.debugToggle}>
            <Text style={styles.debugToggleText}>{showDebug ? "Ocultar datos de prueba" : "Ver datos de prueba"}</Text>
          </Pressable>
        </View>
        {showDebug ? <View style={styles.debugColumn}>
          <DebugPanel
            transport={controller.transport}
            guestPlayerId={controller.guestPlayerId}
            sessionId={controller.sessionId}
            ticket={controller.ticket}
            match={controller.match}
            now={controller.now}
          />
        </View> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.paper
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 42
  },
  shell: {
    width: "100%",
    maxWidth: 1040,
    alignSelf: "center",
    gap: 18
  },
  shellWide: {
    flexDirection: "row",
    alignItems: "flex-start"
  },
  mainColumn: {
    flex: 1,
    gap: 20
  },
  debugColumn: {
    width: "100%",
    maxWidth: 360
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
    paddingVertical: 14
  },
  avMark: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderCurve: "continuous",
    backgroundColor: colors.ink,
    borderWidth: 5,
    borderColor: colors.green,
    alignItems: "center",
    justifyContent: "center"
  },
  avMarkText: {
    color: colors.white,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900"
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  suiteName: {
    color: colors.greenDark,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.5
  },
  brand: {
    color: colors.ink,
    fontSize: 42,
    lineHeight: 44,
    fontWeight: "900",
    letterSpacing: -2
  },
  subhead: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  section: {
    gap: 16
  },
  card: {
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    padding: 20,
    gap: 16
  },
  homeIntro: {
    minHeight: 150,
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingBottom: 20,
    gap: 6
  },
  homeKicker: {
    color: colors.greenDark,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.1
  },
  homeTitle: {
    color: colors.ink,
    fontSize: 48,
    lineHeight: 50,
    fontWeight: "900",
    letterSpacing: -2
  },
  homeDescription: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "700",
    maxWidth: 560
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 12,
    flexWrap: "wrap"
  },
  cardTitle: {
    color: colors.ink,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "900"
  },
  statusPill: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paperDeep,
    paddingHorizontal: 10,
    alignSelf: "flex-start",
    maxWidth: "100%"
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.green
  },
  statusText: {
    color: colors.ink,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    flexShrink: 1
  },
  input: {
    minHeight: 54,
    borderRadius: 6,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: 14,
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    backgroundColor: colors.white
  },
  meta: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700"
  },
  rowActions: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap"
  },
  button: {
    minHeight: 54,
    minWidth: 140,
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 20
  },
  buttonText: {
    fontSize: 16,
    lineHeight: 18,
    fontWeight: "900"
  },
  playerChip: {
    borderRadius: 8,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 9,
    paddingHorizontal: 10,
    backgroundColor: colors.paperDeep
  },
  playerChipText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800"
  },
  roundHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14
  },
  roundCounter: {
    color: colors.ink,
    backgroundColor: colors.green,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 16,
    fontWeight: "900",
    fontVariant: ["tabular-nums"]
  },
  scoreboard: {
    gap: 8
  },
  scoreRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 10
  },
  scoreName: {
    flex: 1,
    color: colors.ink,
    fontSize: 16,
    fontWeight: "800"
  },
  scoreValue: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "900",
    fontVariant: ["tabular-nums"]
  },
  countdown: {
    minHeight: 150,
    alignItems: "center",
    justifyContent: "center"
  },
  countdownText: {
    color: colors.ink,
    fontSize: 96,
    lineHeight: 102,
    fontWeight: "900",
    fontVariant: ["tabular-nums"]
  },
  challenge: {
    gap: 14,
    alignItems: "stretch"
  },
  signalLamp: {
    width: 230,
    height: 230,
    alignSelf: "center",
    minHeight: 230,
    borderRadius: 115,
    borderCurve: "continuous",
    borderWidth: 12,
    borderColor: colors.ink,
    alignItems: "center",
    justifyContent: "center"
  },
  signalText: {
    fontSize: 42,
    lineHeight: 48,
    fontWeight: "900"
  },
  targetText: {
    color: colors.ink,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "900",
    textAlign: "center",
    fontVariant: ["tabular-nums"]
  },
  meterTrack: {
    height: 40,
    borderRadius: 5,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    backgroundColor: colors.paperDeep
  },
  meterFill: {
    height: "100%",
    backgroundColor: colors.green
  },
  sequenceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  sequenceDot: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center"
  },
  sequenceDotText: {
    color: colors.white,
    fontWeight: "900",
    fontSize: 16
  },
  palette: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap"
  },
  colorButton: {
    minWidth: 92,
    minHeight: 54,
    borderRadius: 6,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12
  },
  colorButtonText: {
    fontWeight: "900",
    fontSize: 13,
    textTransform: "uppercase"
  },
  resultWinner: {
    color: colors.ink,
    fontSize: 46,
    lineHeight: 52,
    fontWeight: "900"
  },
  finalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 10
  },
  finalRank: {
    width: 30,
    color: colors.greenDark,
    fontWeight: "900",
    fontSize: 18
  },
  finalName: {
    flex: 1,
    color: colors.ink,
    fontWeight: "900",
    fontSize: 16
  },
  finalScore: {
    color: colors.ink,
    fontWeight: "900",
    fontSize: 18,
    fontVariant: ["tabular-nums"]
  },
  error: {
    color: colors.red,
    fontSize: 13,
    fontWeight: "800"
  },
  debugToggle: {
    minHeight: 44,
    alignSelf: "flex-start",
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.muted
  },
  debugToggleText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800"
  }
});

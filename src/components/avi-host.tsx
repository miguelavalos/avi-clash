import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming
} from "react-native-reanimated";
import { colors } from "@/theme/tokens";

interface AviHostProps {
  mood: "neutral" | "matchmaking" | "focus" | "celebrate" | "warning";
  line: string;
}

export function AviHost({ mood, line }: AviHostProps) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: mood === "celebrate" ? 420 : 1500, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: mood === "celebrate" ? 420 : 1500, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
  }, [mood, pulse]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -1 - pulse.value * 3 }]
  }));

  const statusColor = mood === "warning" ? colors.red : mood === "celebrate" ? colors.green : colors.greenDark;
  const statusLabel = mood === "matchmaking" ? "Busca" : mood === "focus" ? "Ronda" : mood === "celebrate" ? "Final" : mood === "warning" ? "Aviso" : "Host";

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.avi, animatedStyle]} accessible accessibilityLabel="Avi host">
        <View style={styles.avatarFrame}>
          <Text style={styles.avatarName} selectable>Avi</Text>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        </View>
        <Text style={styles.avatarMode} selectable>{statusLabel}</Text>
      </Animated.View>
      <View style={styles.bubble}>
        <Text style={styles.bubbleText} selectable>{line}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.white
  },
  avi: {
    width: 92,
    minHeight: 94,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: colors.ink
  },
  avatarFrame: {
    width: 54,
    height: 54,
    borderRadius: 4,
    borderCurve: "continuous",
    backgroundColor: colors.white,
    borderWidth: 3,
    borderColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  avatarName: {
    color: colors.ink,
    fontWeight: "900",
    fontSize: 21,
    lineHeight: 22
  },
  statusDot: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.ink
  },
  avatarMode: {
    color: colors.green,
    fontWeight: "800",
    fontSize: 11,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  bubble: {
    flex: 1,
    minHeight: 94,
    justifyContent: "center",
    borderWidth: 0,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.white
  },
  bubbleText: {
    color: colors.ink,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800"
  }
});

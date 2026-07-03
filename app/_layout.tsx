import { Stack } from "expo-router/stack";
import { colors } from "@/theme/tokens";

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitle: false,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.paper },
        headerTitleStyle: { color: colors.ink, fontWeight: "800" },
        contentStyle: { backgroundColor: colors.paper }
      }}
    >
      <Stack.Screen name="index" options={{ title: "Avi Clash" }} />
    </Stack>
  );
}

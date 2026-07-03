import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";

const guestKey = "avi-clash-guest-player-id";
const nicknameKey = "avi-clash-nickname";

function createGuestId() {
  const random = Math.random().toString(36).slice(2, 10);
  return `guest-${Date.now().toString(36)}-${random}`;
}

async function readStoredValue(key: string): Promise<string | null> {
  if (process.env.EXPO_OS === "web") {
    return globalThis.localStorage?.getItem(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

async function writeStoredValue(key: string, value: string): Promise<void> {
  if (process.env.EXPO_OS === "web") {
    globalThis.localStorage?.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export function useGuestIdentity() {
  const [guestPlayerId, setGuestPlayerId] = useState<string | null>(null);
  const [nickname, setNicknameState] = useState("Invitado Avi");
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const storedGuest = await readStoredValue(guestKey);
      const storedNickname = await readStoredValue(nicknameKey);
      const resolvedGuest = storedGuest ?? createGuestId();
      if (!storedGuest) {
        await writeStoredValue(guestKey, resolvedGuest);
      }
      if (!cancelled) {
        setGuestPlayerId(resolvedGuest);
        if (storedNickname) {
          setNicknameState(storedNickname);
        }
        setIsReady(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const setNickname = useMemo(() => {
    return (value: string) => {
      const clean = value.slice(0, 22);
      setNicknameState(clean);
      void writeStoredValue(nicknameKey, clean);
    };
  }, []);

  return {
    guestPlayerId,
    nickname,
    setNickname,
    isReady
  };
}

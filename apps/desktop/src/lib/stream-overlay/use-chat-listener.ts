import { useEffect, useRef } from "react";
import { usePersistedStore } from "@/lib/store";
import { twitchChannelOf } from "./channel";
import { browserDeps } from "./chat-check";
import { type ListenedChat, listenToChat } from "./chat-listener";
import { socialStreamProtocol } from "./social-stream-chat-check";
import {
  socialStreamTargetOf,
  socialStreamUrl,
} from "./social-stream-settings";
import type { ChatPlatform } from "./suggestion-rules";
import { tikFinityProtocol, tikFinityUrl } from "./tikfinity-chat-check";
import { NO_TIKFINITY_LINK, useTikFinityLink } from "./tikfinity-link";
import { TWITCH_IRC_URL, twitchChatProtocol } from "./twitch-chat-check";
import { useRunningOverlay } from "./use-running-overlay";

export type ChatLine = ListenedChat & { platform: ChatPlatform };

/**
 * Reads the channel's Twitch chat, TikTok chat through TikFinity and the chats
 * Social Stream Ninja relays when they are on, for as long as the overlay
 * runs. Settings changes reconnect.
 */
export const useChatListener = (onChat: (chat: ChatLine) => void) => {
  const running = useRunningOverlay() !== null;
  const channel = twitchChannelOf(
    usePersistedStore((state) => state.twitchChannel),
  );
  const tiktokOn = usePersistedStore((state) => state.streamTikTok.enabled);
  const tiktokPort = usePersistedStore((state) => state.streamTikTok.port);
  const socialStreamOn = usePersistedStore(
    (state) => state.streamSocialStream.enabled,
  );
  const socialStreamMode = usePersistedStore(
    (state) => state.streamSocialStream.mode,
  );
  const socialStreamSession = usePersistedStore(
    (state) => state.streamSocialStream.session,
  );
  const socialStreamPort = usePersistedStore(
    (state) => state.streamSocialStream.port,
  );
  const latest = useRef(onChat);
  useEffect(() => {
    latest.current = onChat;
  }, [onChat]);

  useEffect(() => {
    if (!running) return;
    const controller = new AbortController();
    if (channel) {
      listenToChat(
        TWITCH_IRC_URL,
        twitchChatProtocol(channel),
        (chat) => latest.current({ ...chat, platform: "twitch" }),
        controller.signal,
        browserDeps,
      );
    }
    if (tiktokOn) {
      listenToChat(
        tikFinityUrl(tiktokPort),
        tikFinityProtocol,
        (chat) => {
          useTikFinityLink.setState({ chatRead: true });
          latest.current({ ...chat, platform: "tiktok" });
        },
        controller.signal,
        browserDeps,
        (connected) => useTikFinityLink.setState({ connected }),
      );
    }
    const socialStreamTarget = socialStreamTargetOf({
      enabled: socialStreamOn,
      mode: socialStreamMode,
      session: socialStreamSession,
      port: socialStreamPort,
    });
    if (socialStreamTarget) {
      listenToChat(
        socialStreamUrl(socialStreamTarget),
        socialStreamProtocol({
          direct: { twitch: channel !== null, tiktok: tiktokOn },
        }),
        (chat) => latest.current({ ...chat, platform: "socialStream" }),
        controller.signal,
        browserDeps,
      );
    }
    return () => {
      controller.abort();
      useTikFinityLink.setState(NO_TIKFINITY_LINK);
    };
  }, [
    running,
    channel,
    tiktokOn,
    tiktokPort,
    socialStreamOn,
    socialStreamMode,
    socialStreamSession,
    socialStreamPort,
  ]);
};

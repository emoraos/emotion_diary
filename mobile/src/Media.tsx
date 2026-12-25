import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, AppState } from "react-native";
import { Play, Pause } from "lucide-react-native";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEvent, useEventListener } from "expo";
import { COLORS as C } from "./types";
export type SeekRequest = { start: number; end: number; id: number };
export function AudioPlayer({
  source,
  seekRequest,
}: {
  source: { uri: string; headers?: Record<string, string> };
  seekRequest?: SeekRequest;
}) {
  const player = useAudioPlayer(source),
    status = useAudioPlayerStatus(player);
  const handled = useRef<number | null>(null),
    stopAt = useRef<number | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!seekRequest || !status.isLoaded || handled.current === seekRequest.id)
      return;
    handled.current = seekRequest.id;
    let active = true;
    stopAt.current = null;
    void player
      .seekTo(seekRequest.start)
      .then(() => {
        if (active) {
          stopAt.current = seekRequest.end;
          setError("");
          player.play();
        }
      })
      .catch(() => {
        if (active) setError("这个片段暂时无法播放，请重试。");
      });
    return () => {
      active = false;
    };
  }, [seekRequest, status.isLoaded, player]);
  useEffect(() => {
    if (stopAt.current !== null && status.currentTime >= stopAt.current) {
      player.pause();
      stopAt.current = null;
    }
  }, [status.currentTime, player]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") player.pause();
    });
    return () => sub.remove();
  }, [player]);
  return (
    <View>
      <View style={s.audio}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status.playing ? "暂停录音" : "播放录音"}
          onPress={() => {
            stopAt.current = null;
            if (status.playing) player.pause();
            else {
              void (async () => {
                try {
                  if (status.currentTime >= status.duration - 0.1)
                    await player.seekTo(0);
                  player.play();
                  setError("");
                } catch {
                  setError("录音暂时无法播放，请重试。");
                }
              })();
            }
          }}
          style={s.play}
        >
          {status.playing ? (
            <Pause size={19} color="white" />
          ) : (
            <Play size={19} color="white" fill="white" />
          )}
        </Pressable>
        <View style={s.waves}>
          {Array.from({ length: 27 }, (_, i) => (
            <View
              key={i}
              style={{
                width: 3,
                height: 8 + ((i * 13) % 26),
                backgroundColor:
                  i / 27 < status.currentTime / Math.max(1, status.duration)
                    ? C.primary
                    : C.outline,
                borderRadius: 3,
              }}
            />
          ))}
        </View>
        <Text style={s.time}>
          {Math.floor(status.currentTime || status.duration || 0)}″
        </Text>
      </View>
      {!!error && <Text style={{ color: C.text, fontSize: 12 }}>{error}</Text>}
    </View>
  );
}
export function VideoPlayer({
  source,
  seekRequest,
}: {
  source: { uri: string; headers?: Record<string, string> };
  seekRequest?: SeekRequest;
}) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.2;
  });
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  const handled = useRef<number | null>(null),
    segment = useRef<{ end: number; armed: boolean } | null>(null);
  useEffect(() => {
    if (
      !seekRequest ||
      status !== "readyToPlay" ||
      handled.current === seekRequest.id
    )
      return;
    handled.current = seekRequest.id;
    segment.current = { end: seekRequest.end, armed: false };
    player.seekBy(seekRequest.start - player.currentTime);
    player.play();
  }, [seekRequest, status, player]);
  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    if (!segment.current) return;
    if (currentTime < segment.current.end) segment.current.armed = true;
    if (segment.current.armed && currentTime >= segment.current.end) {
      player.pause();
      segment.current = null;
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") player.pause();
    });
    return () => sub.remove();
  }, [player]);
  return (
    <View>
      <VideoView
        player={player}
        nativeControls
        style={s.video}
        contentFit="contain"
      />
      {status === "error" && (
        <Text style={{ color: C.text, fontSize: 12 }}>视频暂时无法加载。</Text>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  audio: {
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    marginVertical: 12,
  },
  play: {
    height: 37,
    width: 37,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.primary,
  },
  waves: {
    flex: 1,
    flexDirection: "row",
    gap: 3,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  time: { fontSize: 12, color: C.muted },
  video: {
    width: "100%",
    height: 230,
    borderRadius: 14,
    backgroundColor: C.media,
    marginVertical: 12,
  },
});

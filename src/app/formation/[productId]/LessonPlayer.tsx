"use client";
import { useEffect, useRef, useState } from "react";
import MuxPlayer from "@mux/mux-player-react";

/**
 * Lecteur protégé : jetons signés de courte durée et e-mail de l'élève affiché en surimpression,
 * à une position qui change régulièrement, pour décourager les enregistrements d'écran partagés.
 */
export function LessonPlayer(props: {
  lessonId: string;
  playbackId: string;
  tokens: { playback: string; thumbnail: string; storyboard: string };
  email: string;
  title: string;
}) {
  const [pos, setPos] = useState({ top: 10, left: 10 });
  const lastSent = useRef(0);

  useEffect(() => {
    const t = setInterval(() => setPos({ top: 5 + Math.random() * 80, left: 5 + Math.random() * 60 }), 7000);
    return () => clearInterval(t);
  }, []);

  function report(seconds: number, completed: boolean) {
    const now = Date.now();
    if (!completed && now - lastSent.current < 15000) return;
    lastSent.current = now;
    fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId: props.lessonId, seconds, completed }),
      keepalive: true,
    }).catch(() => {});
  }

  return (
    <div className="player-wrap" onContextMenu={(e) => e.preventDefault()}>
      <MuxPlayer
        playbackId={props.playbackId}
        tokens={props.tokens}
        metadata={{ video_title: props.title }}
        streamType="on-demand"
        onTimeUpdate={(e) => report((e.target as HTMLMediaElement).currentTime, false)}
        onEnded={(e) => report((e.target as HTMLMediaElement).currentTime, true)}
      />
      <span className="watermark" style={{ top: `${pos.top}%`, left: `${pos.left}%` }}>{props.email}</span>
    </div>
  );
}

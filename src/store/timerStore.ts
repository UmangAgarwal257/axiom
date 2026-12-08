"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TimerMode = "focus" | "shortBreak" | "longBreak";

export const MODE_DURATIONS: Record<TimerMode, number> = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

interface TimerState {
  mode: TimerMode;
  topic: string;
  secondsLeft: number;
  running: boolean;
  customFocusMinutes: number;
  setMode: (mode: TimerMode) => void;
  setTopic: (topic: string) => void;
  setCustomFocusMinutes: (minutes: number) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  tick: () => boolean; // returns true when session hits 0
}

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      mode: "focus",
      topic: "Focused Study",
      secondsLeft: MODE_DURATIONS.focus,
      running: false,
      customFocusMinutes: 25,
      setMode: (mode) => {
        const secs = mode === "focus" ? get().customFocusMinutes * 60 : MODE_DURATIONS[mode];
        set({ mode, secondsLeft: secs, running: false });
      },
      setTopic: (topic) => set({ topic }),
      setCustomFocusMinutes: (minutes) => {
        const clamped = Math.max(5, Math.min(90, minutes));
        set((state) => ({
          customFocusMinutes: clamped,
          secondsLeft: state.mode === "focus" && !state.running ? clamped * 60 : state.secondsLeft,
        }));
      },
      start: () => set({ running: true }),
      pause: () => set({ running: false }),
      reset: () => {
        const state = get();
        const secs =
          state.mode === "focus" ? state.customFocusMinutes * 60 : MODE_DURATIONS[state.mode];
        set({ secondsLeft: secs, running: false });
      },
      tick: () => {
        const { running, secondsLeft } = get();
        if (!running) return false;
        if (secondsLeft <= 1) {
          set({ secondsLeft: 0, running: false });
          return true;
        }
        set({ secondsLeft: secondsLeft - 1 });
        return false;
      },
    }),
    {
      name: "axiom-timer-store",
    }
  )
);

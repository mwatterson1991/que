/**
 * alarmSounds.ts
 *
 * What the phone itself plays when an alarm rings, with the app closed.
 *
 * iOS only lets an alarm or a notification play a sound file bundled in
 * the app, under 30 seconds, once. So each reading is cut into clips of
 * up to 29.5 seconds (assets/alarm, built from the same warm mix the
 * player uses): soft birdsong first, then the voice, birds under it.
 * The first clip rings with the alarm; the rest follow as notifications
 * timed to start as the one before ends, so the reading carries on.
 * Recordings without their own clips wake you to dawn birdsong.
 *
 * Every file named here must also be listed in app.json under
 * expo-notifications "sounds", which copies it into the app bundle.
 */

export type Clip = readonly [file: string, seconds: number];

/** Birdsong that rises gently over 29 seconds. */
export const DAWN_CLIP: Clip = ["alarm-dawn.caf", 29];

const CLIPS: Record<string, readonly Clip[]> = {
  "local-beatitudes": [["alarm-beatitudes-1.caf", 28.91], ["alarm-beatitudes-2.caf", 28.42], ["alarm-beatitudes-3.caf", 22.54]],
  "local-if": [["alarm-if-1.caf", 27.86], ["alarm-if-2.caf", 27.04], ["alarm-if-3.caf", 24.36], ["alarm-if-4.caf", 26.74], ["alarm-if-5.caf", 6.14]],
  "local-invictus": [["alarm-invictus-1.caf", 24.5], ["alarm-invictus-2.caf", 24.58], ["alarm-invictus-3.caf", 6.15]],
  "local-lilies": [["alarm-lilies-1.caf", 27.76], ["alarm-lilies-2.caf", 27.87], ["alarm-lilies-3.caf", 19.82]],
  "local-lords-prayer": [["alarm-lords-prayer-1.caf", 27.25], ["alarm-lords-prayer-2.caf", 19.37]],
  "local-new-morning": [["alarm-new-morning-1.caf", 25.83], ["alarm-new-morning-2.caf", 11.94]],
  "local-psalm-121": [["alarm-psalm-121-1.caf", 29.36], ["alarm-psalm-121-2.caf", 22.81]],
  "local-psalm-23": [["alarm-psalm-23-1.caf", 28.54], ["alarm-psalm-23-2.caf", 29.28], ["alarm-psalm-23-3.caf", 22.71]],
  "local-psalm-of-life": [["alarm-psalm-of-life-1.caf", 25.99], ["alarm-psalm-of-life-2.caf", 28.33], ["alarm-psalm-of-life-3.caf", 28.32], ["alarm-psalm-of-life-4.caf", 25.4]],
  "local-ocean-waves": [["alarm-ocean.caf", 29]],
  "local-river": [["alarm-river.caf", 29]],
  "local-rain": [["alarm-rain.caf", 29]],
  "local-crickets": [["alarm-crickets.caf", 29]],
  "local-freq-alpha": [["alarm-alpha.caf", 29]],
  "local-freq-delta": [["alarm-delta.caf", 29]],
  "local-theta": [["alarm-theta.caf", 29]],
};

/** The clips an alarm for this recording plays, in order. Never empty. */
export function alarmClips(sessionId: string | null | undefined): readonly Clip[] {
  return (sessionId && CLIPS[sessionId]) || [DAWN_CLIP];
}

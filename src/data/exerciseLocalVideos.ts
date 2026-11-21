/**
 * Short demo clips built into the app for exercises the ExerciseDB plan has no video for.
 *
 * Filmed clips: 6-second, muted, 360p cuts of wger.de exercise videos by Goulart, licensed
 *   CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). The cut clips are shared
 *   under the same licence, and the player shows the credit while one plays.
 */
export type LocalDemoVideo = { source: number; credit?: string };

const WGER_CREDIT = 'Video: Goulart / wger.de · CC BY-SA 4.0';

const LOCAL_VIDEOS: Record<string, LocalDemoVideo> = {
  arms_dumbbell_biceps_curl: { source: require('../../assets/exercise-videos/dumbbell-biceps-curl.mp4'), credit: WGER_CREDIT },
  arms_dumbbell_tricep_kickback: { source: require('../../assets/exercise-videos/tricep-kickback.mp4'), credit: WGER_CREDIT },
  arms_dumbbell_overhead_extension: { source: require('../../assets/exercise-videos/overhead-tricep-extension.mp4'), credit: WGER_CREDIT },
  shoulders_dumbbell_shrug: { source: require('../../assets/exercise-videos/dumbbell-shrug.mp4'), credit: WGER_CREDIT },
  chest_dumbbell_bench_press: { source: require('../../assets/exercise-videos/dumbbell-bench-press.mp4'), credit: WGER_CREDIT },
};

/** The built-in demo clip for an exercise, or null when there is none. */
export function localDemoVideo(exerciseId: string): LocalDemoVideo | null {
  return LOCAL_VIDEOS[exerciseId] ?? null;
}

/**
 * Short demo clips built into the app for exercises the ExerciseDB plan has no video for.
 * Each is a 6-second, muted, 360p cut of a wger.de exercise video by Goulart, licensed
 * CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). The cut clips are shared
 * under the same licence, and the player shows the credit while one plays.
 */
export const LOCAL_VIDEO_CREDIT = 'Video: Goulart / wger.de · CC BY-SA 4.0';

const LOCAL_VIDEOS: Record<string, number> = {
  arms_dumbbell_biceps_curl: require('../../assets/exercise-videos/dumbbell-biceps-curl.mp4'),
  arms_dumbbell_tricep_kickback: require('../../assets/exercise-videos/tricep-kickback.mp4'),
  arms_dumbbell_overhead_extension: require('../../assets/exercise-videos/overhead-tricep-extension.mp4'),
  shoulders_dumbbell_shrug: require('../../assets/exercise-videos/dumbbell-shrug.mp4'),
  chest_dumbbell_bench_press: require('../../assets/exercise-videos/dumbbell-bench-press.mp4'),
};

/** The built-in demo clip for an exercise, or null when there is none. */
export function localDemoVideo(exerciseId: string): number | null {
  return LOCAL_VIDEOS[exerciseId] ?? null;
}

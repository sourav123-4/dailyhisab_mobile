/**
 * Short demo clips built into the app for exercises the ExerciseDB plan has no video for.
 *
 * - Filmed clips: 6-second, muted, 360p cuts of wger.de exercise videos by Goulart, licensed
 *   CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). The cut clips are shared
 *   under the same licence, and the player shows the credit while one plays.
 * - Animated clips (anim-*.mp4): drawn for this app by tools/make-exercise-animations.py.
 */
export type LocalDemoVideo = { source: number; credit?: string };

const WGER_CREDIT = 'Video: Goulart / wger.de · CC BY-SA 4.0';

const LOCAL_VIDEOS: Record<string, LocalDemoVideo> = {
  // Filmed (wger.de)
  arms_dumbbell_biceps_curl: { source: require('../../assets/exercise-videos/dumbbell-biceps-curl.mp4'), credit: WGER_CREDIT },
  arms_dumbbell_tricep_kickback: { source: require('../../assets/exercise-videos/tricep-kickback.mp4'), credit: WGER_CREDIT },
  arms_dumbbell_overhead_extension: { source: require('../../assets/exercise-videos/overhead-tricep-extension.mp4'), credit: WGER_CREDIT },
  shoulders_dumbbell_shrug: { source: require('../../assets/exercise-videos/dumbbell-shrug.mp4'), credit: WGER_CREDIT },
  chest_dumbbell_bench_press: { source: require('../../assets/exercise-videos/dumbbell-bench-press.mp4'), credit: WGER_CREDIT },
  // Animated
  arms_dumbbell_concentration_curl: { source: require('../../assets/exercise-videos/anim-concentration-curl.mp4') },
  arms_dumbbell_zottman_curl: { source: require('../../assets/exercise-videos/anim-zottman-curl.mp4') },
  arms_dumbbell_reverse_curl: { source: require('../../assets/exercise-videos/anim-reverse-curl.mp4') },
  back_dumbbell_two_arm_row: { source: require('../../assets/exercise-videos/anim-two-arm-row.mp4') },
  back_dumbbell_pullover: { source: require('../../assets/exercise-videos/anim-pullover.mp4') },
  chest_dumbbell_floor_press: { source: require('../../assets/exercise-videos/anim-floor-press.mp4') },
  chest_dumbbell_floor_fly: { source: require('../../assets/exercise-videos/anim-floor-fly.mp4') },
  chest_dumbbell_fly: { source: require('../../assets/exercise-videos/anim-bench-fly.mp4') },
  shoulders_dumbbell_upright_row: { source: require('../../assets/exercise-videos/anim-upright-row.mp4') },
  abs_bicycle_crunch: { source: require('../../assets/exercise-videos/anim-bicycle-crunch.mp4') },
  abs_dead_bug: { source: require('../../assets/exercise-videos/anim-dead-bug.mp4') },
  abs_side_plank: { source: require('../../assets/exercise-videos/anim-side-plank.mp4') },
};

/** The built-in demo clip for an exercise, or null when there is none. */
export function localDemoVideo(exerciseId: string): LocalDemoVideo | null {
  return LOCAL_VIDEOS[exerciseId] ?? null;
}

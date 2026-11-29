/**
 * Short demo clips built into the app for exercises the ExerciseDB plan has no video for. They
 * play at once, offline and without sign-in.
 *
 * 3D anatomy clips made for Wellth with Blender (tools/exercise-anim/render_anatomy.py): a grey
 * muscle-map figure with the working muscles in red, 6 seconds, two reps, every joint set for
 * correct form. The figure is built from Z-Anatomy (BodyParts3D) muscles rigged by the Dynamic
 * Human Anatomy project, all CC BY-SA 4.0, so the clips are shared under CC BY-SA 4.0 and the
 * player shows the credit (full attribution: tools/exercise-anim/models/ATTRIBUTION.md).
 */
export type LocalDemoVideo = { source: number; credit?: string; showsMuscles?: boolean };

const ANATOMY_CREDIT = '3D: Z-Anatomy · BodyParts3D · CC BY-SA';

const LOCAL_VIDEOS: Record<string, LocalDemoVideo> = {
  arms_dumbbell_biceps_curl: { source: require('../../assets/exercise-videos/biceps-curl-3d.mp4'), credit: ANATOMY_CREDIT, showsMuscles: true },
  arms_dumbbell_tricep_kickback: { source: require('../../assets/exercise-videos/tricep-kickback-3d.mp4'), credit: ANATOMY_CREDIT, showsMuscles: true },
  arms_dumbbell_overhead_extension: { source: require('../../assets/exercise-videos/overhead-extension-3d.mp4'), credit: ANATOMY_CREDIT, showsMuscles: true },
  shoulders_dumbbell_shrug: { source: require('../../assets/exercise-videos/shrug-3d.mp4'), credit: ANATOMY_CREDIT, showsMuscles: true },
  chest_dumbbell_bench_press: { source: require('../../assets/exercise-videos/bench-press-3d.mp4'), credit: ANATOMY_CREDIT, showsMuscles: true },
};

/** The built-in demo clip for an exercise, or null when there is none. */
export function localDemoVideo(exerciseId: string): LocalDemoVideo | null {
  return LOCAL_VIDEOS[exerciseId] ?? null;
}

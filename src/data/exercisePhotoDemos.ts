/**
 * Start and finish photos for each exercise from the Free Exercise DB
 * (github.com/yuhonas/free-exercise-db, released into the public domain under the Unlicense).
 * Shown as a looping two-step demo when there is no ExerciseDB video, or when the person is
 * signed out or the video cannot load. Pinned to one commit so the images never change under us.
 */
const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises';

const PHOTO_DEMOS: Record<string, string> = {
  arms_barbell_curl: 'Chin-Up',
  arms_dumbbell_hammer_curl: 'Cross_Body_Hammer_Curl',
  arms_skullcrushers: 'Lying_Dumbbell_Tricep_Extension',
  arms_cable_tricep_pushdown: 'Dips_-_Triceps_Version',
  arms_overhead_tricep_extension: 'Push-Ups_-_Close_Triceps_Position',
  arms_chair_dip: 'Bench_Dips',
  arms_cable_hammer_curl: 'Cable_Hammer_Curls_-_Rope_Attachment',
  arms_dumbbell_biceps_curl: 'Dumbbell_Bicep_Curl',
  arms_dumbbell_concentration_curl: 'Concentration_Curls',
  arms_dumbbell_zottman_curl: 'Zottman_Curl',
  arms_dumbbell_reverse_curl: 'Standing_Dumbbell_Reverse_Curl',
  arms_dumbbell_wrist_curl: 'Seated_Dumbbell_Palms-Up_Wrist_Curl',
  arms_dumbbell_tricep_kickback: 'Tricep_Dumbbell_Kickback',
  arms_dumbbell_overhead_extension: 'Standing_Dumbbell_Triceps_Extension',
  arms_close_grip_push_up: 'Push-Ups_-_Close_Triceps_Position',
  shoulders_barbell_overhead_press: 'Dumbbell_Shoulder_Press',
  shoulders_dumbbell_lateral_raise: 'Side_Lateral_Raise',
  shoulders_face_pulls: 'Reverse_Flyes',
  shoulders_arnold_press: 'Arnold_Dumbbell_Press',
  shoulders_front_raise: 'Front_Dumbbell_Raise',
  shoulders_dumbbell_upright_row: 'Standing_Dumbbell_Upright_Row',
  shoulders_dumbbell_shrug: 'Dumbbell_Shrug',
  chest_barbell_bench_press: 'Barbell_Bench_Press_-_Medium_Grip',
  chest_incline_dumbbell_press: 'Incline_Dumbbell_Press',
  chest_cable_crossover_fly: 'Dips_-_Chest_Version',
  chest_push_up: 'Pushups',
  chest_incline_push_up: 'Incline_Push-Up',
  chest_decline_push_up: 'Decline_Push-Up',
  chest_wide_push_up: 'Push-Up_Wide',
  chest_dumbbell_floor_press: 'Dumbbell_Floor_Press',
  chest_dumbbell_floor_fly: 'Dumbbell_Flyes',
  chest_dumbbell_squeeze_press: 'Dumbbell_Bench_Press_with_Neutral_Grip',
  chest_dumbbell_bench_press: 'Dumbbell_Bench_Press',
  chest_dumbbell_fly: 'Dumbbell_Flyes',
  back_barbell_deadlift: 'Stiff-Legged_Dumbbell_Deadlift',
  back_lat_pulldown: 'Pullups',
  back_bent_over_row: 'One-Arm_Dumbbell_Row',
  back_chair_inverted_row: 'Inverted_Row',
  back_hyperextension: 'Hyperextensions_Back_Extensions',
  back_chin_up: 'Chin-Up',
  back_dumbbell_two_arm_row: 'Bent_Over_Two-Dumbbell_Row',
  back_dumbbell_pullover: 'Straight-Arm_Dumbbell_Pullover',
  legs_barbell_squat: 'Goblet_Squat',
  legs_romanian_deadlift: 'Stiff-Legged_Dumbbell_Deadlift',
  legs_bodyweight_squat: 'Bodyweight_Squat',
  legs_reverse_lunge: 'Dumbbell_Rear_Lunge',
  legs_step_up: 'Dumbbell_Step_Ups',
  legs_walking_lunge: 'Bodyweight_Walking_Lunge',
  legs_glute_bridge: 'Butt_Lift_Bridge',
  legs_dumbbell_sumo_squat: 'Plie_Dumbbell_Squat',
  legs_standing_calf_raise: 'Standing_Dumbbell_Calf_Raise',
  abs_hanging_leg_raise: 'Hanging_Leg_Raise',
  abs_plank_hold: 'Plank',
  abs_cable_woodchopper: 'Russian_Twist',
  abs_dumbbell_side_bend: 'Dumbbell_Side_Bend',
  abs_straight_arm_crunch: 'Crunches',
  abs_lying_leg_raise: 'Flat_Bench_Lying_Leg_Raise',
  abs_bicycle_crunch: 'Air_Bike',
  abs_flutter_kicks: 'Flutter_Kicks',
  abs_dead_bug: 'Dead_Bug',
  abs_side_plank: 'Side_Bridge',
  abs_mountain_climber: 'Mountain_Climbers',
  legs_leg_extension: 'Split_Squats',
  legs_barbell_calf_raise: 'Standing_Barbell_Calf_Raise',
  legs_lever_seated_calf_raise: 'Seated_Calf_Raise',
};

/** The two demo frames (start, finish) for an exercise, or null when there are none. */
export function photoDemoFrames(exerciseId: string): [string, string] | null {
  const folder = PHOTO_DEMOS[exerciseId];
  return folder ? [`${BASE}/${folder}/0.jpg`, `${BASE}/${folder}/1.jpg`] : null;
}

import { MuscleGroup } from '../types/fitness';

export const ALL_MUSCLE_PARTS_BREAKDOWN: Record<
  MuscleGroup,
  Array<{
    id: string;
    name: string;
    target: string;
    color: string;
    primaryExerciseId: string;
    exercises: string[];
  }>
> = {
  arms: [
    {
      id: 'biceps_long_head',
      name: 'Biceps (Long Head / Outer Peak)',
      target: 'Builds vertical bicep peak height & arm curvature',
      color: '#E07A7A',
      primaryExerciseId: 'arms_barbell_curl',
      exercises: ['Barbell Bicep Curl', 'Incline Dumbbell Curl'],
    },
    {
      id: 'biceps_short_head',
      name: 'Biceps (Short Head / Inner Width)',
      target: 'Adds inner thickness and front double bicep density',
      color: '#D98AB0',
      primaryExerciseId: 'arms_incline_dumbbell_curl',
      exercises: ['Incline Dumbbell Curl', 'Barbell Bicep Curl'],
    },
    {
      id: 'brachialis',
      name: 'Brachialis (Under-Arm Muscle)',
      target: 'Pushes bicep higher from underneath and widens upper arm',
      color: '#7AA2F7',
      primaryExerciseId: 'arms_dumbbell_hammer_curl',
      exercises: ['Dumbbell Hammer Curl'],
    },
    {
      id: 'triceps_lateral_head',
      name: 'Triceps (Lateral Head / Outer Horseshoe)',
      target: 'Creates the signature 3D arm horseshoe sweep',
      color: '#5AA9D6',
      primaryExerciseId: 'arms_cable_tricep_pushdown',
      exercises: ['Cable Rope Tricep Pushdown'],
    },
    {
      id: 'triceps_long_head',
      name: 'Triceps (Long Head / Inner Mass)',
      target: 'Largest portion of upper arm (60% total arm volume)',
      color: '#5BC08F',
      primaryExerciseId: 'arms_overhead_tricep_extension',
      exercises: ['Overhead Dumbbell Triceps Extension', 'Barbell Skullcrushers'],
    },
    {
      id: 'forearms',
      name: 'Forearms & Grip (Brachioradialis & Flexors)',
      target: 'Wrist stability, grip power & lower arm vascularity',
      color: '#9C8CE0',
      primaryExerciseId: 'arms_dumbbell_hammer_curl',
      exercises: ['Dumbbell Hammer Curl'],
    },
  ],
  chest: [
    {
      id: 'chest_upper',
      name: 'Upper Chest (Clavicular Head)',
      target: 'Shelf fullness under collarbones & upper torso armor',
      color: '#7AA2F7',
      primaryExerciseId: 'chest_incline_dumbbell_press',
      exercises: ['Incline Dumbbell Press'],
    },
    {
      id: 'chest_mid',
      name: 'Mid Chest (Sternal Head)',
      target: 'Massive overall chest thickness & pushing power',
      color: '#E07A7A',
      primaryExerciseId: 'chest_push_up',
      exercises: ['Standard Push-Up', 'Flat Barbell Bench Press'],
    },
    {
      id: 'chest_lower',
      name: 'Lower Chest (Abdominal Head)',
      target: 'Crisp underline separation from abdominal wall',
      color: '#5BC08F',
      primaryExerciseId: 'chest_barbell_bench_press',
      exercises: ['Barbell Bench Press', 'Parallel Bar Dips'],
    },
    {
      id: 'chest_inner',
      name: 'Inner Squeeze & Serratus Anterior',
      target: 'Deep pectoral cleavage line & ribcage box cuts',
      color: '#5AA9D6',
      primaryExerciseId: 'chest_cable_crossover',
      exercises: ['Standing Cable Crossover'],
    },
  ],
  back: [
    {
      id: 'back_lats',
      name: 'Latissimus Dorsi (Lats / V-Taper)',
      target: 'Creates wide wings, narrow waist illusion & pulling strength',
      color: '#5BC08F',
      primaryExerciseId: 'back_lat_pulldown',
      exercises: ['Lat Pulldown', 'Wide Grip Pull-Ups'],
    },
    {
      id: 'back_mid',
      name: 'Rhomboids & Mid-Back Thickness',
      target: 'Dense 3D back ridges and scapular retraction',
      color: '#5AA9D6',
      primaryExerciseId: 'back_bent_over_row',
      exercises: ['Barbell Bent-Over Row'],
    },
    {
      id: 'back_traps',
      name: 'Upper & Mid Trapezius',
      target: 'Neck armor, powerful frame & heavy lockouts',
      color: '#7AA2F7',
      primaryExerciseId: 'back_lat_pulldown',
      exercises: ['Lat Pulldown', 'Barbell Shrugs'],
    },
    {
      id: 'back_erectors',
      name: 'Spinal Erectors (Lower Back Core)',
      target: 'Posterior chain pillar, lumbar stability & deadlift power',
      color: '#E07A7A',
      primaryExerciseId: 'back_barbell_deadlift',
      exercises: ['Barbell Deadlift'],
    },
  ],
  shoulders: [
    {
      id: 'delts_front',
      name: 'Anterior Deltoid (Front Head)',
      target: 'Overhead pressing power and chest-to-shoulder tie-in',
      color: '#D98AB0',
      primaryExerciseId: 'shoulders_barbell_overhead_press',
      exercises: ['Barbell Overhead Press'],
    },
    {
      id: 'delts_lateral',
      name: 'Lateral Deltoid (Side Boulder Caps)',
      target: 'Maximum shoulder width and broad aesthetic silhouette',
      color: '#5AA9D6',
      primaryExerciseId: 'shoulders_dumbbell_lateral_raise',
      exercises: ['Dumbbell Lateral Raise'],
    },
    {
      id: 'delts_rear',
      name: 'Posterior Deltoid (Rear 3D Cap)',
      target: 'Balances rotator cuff, prevents rounding & creates 3D depth',
      color: '#5BC08F',
      primaryExerciseId: 'shoulders_dumbbell_lateral_raise',
      exercises: ['Dumbbell Lateral Raise', 'Rear Delt Flyes'],
    },
  ],
  legs: [
    {
      id: 'legs_quads',
      name: 'Quadriceps (Teardrop & Outer Sweep)',
      target: 'Vastus medialis teardrop & front thigh mass',
      color: '#9C8CE0',
      primaryExerciseId: 'legs_barbell_squat',
      exercises: ['Barbell Back Squat', 'Leg Press'],
    },
    {
      id: 'legs_hamstrings',
      name: 'Hamstrings (Posterior Chain)',
      target: 'Knee flexion, hip hinge strength & athletic speed',
      color: '#E07A7A',
      primaryExerciseId: 'legs_romanian_deadlift',
      exercises: ['Romanian Deadlift'],
    },
    {
      id: 'legs_glutes',
      name: 'Gluteus Maximus & Medius',
      target: 'Pelvic power, sprint propulsion & posture foundation',
      color: '#7AA2F7',
      primaryExerciseId: 'legs_barbell_squat',
      exercises: ['Barbell Back Squat'],
    },
    {
      id: 'legs_calves',
      name: 'Calves (Gastrocnemius & Soleus)',
      target: 'Diamond calf definition & ankle spring resilience',
      color: '#5AA9D6',
      primaryExerciseId: 'legs_leg_press',
      exercises: ['Leg Press Calf Extension'],
    },
  ],
  abs: [
    {
      id: 'abs_upper',
      name: 'Upper Rectus Abdominis',
      target: 'Defines top 4 abdominal bricks and torso flexion',
      color: '#5AA9D6',
      primaryExerciseId: 'abs_straight_arm_crunch',
      exercises: ['Straight Arm Crunch'],
    },
    {
      id: 'abs_lower',
      name: 'Lower Rectus Abdominis (V-Cut Base)',
      target: 'Pelvic tilt control and lower ab separation',
      color: '#5BC08F',
      primaryExerciseId: 'abs_hanging_leg_raise',
      exercises: ['Hanging Leg Raise'],
    },
    {
      id: 'abs_core',
      name: 'Deep Core & Transverse Abdominis',
      target: 'Internal corset, flat stomach vacuum & spine bracing',
      color: '#7AA2F7',
      primaryExerciseId: 'abs_plank',
      exercises: ['Core Plank Hold'],
    },
  ],
  fullbody: [
    {
      id: 'full_posterior',
      name: 'Posterior Chain Kinetic Loop',
      target: 'Integrated power: traps, lats, glutes, hamstrings',
      color: '#E07A7A',
      primaryExerciseId: 'back_barbell_deadlift',
      exercises: ['Barbell Deadlift'],
    },
    {
      id: 'full_squat',
      name: 'Squat Compound Synergy',
      target: 'Total lower body + core axial loading',
      color: '#9C8CE0',
      primaryExerciseId: 'legs_barbell_squat',
      exercises: ['Barbell Back Squat'],
    },
    {
      id: 'full_press',
      name: 'Push / Press Kinetic Chain',
      target: 'Chest, anterior deltoids & tricep extension sync',
      color: '#5AA9D6',
      primaryExerciseId: 'chest_barbell_bench_press',
      exercises: ['Barbell Bench Press'],
    },
  ],
};

export const ARMS_PARTS_BREAKDOWN = ALL_MUSCLE_PARTS_BREAKDOWN.arms;

export const MUSCLE_GROUPS_META: {
  id: MuscleGroup;
  title: string;
  subtitle: string;
  color: string;
  iconName: string;
  keyMuscles: string[];
}[] = [
  {
    id: 'arms',
    title: 'Arms & Forearms',
    subtitle: 'Biceps, Triceps, Brachialis & Grip',
    color: '#E07A7A',
    iconName: 'arm-flex',
    keyMuscles: ['Biceps Brachii', 'Triceps Brachii', 'Brachioradialis', 'Forearm Flexors'],
  },
  {
    id: 'shoulders',
    title: 'Shoulders & Delts',
    subtitle: 'Front, Lateral & Rear Deltoids',
    color: '#D98AB0',
    iconName: 'chevron-triple-up',
    keyMuscles: ['Anterior Deltoid', 'Lateral Deltoid', 'Posterior Deltoid', 'Rotator Cuff'],
  },
  {
    id: 'chest',
    title: 'Chest & Pectorals',
    subtitle: 'Upper, Mid & Lower Pectoralis',
    color: '#7AA2F7',
    iconName: 'shield',
    keyMuscles: ['Pectoralis Major', 'Clavicular Head', 'Sternal Head', 'Serratus Anterior'],
  },
  {
    id: 'back',
    title: 'Back & Lats',
    subtitle: 'Lats, Rhomboids, Traps & Lower Back',
    color: '#5BC08F',
    iconName: 'human-handsdown',
    keyMuscles: ['Latissimus Dorsi', 'Trapezius', 'Rhomboids', 'Erector Spinae'],
  },
  {
    id: 'abs',
    title: 'Core & Abs',
    subtitle: 'Six-Pack, Obliques & Deep Core',
    color: '#5AA9D6',
    iconName: 'lightning-bolt',
    keyMuscles: ['Rectus Abdominis', 'External Obliques', 'Transverse Abdominis'],
  },
  {
    id: 'legs',
    title: 'Legs & Glutes',
    subtitle: 'Quads, Hamstrings, Glutes & Calves',
    color: '#9C8CE0',
    iconName: 'run',
    keyMuscles: ['Quadriceps Femoris', 'Hamstrings', 'Gluteus Maximus', 'Gastrocnemius & Soleus'],
  },
  {
    id: 'fullbody',
    title: 'Full Body',
    subtitle: 'Conditioning & total-body power',
    color: '#5AA9D6',
    iconName: 'run',
    keyMuscles: ['Quadriceps', 'Glutes', 'Chest', 'Shoulders', 'Core'],
  },
];

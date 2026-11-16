import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Body, { ExtendedBodyPart, Slug } from 'react-native-body-highlighter';
import { Exercise, MuscleGroup } from '../types/fitness';
import { useAppTheme } from '../theme/appTheme';
import { useFitnessApp } from '../navigation/FitnessAppContext';

/** Strong red for the muscles an exercise mainly trains, soft red for the ones that assist. */
export const PRIMARY_MUSCLE_RED = '#E5484D';
export const SECONDARY_MUSCLE_RED = '#F4A0A2';

// Order matters: "Lateral Deltoid" must match deltoids before anything looks for "lat".
const NAME_TO_SLUGS: Array<[RegExp, Slug[]]> = [
  [/pector|chest/i, ['chest']],
  [/delt|shoulder|supraspinatus/i, ['deltoids']],
  [/tricep/i, ['triceps']],
  [/bicep|brachialis\b/i, ['biceps']],
  [/brachioradialis|forearm|grip/i, ['forearm']],
  [/latissimus|rhomboid|middle back/i, ['upper-back']],
  [/trapez|traps/i, ['trapezius']],
  [/lower back|spinal erector/i, ['lower-back']],
  [/oblique/i, ['obliques']],
  [/abdominis|abs\b|core/i, ['abs']],
  [/glute/i, ['gluteal']],
  [/hamstring/i, ['hamstring']],
  [/quadricep/i, ['quadriceps']],
  [/adductor/i, ['adductors']],
  [/gastrocnemius|soleus|calf|calves/i, ['calves']],
];

const GROUP_FALLBACK: Record<MuscleGroup, Slug[]> = {
  chest: ['chest'],
  back: ['upper-back', 'lower-back'],
  shoulders: ['deltoids'],
  arms: ['biceps', 'triceps'],
  abs: ['abs', 'obliques'],
  legs: ['quadriceps', 'hamstring', 'gluteal'],
  fullbody: ['chest', 'upper-back', 'quadriceps'],
};

const BACK_ONLY: Slug[] = ['upper-back', 'lower-back', 'trapezius', 'triceps', 'gluteal', 'hamstring', 'calves'];

export function slugsForMuscles(names: string[]): Slug[] {
  const out = new Set<Slug>();
  names.forEach(name => {
    const hit = NAME_TO_SLUGS.find(([re]) => re.test(name));
    hit?.[1].forEach(s => out.add(s));
  });
  return [...out];
}

/** Primary and secondary body parts for one exercise; a part counts once, as its strongest role. */
export function muscleTargetsFor(exercise: Pick<Exercise, 'primaryMuscles' | 'secondaryMuscles' | 'muscleGroup'>) {
  let primary = slugsForMuscles(exercise.primaryMuscles);
  if (!primary.length) primary = GROUP_FALLBACK[exercise.muscleGroup] || [];
  const secondary = slugsForMuscles(exercise.secondaryMuscles).filter(s => !primary.includes(s));
  return { primary, secondary };
}

const GROUP_TARGETS: Record<MuscleGroup, { primary: Slug[]; secondary: Slug[] }> = {
  chest: { primary: ['chest'], secondary: ['deltoids', 'triceps'] },
  back: { primary: ['upper-back', 'trapezius', 'lower-back'], secondary: ['biceps', 'forearm'] },
  shoulders: { primary: ['deltoids'], secondary: ['trapezius', 'triceps'] },
  arms: { primary: ['biceps', 'triceps', 'forearm'], secondary: [] },
  abs: { primary: ['abs', 'obliques'], secondary: [] },
  legs: { primary: ['quadriceps', 'hamstring', 'gluteal', 'calves'], secondary: ['adductors'] },
  fullbody: { primary: ['chest', 'upper-back', 'quadriceps', 'gluteal'], secondary: ['deltoids', 'hamstring', 'abs'] },
};

/** The muscles a whole group (Chest, Arms…) is about, for the explorer's map view. */
export function muscleTargetsForGroup(group: MuscleGroup) {
  return GROUP_TARGETS[group] || GROUP_TARGETS.fullbody;
}

/** Which side of the body shows more of the main muscles (back for rows and pull-ups, front otherwise). */
export function bestSideFor(primary: Slug[]): 'front' | 'back' {
  const back = primary.filter(s => BACK_ONLY.includes(s)).length;
  return back > primary.length - back ? 'back' : 'front';
}

const SLUG_LABEL: Partial<Record<Slug, string>> = {
  abs: 'Abs',
  adductors: 'Inner thighs',
  biceps: 'Biceps',
  calves: 'Calves',
  chest: 'Chest',
  deltoids: 'Shoulders',
  forearm: 'Forearms',
  gluteal: 'Glutes',
  hamstring: 'Hamstrings',
  'lower-back': 'Lower back',
  obliques: 'Obliques',
  quadriceps: 'Quads',
  tibialis: 'Shins',
  trapezius: 'Traps',
  triceps: 'Triceps',
  'upper-back': 'Upper back',
};

const labelFor = (slug: Slug) => SLUG_LABEL[slug] || String(slug).replace(/-/g, ' ');

/** Body colours that keep untrained muscles quiet on either theme. */
function useBodyColors() {
  const theme = useAppTheme();
  return {
    fill: theme.dark ? '#2F3A52' : '#DCE3EC',
    stroke: theme.dark ? '#4A5878' : '#C3CDDA',
    hair: theme.dark ? '#4A5878' : '#A9B4C3',
    stage: theme.dark ? '#141D30' : '#F3F6FB',
    glow: theme.dark ? 'rgba(229, 72, 77, 0.11)' : 'rgba(229, 72, 77, 0.07)',
    floor: theme.dark ? 'rgba(0,0,0,0.35)' : 'rgba(23,32,51,0.10)',
  };
}

/** Female figure for female profiles; male otherwise. */
function useFigureGender(): 'male' | 'female' {
  const { profile } = useFitnessApp();
  return profile?.gender === 'female' ? 'female' : 'male';
}

const ALL_PARTS: Slug[] = [
  'abs', 'adductors', 'ankles', 'biceps', 'calves', 'chest', 'deltoids', 'feet', 'forearm', 'gluteal',
  'hamstring', 'hands', 'hair', 'head', 'knees', 'lower-back', 'neck', 'obliques', 'quadriceps',
  'tibialis', 'trapezius', 'triceps', 'upper-back',
];

// The library bakes a dark grey into every part, so untrained parts are painted explicitly.
function toData(primary: Slug[], secondary: Slug[], fill: string, hair: string, selected?: Slug | null, outline?: string): ExtendedBodyPart[] {
  return ALL_PARTS.map(slug => {
    const ring = selected === slug ? { stroke: outline || '#ffffff', strokeWidth: 3 } : {};
    if (primary.includes(slug)) return { slug, intensity: 1, styles: ring };
    if (secondary.includes(slug)) return { slug, intensity: 2, styles: ring };
    return { slug, styles: { fill: slug === 'hair' ? hair : fill, ...ring } };
  });
}

/** Small single-view body for list thumbnails. */
export const MuscleBodyThumb = React.memo(function MuscleBodyThumb({
  primary,
  secondary,
  scale = 0.3,
}: {
  primary: Slug[];
  secondary: Slug[];
  scale?: number;
}) {
  const { fill, stroke, hair } = useBodyColors();
  const gender = useFigureGender();
  const data = useMemo(() => toData(primary, secondary, fill, hair), [primary, secondary, fill, hair]);
  return (
    <Body
      data={data}
      side={bestSideFor(primary)}
      gender={gender}
      scale={scale}
      colors={[PRIMARY_MUSCLE_RED, SECONDARY_MUSCLE_RED]}
      defaultFill={fill}
      border={stroke}
    />
  );
});

/**
 * Front and back body on a lit stage with the trained muscles in red. Muscles can be tapped to
 * see their name and role; chips underneath list every main and helping muscle.
 */
export const MuscleBodyMap = React.memo(function MuscleBodyMap({
  primary,
  secondary,
  primaryNames,
  secondaryNames,
  title = 'Muscles worked',
  scale = 0.62,
  bare = false,
}: {
  primary: Slug[];
  secondary: Slug[];
  primaryNames?: string[];
  secondaryNames?: string[];
  title?: string;
  scale?: number;
  bare?: boolean;
}) {
  const theme = useAppTheme();
  const colors = useBodyColors();
  const gender = useFigureGender();
  const [selected, setSelected] = useState<Slug | null>(null);
  const data = useMemo(
    () => toData(primary, secondary, colors.fill, colors.hair, selected, theme.dark ? '#ffffff' : '#172033'),
    [primary, secondary, colors.fill, colors.hair, selected, theme.dark]
  );
  const main = bestSideFor(primary);
  const role = selected ? (primary.includes(selected) ? 'main' : secondary.includes(selected) ? 'helping' : 'none') : null;

  const onPress = (part: ExtendedBodyPart) => {
    const slug = part.slug;
    if (!slug || slug === 'hair' || slug === 'head' || slug === 'neck' || slug === 'hands' || slug === 'feet') return;
    setSelected(prev => (prev === slug ? null : slug));
  };

  const common = {
    data,
    scale,
    gender,
    colors: [PRIMARY_MUSCLE_RED, SECONDARY_MUSCLE_RED] as const,
    defaultFill: colors.fill,
    border: colors.stroke,
    onBodyPartPress: onPress,
  };

  const mainChips = primaryNames?.length ? primaryNames : primary.map(labelFor);
  const helpChips = secondaryNames?.length ? secondaryNames : secondary.map(labelFor);

  return (
    <View
      style={[
        styles.card,
        bare ? styles.bare : { backgroundColor: theme.surface, borderColor: theme.borderSoft },
      ]}
    >
      {title ? (
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          <Text style={[styles.hint, { color: theme.subtle }]}>Tap a muscle</Text>
        </View>
      ) : null}

      <View style={[styles.stage, { backgroundColor: colors.stage }]}>
        <View style={[styles.glow, { backgroundColor: colors.glow, left: main === 'front' ? '8%' : '52%' }]} />
        {(['front', 'back'] as const).map(side => (
          <View key={side} style={styles.bodyCol}>
            <Body {...common} side={side} />
            <View style={[styles.floor, { backgroundColor: colors.floor }]} />
            <View style={[styles.sideTag, side === main ? { backgroundColor: theme.primary } : { backgroundColor: theme.surface, borderColor: theme.borderSoft, borderWidth: 1 }]}>
              <Text style={[styles.sideLabel, { color: side === main ? '#ffffff' : theme.muted }]}>{side === 'front' ? 'FRONT' : 'BACK'}</Text>
            </View>
          </View>
        ))}
      </View>

      {selected ? (
        <View
          style={[
            styles.selected,
            {
              backgroundColor: role === 'main' ? 'rgba(229,72,77,0.12)' : role === 'helping' ? 'rgba(244,160,162,0.18)' : theme.surfaceAlt,
              borderColor: role === 'main' ? PRIMARY_MUSCLE_RED : role === 'helping' ? SECONDARY_MUSCLE_RED : theme.borderSoft,
            },
          ]}
        >
          <Text style={[styles.selectedName, { color: theme.text }]}>{labelFor(selected)}</Text>
          <Text style={[styles.selectedRole, { color: theme.muted }]}>
            {role === 'main' ? 'Main muscle — does most of the work' : role === 'helping' ? 'Helping muscle — assists and stabilises' : 'Not a target here'}
          </Text>
        </View>
      ) : null}

      <View style={styles.legend}>
        {mainChips.length ? (
          <View style={styles.legendBlock}>
            <View style={styles.legendHead}>
              <View style={[styles.swatch, { backgroundColor: PRIMARY_MUSCLE_RED }]} />
              <Text style={[styles.legendLabel, { color: theme.text }]}>Main</Text>
            </View>
            <View style={styles.chips}>
              {mainChips.map(name => (
                <View key={name} style={[styles.chip, { backgroundColor: 'rgba(229,72,77,0.12)', borderColor: 'rgba(229,72,77,0.35)' }]}>
                  <Text style={[styles.chipText, { color: theme.dark ? '#FF9A9D' : '#B4232A' }]}>{name}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        {secondary.length && helpChips.length ? (
          <View style={styles.legendBlock}>
            <View style={styles.legendHead}>
              <View style={[styles.swatch, { backgroundColor: SECONDARY_MUSCLE_RED }]} />
              <Text style={[styles.legendLabel, { color: theme.text }]}>Helping</Text>
            </View>
            <View style={styles.chips}>
              {helpChips.map(name => (
                <View key={name} style={[styles.chip, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                  <Text style={[styles.chipText, { color: theme.muted }]}>{name}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 14, marginTop: 14 },
  bare: { borderWidth: 0, padding: 0, marginTop: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 15, fontWeight: '800' },
  hint: { fontSize: 11.5, fontWeight: '700' },
  stage: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    borderRadius: 18,
    paddingTop: 16,
    paddingBottom: 12,
    overflow: 'hidden',
  },
  glow: { position: 'absolute', top: '16%', width: '38%', aspectRatio: 1, borderRadius: 999 },
  bodyCol: { alignItems: 'center' },
  floor: { width: '62%', height: 10, borderRadius: 999, marginTop: -6, transform: [{ scaleX: 1.2 }] },
  sideTag: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  sideLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  selected: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginTop: 10 },
  selectedName: { fontSize: 14, fontWeight: '800' },
  selectedRole: { fontSize: 12, marginTop: 1 },
  legend: { marginTop: 12, gap: 10 },
  legendBlock: { gap: 6 },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  legendLabel: { fontSize: 12, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 12, fontWeight: '700' },
});

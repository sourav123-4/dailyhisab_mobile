import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Exercise } from '../types/fitness';
import { useAppTheme } from '../theme/appTheme';
import { EXERCISE_VIDEO_LOOKUP } from '../data/exerciseVideoLookup';
import { fetchExerciseMedia } from '../services/aiProxy';
import { photoDemoFrames } from '../data/exercisePhotoDemos';
import { MuscleBodyThumb, muscleTargetsFor } from './MuscleBodyMap';
import { Deferred } from './Deferred';

/**
 * Picture of an exercise: the ExerciseDB still (signed in), else its demo photo, else the bundled thumbnail, else a
 * body map with the worked muscles highlighted. Used wherever an exercise is listed.
 */
export const ExerciseThumb = React.memo(function ExerciseThumb({ exercise, width, height }: { exercise: Exercise; width: number; height: number }) {
  const theme = useAppTheme();
  const targets = useMemo(() => muscleTargetsFor(exercise), [exercise]);
  const [remote, setRemote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const lookup = EXERCISE_VIDEO_LOOKUP[exercise.id];
    setRemote(null);
    setFailed(false);
    if (lookup) {
      fetchExerciseMedia(lookup).then(media => {
        if (!cancelled && media.imageUrl) setRemote(media.imageUrl);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [exercise.id]);

  const uri = !failed ? remote || photoDemoFrames(exercise.id)?.[1] || exercise.thumbnailUrl || null : null;

  return (
    <View style={[styles.box, { width, height, backgroundColor: theme.dark ? theme.surfaceAlt : '#ffffff', borderColor: theme.borderSoft }]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
      ) : (
        // The body map has many shapes: drawn a frame after the card, so lists open quickly.
        <Deferred minHeight={height}>
          <MuscleBodyThumb primary={targets.primary} secondary={targets.secondary} scale={Math.min(width, height) / 400} />
        </Deferred>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  box: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

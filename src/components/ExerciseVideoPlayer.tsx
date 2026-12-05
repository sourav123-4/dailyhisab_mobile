import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Animated, Image, Linking, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Exercise } from '../types/fitness';
import { useAppTheme } from '../theme/appTheme';
import { EXERCISE_VIDEO_LOOKUP } from '../data/exerciseVideoLookup';
import { EXERCISE_YOUTUBE_IDS } from '../data/exerciseVideoSources';
import { EXERCISE_3D_VIDEOS, MUSCLE_ANATOMY_IMAGES } from '../data/exercisesData';
import { fetchExerciseVideoUrl } from '../services/aiProxy';
import { photoDemoFrames } from '../data/exercisePhotoDemos';
import { localDemoVideo } from '../data/exerciseLocalVideos';
import { MuscleBodyThumb, muscleTargetsFor } from './MuscleBodyMap';

const SPEEDS = [0.5, 1] as const;

type Source = 'pending' | 'exercisedb' | 'local' | 'none';

/**
 * Demo for one exercise: the ExerciseDB anatomy video, fetched fresh each time as the plan
 * requires, else a short clip built into the app. Without either (none exists, signed out, or it
 * fails) it loops the start and finish photos; only with nothing does it show a retry button.
 */
export function ExerciseVideoPlayer({ exercise, compact = false }: { exercise: Exercise; compact?: boolean }) {
  const theme = useAppTheme();
  const lookup = EXERCISE_VIDEO_LOOKUP[exercise.id];
  const youtubeId = exercise.youtubeId || EXERCISE_YOUTUBE_IDS[exercise.id];
  const still = EXERCISE_3D_VIDEOS[exercise.id] || MUSCLE_ANATOMY_IMAGES[exercise.muscleGroup];

  const player = useVideoPlayer(null, p => {
    p.loop = true;
    p.muted = true;
  });
  const [source, setSource] = useState<Source>('pending');
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [attempt, setAttempt] = useState(0);
  const targets = useMemo(() => muscleTargetsFor(exercise), [exercise]);
  const photos = useMemo(() => photoDemoFrames(exercise.id), [exercise.id]);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoPlaying, setPhotoPlaying] = useState(true);
  const [photoFrame, setPhotoFrame] = useState(0);
  const [loadedPhoto, setLoadedPhoto] = useState<string | null>(null);
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      // A built-in clip plays at once, offline and without sign-in; otherwise ExerciseDB.
      const local = localDemoVideo(exercise.id);
      const remote = !local && lookup ? await fetchExerciseVideoUrl(lookup) : null;
      if (cancelled) return;
      setReady(false);
      setFailed(false);
      setSource(remote ? 'exercisedb' : local ? 'local' : 'none');
      if (!remote && !local) return;
      await player.replaceAsync(remote ? { uri: remote } : local!.source);
      if (!cancelled) player.play();
    };
    load().catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // lookup is fixed per exercise id; attempt re-runs it from the retry button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise.id, player, attempt]);

  useEffect(() => {
    const playingSub = player.addListener('playingChange', ({ isPlaying }) => setPlaying(isPlaying));
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') setReady(true);
      if (status === 'error') setFailed(true);
    });
    return () => {
      playingSub.remove();
      statusSub.remove();
    };
  }, [player]);

  const retry = () => {
    setSource('pending');
    setPhotoFailed(false);
    setAttempt(n => n + 1);
  };

  const hasVideo = (source === 'exercisedb' || source === 'local') && !failed;
  const showPhotos = !hasVideo && source !== 'pending' && !!photos && !photoFailed;

  // Photo demo: cross-fade between the start and finish photos, slower on "Slow".
  useEffect(() => {
    if (!showPhotos || !photoPlaying) return;
    const timer = setInterval(() => setPhotoFrame(f => 1 - f), speed === 1 ? 1200 : 2200);
    return () => clearInterval(timer);
  }, [showPhotos, photoPlaying, speed]);
  useEffect(() => {
    Animated.timing(fade, { toValue: photoFrame, duration: speed === 1 ? 350 : 700, useNativeDriver: true }).start();
  }, [photoFrame, speed, fade]);

  const playingNow = showPhotos ? photoPlaying : playing;
  const togglePlay = () => {
    if (showPhotos) setPhotoPlaying(p => !p);
    else if (player.playing) player.pause();
    else player.play();
  };
  const changeSpeed = (next: (typeof SPEEDS)[number]) => {
    player.playbackRate = next;
    setSpeed(next);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
      <View style={[styles.stage, compact && styles.stageCompact, hasVideo && styles.stageWide, showPhotos && styles.stagePhoto]}>
        {still && !hasVideo && !showPhotos ? <Image source={still} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        {showPhotos && photos ? (
          <>
            <Image
              source={{ uri: photos[0] }}
              style={StyleSheet.absoluteFill}
              resizeMode="contain"
              onLoad={() => setLoadedPhoto(photos[0])}
              onError={() => setPhotoFailed(true)}
            />
            <Animated.Image
              source={{ uri: photos[1] }}
              style={[StyleSheet.absoluteFill, { opacity: fade }]}
              resizeMode="contain"
              onError={() => setPhotoFailed(true)}
            />
          </>
        ) : null}
        {hasVideo ? (
          <VideoView
            player={player}
            style={[StyleSheet.absoluteFill, !ready && styles.hidden]}
            contentFit="contain"
            nativeControls={false}
            fullscreenOptions={{ enable: false }}
            allowsPictureInPicture={false}
          />
        ) : null}

        {showPhotos ? (
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={togglePlay}
            accessibilityRole="button"
            accessibilityLabel={photoPlaying ? 'Pause demo' : 'Play demo'}
          >
            {loadedPhoto !== photos?.[0] ? (
              <View style={styles.pausedOverlay}>
                <ActivityIndicator color="#ffffff" size="large" />
              </View>
            ) : !photoPlaying ? (
              <View style={styles.pausedOverlay}>
                <View style={styles.bigPlay}>
                  <Text style={styles.bigPlayIcon}>▶</Text>
                </View>
              </View>
            ) : null}
            <View style={[styles.legend, styles.legendBottom]} pointerEvents="none">
              <View style={styles.legendDot} />
              <Text style={styles.legendText}>Photo demo · follow the steps below</Text>
            </View>
          </TouchableOpacity>
        ) : source === 'pending' || hasVideo ? (
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={togglePlay}
            accessibilityRole="button"
            accessibilityLabel={playing ? 'Pause demo' : 'Play demo'}
          >
            {!ready ? (
              <View style={styles.pausedOverlay}>
                <ActivityIndicator color="#ffffff" size="large" />
              </View>
            ) : !playing ? (
              <View style={styles.pausedOverlay}>
                <View style={styles.bigPlay}>
                  <Text style={styles.bigPlayIcon}>▶</Text>
                </View>
              </View>
            ) : null}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.offlineOverlay} onPress={retry} activeOpacity={0.85} accessibilityRole="button">
            <Text style={styles.offlineText}>
              {lookup || photos ? 'Could not load the demo. Check your internet and sign in, then tap Retry.' : 'No demo for this one yet. Follow the steps below.'}
            </Text>
            <View style={[styles.retryBtn, { backgroundColor: theme.primary }]}>
              <Text style={styles.retryText}>Retry</Text>
            </View>
          </TouchableOpacity>
        )}
        {/* Mini body map: the muscles this exercise trains, in red, on every demo */}
        <View style={styles.muscleMap} pointerEvents="none">
          <MuscleBodyThumb primary={targets.primary} secondary={targets.secondary} scale={compact ? 0.2 : 0.24} />
          <Text style={styles.muscleMapText} numberOfLines={2}>
            {exercise.primaryMuscles[0]?.replace(/\s*\(.*\)/, '') || 'Target'}
          </Text>
        </View>
        {hasVideo && (source === 'exercisedb' || (source === 'local' && localDemoVideo(exercise.id)?.showsMuscles)) ? (
          <View style={[styles.legend, styles.legendBottom]} pointerEvents="none">
            <View style={styles.legendDot} />
            <Text style={styles.legendText}>Working muscle</Text>
          </View>
        ) : null}
        {hasVideo && source === 'local' && localDemoVideo(exercise.id)?.credit ? (
          <View style={[styles.legend, styles.creditPos]} pointerEvents="none">
            <Text style={styles.creditText} numberOfLines={1}>{localDemoVideo(exercise.id)?.credit}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.controls}>
        {hasVideo || showPhotos ? (
          <>
            <TouchableOpacity
              onPress={togglePlay}
              style={[styles.controlBtn, { backgroundColor: theme.primary }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.controlBtnText, { color: theme.primaryText }]}>{playingNow ? '❚❚  Pause' : '▶  Play'}</Text>
            </TouchableOpacity>
            <View style={[styles.speedGroup, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
              {SPEEDS.map(s => (
                <TouchableOpacity
                  key={s}
                  onPress={() => changeSpeed(s)}
                  style={[styles.speedBtn, speed === s && { backgroundColor: theme.primarySoft }]}
                  activeOpacity={0.8}
                  accessibilityLabel={`${s}x speed`}
                >
                  <Text style={[styles.speedText, { color: speed === s ? theme.primary : theme.muted }]}>{s === 0.5 ? 'Slow' : '1×'}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}
        <TouchableOpacity
          onPress={() =>
            Linking.openURL(
              youtubeId
                ? `https://www.youtube.com/watch?v=${youtubeId}`
                : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise.name} proper form`)}`
            ).catch(() => undefined)
          }
          style={[styles.youtubeBtn, { borderColor: theme.borderSoft }]}
          activeOpacity={0.8}
        >
          <Text style={[styles.youtubeText, { color: theme.text }]}>▶ Full tutorial</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  stage: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#8a8a8c',
    // Keeps the placeholder photo from spilling under the controls row.
    overflow: 'hidden',
  },
  stageCompact: {
    aspectRatio: 4 / 3,
  },
  hidden: {
    opacity: 0,
  },
  stagePhoto: {
    aspectRatio: 3 / 2,
    backgroundColor: '#ffffff',
  },
  stageWide: {
    aspectRatio: 16 / 9,
    backgroundColor: '#ffffff',
  },
  muscleMap: {
    position: 'absolute',
    top: 8,
    right: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 4,
    maxWidth: 76,
  },
  muscleMapText: {
    color: '#B42318',
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
  },
  legendBottom: {
    top: undefined,
    bottom: 10,
  },
  // bottom-right, clear of the 'Working muscle' label (bottom-left) and the body map (top-right)
  creditPos: {
    top: undefined,
    left: undefined,
    right: 8,
    bottom: 10,
    paddingVertical: 3,
  },
  legend: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#e0301e',
  },
  creditText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '600',
  },
  legendText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  pausedOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigPlay: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigPlayIcon: {
    color: '#ffffff',
    fontSize: 22,
    marginLeft: 3,
  },
  offlineOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    // Wide side padding keeps the message clear of the muscle map in the top-right corner.
    paddingHorizontal: 92,
    gap: 10,
  },
  offlineText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  retryBtn: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 7,
  },
  retryText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  noClipBadge: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  noClipText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
  },
  controlBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  controlBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  speedGroup: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
  },
  speedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  speedText: {
    fontSize: 12,
    fontWeight: '800',
  },
  youtubeBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  youtubeText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});

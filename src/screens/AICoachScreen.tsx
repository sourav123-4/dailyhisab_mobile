import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useAppMode } from '../navigation/AppModeContext';
import { useAppTheme } from '../theme/appTheme';
import { AIChatMessage } from '../types/fitness';
import {
  getActiveGeminiApiKey,
  isGeminiConfigured,
  saveGeminiApiKey,
  clearGeminiApiKey,
} from '../services/geminiAiService';
import { isAiProxyAvailable, transcribeAudioFile } from '../services/aiProxy';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Speech from 'expo-speech';
import { ACTIVE_ENV } from '../config/active-env';
import { clockTime } from '../utils/fastFormat';
import { styles } from './AICoachScreen.styles';

const COACH_STT_PROMPT = 'Fitness coach question: workout, sets, reps, bench press, squat, deadlift, protein, creatine, bulking, cutting, calories, macros, roti, dal, paneer, chicken, rest day';

// Speech reads plain sentences; drop markdown symbols and emoji so they are not spoken.
function toSpeakable(text: string) {
  return text
    .replace(/\*\*|\*|#+|`|_/g, '')
    .replace(/^[ \t]*[-•][ \t]+/gm, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3800);
}

function TypingBubble({ theme }: { theme: any }) {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createBounce = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: -6,
            duration: 280,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 280,
            useNativeDriver: true,
          }),
          Animated.delay(560 - delay),
        ])
      );

    const a1 = createBounce(dot1, 0);
    const a2 = createBounce(dot2, 160);
    const a3 = createBounce(dot3, 320);

    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, []);

  return (
    <View style={styles.typingMessageWrapper}>
      <View style={[styles.aiAvatar, { backgroundColor: theme.primarySoft, borderColor: theme.primary, borderWidth: 1 }]}>
        <Text style={styles.aiAvatarText}>🤖</Text>
      </View>
      <View style={[styles.typingBubbleCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
        <View style={styles.typingDotsRow}>
          <Animated.View style={[styles.typingDot, { backgroundColor: theme.primary, transform: [{ translateY: dot1 }] }]} />
          <Animated.View style={[styles.typingDot, { backgroundColor: theme.primary, transform: [{ translateY: dot2 }] }]} />
          <Animated.View style={[styles.typingDot, { backgroundColor: theme.primary, transform: [{ translateY: dot3 }] }]} />
        </View>
        <Text style={[styles.typingStatusText, { color: theme.muted }]}>TitanAI is analyzing plan...</Text>
      </View>
    </View>
  );
}

// AI replies use light markdown; show it as formatting instead of raw symbols.
function renderInline(text: string, keyPrefix: string) {
  return text.split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_)/g).map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if ((part.startsWith('**') && part.endsWith('**')) || (part.startsWith('__') && part.endsWith('__'))) {
      if (part.length > 4) return <Text key={key} style={{ fontWeight: '800' }}>{part.slice(2, -2)}</Text>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <Text key={key} style={{ fontWeight: '700' }}>{part.slice(1, -1)}</Text>;
    }
    if (((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) && part.length > 2) {
      return <Text key={key} style={{ fontStyle: 'italic' }}>{part.slice(1, -1)}</Text>;
    }
    return part;
  });
}

function renderMarkdown(text: string, color: string) {
  const lines = text.replace(/\r/g, '').split('\n');
  return lines.map((raw, i) => {
    const key = `l${i}`;
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) return <View key={key} style={{ height: 6 }} />;
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    if (heading) {
      return (
        <Text key={key} selectable style={[styles.mdHeading, { color }]}>
          {renderInline(heading[1].replace(/\*\*/g, ''), key)}
        </Text>
      );
    }
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) {
      return <View key={key} style={[styles.mdRule, { backgroundColor: color }]} />;
    }
    const bullet = line.match(/^(\s*)[-*•]\s+(.*)$/);
    const numbered = line.match(/^(\s*)(\d+[.)])\s+(.*)$/);
    if (bullet || numbered) {
      const indent = Math.min(2, Math.floor(((bullet || numbered)![1] || '').length / 2));
      const marker = bullet ? '•' : numbered![2];
      const body = bullet ? bullet[2] : numbered![3];
      return (
        <View key={key} style={[styles.mdListRow, { paddingLeft: indent * 14 }]}>
          <Text selectable style={[styles.msgText, styles.mdMarker, { color }]}>{marker}</Text>
          <Text selectable style={[styles.msgText, styles.mdListText, { color }]}>{renderInline(body, key)}</Text>
        </View>
      );
    }
    return (
      <Text key={key} selectable style={[styles.msgText, { color }]}>
        {renderInline(line, key)}
      </Text>
    );
  });
}

export const AICoachScreen = () => {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const { setAppMode } = useAppMode();
  const { aiChatHistory, sendAICoachQuery, clearAIChat, profile } = useFitnessApp();
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // AI Intelligence Settings Modal State
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [hasConfiguredKey, setHasConfiguredKey] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const flatListRef = useRef<FlatList>(null);

  // Voice: speak a question, the coach answers in text and reads the answer aloud.
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isListening) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, pulse]);

  // Stop talking and recording when leaving the screen.
  useEffect(() => () => {
    Speech.stop();
    try {
      if (recorder.isRecording) recorder.stop();
    } catch { }
  }, [recorder]);

  const stopSpeaking = () => {
    Speech.stop();
    setIsSpeaking(false);
  };

  const speakReply = (reply: string) => {
    const text = toSpeakable(reply);
    if (!text) return;
    Speech.stop();
    setIsSpeaking(true);
    Speech.speak(text, {
      language: 'en-IN',
      rate: 1.0,
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const startListening = async () => {
    if (isTyping || isTranscribing) return;
    if (!isAiProxyAvailable()) {
      Alert.alert('Sign in needed', 'Voice questions need you to be signed in and online. You can still type your question.');
      return;
    }
    try {
      stopSpeaking();
      Keyboard.dismiss();
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Microphone needed', 'Allow microphone access in your phone settings to ask by voice.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsListening(true);
    } catch (e: any) {
      console.warn('Coach mic error:', e);
      Alert.alert('Microphone error', 'Could not start the microphone. Please try again.');
    }
  };

  const cancelListening = async () => {
    setIsListening(false);
    try {
      await recorder.stop();
    } catch { }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
  };

  const finishListening = async () => {
    if (!isListening) return;
    const heldMs = recorderState.durationMillis || 0;
    setIsListening(false);
    setIsTranscribing(true);
    try {
      // Android's recorder fails to stop if it ran for under ~0.7s.
      if (heldMs < 700) await new Promise(r => setTimeout(r, 700 - heldMs));
      await recorder.stop();
      // Release the mic so the answer plays through the speaker at normal volume.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      const uri = recorder.uri;
      if (!uri) throw new Error('No audio was recorded.');
      const text = await transcribeAudioFile(uri, ACTIVE_ENV.GROQ_STT_MODEL || 'whisper-large-v3-turbo', COACH_STT_PROMPT);
      if (!text) throw new Error('No speech detected');
      setIsTranscribing(false);
      await handleSend(text, true);
    } catch (e: any) {
      const msg = String(e?.message || '');
      if (/short|No speech|No audio/i.test(msg) || heldMs < 900) {
        Alert.alert("Didn't catch that", 'Hold on a second longer and speak clearly, then tap stop.');
      } else if (/Network/i.test(msg)) {
        Alert.alert('No connection', 'Could not reach the voice service. Check your internet and try again.');
      } else {
        Alert.alert('Voice', msg || 'Could not understand the recording. Please try again.');
      }
    } finally {
      setIsTranscribing(false);
    }
  };

  useEffect(() => {
    checkActiveKey();

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      setKeyboardVisible(true);
      navigation.setOptions({ tabBarStyle: { display: 'none' } });
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      setKeyboardVisible(false);
      navigation.setOptions({ tabBarStyle: undefined });
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      navigation.setOptions({ tabBarStyle: undefined });
    };
  }, [navigation]);

  useFocusEffect(
    React.useCallback(() => {
      checkActiveKey();
    }, [])
  );

  // A new question scrolls to the bottom; a new answer scrolls to its first line, so long
  // answers are read from the top instead of landing at their last line.
  const lastMessage = aiChatHistory[aiChatHistory.length - 1];
  useEffect(() => {
    if (!lastMessage) return;
    const timer = setTimeout(() => {
      if (lastMessage.sender === 'assistant' && aiChatHistory.length > 1) {
        try {
          flatListRef.current?.scrollToIndex({ index: aiChatHistory.length - 1, viewPosition: 0, viewOffset: 8, animated: true });
        } catch {
          flatListRef.current?.scrollToEnd({ animated: true });
        }
      } else {
        flatListRef.current?.scrollToEnd({ animated: true });
      }
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessage?.id]);

  const checkActiveKey = async () => {
    // Only a personal key is ever shown in the input; the app's key lives server-side.
    const k = await getActiveGeminiApiKey();
    setHasConfiguredKey(await isGeminiConfigured());
    if (k) setGeminiKeyInput(k);
  };

  const handleSaveGeminiKey = async () => {
    if (!geminiKeyInput.trim()) {
      await clearGeminiApiKey();
      setHasConfiguredKey(isAiProxyAvailable());
      setShowKeyModal(false);
      Alert.alert('Key Removed', 'Using TitanAI default sports physiology engine.');
      return;
    }
    await saveGeminiApiKey(geminiKeyInput.trim());
    setHasConfiguredKey(true);
    setShowKeyModal(false);
    Alert.alert('AI Engine Connected', 'TitanAI Engine API key saved. Real-time sports science intelligence is active!');
  };

  const handleSend = async (customText?: string, fromVoice = false) => {
    const messageToSend = customText || inputText;
    if (!messageToSend.trim() || isTyping) return;

    if (!fromVoice) setInputText('');
    setIsTyping(true);

    try {
      const reply = await sendAICoachQuery(messageToSend.trim());
      if (fromVoice && reply.kind !== 'error') speakReply(reply.text);
    } catch (e) {
      console.warn('AI Coach error:', e);
    } finally {
      setIsTyping(false);
    }
  };

  const handleRetry = async () => {
    const lastQuestion = [...aiChatHistory].reverse().find(m => m.sender === 'user');
    if (!lastQuestion || isTyping) return;
    setIsTyping(true);
    try {
      await sendAICoachQuery(lastQuestion.text, { retry: true });
    } finally {
      setIsTyping(false);
    }
  };

  const handleNewChat = () => {
    if (isTyping) return;
    Alert.alert('Start a new chat?', 'This clears the current conversation with the coach.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'New chat', style: 'destructive', onPress: () => { stopSpeaking(); clearAIChat(); } },
    ]);
  };

  const weightLabel = profile.currentWeightKg > 0 ? `${profile.currentWeightKg} kg` : 'my weight';
  const promptSuggestions = [
    "What should I eat for the rest of today?",
    `High-protein Indian meals for ${weightLabel}`,
    "Explain today's workout and how heavy to go",
    'How do I break a bench press plateau?',
    `How much water and creatine should I take?`,
  ];

  const renderMessage = ({ item }: { item: AIChatMessage }) => {
    const isUser = item.sender === 'user';
    return (
      <View style={[styles.msgWrapper, isUser ? styles.userMsgWrapper : styles.aiMsgWrapper]}>
        {!isUser && (
          <View style={[styles.aiAvatar, { backgroundColor: theme.primarySoft, borderColor: theme.primary, borderWidth: 1 }]}>
            <Text style={styles.aiAvatarText}>🤖</Text>
          </View>
        )}
        <View
          style={[
            styles.msgBubble,
            isUser
              ? [styles.userBubble, { backgroundColor: theme.primary }]
              : [
                  styles.aiBubble,
                  item.kind === 'error'
                    ? { backgroundColor: theme.dangerSoft, borderColor: theme.danger }
                    : { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft },
                ],
          ]}
        >
          {isUser ? (
            <Text selectable style={[styles.msgText, { color: '#FFFFFF' }]}>{item.text}</Text>
          ) : (
            renderMarkdown(item.text, item.kind === 'error' ? theme.danger : theme.text)
          )}
          {item.kind === 'error' && item.id === lastMessage?.id ? (
            <TouchableOpacity
              onPress={handleRetry}
              disabled={isTyping}
              activeOpacity={0.8}
              style={[styles.retryBtn, { backgroundColor: theme.primary, opacity: isTyping ? 0.5 : 1 }]}
            >
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          ) : null}
          <Text style={[styles.msgTime, { color: isUser ? 'rgba(255,255,255,0.7)' : theme.muted }]}>
            {clockTime(new Date(item.timestamp))}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Toolbar under the shared TitanFit header */}
      <View style={[styles.header, { borderBottomColor: theme.borderSoft, paddingTop: 10 }]}>
        <View style={styles.headerBottomRow}>
          {isSpeaking ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={stopSpeaking}
              style={[styles.speakingPill, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
            >
              <Text style={[styles.speakingPillText, { color: theme.primary }]}>🔊 Speaking · Tap to stop</Text>
            </TouchableOpacity>
          ) : (
            aiChatHistory.length > 1 ? (
              <TouchableOpacity onPress={handleNewChat} activeOpacity={0.75} style={[styles.newChatBtn, { borderColor: theme.borderSoft, backgroundColor: theme.surfaceAlt }]}>
                <Text style={[styles.newChatText, { color: theme.text }]}>＋ New chat</Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.toolbarCaption, { color: theme.muted }]} numberOfLines={1}>Training, form & diet answers</Text>
            )
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={[
                styles.modelBadge,
                { backgroundColor: hasConfiguredKey ? 'rgba(0, 229, 255, 0.18)' : theme.surfaceAlt, borderColor: '#00E5FF', borderWidth: hasConfiguredKey ? 1 : 0 },
              ]}
              onPress={() => setShowKeyModal(true)}
            >
              <Text style={[styles.modelBadgeText, { color: hasConfiguredKey ? '#00E5FF' : theme.accent, fontWeight: '800' }]}>
                {hasConfiguredKey ? '⚙️ AI settings' : '⚙️ Set up AI'}
              </Text>
            </TouchableOpacity>

            <View style={[styles.aiStatusBadge, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
              <View style={[styles.statusDot, { backgroundColor: hasConfiguredKey ? '#10B981' : '#F59E0B' }]} />
              <Text style={[styles.aiStatusText, { color: theme.text }]}>{hasConfiguredKey ? 'AI online' : 'Offline tips'}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Chat Messages */}
      <FlatList
        ref={flatListRef}
        data={aiChatHistory}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chatListContent}
        onScrollToIndexFailed={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListFooterComponent={
          isTyping ? <TypingBubble theme={theme} /> : null
        }
      />

      {/* Suggested Prompts Pills (compact when typing) */}
      {!isKeyboardVisible && (
        <View style={styles.suggestionsContainer}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            data={promptSuggestions}
            keyExtractor={(_, i) => i.toString()}
            contentContainerStyle={styles.promptsList}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.75}
                style={[styles.promptPill, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
                onPress={() => handleSend(item)}
              >
                <Text style={[styles.promptPillText, { color: theme.text }]}>⚡ {item}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {/* Input Bar */}
      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.borderSoft,
            // Clears the tab bar's raised Start button, which overlaps the bottom of this screen.
            paddingBottom: 38,
            marginBottom: 0,
          },
        ]}
      >
        {isListening || isTranscribing ? (
          <View style={[styles.listenBar, { backgroundColor: theme.surfaceAlt, borderColor: isListening ? '#EF4444' : theme.borderSoft }]}>
            {isListening ? (
              <>
                <Animated.View
                  style={[
                    styles.recDot,
                    { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] },
                  ]}
                />
                <Text style={[styles.listenText, { color: theme.text }]} numberOfLines={1}>
                  Listening… {Math.floor((recorderState.durationMillis || 0) / 1000)}s
                </Text>
                <TouchableOpacity onPress={cancelListening} hitSlop={10}>
                  <Text style={[styles.listenCancel, { color: theme.muted }]}>Cancel</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <ActivityIndicator size="small" color={theme.primary} />
                <Text style={[styles.listenText, { color: theme.text }]}>Understanding your question…</Text>
              </>
            )}
          </View>
        ) : (
          <TextInput
            style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}
            placeholder="Ask TitanAI, or tap 🎤 to speak"
            placeholderTextColor={theme.muted}
            value={inputText}
            onChangeText={setInputText}
            onFocus={() => {
              setKeyboardVisible(true);
              navigation.setOptions({ tabBarStyle: { display: 'none' } });
              setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
              }, 120);
            }}
            multiline
            maxLength={1000}
          />
        )}

        {inputText.trim() && !isListening && !isTranscribing ? (
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.sendBtn, { backgroundColor: !isTyping ? theme.primary : theme.borderSoft }]}
            onPress={() => handleSend()}
            disabled={isTyping}
          >
            <Text style={styles.sendBtnText}>➤</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            activeOpacity={0.8}
            accessibilityLabel={isListening ? 'Stop and ask' : 'Ask by voice'}
            style={[styles.sendBtn, { backgroundColor: isListening ? '#EF4444' : isTyping || isTranscribing ? theme.borderSoft : theme.primary }]}
            onPress={isListening ? finishListening : startListening}
            disabled={isTyping || isTranscribing}
          >
            <Text style={styles.micBtnText}>{isListening ? '■' : '🎤'}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* AI Intelligence Engine Key Modal */}
      <Modal visible={showKeyModal} transparent animationType="fade" onRequestClose={() => setShowKeyModal(false)} statusBarTranslucent navigationBarTranslucent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>✨ TitanAI Intelligence Settings</Text>
              <TouchableOpacity onPress={() => setShowKeyModal(false)}>
                <Text style={[styles.modalCloseText, { color: theme.muted }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalDesc, { color: theme.muted }]}>
              Enter your AI Intelligence API key below. TitanAI uses sports science reasoning for routine optimization, nutrition tracking, and kinematic analysis.
            </Text>

            <TextInput
              style={[
                styles.keyTextInput,
                { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft },
              ]}
              placeholder="Enter API key... (or leave empty for default)"
              placeholderTextColor={theme.muted}
              value={geminiKeyInput}
              onChangeText={setGeminiKeyInput}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
            />

            <View style={styles.modalButtonsRow}>
              <TouchableOpacity
                style={[styles.modalBtnSecondary, { borderColor: theme.borderSoft }]}
                onPress={() => {
                  setGeminiKeyInput('');
                }}
              >
                <Text style={[styles.modalBtnSecondaryText, { color: theme.muted }]}>Clear</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtnPrimary, { backgroundColor: theme.primary }]}
                onPress={handleSaveGeminiKey}
              >
                <Text style={styles.modalBtnPrimaryText}>Save Key</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

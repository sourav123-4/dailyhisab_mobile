import { deleteSecret, getSecret, setSecret } from './secureStorage';
import { AIChatMessage, UserProfile } from '../types/fitness';
import { GEMINI_FAST_MODELS, GEMINI_SMART_MODELS } from '../config/aiModels';
import { localDateISO } from '../utils/date';
import { waterOn } from '../utils/water';
import { geminiGenerateContent, groqChatViaProxy, isAiProxyAvailable } from './aiProxy';

const GEMINI_KEY_STORAGE = '@titan_gemini_api_key';

export interface FoodNutritionAnalysis {
  foodNames: string[];
  estimatedCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  confidenceNotes: string;
}

/**
 * A Gemini key the user saved on this device. The app's own key never ships in the
 * client; without a personal key, requests go through the server-side AI proxy.
 */
export async function getActiveGeminiApiKey(): Promise<string> {
  try {
    const customKey = await getSecret(GEMINI_KEY_STORAGE);
    if (customKey && customKey.trim().length > 5) {
      return customKey.trim();
    }
  } catch (e) {
    console.warn('Error reading stored Gemini key:', e);
  }

  return '';
}

/** True when Gemini can be reached with a personal key or through the signed-in proxy. */
export async function isGeminiConfigured(): Promise<boolean> {
  return Boolean(await getActiveGeminiApiKey()) || isAiProxyAvailable();
}

/**
 * Save user custom Gemini API key into local device storage
 */
export async function saveGeminiApiKey(key: string): Promise<void> {
  if (!(await setSecret(GEMINI_KEY_STORAGE, key.trim()))) throw new Error('Could not save the key securely on this device.');
}

/**
 * Remove stored Gemini API key
 */
export async function clearGeminiApiKey(): Promise<void> {
  await deleteSecret(GEMINI_KEY_STORAGE);
}

/** What the coach knows about today, so answers can use the person's real numbers. */
export interface CoachContext {
  todayPlan?: { title: string; isRestDay: boolean; exercises: string[] };
  nutritionToday?: { calories: number; protein: number; carbs: number; fats: number; meals: string[] };
  recentWorkouts?: { date: string; title: string; durationMinutes: number; totalVolumeKg: number }[];
  weightTrend?: { date: string; weightKg: number }[];
}

export type CoachReply = {
  text: string;
  /** 'ai' = a real AI answer; 'offline' = built-in tips (no AI available); 'error' = the AI could not be reached. */
  kind: 'ai' | 'offline' | 'error';
};

const GOAL_LABEL: Record<string, string> = {
  weight_gain: 'gain weight and muscle',
  muscle_gain: 'build muscle while staying lean',
  weight_loss: 'lose fat',
  maintenance: 'stay fit and strong',
};

const known = (value: number | undefined, unit: string) => (value && value > 0 ? `${value} ${unit}` : 'not set');

function buildCoachInstructions(profile: UserProfile, context: CoachContext = {}): string {
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const lines = [
    'You are TitanAI, the coach inside the TitanFit app: an expert strength & conditioning coach and sports nutritionist.',
    'Never mention Google, Gemini, OpenAI or any underlying model; you are TitanAI.',
    '',
    'HOW TO ANSWER',
    '- Answer the exact question first, in the first sentence. Then give only the detail that helps.',
    '- Be specific: give numbers (sets, reps, rest, kg, grams, kcal, ml, minutes) instead of vague advice.',
    '- Use the athlete data below whenever it is relevant, and do the arithmetic for them (e.g. protein per meal, calories left today).',
    '- Match length to the question: a short question gets a short answer (2-6 lines); a plan or "explain" request can be longer, but stay under about 350 words unless asked for more.',
    '- Format for a phone chat bubble: short paragraphs, "- " bullets, **bold** for key numbers. Use "### " for a heading only in long answers. Never use tables or code blocks.',
    '- Prefer Indian foods and portions (roti, rice, dal, paneer, curd, eggs, chicken, soya) unless the athlete asks otherwise.',
    '- If something important is missing (e.g. their weight is not set), say what you assumed in one short line.',
    '- If the question is not about fitness, training, nutrition, sleep, recovery or health habits, briefly say you are a fitness coach and steer back.',
    '- For pain, injury, illness or medical conditions: give safe general guidance and advise seeing a doctor or physiotherapist. Never diagnose.',
    '- Reply in the language the athlete writes in (English, Hindi, Bengali or Hinglish).',
    '',
    `TODAY: ${today}`,
    '',
    'ATHLETE',
    `- Name: ${profile.name || 'not set'}; gender: ${profile.gender || 'not set'}; age: ${known(profile.age, 'years')}`,
    `- Goal: ${GOAL_LABEL[profile.fitnessGoal] || profile.fitnessGoal || 'not set'}; experience: ${profile.experience || 'not set'}; activity: ${String(profile.activityLevel || 'not set').replace(/_/g, ' ')}`,
    `- Weight now: ${known(profile.currentWeightKg, 'kg')}; target: ${known(profile.targetWeightKg, 'kg')}; height: ${known(profile.heightCm, 'cm')}`,
    `- Daily targets: ${known(profile.targetCalories, 'kcal')}, protein ${known(profile.targetProteinGrams, 'g')}, carbs ${known(profile.targetCarbsGrams, 'g')}, fats ${known(profile.targetFatsGrams, 'g')}, water ${known(profile.dailyWaterTargetMl, 'ml')}`,
    `- Water logged today: ${waterOn(profile, localDateISO())} ml; streak: ${profile.streakDays || 0} days`,
  ];

  if (context.todayPlan) {
    lines.push(
      `- Today's plan: ${context.todayPlan.isRestDay ? 'rest day' : context.todayPlan.title}` +
        (context.todayPlan.exercises.length ? ` (${context.todayPlan.exercises.join('; ')})` : '')
    );
  }
  if (context.nutritionToday) {
    const n = context.nutritionToday;
    lines.push(
      `- Eaten today: ${n.calories} kcal, protein ${n.protein} g, carbs ${n.carbs} g, fats ${n.fats} g` +
        (n.meals.length ? ` (meals: ${n.meals.join('; ')})` : ' (nothing logged yet)')
    );
  }
  if (context.recentWorkouts?.length) {
    lines.push(
      `- Recent workouts: ${context.recentWorkouts
        .map(w => `${w.date} ${w.title} (${w.durationMinutes} min, ${Math.round(w.totalVolumeKg)} kg volume)`)
        .join('; ')}`
    );
  }
  if (context.weightTrend?.length) {
    lines.push(`- Weight log: ${context.weightTrend.map(w => `${w.date} ${w.weightKg} kg`).join('; ')}`);
  }
  return lines.join('\n');
}

/**
 * Turns the saved chat into model turns: only real questions and real AI answers (not the
 * welcome text, offline tips or error notices), starting with a question and alternating roles.
 */
function buildConversation(history: AIChatMessage[], prompt: string) {
  const turns: { role: 'user' | 'model'; text: string }[] = [];
  history
    .filter(m => m.id !== 'msg_welcome' && m.kind !== 'offline' && m.kind !== 'error' && m.text.trim())
    .slice(-12)
    .forEach(m => {
      const role = m.sender === 'user' ? 'user' : 'model';
      const last = turns[turns.length - 1];
      if (last && last.role === role) last.text += `\n\n${m.text}`;
      else turns.push({ role, text: m.text });
    });
  while (turns.length && turns[0].role !== 'user') turns.shift();
  const last = turns[turns.length - 1];
  if (last && last.role === 'user') last.text += `\n\n${prompt}`;
  else turns.push({ role: 'user', text: prompt });
  return turns;
}

const CUT_SHORT_NOTE = '\n\n_(Answer was long and got cut short. Send "continue" for the rest.)_';

async function askGemini(model: string, system: string, turns: { role: 'user' | 'model'; text: string }[], apiKey: string) {
  const send = (withThinking: boolean) =>
    geminiGenerateContent(model, {
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map(t => ({ role: t.role, parts: [{ text: t.text }] })),
      generationConfig: {
        temperature: 0.5,
        // Thinking tokens count against this limit, so leave plenty of room for the visible answer.
        maxOutputTokens: 4096,
        ...(withThinking ? { thinkingConfig: { thinkingBudget: 1024 } } : {}),
      },
    }, apiKey);
  let response = await send(true);
  if (!response.ok && response.status === 400) response = await send(false);
  if (!response.ok) return { ok: false as const, status: response.status };
  const candidate = response.data?.candidates?.[0];
  const text = (candidate?.content?.parts || [])
    .filter((part: any) => typeof part?.text === 'string' && !part.thought)
    .map((part: any) => part.text)
    .join('')
    .trim();
  if (!text) return { ok: false as const, status: candidate?.finishReason === 'SAFETY' ? 451 : 502 };
  return { ok: true as const, text: candidate?.finishReason === 'MAX_TOKENS' ? text + CUT_SHORT_NOTE : text };
}

async function askGroq(system: string, turns: { role: 'user' | 'model'; text: string }[]) {
  const response = await groqChatViaProxy({
    model: 'openai/gpt-oss-20b',
    temperature: 0.5,
    max_tokens: 1024,
    reasoning_effort: 'low',
    messages: [
      { role: 'system', content: system },
      ...turns.map(t => ({ role: t.role === 'model' ? 'assistant' : 'user', content: t.text })),
    ],
  });
  const choice = response.ok ? response.data?.choices?.[0] : null;
  const text = String(choice?.message?.content || '').trim();
  if (!text) return null;
  return choice?.finish_reason === 'length' ? text + CUT_SHORT_NOTE : text;
}

/**
 * TitanAI coach answer. Uses the person's own key, or the signed-in AI proxy; without either it
 * returns built-in tips marked 'offline'. When the AI is configured but unreachable it returns an
 * 'error' reply that says so, instead of passing off a canned tip as an answer.
 */
export async function generateFitnessAdviceWithGemini(
  prompt: string,
  profile: UserProfile,
  chatHistory: AIChatMessage[] = [],
  context: CoachContext = {}
): Promise<CoachReply> {
  const apiKey = await getActiveGeminiApiKey();
  const proxy = isAiProxyAvailable();
  if (!apiKey && !proxy) {
    return {
      kind: 'offline',
      text: `${generateSmartOfflineCoaching(prompt, profile)}\n\n_Offline tip. Sign in (or add your AI key in AI settings) for answers to your exact question._`,
    };
  }

  const system = buildCoachInstructions(profile, context);
  const turns = buildConversation(chatHistory, prompt);
  const models = GEMINI_SMART_MODELS;

  let lastStatus = 0;
  for (const model of models) {
    try {
      const result = await askGemini(model, system, turns, apiKey);
      if (result.ok) return { kind: 'ai', text: result.text };
      lastStatus = result.status;
      // A personal key that is invalid will fail on every model.
      if (apiKey && (result.status === 400 || result.status === 401 || result.status === 403) && model === models[models.length - 1]) break;
      if (result.status === 0) break; // proxy unavailable (signed out mid-request)
    } catch (error) {
      console.warn(`TitanAI ${model} failed:`, error);
      lastStatus = 503;
    }
  }

  // Second engine through the same signed-in proxy, used when Gemini is rate-limited or down.
  if (proxy) {
    try {
      const text = await askGroq(system, turns);
      if (text) return { kind: 'ai', text };
    } catch (error) {
      console.warn('TitanAI backup engine failed:', error);
    }
  }

  let reason = "I couldn't reach the AI right now. Check your internet connection and tap Try again.";
  if (lastStatus === 429) reason = 'The AI is busy right now (too many requests). Wait a minute and tap Try again.';
  else if (apiKey && (lastStatus === 400 || lastStatus === 401 || lastStatus === 403)) reason = 'Your AI key was rejected. Open AI settings and check or remove the key.';
  else if (lastStatus === 451) reason = "I can't answer that one. Try asking it a different way.";
  return { kind: 'error', text: reason };
}

/**
 * Intelligent scientific fallback responses when offline or waiting for API key
 */
function generateSmartOfflineCoaching(prompt: string, profile: UserProfile): string {
  const q = prompt.toLowerCase();

  if (q.includes('meal') || q.includes('food') || q.includes('eat') || q.includes('breakfast') || q.includes('dinner') || q.includes('lunch')) {
    const perMeal = Math.round(profile.targetProteinGrams / 4);
    return `🍽️ **High-protein meal ideas** (aim for ~${perMeal}g protein per meal, 4 meals = ${profile.targetProteinGrams}g/day):
• **Breakfast**: 4-egg bhurji + 2 rotis, or oats with milk, whey and banana (~30-35g)
• **Lunch**: Chicken curry (150g) + rice + dal + salad, or paneer bhurji (150g) + rotis (~40g)
• **Snack**: Greek yogurt / hung curd + roasted chana, or a sprouts chaat (~20-25g)
• **Dinner**: Fish or chicken tikka (150g) + veggies, or soya chunks (60g dry) + dal (~35-40g)
• **Veg swaps**: paneer, tofu, soya chunks, rajma, chole, moong dal, curd and milk
• **Tip**: Spread protein evenly across the day; log each meal with "Log Meal / Scan" to track your ${profile.targetCalories} kcal target.`;
  }

  if (q.includes('protein') || q.includes('macro') || q.includes('calorie') || q.includes('diet')) {
    return `🥗 **Nutrition Protocol for ${profile.name} (${profile.fitnessGoal.replace('_', ' ').toUpperCase()})**:
• **Target Calories**: ${profile.targetCalories} kcal/day
• **Daily Protein**: ${profile.targetProteinGrams}g (~2.2g per kg bodyweight)
• **Carbohydrates**: ${profile.targetCarbsGrams}g for glycogen replenishment
• **Healthy Fats**: ${profile.targetFatsGrams}g for hormonal optimization
• **Hydration**: ${profile.dailyWaterTargetMl} ml water daily (you logged ${waterOn(profile, localDateISO())} ml today).`;
  }

  if (q.includes('split') || q.includes('routine') || q.includes('workout') || q.includes('exercise')) {
    return `🏋️‍♂️ **Hypertrophy Blueprint (${profile.experience.toUpperCase()} Level)**:
• **Push Day**: Barbell Bench Press (4x8), Incline Dumbbell Press (3x10), Overhead Dumbbell Extension (3x12), Lateral Raises (4x15)
• **Pull Day**: Deadlifts or Barbell Rows (4x6-8), Lat Pulldown (3x10), Dumbbell Hammer Curls (4x12)
• **Leg Day**: Barbell Squats (4x8), Romanian Deadlifts (3x10), Standing Calf Raises (4x15)
• **Key Principle**: Apply Progressive Overload — add 1 rep or 1 kg every week!`;
  }

  if (q.includes('bicep') || q.includes('arm') || q.includes('tricep')) {
    return `💪 **3D Arm Hypertrophy Formula**:
• **Long Head Biceps**: Incline Dumbbell Curls (elbows slightly behind torso for full pre-stretch).
• **Brachialis (Arm Width)**: Dumbbell Hammer Curls with neutral grip.
• **Triceps Horseshoe**: Overhead Extensions (long head) + Cable Pushdowns (lateral head lockout).
• Keep a controlled 3-second eccentric (lowering) phase for maximum micro-tears and growth!`;
  }

  return `🤖 **TitanAI Coach**:
• Focus on consistency: 3-5 structured training sessions per week.
• Train each muscle group 2x weekly with 10-20 hard working sets per week near failure (RPE 8-9).
• Track every workout in your Active Workout logger and watch the 3D exercise video demos for flawless form!`;
}

/**
 * Identify foods and estimate nutrition from photo or text description using Gemini
 * (Inspired by VitalPath foodDiscovery architecture)
 */
export async function analyzeFoodWithGemini(
  input: { textDescription?: string; base64Jpeg?: string }
): Promise<FoodNutritionAnalysis> {
  const apiKey = await getActiveGeminiApiKey();

  // Send to Gemini (personal key or signed-in proxy); otherwise use heuristics below
  if (apiKey || isAiProxyAvailable()) {
    const parts: any[] = [
      {
        text: `You are an expert sports nutritionist. Analyze the following meal input and output ONLY a valid JSON object matching this schema:
{
  "foodNames": ["Item 1", "Item 2"],
  "estimatedCalories": number,
  "proteinGrams": number,
  "carbsGrams": number,
  "fatGrams": number,
  "confidenceNotes": "short 1-sentence note"
}
Ensure reasonable real-world macronutrient estimates. Do not include markdown ticks or additional commentary, only valid JSON.`,
      },
    ];

    if (input.textDescription) {
      parts.push({ text: `Meal Description: ${input.textDescription}` });
    }

    if (input.base64Jpeg) {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: input.base64Jpeg,
        },
      });
    }

    const models = input.base64Jpeg ? GEMINI_SMART_MODELS : GEMINI_FAST_MODELS;
    for (const model of models) {
      try {
        const res = await geminiGenerateContent(
          model,
          { contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } },
          apiKey,
          10000,
        );
        if (!res.ok) continue;
        const partsOut = (res.data?.candidates?.[0]?.content?.parts || []) as { thought?: boolean; text?: string }[];
        const rawText = (
          partsOut.filter(p => typeof p?.text === 'string' && !p.thought).map(p => p.text).join('') ||
          partsOut.map(p => p.text || '').join('')
        )
          .replace(/```(?:json)?/gi, '')
          .trim();
        if (!rawText) continue;
        const a = rawText.indexOf('{');
        const b = rawText.lastIndexOf('}');
        const parsed = JSON.parse(a >= 0 && b > a ? rawText.slice(a, b + 1) : rawText);
        return {
          foodNames: parsed.foodNames || ['Analyzed Meal'],
          estimatedCalories: Number(parsed.estimatedCalories) || 450,
          proteinGrams: Number(parsed.proteinGrams) || 30,
          carbsGrams: Number(parsed.carbsGrams) || 50,
          fatGrams: Number(parsed.fatGrams) || 15,
          confidenceNotes: parsed.confidenceNotes || 'Analyzed via TitanAI Vision',
        };
      } catch (e) {
        console.warn(`Gemini food analysis error (${model}):`, e);
      }
    }
  }

  // Heuristic analysis fallback
  const text = (input.textDescription || '').toLowerCase();
  let cals = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  const items: string[] = [];

  if (text.includes('egg')) {
    items.push('Whole Eggs');
    cals += 150;
    p += 14;
    f += 10;
  }
  if (text.includes('chicken') || text.includes('breast')) {
    items.push('Grilled Chicken Breast');
    cals += 220;
    p += 32;
    f += 5;
  }
  if (text.includes('rice')) {
    items.push('Steamed Rice');
    cals += 200;
    c += 45;
  }
  if (text.includes('roti') || text.includes('chapati')) {
    items.push('Whole Wheat Roti');
    cals += 160;
    c += 32;
    p += 6;
  }
  if (text.includes('dal') || text.includes('lentil')) {
    items.push('Yellow Dal / Lentils');
    cals += 180;
    p += 12;
    c += 28;
  }
  if (text.includes('paneer')) {
    items.push('Cottage Cheese / Paneer');
    cals += 260;
    p += 18;
    f += 20;
  }

  if (items.length === 0) {
    items.push(input.textDescription || 'Balanced Athlete Meal');
    cals = 480;
    p = 28;
    c = 55;
    f = 16;
  }

  return {
    foodNames: items,
    estimatedCalories: cals,
    proteinGrams: p,
    carbsGrams: c,
    fatGrams: f,
    confidenceNotes: 'Standard sports nutrition reference estimate (USDA guidelines)',
  };
}

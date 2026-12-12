import { AudioModule, setAudioModeAsync } from 'expo-audio';
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { ACTIVE_ENV } from '../../config/active-env';
import { HisabState, Investment, Transaction, TxType } from '../../types';
import { groqChatViaProxy, transcribeAudioFile, isAiProxyAvailable } from '../../services/aiProxy';
import { detectInvestmentKind, holdingChangeForEntry } from '../../utils/investmentEntry';
import { detectEmiPurchase, emiPlanFor } from '../../utils/emiEntry';
import { recordUpdateForEntry } from '../../utils/links';
import { sumBy } from '../../utils/money';
import { uid, today, normalizeDateToISO, numeric, money, resolveCategory, parseHisab } from './helpers';
import type { Stage3 } from './hisab';
import { useForward } from './hisab';

export function useHisabEntries(h: Stage3) {
  const { audioRecorder, deletedIdsRef, form, manual, markIdDeleted, quickText, recorderState, recordingTimerRef, setActiveTab, setForm, setIsTranscribing, setManual, setQuickText, setRecordingDuration, setState, setTranscribedText, setVoiceModalOpen, setVoiceParsedEntries, showToast, state, syncItemToCloud } = h;
  const addEmiPlans = useForward(h, 'addEmiPlans');
  const applyBoxWithdrawals = useForward(h, 'applyBoxWithdrawals');
  const applyCardEntries = useForward(h, 'applyCardEntries');
  const applyDebtActions = useForward(h, 'applyDebtActions');
  const applyEmiPurchases = useForward(h, 'applyEmiPurchases');
  const applySalaryEntries = useForward(h, 'applySalaryEntries');
  const askWhichCard = useForward(h, 'askWhichCard');
  const openTab = useForward(h, 'openTab');
  const recordEmiPayments = useForward(h, 'recordEmiPayments');
  function patch(patchValue: Partial<HisabState> | ((current: HisabState) => Partial<HisabState>)) {
    setState(current => {
      const resolved = typeof patchValue === 'function' ? patchValue(current) : patchValue;
      return { ...current, ...resolved };
    });
  }

  function addTransactions(items: Transaction[], toastMsg?: string) {
    if (!items || items.length === 0) return;
    const normalizedItems = items.map(it => ({
      ...it,
      id: it.id || uid(),
      date: normalizeDateToISO(it.date),
    }));
    normalizedItems.forEach(it => {
      if (it?.id) {
        deletedIdsRef.current.delete(it.id);
        syncItemToCloud('transactions', it);
      }
    });
    setState(current => ({
      ...current,
      transactions: [...normalizedItems, ...current.transactions],
    }));
    showToast({
      title: 'Added Successfully',
      message: toastMsg || `${normalizedItems.length} hisab ${normalizedItems.length > 1 ? 'entries' : 'entry'} added`,
      type: 'success',
      duration: 1500,
    });
  }

  function removeTransaction(id: string) {
    if (!id) return;
    const tx = state.transactions.find(t => t.id === id);
    // An entry made for an udhar, loan, investment, salary or goal updates that record too.
    const linked = tx ? recordUpdateForEntry(state, tx, null, n => money(n, state.currency)) : null;
    const gone = new Set([id, ...(linked?.removeTxIds || [])]);
    gone.forEach(txId => markIdDeleted('transactions', txId));
    linked?.deleted.forEach(d => markIdDeleted(d.collection, d.id));
    setState(current => ({
      ...current,
      ...(linked?.patch || {}),
      transactions: current.transactions.filter(t => !gone.has(t.id)),
    }));
    showToast({
      title: 'Deleted',
      message: linked?.message ? `Hisab entry removed. ${linked.message}` : 'Hisab entry removed',
      type: 'danger',
      duration: linked?.message ? 2800 : 1500,
    });
  }

  function editTransaction(tx: Transaction) {
    setManual({
      title: tx.title,
      amount: String(tx.amount),
      category: tx.category,
      type: tx.type,
      paymentMethod: tx.paymentMethod,
      cardId: tx.linkedCreditCardId || '',
      date: normalizeDateToISO(tx.date),
      notes: tx.notes || '',
      emiBought: false,
      emiMonths: '',
    });
    setForm(current => ({ ...current, editingTxId: tx.id }));
    openTab('hisab');
    showToast({
      title: 'Editing Entry',
      message: `Loaded "${tx.title}" for editing`,
      type: 'info',
      duration: 1500,
    });
  }

  /**
   * Entries that name an investment (FD, RD, SIP, PPF...) are investments, whatever the parser
   * guessed, so they come out of the balance; each also adds to (or creates) its holding.
   */
  function asInvestmentEntries(entries: Transaction[]): Transaction[] {
    return entries.map(tx => (detectInvestmentKind(tx.title) ? { ...tx, type: 'investment' as TxType, category: 'Investment' } : tx));
  }

  /** Investment entries add to (or create) their holding, and are linked to it. `extras` go on holdings created here (rate, tenure). */
  function recordHoldings(entries: Transaction[], extras: Partial<Investment> = {}) {
    const investing = entries.filter(tx => tx.type === 'investment' && !tx.link);
    if (!investing.length) return;
    const notes: string[] = [];
    patch(current => {
      let investments = current.investments;
      const links = new Map<string, string>();
      for (const tx of investing) {
        const change = holdingChangeForEntry(tx, investments);
        if (!change) continue;
        if ('addToId' in change) {
          links.set(tx.id, change.addToId);
          const month = (tx.date || today()).slice(0, 7);
          investments = investments.map(i => (i.id === change.addToId
            ? { ...i, totalInvested: (i.totalInvested || 0) + change.amount, currentValue: (i.currentValue || 0) + change.amount, lastPaidMonth: month }
            : i));
          const name = investments.find(i => i.id === change.addToId)?.name;
          if (name) notes.push(`added to ${name}`);
        } else {
          const id = uid();
          investments = [{ id, ...change.create, ...extras }, ...investments];
          links.set(tx.id, id);
          notes.push(`${change.create.name} added to Investments`);
        }
      }
      return {
        investments,
        transactions: current.transactions.map(t => (links.has(t.id) ? { ...t, link: { kind: 'investment' as const, id: links.get(t.id)! } } : t)),
      };
    });
    // patch runs the updater synchronously with React's batching, so the notes are known next tick
    setTimeout(() => {
      if (notes.length) showToast({ title: 'Investment recorded', message: notes.join(' · '), type: 'success', duration: 2500 });
    }, 1700);
  }

  function saveSmartEntry(overrideText?: string) {
    const textToParse = (overrideText !== undefined ? overrideText : quickText).trim();
    if (!textToParse) return;
    const entries = parseHisab(textToParse);
    if (!entries.length) {
      Alert.alert('Add amount', 'Try: 350 petrol, 500 groceries via UPI, salary 45000, SIP 3000');
      return;
    }
    setQuickText('');
    const { entries: finalEntries, ask } = applyCardEntries(applySalaryEntries(applyEmiPurchases(applyDebtActions(asInvestmentEntries(applyBoxWithdrawals(entries))))));
    if (!finalEntries.length) return;
    addTransactions(finalEntries, `${finalEntries.length} hisab ${finalEntries.length > 1 ? 'entries' : 'entry'} saved`);
    recordHoldings(finalEntries);
    recordEmiPayments(finalEntries);
    if (ask.length) setTimeout(() => askWhichCard(ask), 400);
  }

  function saveManual(): boolean {
    const amount = numeric(manual.amount);
    if (!amount || !manual.title.trim()) {
      Alert.alert('Missing details', 'Add a title and amount.');
      return false;
    }
    const editId = form.editingTxId;
    const txDate = normalizeDateToISO(manual.date);
    const nextTx: Transaction = {
      id: editId || uid(),
      date: txDate,
      title: manual.title.trim(),
      amount,
      category: manual.category,
      type: manual.type,
      paymentMethod: manual.paymentMethod,
      notes: manual.notes?.trim() || undefined,
      linkedCreditCardId: manual.paymentMethod === 'Credit Card' ? manual.cardId : '',
    };
    if (!editId && nextTx.type === 'emi') {
      // Bought on EMI: an EMI plan in Loans & EMIs, nothing cut now.
      const purchase = manual.emiBought
        ? { tenureMonths: Math.round(numeric(manual.emiMonths)) || undefined }
        : detectEmiPurchase(`${nextTx.title} ${nextTx.notes || ''}`);
      if (purchase) {
        addEmiPlans([emiPlanFor(nextTx, purchase, uid())]);
        setManual({ ...manual, title: '', amount: '', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
        return true;
      }
    }
    const carded = applyCardEntries([nextTx]);
    const savedTx = carded.entries[0] || nextTx;
    if (carded.ask.length) setTimeout(() => askWhichCard(carded.ask), 400);
    if (editId) {
      const before = state.transactions.find(t => t.id === editId);
      const linked = before && Number(before.amount) !== amount ? recordUpdateForEntry(state, before, amount, n => money(n, state.currency)) : null;
      if (linked?.error) {
        Alert.alert('Cannot change the amount', linked.error);
        return false;
      }
      if (linked) {
        if (linked.link) savedTx.link = linked.link;
        patch(linked.patch);
      }
      if (before?.link && !savedTx.link) savedTx.link = before.link;
      syncItemToCloud('transactions', savedTx);
      setState(current => ({
        ...current,
        transactions: current.transactions.map(tx =>
          tx.id === editId ? { ...tx, ...savedTx, id: tx.id } : tx
        ),
      }));
      setForm(current => ({ ...current, editingTxId: '' }));
      showToast({
        title: 'Updated',
        message: `Updated "${savedTx.title}"`,
        type: 'success',
        duration: 1500,
      });
    } else {
      addTransactions([savedTx], `${money(amount, state.currency)} ${savedTx.title} added`);
      recordHoldings([savedTx]);
      recordEmiPayments([savedTx]);
    }
    setManual({ ...manual, title: '', amount: '', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
    return true;
  }

  function cancelManualEdit() {
    setForm(current => ({ ...current, editingTxId: '' }));
    setManual({ title: '', amount: '', category: 'Food', type: 'expense', paymentMethod: 'UPI', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
  }

  async function startRecording() {
    if (!(state.groqKey || '').trim() && !isAiProxyAvailable()) {
      Alert.alert('Voice setup needed', 'Sign in to use voice entry, or save your own Groq API key in Settings.');
      openTab('budgets');
      return;
    }
    try {
      // Clear previous recording & parsed data
      setTranscribedText('');
      setVoiceParsedEntries([]);
      setRecordingDuration(0);

      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Microphone needed', 'Please allow microphone permission in device settings to use voice entry.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });

      if (recorderState.isRecording || audioRecorder.isRecording) {
        try {
          await audioRecorder.stop();
        } catch { }
      }

      try {
        await audioRecorder.prepareToRecordAsync();
      } catch (prepareErr: any) {
        const pMsg = String(prepareErr?.message || '');
        if (!pMsg.includes('already been prepared')) {
          console.warn('prepareToRecordAsync notice:', prepareErr);
        }
      }

      audioRecorder.record();

      // Start duration timer
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('Failed to start audio recording:', err);
      Alert.alert('Recording error', err?.message || 'Could not start microphone recording. Check permissions.');
    }
  }

  async function stopRecording() {
    if (!recorderState.isRecording) return;
    try {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }

      setIsTranscribing(true);

      // Protect against Android MediaRecorder stop failed if stopped too quickly (< 600ms)
      if (recorderState.durationMillis && recorderState.durationMillis < 700) {
        await new Promise(resolve => setTimeout(resolve, 700 - (recorderState.durationMillis || 0)));
      }

      const recordedUri = audioRecorder.uri;
      try {
        await audioRecorder.stop();
      } catch (stopErr) {
        console.warn('Audio recorder stop notice:', stopErr);
      }
      const finalUri = audioRecorder.uri || recordedUri;

      if (!finalUri) {
        throw new Error('Recording ended with no audio file. Please try speaking again.');
      }

      const text = await transcribeAudio(finalUri);
      if (!text || !text.trim()) {
        throw new Error('No speech detected in audio. Please speak clearly into the microphone.');
      }

      setTranscribedText(text);
      setQuickText(text);

      // Parse speech into structured transactions (using Groq AI or fast regex fallback)
      const parsed = await parseVoiceToTransactions(text);
      setVoiceParsedEntries(parsed);
      setVoiceModalOpen(true);

      showToast({
        title: 'Voice Recognized',
        message: `"${text.length > 40 ? text.slice(0, 40) + '...' : text}"`,
        type: 'info',
      });
    } catch (err: any) {
      console.warn('Voice transcription error:', err);
      const msg = err?.message || '';
      if (msg.includes('too short') || msg.includes('stop failed') || (recorderState.durationMillis && recorderState.durationMillis < 800)) {
        Alert.alert('Recording too short', 'Please speak for at least 1-2 seconds so your voice can be captured.');
      } else if (msg.includes('No speech detected')) {
        Alert.alert('No speech detected', 'No audible speech was recognized. Please check your microphone and try again.');
      } else if (msg.includes('401') || msg.includes('Unauthorized') || msg.includes('Invalid Groq')) {
        Alert.alert('Invalid Groq Key', 'Your Groq API key is invalid or unauthorized. Please verify it in Settings.');
      } else if (msg.includes('Network') || msg.includes('fetch')) {
        Alert.alert('Network Issue', 'Could not reach voice server. Check your internet connection or type your hisab.');
      } else {
        Alert.alert('Voice notice', msg || 'Could not transcribe audio. Try again or type entries.');
      }
    } finally {
      setIsTranscribing(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    }
  }

  async function transcribeAudio(rawUri: string): Promise<string> {
    const model = ACTIVE_ENV.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
    const prompt = 'Daily hisab expense, income, petrol, groceries, chai, tea, coffee, UPI, cash, rupees, ₹, salary, EMI, SIP, rent, doodh, sabzi, bazaar, fish, dinner, lunch';
    // A personal key goes straight to Groq; otherwise the server-side proxy holds the key.
    return transcribeAudioFile(rawUri, model, prompt, (state.groqKey || '').trim() || undefined);
  }

  async function parseVoiceToTransactions(text: string): Promise<Transaction[]> {
    const apiKey = (state.groqKey || '').trim();
    if (apiKey || isAiProxyAvailable()) {
      try {
        const prompt = `You are a financial hisab parser for an Indian daily expense tracking app.
Convert this voice text into a JSON object with a "transactions" array.
Voice text: "${text}"

Each item in "transactions" MUST have:
- "title": string (clean item name, e.g. "Petrol", "Groceries", "Chai", "Salary", "Netflix")
- "amount": number (positive numeric amount)
- "category": string ("Food", "Transport", "Bills", "Shopping", "Entertainment", "Health", "Investment", "Income", "EMI", or "Others"). Anything eaten or drunk is "Food": vegetables (peas, matar, potato, onion), fruits, groceries, meat, fish, eggs, dairy and khoya/mawa, snacks, sweets, drinking water, chowmein/noodles (any spelling: choumin, chaumin), a "plate" of anything (momo plate, half plate), drinks and meals. LIC, insurance and policy premiums are "Bills" (not Investment). Use "Others" only when no category fits.
- "type": string ("expense", "income", "investment", or "emi")
- "paymentMethod": string ("UPI", "Cash", "Credit Card", or "NetBanking")

Return ONLY valid JSON like: {"transactions": [{"title": "Petrol", "amount": 500, "category": "Transport", "type": "expense", "paymentMethod": "UPI"}]}`;

        const body = {
          // llama-3.3-70b-versatile was retired by Groq; low reasoning keeps the JSON from truncating
          model: 'openai/gpt-oss-20b',
          reasoning_effort: 'low',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
          max_tokens: 450,
          response_format: { type: 'json_object' },
        };
        let json: any = null;
        if (apiKey) {
          const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
          });
          if (res.ok) json = await res.json();
        } else {
          const proxied = await groqChatViaProxy(body);
          if (proxied.ok) json = proxied.data;
        }

        if (json) {
          const content = json.choices?.[0]?.message?.content || '';
          const parsed = JSON.parse(content);
          const list = Array.isArray(parsed) ? parsed : parsed.transactions || parsed.items || parsed.entries || [];
          if (Array.isArray(list) && list.length > 0) {
            const valid = list.map((item: any) => ({
              id: uid(),
              title: String(item.title || 'Entry').trim(),
              amount: numeric(item.amount),
              category: resolveCategory(item.category, String(item.title || ''), text),
              type: (['expense', 'income', 'investment', 'emi'].includes(item.type) ? item.type : 'expense') as TxType,
              paymentMethod: (['UPI', 'Cash', 'Credit Card', 'NetBanking'].includes(item.paymentMethod) ? item.paymentMethod : 'UPI'),
              date: today(),
              notes: text,
            })).filter((tx: Transaction) => tx.amount > 0);
            if (valid.length > 0) return valid;
          }
        }
      } catch (err) {
        console.warn('Groq AI extraction notice, using regex parser:', err);
      }
    }
    // Fallback to local regex parser
    return parseHisab(text);
  }

  const confirmVoiceEntries = useCallback((entries: Transaction[]) => {
    if (!entries || entries.length === 0) return;
    const { entries: finalEntries, ask } = applyCardEntries(applySalaryEntries(applyEmiPurchases(applyDebtActions(asInvestmentEntries(applyBoxWithdrawals(entries))))));
    if (finalEntries.length) {
      const total = sumBy(finalEntries, tx => tx.amount);
      addTransactions(finalEntries, `Added ${finalEntries.length} ${finalEntries.length === 1 ? 'entry' : 'entries'} (${money(total, state.currency)})`);
      recordHoldings(finalEntries);
      recordEmiPayments(finalEntries);
      if (ask.length) setTimeout(() => askWhichCard(ask), 400);
    }
    setVoiceModalOpen(false);
    setTranscribedText('');
    setVoiceParsedEntries([]);
    setRecordingDuration(0);
    setQuickText('');
  }, [addTransactions, state.currency]);

  const editVoiceInHisab = useCallback((text: string) => {
    setQuickText(text);
    setVoiceModalOpen(false);
    setTranscribedText('');
    setVoiceParsedEntries([]);
    setRecordingDuration(0);
    setActiveTab('hisab');
  }, []);

  const resetVoiceState = useCallback(() => {
    setTranscribedText('');
    setVoiceParsedEntries([]);
    setRecordingDuration(0);
  }, []);

  const handleVoiceSuggestion = useCallback(async (text: string) => {
    setTranscribedText(text);
    setIsTranscribing(true);
    try {
      const parsed = await parseVoiceToTransactions(text);
      setVoiceParsedEntries(parsed);
    } catch {
      const fallback = parseHisab(text);
      if (fallback && fallback.length > 0) {
        setVoiceParsedEntries(fallback);
      }
    } finally {
      setIsTranscribing(false);
    }
  }, [state.groqKey]);

  return { patch, addTransactions, removeTransaction, editTransaction, asInvestmentEntries, recordHoldings, saveSmartEntry, saveManual, cancelManualEdit, startRecording, stopRecording, transcribeAudio, parseVoiceToTransactions, confirmVoiceEntries, editVoiceInHisab, resetVoiceState, handleVoiceSuggestion };
}

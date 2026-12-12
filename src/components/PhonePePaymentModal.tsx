import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TouchableOpacity } from './Touchable';
import { KeyboardAvoidingView } from './KeyboardAvoidingView';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions, scanFromURLAsync } from 'expo-camera';
import { useAppTheme } from '../theme/appTheme';
import { AppIcon } from './AppIcon';
import { UpiQrCode } from './UpiQrCode';
import { Transaction } from '../types';
import {
  buildUpiPaymentUri,
  copyUpiIdAndOpenApp,
  isMerchantUpiUri,
  launchUpiUri,
  normalizePayeeUpi,
  UPI_APPS,
  UpiAppChoice,
  validateUpiPayment,
  withAmountIfMissing,
} from '../services/upiService';
import {
  PhonePeContact,
  searchPhonePeAccounts,
  extractUpiContactsFromTransactions,
  parseUpiQrCode,
  getBankNameFromUpi,
} from '../services/phonepeContacts';
import { localDateISO } from '../utils/date';
import * as Clipboard from 'expo-clipboard';
import { useSheetBottomPadding } from './useSheetBottomPadding';
import { styles } from './PhonePePaymentModal.styles';
import { TransferStep } from './phonepe/TransferStep';
import { SearchStep } from './phonepe/SearchStep';

interface PhonePePaymentModalProps {
  visible: boolean;
  onClose: () => void;
  onSaveTransaction: (tx: Transaction, toastMessage?: string) => void;
  categories: string[];
  currency?: string;
  defaultCategory?: string;
  transactions?: Transaction[];
}

export const PhonePePaymentModal = React.memo(function PhonePePaymentModal({
  visible,
  onClose,
  onSaveTransaction,
  categories = ['Food', 'Groceries', 'Shopping', 'Bills', 'Transport', 'General'],
  currency = '₹',
  defaultCategory,
  transactions = [],
}: PhonePePaymentModalProps) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  // "Rs 150" needs a space; "₹150" does not.
  const currencyPrefix = /[a-z]$/i.test(currency) ? `${currency} ` : currency;

  // Navigation steps: 'search' | 'qr_scan' | 'transfer' | 'show_qr' | 'waiting_return' | 'confirm_save'
  const [step, setStep] = useState<'search' | 'qr_scan' | 'transfer' | 'show_qr' | 'waiting_return' | 'confirm_save'>('search');

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedContact, setSelectedContact] = useState<PhonePeContact | null>(null);

  // Transfer form state
  const [amount, setAmount] = useState('');
  const [payeeUpi, setPayeeUpi] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [isEditingUpi, setIsEditingUpi] = useState(false);
  const [note, setNote] = useState('');
  const [category, setCategory] = useState(defaultCategory || categories[0] || 'Food');
  const [selectedApp, setSelectedApp] = useState<UpiAppChoice>('phonepe');

  // Pending transaction
  const [pendingTx, setPendingTx] = useState<Transaction | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);
  // The scanned QR text, kept verbatim: merchant QRs only pay when forwarded unchanged.
  const [scannedQrUri, setScannedQrUri] = useState<string | null>(null);
  const [paymentResult, setPaymentResult] = useState<'success' | 'submitted' | 'unknown'>('unknown');
  const awaitingUpiResultRef = useRef(false);

  // Camera permissions & QR Scanner state
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [scanned, setScanned] = useState(false);

  // Animations
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const laserAnim = useRef(new Animated.Value(0)).current;

  // Track app state for auto-detecting return from PhonePe/UPI app
  const waitingRef = useRef(false);
  waitingRef.current = step === 'waiting_return';

  // Request camera permission when entering qr_scan
  useEffect(() => {
    if (step === 'qr_scan') {
      setScanned(false);
      if (!cameraPermission?.granted) {
        requestCameraPermission();
      }
    }
  }, [step, cameraPermission?.granted]);

  // Laser scan line animation (active ONLY during qr_scan to save CPU & battery)
  useEffect(() => {
    if (step === 'qr_scan' && cameraPermission?.granted) {
      const laserLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(laserAnim, {
            toValue: 200,
            duration: 1800,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(laserAnim, {
            toValue: 0,
            duration: 1800,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );
      laserLoop.start();
      return () => laserLoop.stop();
    }
  }, [step, cameraPermission?.granted, laserAnim]);

  // Modal open reset
  useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }).start();
    } else {
      setSearchQuery('');
      setSelectedContact(null);
      setAmount('');
      setPayeeUpi('');
      setPayeeName('');
      setIsEditingUpi(false);
      setNote('');
      setStep('search');
      setPendingTx(null);
      setIsLaunching(false);
      setScannedQrUri(null);
      setPaymentResult('unknown');
      setTorchOn(false);
      setScanned(false);
    }
  }, [visible, scaleAnim]);

  // Pulse animation for confirmation checkmark
  useEffect(() => {
    if (step === 'confirm_save') {
      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.08,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.start();
      return () => pulseLoop.stop();
    }
  }, [step, pulseAnim]);

  // Detect when user returns from external UPI app
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && waitingRef.current && !awaitingUpiResultRef.current) {
        setStep('confirm_save');
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Performance Optimization: Extract ledger contacts ONLY when transactions change
  const ledgerContacts = useMemo(() => {
    return extractUpiContactsFromTransactions(transactions);
  }, [transactions]);

  // Fast In-Memory Search (runs in < 0.2ms with zero UI lag)
  const { results: searchResults, isSearching, hasLedgerHistory } = useMemo(() => {
    return searchPhonePeAccounts(searchQuery, ledgerContacts);
  }, [searchQuery, ledgerContacts]);

  // Select contact handler
  const handleSelectContact = (contact: PhonePeContact) => {
    setSelectedContact(contact);
    setScannedQrUri(null);
    setPayeeUpi(contact.upiId);
    setPayeeName(contact.name);
    setIsEditingUpi(false);
    if (contact.category) {
      setCategory(contact.category);
    }
    setStep('transfer');
  };

  // QR Code scanned handler
  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (!data || scanned) return;
    setScanned(true);

    const parsed = parseUpiQrCode(data);
    if (parsed && parsed.payeeUpi) {
      setScannedQrUri(/^upi:\/\/pay\?/i.test(data.trim()) ? data.trim() : null);
      setPayeeUpi(parsed.payeeUpi);
      setPayeeName(parsed.payeeName);
      setIsEditingUpi(false);
      if (parsed.amount) {
        setAmount(String(parsed.amount));
      }
      if (parsed.note) {
        setNote(parsed.note);
      }
      setSelectedContact({
        id: `qr-${Date.now()}`,
        name: parsed.payeeName,
        phone: /^\d{10}$/.test(parsed.payeeUpi.split('@')[0]) ? parsed.payeeUpi.split('@')[0] : '',
        upiId: parsed.payeeUpi,
        bankName: getBankNameFromUpi(parsed.payeeUpi),
        hasPhonePe: /@(ybl|ibl|axl)$/i.test(parsed.payeeUpi),
        avatarColor: '#5f259f',
      });
      setStep('transfer');
    } else {
      Alert.alert(
        'Invalid QR Code',
        'This is not a recognized UPI payment QR code.',
        [{ text: 'Try Again', onPress: () => setScanned(false) }]
      );
    }
  };

  // Upload QR from Gallery
  const handlePickQrImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        const imageUri = res.assets[0].uri;
        try {
          const scanResults = await scanFromURLAsync(imageUri, ['qr']);
          if (scanResults && scanResults.length > 0 && scanResults[0].data) {
            handleBarCodeScanned({ data: scanResults[0].data });
            return;
          }
        } catch (e) {
          // Native barcode scanning fallback
        }

        // Fallback prompt if image barcode wasn't detected automatically
        Alert.prompt
          ? Alert.prompt(
              'UPI QR Code',
              'Could not auto-read QR. Please paste or enter the UPI ID / Link:',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Proceed',
                  onPress: (text?: string) => {
                    if (text) handleBarCodeScanned({ data: text });
                  },
                },
              ]
            )
          : Alert.alert('QR Not Detected', 'Please point camera directly at the QR code or enter UPI ID manually.');
      }
    } catch (e: any) {
      Alert.alert('Gallery Error', e?.message || 'Could not pick image.');
    }
  };

  // Quick Amount chips (+100, +200, +500, +1000, +2000)
  const handleQuickAddAmount = (addVal: number) => {
    const currentNum = parseFloat(amount) || 0;
    setAmount(String(currentNum + addVal));
  };

  // Change UPI Handle suffix (@ybl, @okaxis, @paytm, etc.)
  const handleSelectUpiSuffix = (suffix: string) => {
    const base = payeeUpi.includes('@') ? payeeUpi.split('@')[0] : payeeUpi;
    const newUpi = `${base}${suffix}`;
    setPayeeUpi(newUpi);

    // Auto switch app if matching suffix
    if (suffix === '@ybl' || suffix === '@ibl' || suffix === '@axl') {
      setSelectedApp('phonepe');
    } else if (suffix.startsWith('@ok')) {
      setSelectedApp('gpay');
    } else if (suffix === '@paytm') {
      setSelectedApp('paytm');
    } else if (suffix === '@upi') {
      setSelectedApp('bhim');
    }
  };

  const selectedAppName = UPI_APPS.find(a => a.id === selectedApp)?.name || 'UPI app';
  // Editing the payee after a scan means this is no longer that merchant's QR.
  const isMerchantPayment = Boolean(
    scannedQrUri && isMerchantUpiUri(scannedQrUri) && parseUpiQrCode(scannedQrUri)?.payeeUpi === normalizePayeeUpi(payeeUpi)
  );

  const buildPendingTx = (method: string, numAmount: number, normalizedUpi: string): Transaction => ({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    date: localDateISO(),
    title: payeeName.trim() || `Paid to ${normalizedUpi}`,
    amount: numAmount,
    category: category || 'Food',
    type: 'expense',
    paymentMethod: method,
    // UPI ID kept in notes so the payee shows up in contact search next time
    notes: `UPI: ${normalizedUpi}${note.trim() ? ' | ' + note.trim() : ''}`,
  });

  const handleProceedToPay = async () => {
    // A merchant QR with a printed amount is paid for exactly that amount.
    const fixedQrAmount = isMerchantPayment ? parseUpiQrCode(scannedQrUri!)?.amount : undefined;
    const numAmount = fixedQrAmount || parseFloat(amount);
    const problem = validateUpiPayment({ payeeUpi, amount: numAmount });
    if (problem) {
      Alert.alert('Check payment details', problem);
      return;
    }
    const normalizedUpi = normalizePayeeUpi(payeeUpi);

    if (!isMerchantPayment) {
      // Person-to-person: UPI apps block pre-filled links from other apps, so hand over the UPI ID.
      setPendingTx(buildPendingTx(`${selectedAppName} Payment`, numAmount, normalizedUpi));
      const opened = await copyUpiIdAndOpenApp(normalizedUpi, selectedApp);
      setStep('waiting_return');
      if (!opened) {
        Alert.alert('UPI ID copied', `Open ${selectedApp === 'generic' ? 'your UPI app' : selectedAppName}, choose "Pay to UPI ID / mobile number", paste the ID and pay ${currencyPrefix}${numAmount}.`);
      }
      return;
    }

    setPendingTx(buildPendingTx('UPI Merchant Payment', numAmount, normalizedUpi));
    setIsLaunching(true);
    awaitingUpiResultRef.current = true;
    setStep('waiting_return');
    try {
      const result = await launchUpiUri(withAmountIfMissing(scannedQrUri!, numAmount));
      if (!result.opened) {
        Alert.alert('No UPI app found', 'Install PhonePe, Google Pay, Paytm or another UPI app to pay this QR.');
        setStep('transfer');
        return;
      }
      if (result.status === 'failure') {
        Alert.alert('Payment not completed', 'The UPI app reported that the payment failed or was cancelled. No money was saved to your Hisab.');
        setStep('transfer');
        return;
      }
      setPaymentResult(result.status);
      setStep('confirm_save');
    } finally {
      awaitingUpiResultRef.current = false;
      setIsLaunching(false);
    }
  };

  const handleCopyUpiAndOpenApp = async () => {
    const normalizedUpi = normalizePayeeUpi(payeeUpi);
    if (!normalizedUpi) return;
    const opened = await copyUpiIdAndOpenApp(normalizedUpi, selectedApp);
    if (!opened) {
      Alert.alert('UPI ID copied', `${normalizedUpi} is on your clipboard. Open your UPI app and paste it to pay.`);
    }
  };

  // UPI payment URI encoded into the QR on-device; payment details never leave the phone
  const qrPaymentError = useMemo(
    () => validateUpiPayment({ payeeUpi, amount: parseFloat(amount) }),
    [payeeUpi, amount]
  );
  const qrPaymentUri = useMemo(() => {
    if (qrPaymentError) return '';
    return buildUpiPaymentUri({
      payeeUpi: normalizePayeeUpi(payeeUpi),
      payeeName: payeeName.trim() || 'Payee',
      amount: parseFloat(amount),
      note: note.trim() || (category || 'Payment'),
    });
  }, [qrPaymentError, payeeUpi, payeeName, amount, note, category]);

  // Confirm and Save into DailyHisab
  const handleConfirmSave = () => {
    if (pendingTx) {
      onSaveTransaction(
        pendingTx,
        `${currencyPrefix}${pendingTx.amount} paid via ${pendingTx.paymentMethod} saved to Hisab!`
      );
      onClose();
    }
  };

  // Header arrow and Android back step back through the flow instead of discarding it.
  const handleBack = () => {
    if (step === 'show_qr' || step === 'waiting_return') {
      setStep('transfer');
    } else if (step === 'transfer' || step === 'qr_scan') {
      setStep('search');
    } else {
      onClose();
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={handleBack}
      statusBarTranslucent navigationBarTranslucent
    >
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.keyboardContainer}
        >
          <Animated.View
            style={[
              styles.modalCard,
              {
                paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            {/* Top PhonePe Purple Header */}
            <View style={styles.phonePeHeader}>
              <View style={styles.headerLeftCol}>
                <TouchableOpacity
                  onPress={handleBack}
                  style={styles.backCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <AppIcon
                    name={step === 'transfer' || step === 'qr_scan' || step === 'show_qr' ? 'arrow-left' : 'x'}
                    size={20}
                    color="#ffffff"
                  />
                </TouchableOpacity>

                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={styles.headerTitleText}>
                    {step === 'qr_scan'
                      ? 'Scan any QR Code'
                      : step === 'show_qr'
                      ? 'Scan QR to Pay'
                      : step === 'transfer'
                      ? 'Pay with UPI'
                      : step === 'confirm_save'
                      ? 'Save to Hisab'
                      : step === 'waiting_return'
                      ? 'Finish in your UPI app'
                      : 'Send Money via UPI'}
                  </Text>
                  <Text style={styles.headerSubtitleText} numberOfLines={1}>
                    {step === 'qr_scan'
                      ? 'PhonePe, GPay, Paytm, BharatPe, BHIM'
                      : step === 'show_qr'
                      ? (payeeName || payeeUpi)
                      : step === 'transfer'
                      ? selectedContact?.upiId || payeeUpi
                      : step === 'confirm_save' || step === 'waiting_return'
                      ? `${currencyPrefix}${amount || '0'} to ${payeeName || normalizePayeeUpi(payeeUpi)}`
                      : 'Pay any mobile number or UPI ID'}
                  </Text>
                </View>
              </View>

              {/* QR Button in Header */}
              {step !== 'qr_scan' && step !== 'confirm_save' && (
                <TouchableOpacity
                  style={styles.qrHeaderBtn}
                  onPress={() => setStep('qr_scan')}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 16 }}>📷</Text>
                  <Text style={styles.qrHeaderBtnText}>Scan QR</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* SCREEN 1: SEARCH & CONTACTS DIRECTORY */}
            {step === 'search' && (
              <SearchStep theme={theme} searchQuery={searchQuery} setSearchQuery={setSearchQuery} setStep={setStep} isSearching={isSearching} hasLedgerHistory={hasLedgerHistory} searchResults={searchResults} handleSelectContact={handleSelectContact} currencyPrefix={currencyPrefix} />
            )}

            {/* SCREEN 2: DEDICATED QR CODE SCANNER */}
            {step === 'qr_scan' && (
              <View style={styles.qrScannerContainer}>
                {!cameraPermission?.granted ? (
                  <View style={styles.permissionBox}>
                    <Text style={{ fontSize: 40, marginBottom: 12 }}>📷</Text>
                    <Text style={styles.permissionTitle}>Camera Permission Required</Text>
                    <Text style={styles.permissionSub}>
                      Allow Wellth camera access to scan any PhonePe, Google Pay, Paytm, or BharatPe QR code.
                    </Text>

                    <TouchableOpacity
                      style={styles.permissionBtn}
                      onPress={() => requestCameraPermission()}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.permissionBtnText}>Enable Camera</Text>
                    </TouchableOpacity>

                    <View style={styles.permissionFallbackRow}>
                      <TouchableOpacity
                        style={styles.permSubBtn}
                        onPress={handlePickQrImage}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.permSubBtnText}>🖼️ Upload from Gallery</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.permSubBtn}
                        onPress={() => setStep('search')}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.permSubBtnText}>⌨️ Enter UPI ID</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={styles.cameraBox}>
                    <CameraView
                      style={StyleSheet.absoluteFill}
                      facing="back"
                      enableTorch={torchOn}
                      barcodeScannerSettings={{
                        barcodeTypes: ['qr'],
                      }}
                      onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                    />

                    {/* Translucent Dark Mask with Cutout Frame */}
                    <View style={styles.qrFrameOverlay}>
                      <View style={styles.scanTargetSquare}>
                        {/* Glowing Laser animation line */}
                        <Animated.View
                          style={[
                            styles.laserLine,
                            { transform: [{ translateY: laserAnim }] },
                          ]}
                        />
                        {/* 4 Corner Markers */}
                        <View style={[styles.cornerMarker, styles.cornerTL]} />
                        <View style={[styles.cornerMarker, styles.cornerTR]} />
                        <View style={[styles.cornerMarker, styles.cornerBL]} />
                        <View style={[styles.cornerMarker, styles.cornerBR]} />
                      </View>
                      <Text style={styles.qrGuideText}>Align any UPI QR code inside the box</Text>
                    </View>
                  </View>
                )}

                {/* QR Bottom Toolbar */}
                <View style={styles.qrToolbar}>
                  <TouchableOpacity
                    style={styles.qrToolBtn}
                    onPress={() => setTorchOn(!torchOn)}
                    disabled={!cameraPermission?.granted}
                  >
                    <Text style={{ fontSize: 20 }}>{torchOn ? '🔦' : '💡'}</Text>
                    <Text style={styles.qrToolBtnText}>{torchOn ? 'Flash Off' : 'Flash On'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.qrToolBtn} onPress={handlePickQrImage}>
                    <Text style={{ fontSize: 20 }}>🖼️</Text>
                    <Text style={styles.qrToolBtnText}>Gallery QR</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.qrToolBtn} onPress={() => setStep('search')}>
                    <Text style={{ fontSize: 20 }}>⌨️</Text>
                    <Text style={styles.qrToolBtnText}>Enter Number</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* SCREEN 3: TRANSFER / PAYMENT SCREEN */}
            {step === 'transfer' && (
              <TransferStep selectedContact={selectedContact} payeeName={payeeName} payeeUpi={payeeUpi} theme={theme} isEditingUpi={isEditingUpi} setPayeeUpi={setPayeeUpi} setIsEditingUpi={setIsEditingUpi} setStep={setStep} handleSelectUpiSuffix={handleSelectUpiSuffix} currency={currency} currencyPrefix={currencyPrefix} amount={amount} setAmount={setAmount} handleQuickAddAmount={handleQuickAddAmount} categories={categories} category={category} setCategory={setCategory} note={note} setNote={setNote} selectedApp={selectedApp} setSelectedApp={setSelectedApp} isLaunching={isLaunching} handleProceedToPay={handleProceedToPay} isMerchantPayment={isMerchantPayment} selectedAppName={selectedAppName} qrPaymentError={qrPaymentError} />
            )}

            {/* SCREEN: SHOW DYNAMIC UPI QR CODE */}
            {step === 'show_qr' && (
              <ScrollView contentContainerStyle={{ alignItems: 'center', padding: 20 }}>
                <View style={{
                  backgroundColor: '#ffffff',
                  padding: 16,
                  borderRadius: 16,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.15,
                  shadowRadius: 10,
                  elevation: 5,
                  alignItems: 'center',
                }}>
                  <UpiQrCode
                    value={qrPaymentUri}
                    size={220}
                    accessibilityLabel={`UPI QR code to pay ${currencyPrefix}${amount} to ${payeeName || normalizePayeeUpi(payeeUpi)}`}
                  />
                  <Text style={{ marginTop: 8, fontSize: 13, fontWeight: '700', color: '#1e1b4b' }}>
                    Scan with PhonePe, GPay, or Paytm
                  </Text>
                </View>

                <View style={{ marginTop: 16, alignItems: 'center' }}>
                  <Text style={{ fontSize: 24, fontWeight: '800', color: theme.text }}>
                    {currencyPrefix}{amount || '0'}
                  </Text>
                  <Text style={{ fontSize: 14, color: theme.subtle, marginTop: 2 }}>
                    Paying to: <Text style={{ fontWeight: '600', color: theme.text }}>{payeeName || payeeUpi}</Text>
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.subtle, marginTop: 2 }}>
                    UPI: {normalizePayeeUpi(payeeUpi)}
                  </Text>
                </View>

                <View style={{
                  backgroundColor: theme.dark ? 'rgba(95, 37, 159, 0.15)' : '#f3e8ff',
                  borderRadius: 10,
                  padding: 12,
                  marginTop: 16,
                  width: '100%',
                }}>
                  <Text style={{ fontSize: 12, color: theme.dark ? '#d8b4fe' : '#581c87', lineHeight: 16, textAlign: 'center' }}>
                    💡 <Text style={{ fontWeight: '700' }}>Pay by scanning:</Text> scan this screen from another phone, or save a screenshot and open it from the gallery in PhonePe or Google Pay.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.manualReturnBtn, { width: '100%', marginTop: 16 }]}
                  onPress={() => {
                    const normalizedUpi = normalizePayeeUpi(payeeUpi);
                    const newTx: Transaction = {
                      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                      date: localDateISO(),
                      title: payeeName.trim() || `Paid to ${normalizedUpi}`,
                      amount: parseFloat(amount) || 0,
                      category: category || 'Food',
                      type: 'expense',
                      paymentMethod: 'UPI QR Payment',
                      notes: `UPI: ${normalizedUpi}${note.trim() ? ' | ' + note.trim() : ''}`,
                    };
                    setPendingTx(newTx);
                    setStep('confirm_save');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.manualReturnBtnText}>
                    I Have Paid → Save to Hisab
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ marginTop: 14 }}
                  onPress={() => setStep('transfer')}
                >
                  <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
                    ← Back to Options
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            )}

            {/* SCREEN 4: WAITING FOR RETURN FROM UPI APP */}
            {step === 'waiting_return' && (
              <View style={styles.waitingContainer}>
                <View style={styles.waitingCircle}>
                  <Text style={{ fontSize: 42 }}>{isMerchantPayment ? '🟣' : '📋'}</Text>
                </View>
                <Text style={[styles.waitingTitle, { color: theme.text }]}>
                  {isMerchantPayment ? 'Payment in progress' : 'UPI ID copied'}
                </Text>
                <Text style={[styles.waitingDesc, { color: theme.subtle }]}>
                  {isMerchantPayment
                    ? 'Complete the payment in your UPI app. You will come back here automatically.'
                    : 'Finish the payment in your UPI app, then come back to save it.'}
                </Text>

                {!isMerchantPayment && (
                  <View style={{
                    backgroundColor: theme.dark ? '#1c152e' : '#f5f3ff',
                    borderRadius: 10,
                    padding: 12,
                    marginVertical: 12,
                    width: '100%',
                    borderWidth: 1,
                    borderColor: theme.dark ? '#3b2063' : '#e9d5ff',
                  }}>
                    <Text style={{ color: theme.dark ? '#c4b5fd' : '#6b21a8', fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
                      In {selectedApp === 'generic' ? 'your UPI app' : selectedAppName}:
                    </Text>
                    <Text style={{ color: theme.text, fontSize: 12, lineHeight: 18 }}>
                      1. Tap "To Mobile Number" / "Pay UPI ID"{'\n'}
                      2. Paste <Text style={{ fontWeight: '800' }}>{normalizePayeeUpi(payeeUpi)}</Text>{'\n'}
                      3. Check the name, enter {currencyPrefix}{amount || '0'} and pay
                    </Text>
                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: '#5f259f',
                        borderRadius: 8,
                        paddingVertical: 9,
                        marginTop: 10,
                      }}
                      onPress={handleCopyUpiAndOpenApp}
                      activeOpacity={0.8}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
                        📋 Copy again & open {selectedApp === 'generic' ? 'app' : selectedAppName}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.manualReturnBtn}
                  onPress={() => setStep('confirm_save')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.manualReturnBtnText}>
                    I Have Paid → Save to Hisab
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ marginTop: 14 }}
                  onPress={() => setStep('transfer')}
                >
                  <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
                    Cancel & Return
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* SCREEN 5: CONFIRM & AUTO-SAVE TRANSACTION */}
            {step === 'confirm_save' && (
              <View style={styles.confirmContainer}>
                <Animated.View
                  style={[
                    styles.successBadge,
                    { transform: [{ scale: pulseAnim }] },
                  ]}
                >
                  <Text style={{ fontSize: 36 }}>{paymentResult === 'success' ? '✅' : '🧾'}</Text>
                </Animated.View>

                <Text style={[styles.confirmTitle, { color: theme.text }]}>
                  {paymentResult === 'success'
                    ? 'Payment successful'
                    : paymentResult === 'submitted'
                    ? 'Payment submitted'
                    : 'Did the payment go through?'}
                </Text>
                <Text style={[styles.confirmSubtitle, { color: theme.subtle }]}>
                  {paymentResult === 'success'
                    ? 'Your UPI app confirmed it. Save it to your Hisab ledger:'
                    : paymentResult === 'submitted'
                    ? 'Your bank is still processing it. Save it now or check your UPI app first:'
                    : 'Save it only if your UPI app showed the payment as successful:'}
                </Text>

                {pendingTx && (
                  <View
                    style={[
                      styles.receiptCard,
                      {
                        backgroundColor: theme.dark ? '#1a1033' : '#f9f5ff',
                        borderColor: '#7c3aed',
                      },
                    ]}
                  >
                    <View style={styles.receiptRow}>
                      <Text style={[styles.receiptLabel, { color: theme.subtle }]}>Amount</Text>
                      <Text style={styles.receiptAmount}>
                        {currencyPrefix}{pendingTx.amount}
                      </Text>
                    </View>

                    <View style={styles.receiptDivider} />

                    <View style={styles.receiptRow}>
                      <Text style={[styles.receiptLabel, { color: theme.subtle }]}>Payee</Text>
                      <Text style={[styles.receiptVal, { color: theme.text }]} numberOfLines={1}>
                        {pendingTx.title}
                      </Text>
                    </View>

                    <View style={styles.receiptRow}>
                      <Text style={[styles.receiptLabel, { color: theme.subtle }]}>Category</Text>
                      <Text style={[styles.receiptVal, { color: theme.text }]}>
                        {pendingTx.category}
                      </Text>
                    </View>

                    <View style={styles.receiptRow}>
                      <Text style={[styles.receiptLabel, { color: theme.subtle }]}>Method</Text>
                      <Text style={[styles.receiptVal, { color: '#7c3aed', fontWeight: '800' }]}>
                        {pendingTx.paymentMethod}
                      </Text>
                    </View>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.confirmSaveBtn}
                  onPress={handleConfirmSave}
                  activeOpacity={0.8}
                >
                  <Text style={styles.confirmSaveBtnText}>
                    Save to My Hisab ✓
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ marginTop: 14 }}
                  onPress={onClose}
                >
                  <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
                    {paymentResult === 'success' ? 'Skip without saving' : "Not paid · don't save"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

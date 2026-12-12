import React from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from '../Touchable';
import { AppIcon } from '../AppIcon';
import { normalizePayeeUpi, POPULAR_UPI_HANDLES, UPI_APPS } from '../../services/upiService';
import { getBankNameFromUpi } from '../../services/phonepeContacts';
import * as Clipboard from 'expo-clipboard';
import { styles } from '../PhonePePaymentModal.styles';

export type TransferStepProps = {
  selectedContact: import('../../services/phonepeContacts').PhonePeContact | null;
  payeeName: string;
  payeeUpi: string;
  theme: import('../../theme/appTheme').AppTheme;
  isEditingUpi: boolean;
  setPayeeUpi: React.Dispatch<React.SetStateAction<string>>;
  setIsEditingUpi: React.Dispatch<React.SetStateAction<boolean>>;
  setStep: React.Dispatch<React.SetStateAction<"search" | "qr_scan" | "transfer" | "show_qr" | "waiting_return" | "confirm_save">>;
  handleSelectUpiSuffix: (suffix: string) => void;
  currency: string;
  currencyPrefix: string;
  amount: string;
  setAmount: React.Dispatch<React.SetStateAction<string>>;
  handleQuickAddAmount: (addVal: number) => void;
  categories: string[];
  category: string;
  setCategory: React.Dispatch<React.SetStateAction<string>>;
  note: string;
  setNote: React.Dispatch<React.SetStateAction<string>>;
  selectedApp: import('../../services/upiService').UpiAppChoice;
  setSelectedApp: React.Dispatch<React.SetStateAction<import('../../services/upiService').UpiAppChoice>>;
  isLaunching: boolean;
  handleProceedToPay: () => Promise<void>;
  isMerchantPayment: boolean;
  selectedAppName: string;
  qrPaymentError: string | null;
};

export function TransferStep({ selectedContact, payeeName, payeeUpi, theme, isEditingUpi, setPayeeUpi, setIsEditingUpi, setStep, handleSelectUpiSuffix, currency, currencyPrefix, amount, setAmount, handleQuickAddAmount, categories, category, setCategory, note, setNote, selectedApp, setSelectedApp, isLaunching, handleProceedToPay, isMerchantPayment, selectedAppName, qrPaymentError }: TransferStepProps) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      {/* Recipient Profile Card */}
      <View style={styles.recipientHeaderCard}>
        <View
          style={[
            styles.recipientAvatar,
            { backgroundColor: selectedContact?.avatarColor || '#5f259f' },
          ]}
        >
          <Text style={styles.recipientAvatarText}>
            {(payeeName || payeeUpi).charAt(0).toUpperCase()}
          </Text>
        </View>
    
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.recipientNameText, { color: theme.text }]} numberOfLines={1}>
            {payeeName || 'Payee'}
          </Text>
    
          {isEditingUpi ? (
            <TextInput
              style={[
                styles.editUpiInput,
                {
                  color: theme.text,
                  backgroundColor: theme.dark ? '#110c22' : '#ffffff',
                  borderColor: '#7c3aed',
                },
              ]}
              value={payeeUpi}
              onChangeText={setPayeeUpi}
              placeholder="user@bank"
              placeholderTextColor={theme.subtle}
              autoFocus
              onBlur={() => setIsEditingUpi(false)}
            />
          ) : (
            <TouchableOpacity
              onPress={() => setIsEditingUpi(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <Text style={[styles.recipientUpiText, { color: '#7c3aed' }]}>
                {payeeUpi}
              </Text>
              <Text style={{ fontSize: 12 }}>✏️</Text>
            </TouchableOpacity>
          )}
    
          <View style={styles.verifiedRow}>
            <Text style={{ fontSize: 11, color: theme.subtle, fontWeight: '700' }}>
              {getBankNameFromUpi(payeeUpi)} · check the name your UPI app shows before paying
            </Text>
          </View>
        </View>
    
        <TouchableOpacity
          onPress={() => setStep('search')}
          style={styles.changePayeeBtn}
        >
          <Text style={styles.changePayeeText}>Change</Text>
        </TouchableOpacity>
      </View>
    
      {/* Quick UPI Handle Selector Chips */}
      <View style={{ marginBottom: 14 }}>
        <Text style={[styles.inputLabel, { color: theme.subtle, fontSize: 11 }]}>
          QUICK UPI SUFFIX
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 4 }}>
          {POPULAR_UPI_HANDLES.map((suffix) => {
            const isActive = payeeUpi.toLowerCase().endsWith(suffix.toLowerCase());
            return (
              <TouchableOpacity
                key={suffix}
                onPress={() => handleSelectUpiSuffix(suffix)}
                style={[
                  styles.suffixChip,
                  {
                    backgroundColor: isActive ? '#5f259f' : (theme.dark ? '#1f1638' : '#f1f5f9'),
                    borderColor: isActive ? '#5f259f' : (theme.borderSoft || '#cbd5e1'),
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.suffixChipText, { color: isActive ? '#ffffff' : theme.text }]}>
                  {suffix}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    
      {/* Amount Input */}
      <View style={styles.inputGroup}>
        <Text style={[styles.inputLabel, { color: theme.text }]}>Enter Amount ({currency})</Text>
        <View
          style={[
            styles.amountInputRow,
            {
              backgroundColor: theme.dark ? '#1a1033' : '#f9f5ff',
              borderColor: '#7c3aed',
            },
          ]}
        >
          <Text style={[styles.currencySymbol, { color: '#7c3aed' }]}>{currencyPrefix}</Text>
          <TextInput
            style={[styles.amountTextInput, { color: theme.text }]}
            placeholder="0"
            placeholderTextColor={theme.subtle}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            autoFocus
          />
        </View>
    
        {/* Quick Amount Suggestion Chips */}
        <View style={styles.quickChipsRow}>
          {[100, 200, 500, 1000, 2000].map((val) => (
            <TouchableOpacity
              key={val}
              style={[
                styles.quickChip,
                {
                  backgroundColor: theme.dark ? '#271c47' : '#ede9fe',
                  borderColor: theme.dark ? '#4c3580' : '#ddd6fe',
                },
              ]}
              onPress={() => handleQuickAddAmount(val)}
              activeOpacity={0.7}
            >
              <Text style={[styles.quickChipText, { color: '#7c3aed' }]}>
                +{currencyPrefix}{val}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    
      {/* Category Selector */}
      <View style={styles.inputGroup}>
        <Text style={[styles.inputLabel, { color: theme.text }]}>Category</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categories.map((cat) => {
            const isSelected = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: isSelected
                      ? '#5f259f'
                      : theme.dark
                      ? '#1e1b2e'
                      : '#f1f5f9',
                    borderColor: isSelected ? '#5f259f' : theme.borderSoft || '#cbd5e1',
                  },
                ]}
                onPress={() => setCategory(cat)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    { color: isSelected ? '#ffffff' : theme.text },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    
      {/* Note / Message Input */}
      <View style={styles.inputGroup}>
        <Text style={[styles.inputLabel, { color: theme.text }]}>Add a Note (Optional)</Text>
        <TextInput
          style={[
            styles.noteInput,
            {
              backgroundColor: theme.dark ? '#1a1033' : '#f8fafc',
              color: theme.text,
              borderColor: theme.borderSoft || '#cbd5e1',
            },
          ]}
          placeholder="e.g. Chai, Groceries, Dinner split"
          placeholderTextColor={theme.subtle}
          value={note}
          onChangeText={setNote}
        />
      </View>
    
      {/* UPI Application Selector (6 Apps 3x2 Grid) */}
      <View style={styles.inputGroup}>
        <Text style={[styles.inputLabel, { color: theme.text }]}>Select Payment App</Text>
        <View style={styles.upiAppsGrid}>
          {UPI_APPS.map((appOpt) => {
            const isSelected = selectedApp === appOpt.id;
            return (
              <TouchableOpacity
                key={appOpt.id}
                style={[
                  styles.upiAppCardGrid,
                  {
                    backgroundColor: isSelected ? appOpt.bgColor : (theme.dark ? '#181230' : '#f8fafc'),
                    borderColor: isSelected ? appOpt.color : (theme.borderSoft || '#e2e8f0'),
                    borderWidth: isSelected ? 2 : 1,
                  },
                ]}
                onPress={() => setSelectedApp(appOpt.id)}
                activeOpacity={0.7}
              >
                <Text style={{ fontSize: 22 }}>{appOpt.icon}</Text>
                <Text
                  style={[
                    styles.upiAppName,
                    { color: isSelected ? appOpt.color : theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {appOpt.name}
                </Text>
                {isSelected && (
                  <View style={[styles.selectedCheckCircle, { backgroundColor: appOpt.color }]}>
                    <Text style={{ color: '#fff', fontSize: 9, fontWeight: '900' }}>✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    
      {/* Big Proceed To Pay Button */}
      <TouchableOpacity
        style={[
          styles.proceedPayBtn,
          { opacity: isLaunching || !amount.trim() ? 0.7 : 1 },
        ]}
        onPress={handleProceedToPay}
        disabled={isLaunching || !amount.trim()}
        activeOpacity={0.8}
      >
        <Text style={styles.proceedPayBtnText} numberOfLines={1} adjustsFontSizeToFit>
          {isLaunching
            ? 'OPENING PAYMENT APP...'
            : isMerchantPayment
            ? `PAY ${amount ? currencyPrefix + amount : ''}`
            : selectedApp === 'generic'
            ? 'COPY UPI ID & PAY'
            : `COPY UPI ID & OPEN ${selectedAppName.toUpperCase()}`}
        </Text>
        <AppIcon name="arrow-right" size={18} color="#ffffff" />
      </TouchableOpacity>
    
      {/* Alternate 1-Tap Options: Show QR or Copy & Open App */}
      <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 10 }}>
        <TouchableOpacity
          style={{
            flex: 1,
            backgroundColor: theme.dark ? '#221938' : '#ede9fe',
            paddingVertical: 12,
            paddingHorizontal: 8,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: '#7c3aed',
          }}
          onPress={() => {
            if (qrPaymentError) {
              Alert.alert('Check payment details', qrPaymentError);
              return;
            }
            setStep('show_qr');
          }}
          activeOpacity={0.8}
        >
          <Text style={{ fontSize: 16, marginBottom: 2 }}>📷</Text>
          <Text style={{ color: theme.dark ? '#c4b5fd' : '#5b21b6', fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
            Show QR Code
          </Text>
          <Text style={{ color: theme.subtle, fontSize: 10, textAlign: 'center' }}>
            Scan with any UPI app
          </Text>
        </TouchableOpacity>
    
        <TouchableOpacity
          style={{
            flex: 1,
            backgroundColor: theme.dark ? '#1c1c28' : '#f1f5f9',
            paddingVertical: 12,
            paddingHorizontal: 8,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: theme.borderSoft || '#cbd5e1',
          }}
          onPress={async () => {
            const copied = normalizePayeeUpi(payeeUpi);
            if (!copied) return;
            await Clipboard.setStringAsync(copied).catch(() => undefined);
            Alert.alert('UPI ID copied', copied);
          }}
          activeOpacity={0.8}
        >
          <Text style={{ fontSize: 16, marginBottom: 2 }}>📋</Text>
          <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
            Copy UPI ID
          </Text>
          <Text style={{ color: theme.subtle, fontSize: 10, textAlign: 'center' }}>
            Paste in any UPI app
          </Text>
        </TouchableOpacity>
      </View>
    
      {/* Hint Notice */}
      <View style={styles.securityNoticeRow}>
        <Text style={styles.securityNoticeIcon}>🔒</Text>
        <Text style={[styles.securityNoticeText, { color: theme.subtle }]}>
          {isMerchantPayment
            ? 'You approve the payment inside your UPI app. Wellth reads the result and offers to save it to your ledger.'
            : `UPI apps block pre-filled payments to people from other apps, so Wellth copies the UPI ID and opens ${selectedApp === 'generic' ? 'your UPI app' : selectedAppName}. Paste it there, enter ${amount ? currencyPrefix + amount : 'the amount'} and pay.`}
        </Text>
      </View>
    </ScrollView>
  );
}

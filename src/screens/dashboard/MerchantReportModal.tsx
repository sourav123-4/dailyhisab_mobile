import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { money } from '../../components/UI';
import { styles } from '../DashboardScreen.styles';

export type MerchantReportModalProps = {
  activeReportModal: "merchant" | "yearly" | "bank_csv" | null;
  setActiveReportModal: React.Dispatch<React.SetStateAction<"merchant" | "yearly" | "bank_csv" | null>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  transactionsToDisplay: import('../../types/index').Transaction[];
  state: import('../../types/index').HisabState;
};

export function MerchantReportModal({ activeReportModal, setActiveReportModal, sheetBottomPadding, theme, transactionsToDisplay, state }: MerchantReportModalProps) {
  return (
    <Modal
      visible={activeReportModal === 'merchant'}
      transparent
      statusBarTranslucent navigationBarTranslucent
      animationType="slide"
      onRequestClose={() => setActiveReportModal(null)}
    >
      <Pressable style={styles.modalBackdrop} onPress={() => setActiveReportModal(null)}>
        <Pressable
          style={[
            styles.modalCard,
            {
              paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
          onPress={e => e.stopPropagation()}
        >
          <View style={styles.modalHandleBar} />
          <View style={styles.modalHeaderRow}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              🏪 Merchant & Payee Report
            </Text>
            <TouchableOpacity
              onPress={() => setActiveReportModal(null)}
              style={styles.modalCloseBtn}
            >
              <AppIcon name="close" size={16} color={theme.subtle} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.modalSub, { color: theme.subtle }]}>
            Top merchants and recipients recorded in your transactions:
          </Text>
    
          <ScrollView style={styles.modalScrollList} keyboardShouldPersistTaps="always">
            {transactionsToDisplay
              .filter(t => t.type === 'expense')
              .slice(0, 8)
              .map((t, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.merchantItemRow,
                    { borderColor: theme.borderSoft || '#e2e8f0' },
                  ]}
                >
                  <View>
                    <Text
                      style={[styles.merchantName, { color: theme.text }]}
                    >
                      {t.title}
                    </Text>
                    <Text
                      style={[styles.merchantCategory, { color: theme.subtle }]}
                    >
                      {t.category} • {t.paymentMethod}
                    </Text>
                  </View>
                  <Text style={[styles.merchantAmount, { color: theme.danger }]}>
                    -{money(t.amount, state.currency)}
                  </Text>
                </View>
              ))}
          </ScrollView>
    
          <TouchableOpacity
            onPress={() => setActiveReportModal(null)}
            style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.modalDoneBtnText}>Close Report</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

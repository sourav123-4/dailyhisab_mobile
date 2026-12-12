import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { money } from '../../components/UI';
import { styles } from '../DashboardScreen.styles';

export type YearlyReportModalProps = {
  activeReportModal: "merchant" | "yearly" | "bank_csv" | null;
  setActiveReportModal: React.Dispatch<React.SetStateAction<"merchant" | "yearly" | "bank_csv" | null>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  state: import('../../types/index').HisabState;
  momTrendData: { month: string; income: number; outflow: number; }[];
};

export function YearlyReportModal({ activeReportModal, setActiveReportModal, sheetBottomPadding, theme, state, momTrendData }: YearlyReportModalProps) {
  return (
    <Modal
      visible={activeReportModal === 'yearly'}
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
              📅 2026 Annual Cash Flow
            </Text>
            <TouchableOpacity
              onPress={() => setActiveReportModal(null)}
              style={styles.modalCloseBtn}
            >
              <AppIcon name="close" size={16} color={theme.subtle} />
            </TouchableOpacity>
          </View>
    
          <View style={styles.yearlyStatsRow}>
            <View style={styles.yearlyStatBox}>
              <Text style={styles.yearlyStatLabel}>Annual Inflow</Text>
              <Text style={[styles.yearlyStatValGreen, { color: theme.success }]}>
                {money(178200, state.currency)}
              </Text>
            </View>
            <View style={styles.yearlyStatBox}>
              <Text style={styles.yearlyStatLabel}>Annual Outflow</Text>
              <Text style={[styles.yearlyStatValRed, { color: theme.danger }]}>
                {money(175144, state.currency)}
              </Text>
            </View>
          </View>
    
          <Text style={[styles.modalSub, { color: theme.subtle }]}>
            Monthly Trend Breakdown:
          </Text>
          <ScrollView style={styles.modalScrollList} keyboardShouldPersistTaps="always">
            {momTrendData.map((m, idx) => (
              <View
                key={idx}
                style={[
                  styles.yearlyRow,
                  { borderColor: theme.borderSoft || '#e2e8f0' },
                ]}
              >
                <Text style={[styles.yearlyMonthText, { color: theme.text }]}>
                  {m.month}
                </Text>
                <Text style={{ color: theme.success, fontWeight: '700' }}>
                  +{money(m.income, state.currency)}
                </Text>
                <Text style={{ color: theme.danger, fontWeight: '700' }}>
                  -{money(m.outflow, state.currency)}
                </Text>
              </View>
            ))}
          </ScrollView>
    
          <TouchableOpacity
            onPress={() => setActiveReportModal(null)}
            style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.modalDoneBtnText}>Done</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

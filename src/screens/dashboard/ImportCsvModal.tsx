import React from 'react';
import { Alert, Modal, Pressable, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { styles } from '../DashboardScreen.styles';

export type ImportCsvModalProps = {
  activeReportModal: "merchant" | "yearly" | "bank_csv" | null;
  setActiveReportModal: React.Dispatch<React.SetStateAction<"merchant" | "yearly" | "bank_csv" | null>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
};

export function ImportCsvModal({ activeReportModal, setActiveReportModal, sheetBottomPadding, theme }: ImportCsvModalProps) {
  return (
    <Modal
      visible={activeReportModal === 'bank_csv'}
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
              📥 Import Bank CSV
            </Text>
            <TouchableOpacity
              onPress={() => setActiveReportModal(null)}
              style={styles.modalCloseBtn}
            >
              <AppIcon name="close" size={16} color={theme.subtle} />
            </TouchableOpacity>
          </View>
    
          <Text style={[styles.modalSub, { color: theme.subtle }]}>
            Supports statements from HDFC, SBI, ICICI, Axis, and standard UPI
            passbooks.
          </Text>
    
          <View
            style={[
              styles.csvGuideBox,
              {
                backgroundColor: theme.primarySoft,
              },
            ]}
          >
            <Text
              style={[
                styles.csvGuideTitle,
                { color: theme.primary },
              ]}
            >
              Expected Columns:
            </Text>
            <Text
              style={[
                styles.csvGuideCode,
                { color: theme.muted },
              ]}
            >
              Date, Description, Amount, Type (CR/DR)
            </Text>
          </View>
    
          <TouchableOpacity
            onPress={() => {
              setActiveReportModal(null);
              Alert.alert(
                'CSV Template Ready',
                'Select any bank CSV export file from device storage to auto-map records.',
              );
            }}
            style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.modalDoneBtnText}>Browse & Import CSV</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

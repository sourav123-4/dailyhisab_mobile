import React from 'react';
import { Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { styles } from '../InvestmentsScreen.styles';

export type SipsTabProps = {
  activeSubTab: "holdings" | "sips" | "allocation" | "analytics";
  theme: import('../../theme/appTheme').AppTheme;
  portfolioStats: { totalCurrent: number; totalInvested: number; totalMonthlySip: number; activeSipCount: number; netGain: number; returnPercent: number; isPositive: boolean; holdingsCount: number; };
  state: import('../../types/index').HisabState;
  handleMarkAllSipsDone: () => void;
  activeSipsList: import('../../types/index').Investment[];
  openAddModal: () => void;
  thisMonth: string;
  handlePaySipAction: (inv: import('../../types/index').Investment) => void;
  handleToggleStatus: (inv: import('../../types/index').Investment) => void;
};

export function SipsTab({ activeSubTab, theme, portfolioStats, state, handleMarkAllSipsDone, activeSipsList, openAddModal, thisMonth, handlePaySipAction, handleToggleStatus }: SipsTabProps) {
  return (
    <>{activeSubTab === 'sips' && (
      <View style={styles.listContainer}>
        {/* SIP Summary Announcement Banner with Batch Action */}
        <View
          style={[
            styles.sipBannerCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.primarySoft,
            },
          ]}
        >
          <View style={styles.sipBannerLeft}>
            <Text style={{ fontSize: 24 }}>🔄</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sipBannerTitle, { color: theme.primary }]}>
                Monthly SIP Tracker
              </Text>
              <Text style={[styles.sipBannerSub, { color: theme.subtle }]}>
                {money(portfolioStats.totalMonthlySip, state.currency)} / mo across {portfolioStats.activeSipCount} funds
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={handleMarkAllSipsDone}
            style={[styles.markAllSipsDoneBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.85}
          >
            <Text style={styles.markAllSipsDoneBtnText}>✨ Mark All Done</Text>
          </TouchableOpacity>
        </View>
    
        {activeSipsList.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <Text style={{ fontSize: 32 }}>🔄</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No Active SIPs</Text>
            <Text style={[styles.emptySub, { color: theme.subtle }]}>
              Add a monthly SIP amount to any investment to track it here.
            </Text>
            <TouchableOpacity onPress={openAddModal} style={[styles.addNewAssetBtn, { backgroundColor: theme.primary }]}>
              <Text style={styles.addNewAssetBtnText}>+ Start New SIP</Text>
            </TouchableOpacity>
          </View>
        ) : (
          activeSipsList.map(sipInv => {
            const isPaidThisMonth = sipInv.lastPaidMonth === thisMonth;
            const isCompleted = sipInv.status === 'completed';
    
            return (
              <View
                key={sipInv.id}
                style={[
                  styles.sipItemCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: isPaidThisMonth
                      ?theme.successSoft: theme.borderSoft || theme.border,
                  },
                ]}
              >
                <View style={styles.sipItemTopRow}>
                  <View style={styles.sipItemInfo}>
                    <Text style={[styles.sipItemFundName, { color: theme.text }]}>
                      {sipInv.name}
                    </Text>
                    <Text style={[styles.sipItemSchedule, { color: theme.subtle }]}>
                      Platform: <Text style={{ fontWeight: '700', color: theme.text }}>{sipInv.platform || 'Groww'}</Text> • Due: 5th of Month
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.sipActiveStatusPill,
                      isPaidThisMonth
                        ? { backgroundColor: '#dcfce7', borderColor: '#86efac', borderWidth: 1 }
                        : { backgroundColor: theme.primarySoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sipActiveStatusText,
                        { color: isPaidThisMonth ? theme.success : theme.primary },
                      ]}
                    >
                      {isPaidThisMonth ? 'Paid this Month ✅' : 'Pending Due ⏰'}
                    </Text>
                  </View>
                </View>
    
                <View
                  style={[
                    styles.sipItemBottomRow,
                    { borderTopColor: theme.borderSoft || 'rgba(148, 163, 184, 0.12)' },
                  ]}
                >
                  <View>
                    <Text style={[styles.sipAmountLabel, { color: theme.subtle }]}>Monthly Installment</Text>
                    <Text style={[styles.sipAmountVal, { color: theme.primary }]}>
                      {money(sipInv.monthlySip, state.currency)} / mo
                    </Text>
                  </View>
    
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <TouchableOpacity
                      onPress={() => handlePaySipAction(sipInv)}
                      style={[
                        styles.logSipInstallmentBtn,
                        isPaidThisMonth && { backgroundColor: theme.success },
                      ]}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.logSipInstallmentBtnText}>
                        {isPaidThisMonth ? '✓ Paid for Month' : '⚡ Log Installment'}
                      </Text>
                    </TouchableOpacity>
    
                    <TouchableOpacity
                      onPress={() => handleToggleStatus(sipInv)}
                      style={[
                        styles.iconOnlyActionBtn,
                        {
                          backgroundColor: isCompleted ? '#dcfce7' : (theme.surfaceAlt || 'rgba(148, 163, 184, 0.1)'),
                          borderColor: isCompleted ? '#86efac' : (theme.borderSoft || theme.border),
                        },
                      ]}
                      activeOpacity={0.7}
                    >
                      <AppIcon name="check" size={11} color={isCompleted ? theme.success : theme.text} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>
    )}</>
  );
}

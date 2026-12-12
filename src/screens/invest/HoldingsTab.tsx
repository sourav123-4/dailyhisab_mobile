import React from 'react';
import { depositInfo } from '../../utils/depositMath';
import { isSavingsBox, RD_CATEGORY } from '../../utils/investmentEntry';
import { Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { formatRecordDate, localDateISO } from '../../utils/date';
import { styles } from '../InvestmentsScreen.styles';

export type HoldingsTabProps = {
  activeSubTab: "holdings" | "sips" | "allocation" | "analytics";
  filteredInvestments: import('../../types/index').Investment[];
  theme: import('../../theme/appTheme').AppTheme;
  searchQuery: string;
  openAddModal: () => void;
  getAssetColorTheme: (category?: string | undefined, platform?: string | undefined, name?: string | undefined) => { bg: string; lightBg: string; color: string; emoji: string; };
  state: import('../../types/index').HisabState;
  addToBox: ((inv: import('../../types/index').Investment, amount: number) => void) | undefined;
  takeFromBox: ((inv: import('../../types/index').Investment, amount: number) => void) | undefined;
  setBoxPrompt: React.Dispatch<React.SetStateAction<{ inv: import('../../types/index').Investment; mode: "add" | "take"; } | null>>;
  handleToggleStatus: (inv: import('../../types/index').Investment) => void;
  handlePaySipAction: (inv: import('../../types/index').Investment) => void;
  openEditModal: (inv: import('../../types/index').Investment) => void;
  handleDeleteInvestment: (inv: import('../../types/index').Investment) => void;
};

export function HoldingsTab({ activeSubTab, filteredInvestments, theme, searchQuery, openAddModal, getAssetColorTheme, state, addToBox, takeFromBox, setBoxPrompt, handleToggleStatus, handlePaySipAction, openEditModal, handleDeleteInvestment }: HoldingsTabProps) {
  return (
    <>{activeSubTab === 'holdings' && (
      <View style={styles.listContainer}>
        {filteredInvestments.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <Text style={{ fontSize: 32 }}>💼</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No Investments Found</Text>
            <Text style={[styles.emptySub, { color: theme.subtle }]}>
              {searchQuery ? 'Try adjusting your search query' : 'Tap "Add Asset" to log your first investment.'}
            </Text>
            <TouchableOpacity onPress={openAddModal} style={[styles.addNewAssetBtn, { backgroundColor: theme.primary }]}>
              <Text style={styles.addNewAssetBtnText}>Add First Asset</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredInvestments.map(inv => {
            const curVal = Number(inv.currentValue) || 0;
            const invVal = Number(inv.totalInvested) || curVal;
            const retAmt = curVal - invVal;
            const retPct = invVal > 0 ? (retAmt / invVal) * 100 : 0;
            const isPos = retAmt >= 0;
            const isCompleted = inv.status === 'completed';
            const assetTheme = getAssetColorTheme(inv.category, inv.platform, inv.name);
    
            return (
              <View
                key={inv.id}
                style={[
                  styles.assetCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: isCompleted
                      ?theme.successSoft: theme.borderSoft || theme.border,
                  },
                ]}
              >
                {/* Top Row: Avatar + Name + Current Value */}
                <View style={styles.assetCardMainRow}>
                  {/* Category / Platform Icon */}
                  <View
                    style={[
                      styles.assetAvatarCircle,
                      {
                        backgroundColor: assetTheme.lightBg,
                        borderColor: assetTheme.bg,
                      },
                    ]}
                  >
                    <Text style={styles.assetAvatarEmoji}>{assetTheme.emoji}</Text>
                  </View>
    
                  {/* Info Column */}
                  <View style={styles.assetInfoCol}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.assetNameText, { color: theme.text, flex: 1 }]} numberOfLines={1}>
                        {inv.name}
                      </Text>
                      {isCompleted && (
                        <View style={styles.completedBadgePill}>
                          <Text style={[styles.completedBadgeText, { color: theme.success }]}>All Done ✅</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.assetPillsRow}>
                      <View style={[styles.categoryBadgePill, { backgroundColor: theme.surfaceAlt || '#f1f5f9' }]}>
                        <Text style={[styles.categoryBadgeText, { color: theme.subtle }]}>
                          {inv.category || 'Asset'}
                        </Text>
                      </View>
                      <View style={[styles.platformBadgePill, { backgroundColor: theme.surfaceAlt || '#f1f5f9' }]}>
                        <Text style={[styles.platformBadgeText, { color: theme.subtle }]}>
                          {inv.platform || 'Direct'}
                        </Text>
                      </View>
                      {Number(inv.monthlySip) > 0 && (
                        <View style={styles.sipBadgePill}>
                          <Text style={[styles.sipBadgeText, { color: theme.primary }]}>
                            {money(inv.monthlySip, state.currency)}/mo {inv.category === RD_CATEGORY ? 'RD' : 'SIP'}
                          </Text>
                        </View>
                      )}
                    </View>
                    {(() => {
                      // FD / RD: rate, maturity date and amount
                      const dep = depositInfo(inv, localDateISO());
                      if (!dep) return null;
                      return (
                        <Text style={[styles.depositLine, { color: dep.matured ? theme.success : theme.muted }]} numberOfLines={2}>
                          {inv.interestRate}% a year · {dep.matured ? 'matured' : 'matures'} {formatRecordDate(dep.maturityDate).label} · {money(dep.maturityValue, state.currency)}
                        </Text>
                      );
                    })()}
                  </View>
    
                  {/* Value & Gain Column (a savings box shows what is saved, not returns) */}
                  <View style={styles.assetValueCol}>
                    <Text style={[styles.assetCurrentValText, { color: theme.text }]}>
                      {money(curVal, state.currency)}
                    </Text>
                    {isSavingsBox(inv) ? (
                      <Text style={[styles.assetGainText, { color: theme.muted }]}>
                        {inv.targetAmount ? `of ${money(inv.targetAmount, state.currency)}` : 'saved'}
                      </Text>
                    ) : (
                    <Text
                      style={[
                        styles.assetGainText,
                        { color: isPos ? theme.success : theme.danger },
                      ]}
                    >
                      {isPos ? '+' : ''}
                      {money(retAmt, state.currency)} ({isPos ? '+' : ''}{retPct.toFixed(1)}%)
                    </Text>
                    )}
                  </View>
                </View>
    
                {isSavingsBox(inv) && inv.targetAmount ? (
                  <View style={{ paddingHorizontal: 2, marginTop: 10, gap: 4 }}>
                    <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.surfaceAlt, overflow: 'hidden' }}>
                      <View style={{ height: 8, borderRadius: 4, backgroundColor: curVal >= inv.targetAmount ? theme.success : theme.primary, width: `${Math.min(100, Math.round((curVal / inv.targetAmount) * 100))}%` }} />
                    </View>
                    <Text style={{ color: curVal >= inv.targetAmount ? theme.success : theme.muted, fontSize: 12, fontWeight: '700' }}>
                      {curVal >= inv.targetAmount
                        ? 'Target reached 🎉'
                        : `${Math.round((curVal / inv.targetAmount) * 100)}% · ${money(inv.targetAmount - curVal, state.currency)} to go`}
                    </Text>
                  </View>
                ) : null}
    
                {/* Bottom Strip: Invested Cost Basis & Action Buttons */}
                <View
                  style={[
                    styles.assetBottomStrip,
                    { borderTopColor: theme.borderSoft || 'rgba(148, 163, 184, 0.12)' },
                  ]}
                >
                  <Text style={[styles.investedCostText, { color: theme.subtle }]}>
                    Invested: <Text style={{ fontWeight: '700', color: theme.text }}>{money(invVal, state.currency)}</Text>
                  </Text>
    
                  <View style={styles.assetActionsRow}>
                    {isSavingsBox(inv) && addToBox && takeFromBox ? (
                      <>
                        <TouchableOpacity
                          onPress={() => setBoxPrompt({ inv, mode: 'add' })}
                          style={[styles.paySipMiniBtn, { backgroundColor: theme.primary }]}
                          activeOpacity={0.8}
                          accessibilityLabel={`Add money to ${inv.name}`}
                        >
                          <Text style={styles.paySipMiniBtnText}>+ Add money</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setBoxPrompt({ inv, mode: 'take' })}
                          style={[styles.toggleStatusMiniBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                          activeOpacity={0.8}
                          accessibilityLabel={`Take money out of ${inv.name}`}
                        >
                          <Text style={[styles.toggleStatusMiniBtnText, { color: theme.text }]}>Take out</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                    <>
                    {/* Mark Done / Reactivate Button */}
                    <TouchableOpacity
                      onPress={() => handleToggleStatus(inv)}
                      style={[
                        styles.toggleStatusMiniBtn,
                        isCompleted
                          ? { backgroundColor: theme.successSoft, borderColor: '#86efac' }
                          : { backgroundColor: theme.surface, borderColor: '#ddd6fe' },
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.toggleStatusMiniBtnText,
                          { color: isCompleted ? theme.success : theme.primary },
                        ]}
                      >
                        {isCompleted ? '↺ Reactivate' : '✓ Mark Done'}
                      </Text>
                    </TouchableOpacity>
    
                    {Number(inv.monthlySip) > 0 && (
                      <TouchableOpacity
                        onPress={() => handlePaySipAction(inv)}
                        style={[styles.paySipMiniBtn, { backgroundColor: theme.primary }]}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.paySipMiniBtnText}>{inv.category === RD_CATEGORY ? '⚡ Pay RD' : '⚡ Pay SIP'}</Text>
                      </TouchableOpacity>
                    )}
                    </>
                    )}
    
                    <TouchableOpacity
                      onPress={() => openEditModal(inv)}
                      style={[
                        styles.iconOnlyActionBtn,
                        {
                          backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.1)',
                          borderColor: theme.borderSoft || theme.border,
                        },
                      ]}
                      activeOpacity={0.7}
                    >
                      <AppIcon name="edit" size={11} color={theme.text} />
                    </TouchableOpacity>
    
                    <TouchableOpacity
                      onPress={() => handleDeleteInvestment(inv)}
                      style={[
                        styles.iconOnlyActionBtn,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.dangerSoft,
                        },
                      ]}
                      activeOpacity={0.7}
                    >
                      <AppIcon name="trash" size={11} color={theme.danger} />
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

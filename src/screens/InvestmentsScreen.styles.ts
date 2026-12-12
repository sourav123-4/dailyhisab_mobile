import { Platform, StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  maturityBox: { borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 12 },
  maturityLabel: { fontSize: 12, fontWeight: '700' },
  maturityValue: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  maturitySub: { fontSize: 12, fontWeight: '700', marginTop: 1 },
  depositLine: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  deductRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 14 },
  deductTitle: { fontSize: 14, fontWeight: '800' },
  deductSub: { fontSize: 12, marginTop: 3, lineHeight: 16 },
  deductToggle: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  deductKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#ffffff' },
  container: {
    gap: 14,
    paddingBottom: 24,
  },

  /* 1. PORTFOLIO WEALTH HERO CARD */
  heroCard: {
    backgroundColor: '#3b0764',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#3b0764',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.25)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroBadgeIcon: {
    fontSize: 14,
  },
  heroBadgeText: {
    color: '#ddd6fe',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  heroStatusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  heroAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  gainBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 3,
  },
  gainBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  heroMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 2,
  },
  heroMetricCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroMetricLabel: {
    color: '#c4b5fd',
    fontSize: 10.5,
    fontWeight: '600',
  },
  heroMetricVal: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  heroMetricDivider: {
    width: 1,
    height: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  allocationBarTrack: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 2,
    gap: 2,
  },
  allocationSegment: {
    height: '100%',
    borderRadius: 2,
  },

  /* 2. TOP 3 KPI SUMMARY CARDS */
  kpiCardsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  kpiIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiIconEmoji: {
    fontSize: 14,
  },
  kpiTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  kpiAmountBlue: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiAmountPurple: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiAmountGreen: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiSubText: {
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 12,
  },

  /* 3. SECTION CONTROL HEADER & SUB-TABS */
  controlCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionSubHeading: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  addNewAssetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: 12,
    gap: 5,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  addNewAssetBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  subTabsScrollContent: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
    paddingRight: 24,
  },
  subTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    gap: 5,
  },
  subTabPillIcon: {
    fontSize: 12,
  },
  subTabPillText: {
    fontSize: 12,
  },
  searchAndPlatformFilterBox: {
    gap: 8,
    marginTop: -2,
  },
  searchBarBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 40,
    gap: 8,
  },
  searchInputText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    paddingVertical: 0,
  },
  platformChipsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  platformChip: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 9,
  },
  platformChipText: {
    fontSize: 11,
  },

  /* 4. ASSET HOLDINGS LIST */
  listContainer: {
    gap: 10,
  },
  assetCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  assetCardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  assetAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assetAvatarEmoji: {
    fontSize: 18,
  },
  assetInfoCol: {
    flex: 1,
    gap: 3,
  },
  assetNameText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  assetPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  categoryBadgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  platformBadgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  platformBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  sipBadgePill: {
    backgroundColor: '#f5f3ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sipBadgeText: {
    color: '#7c3aed',
    fontSize: 9.5,
    fontWeight: '800',
  },
  assetValueCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  assetCurrentValText: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  assetGainText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  assetBottomStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  investedCostText: {
    fontSize: 11,
  },
  assetActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paySipMiniBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  paySipMiniBtnText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '800',
  },
  iconOnlyActionBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* 5. SIP TRACKER TAB */
  sipBannerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sipBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sipBannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  sipBannerSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  sipNextDebitBadge: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sipNextDebitText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  sipItemCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sipItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sipItemInfo: {
    flex: 1,
    gap: 2,
  },
  sipItemFundName: {
    fontSize: 14,
    fontWeight: '800',
  },
  sipItemSchedule: {
    fontSize: 11,
    fontWeight: '500',
  },
  sipActiveStatusPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  sipActiveStatusText: {
    color: '#15803d',
    fontSize: 10.5,
    fontWeight: '800',
  },
  sipItemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  sipAmountLabel: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  sipAmountVal: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 1,
  },
  logSipInstallmentBtn: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  logSipInstallmentBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },

  /* 6. ALLOCATION TAB */
  allocationCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  allocationCardHeader: {
    gap: 2,
    paddingBottom: 4,
  },
  allocationCardTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  allocationCardSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  allocationBarsList: {
    gap: 10,
  },
  allocationRow: {
    gap: 5,
  },
  allocationRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  allocationName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  allocationVal: {
    fontSize: 12,
    fontWeight: '600',
  },
  allocationProgressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    overflow: 'hidden',
  },
  allocationProgressBar: {
    height: '100%',
    borderRadius: 4,
  },

  /* 7. ANALYTICS & COMPOUNDING */
  analyticsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 14,
  },
  analyticsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  analyticsTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  analyticsSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  projectionsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  projectionBox: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  projectionYear: {
    fontSize: 12,
    fontWeight: '800',
  },
  projectionAmount: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  projectionGain: {
    fontSize: 10,
    fontWeight: '700',
  },

  /* Empty State */
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 6,
  },

  /* 8. MODAL SHEET */
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
  },
  modalSheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    gap: 12,
    maxHeight: '90%',
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  modalHandleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94a3b8',
    opacity: 0.4,
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.15)',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  modalSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSection: {
    gap: 6,
    marginBottom: 8,
  },
  modalFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  categoryChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categorySelectChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  categorySelectChipText: {
    fontSize: 11.5,
  },
  twoColsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickPresetsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: -4,
    marginBottom: 8,
  },
  quickPresetChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  quickPresetText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 2,
  },
  statusChip: {
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusChipText: {
    fontSize: 11.5,
  },
  completedBadgePill: {
    backgroundColor: '#dcfce7',
    borderColor: '#86efac',
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  completedBadgeText: {
    color: '#15803d',
    fontSize: 9.5,
    fontWeight: '800',
  },
  toggleStatusMiniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  toggleStatusMiniBtnText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  markAllSipsDoneBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  markAllSipsDoneBtnText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
});

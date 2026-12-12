import { Platform, StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  emiSuggest: { borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, marginTop: 10 },
  emiSuggestText: { fontSize: 13, fontWeight: '800' },
  emiWarn: { fontSize: 12, fontWeight: '700', marginTop: 10 },
  planBox: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10 },
  planTitle: { fontSize: 14, fontWeight: '800' },
  planSub: { fontSize: 12, marginTop: 3, lineHeight: 16 },
  loanPlanLine: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  creditRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 14 },
  creditToggle: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  creditKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#ffffff' },
  container: {
    gap: 14,
    paddingBottom: 24,
  },

  /* 1. HERO TOTAL REMAINING CARD */
  heroCard: {
    backgroundColor: '#3b0764',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#3b0764',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    gap: 8,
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
  eyeToggle: {
    padding: 4,
  },
  heroAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  heroSubText: {
    color: '#c4b5fd',
    fontSize: 12,
    fontWeight: '500',
  },
  heroProgressTrack: {
    height: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 4,
  },
  heroProgressFill: {
    height: '100%',
    backgroundColor: '#4ade80',
    borderRadius: 4,
  },
  heroFootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  heroFootText: {
    color: '#ddd6fe',
    fontSize: 11,
    fontWeight: '600',
  },
  heroFootPercent: {
    color: '#4ade80',
    fontSize: 11.5,
    fontWeight: '800',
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
  kpiAmountPurple: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiAmountRed: {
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

  /* 3. SECTION CONTROL & SUBTABS */
  cardDuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardDuesName: {
    fontSize: 14,
    fontWeight: '700',
  },
  cardPayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cardPayBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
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
  addNewLoanBtn: {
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
  addNewLoanBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  subTabsScrollContent: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
    paddingRight: 20,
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
  searchAndLenderFilterBox: {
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
  lenderChipsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lenderChip: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 9,
  },
  lenderChipText: {
    fontSize: 11,
  },

  /* 4. LOAN CARDS LIST */
  listContainer: {
    gap: 10,
  },
  loanCard: {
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
  loanCardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loanAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loanAvatarEmoji: {
    fontSize: 18,
  },
  loanInfoCol: {
    flex: 1,
    gap: 3,
  },
  loanNameText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  loanPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  lenderBadgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  lenderBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emiDayBadgePill: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  emiDayBadgeText: {
    color: '#e11d48',
    fontSize: 9.5,
    fontWeight: '800',
  },
  activeStatusPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  activeStatusText: {
    color: '#15803d',
    fontSize: 10,
    fontWeight: '900',
  },  paidOffStatusPill: {
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    borderColor: 'rgba(148, 163, 184, 0.4)',
  },
  paidOffStatusText: {
    color: '#94a3b8',
  },
  paidOffNote: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  loanAmountsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  loanAmountCol: {
    gap: 2,
  },
  loanAmountLabel: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  loanAmountValRed: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  loanAmountValPurple: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  repaymentProgressBox: {
    gap: 4,
  },
  repaymentProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    overflow: 'hidden',
  },
  repaymentProgressBar: {
    height: '100%',
    borderRadius: 3,
  },
  repaymentProgressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  repaymentProgressText: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  repaymentProgressPercent: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  loanBottomStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  payEmiActionBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  payEmiActionBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  loanMicroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconOnlyActionBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* 5. EMI SCHEDULE */
  scheduleBannerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scheduleBannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  scheduleBannerSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  scheduleItemCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scheduleItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  scheduleDateBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleDateDay: {
    color: '#e11d48',
    fontSize: 14,
    fontWeight: '900',
  },
  scheduleDateMonth: {
    color: '#e11d48',
    fontSize: 8.5,
    fontWeight: '800',
  },
  scheduleLoanName: {
    fontSize: 13,
    fontWeight: '800',
  },
  scheduleLender: {
    fontSize: 11,
    marginTop: 1,
  },
  scheduleItemRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  scheduleAmount: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  payEmiMiniBtn: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  payEmiMiniBtnText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },

  /* 6. STRATEGY */
  strategyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  strategyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  strategyTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  strategySub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  strategyList: {
    gap: 8,
  },
  strategyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.1)',
  },
  strategyRankCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  strategyRankText: {
    color: '#7c3aed',
    fontSize: 11,
    fontWeight: '800',
  },
  strategyLoanName: {
    fontSize: 13,
    fontWeight: '700',
  },
  strategyRemainingText: {
    fontSize: 11,
  },
  strategyEmiBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  strategyEmiText: {
    fontSize: 11,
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

  /* 7. MODAL SHEET */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalBackdropPressable: {
    flex: 1,
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    gap: 12,
    maxHeight: '88%',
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
  lenderChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  lenderSelectChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  lenderSelectChipText: {
    fontSize: 11.5,
  },
  twoColsRow: {
    flexDirection: 'row',
    gap: 10,
  },
});

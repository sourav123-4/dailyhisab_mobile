import { Platform, StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: { gap: 14, paddingBottom: 24 },

  // Hero Card
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: { flex: 1, minWidth: 0 },
  heroKicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: '#a7f3d0',
  },
  heroMainAmount: {
    fontSize: 27,
    fontWeight: '900',
    color: '#ffffff',
    marginTop: 2,
  },
  heroSubText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.75)',
    marginTop: 2,
  },
  heroTrackWrap: {
    marginTop: 14,
    gap: 5,
  },
  heroTrackHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroTrackLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#a7f3d0',
  },
  heroTrackVal: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#ffffff',
  },
  heroTrackBg: {
    height: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  heroTrackFill: {
    height: '100%',
    borderRadius: 99,
  },
  heroFooter: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  heroFooterText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#d1fae5',
  },

  // KPI Row
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    alignItems: 'flex-start',
    minHeight: 88,
  },
  kpiIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  kpiValue: {
    fontSize: 14.5,
    fontWeight: '900',
    lineHeight: 19,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    marginTop: 2,
    letterSpacing: 0.2,
  },

  // Subtabs
  subtabContainer: {
    marginTop: 2,
  },
  subtabScroll: {
    gap: 8,
    paddingVertical: 2,
    paddingRight: 20,
  },
  subtabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  subtabPillActive: {
    borderWidth: 1,
  },
  subtabText: {
    fontSize: 12,
    fontWeight: '800',
  },

  // Search & Add row
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginTop: 2,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    padding: 0,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 12,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },

  // Records list
  listContainer: {
    gap: 12,
  },
  recordCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  recordHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recordIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordHeadMain: {
    flex: 1,
    minWidth: 0,
  },
  recordTitle: {
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 19,
  },
  recordTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  monthTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  monthTagText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  receivedText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 99,
  },
  statusBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },

  // Money Section
  moneySection: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  moneyCol: {
    flex: 1,
    minWidth: 0,
  },
  moneyDivider: {
    width: 1,
    height: '80%',
    backgroundColor: 'rgba(150, 150, 150, 0.2)',
    marginHorizontal: 10,
  },
  moneyLabel: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  netAmountText: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  deductAmountText: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },

  // Meta Row
  metaRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metaPill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  metaLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  metaVal: {
    fontSize: 12.5,
    fontWeight: '900',
    marginTop: 2,
  },

  // Card Track
  cardTrackWrap: {
    gap: 4,
  },
  cardTrackBg: {
    height: 5,
    borderRadius: 99,
    overflow: 'hidden',
  },
  cardTrackFill: {
    height: '100%',
    borderRadius: 99,
  },

  // Card Actions
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'flex-end',
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickActionText: {
    fontSize: 12,
    fontWeight: '900',
  },
  creditedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
  },
  creditedPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  deleteIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Tax Section
  taxSection: {
    gap: 12,
  },
  taxSummaryCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  taxSummaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  taxSummaryIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taxSummaryTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  taxSummarySub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  taxMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  taxMetricBox: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  taxMetricLabel: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  taxMetricVal: {
    fontSize: 15,
    fontWeight: '900',
    marginTop: 3,
  },
  taxTipCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  taxTipHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  taxTipTitle: {
    fontSize: 14,
    fontWeight: '900',
  },
  taxTipBody: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },

  // Empty Card
  emptyCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '900',
  },

  // Modal
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    top: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '88%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  modalHandle: {
    alignSelf: 'center',
    borderRadius: 99,
    height: 4,
    marginBottom: 14,
    width: 44,
  },
  modalHead: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitleBlock: { flex: 1, minWidth: 0 },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  modalSub: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  modalClose: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  modalContent: { paddingBottom: 30, gap: 8 },
  formRow2: { flexDirection: 'row', gap: 10 },
  netDisplayBox: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    marginVertical: 6,
    padding: 12,
  },
  netDisplayLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  netDisplayValue: { fontSize: 22, lineHeight: 28, fontWeight: '900', marginTop: 3 },
});

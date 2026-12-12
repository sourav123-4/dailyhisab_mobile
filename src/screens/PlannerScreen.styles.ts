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
  heroKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroKicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: '#a5b4fc',
  },
  monthBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  monthBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#ffffff',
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
    color: '#c7d2fe',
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
    color: '#e0e7ff',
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

  // Section Container
  sectionContainer: {
    gap: 12,
  },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '900',
  },
  sectionSubHeading: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  actionHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 10,
  },
  actionHeaderBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#ffffff',
  },

  // Month Navigator
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCenter: {
    alignItems: 'center',
  },
  navMonthTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  navMonthSub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },

  // Lists
  listContainer: {
    gap: 12,
  },

  // Event Card
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  dateBlock: {
    width: 44,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBlockDay: {
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 20,
  },
  dateBlockMonth: {
    fontSize: 9.5,
    fontWeight: '900',
  },
  eventMain: {
    flex: 1,
    minWidth: 0,
  },
  eventTitle: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  eventTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  miniTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  miniTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  eventRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  eventAmount: {
    fontSize: 15,
    fontWeight: '900',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 99,
  },
  statusBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.3,
  },

  // Goal Card
  goalCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  goalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  goalIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalHeadMain: {
    flex: 1,
    minWidth: 0,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  goalTargetDate: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  goalTrackWrap: {
    gap: 5,
  },
  goalTrackBg: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  goalTrackFill: {
    height: '100%',
    borderRadius: 99,
  },
  goalProgressAmounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  goalSavedAmount: {
    fontSize: 12,
    fontWeight: '900',
  },
  goalTargetAmount: {
    fontSize: 12,
    fontWeight: '700',
  },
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
  deleteIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Recurring Card
  recurringCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  recHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recHeadMain: {
    flex: 1,
    minWidth: 0,
  },
  recTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  recTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  recDayText: {
    fontSize: 11,
    fontWeight: '600',
  },
  recAmountWrap: {
    alignItems: 'flex-end',
    gap: 4,
  },
  recAmountText: {
    fontSize: 15,
    fontWeight: '900',
  },

  // Credit Card
  creditCardBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  ccHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ccHeadMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chipSymbol: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ccName: {
    fontSize: 15,
    fontWeight: '900',
  },
  ccMasked: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  bankTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  bankTagText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  ccDueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  ccDueLabel: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  ccDueAmount: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  ccDueDayTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  ccDueDayText: {
    fontSize: 11,
    fontWeight: '800',
  },
  ccLimitWrap: {
    gap: 4,
  },
  ccLimitBg: {
    height: 5,
    borderRadius: 99,
    overflow: 'hidden',
  },
  ccLimitFill: {
    height: '100%',
    borderRadius: 99,
  },
  ccLimitLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  ccLimitSub: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Split Preview
  splitPreviewCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 6,
    marginVertical: 4,
  },
  splitPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  splitPreviewTitle: {
    fontSize: 13,
    fontWeight: '900',
  },
  splitPreviewText: {
    fontSize: 12,
    fontWeight: '600',
  },
  splitShareAmount: {
    fontSize: 20,
    fontWeight: '900',
  },
  splitPreviewFoot: {
    fontSize: 11,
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
  modalTitle: { fontSize: 18, fontWeight: '900' },
  payChips: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  payChip: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12 },
  payChipLabel: { fontSize: 12, fontWeight: '700' },
  payChipValue: { fontSize: 17, fontWeight: '800', marginTop: 2 },
  payNote: { fontSize: 12, fontWeight: '700', marginTop: 8 },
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
});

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
    color: '#c4b5fd',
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
    color: '#ddd6fe',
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
    color: '#ede9fe',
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

  // Sections
  sectionWrap: { gap: 8 },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '900',
  },

  // Menu Card
  menuCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
    gap: 2,
  },
  menuRowTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  menuRowSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  greenOnText: {
    color: '#059669',
    fontSize: 12.5,
    fontWeight: '800',
  },
  rowDivider: {
    height: 1,
    marginHorizontal: 14,
  },

  // Account Profile
  accountProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  accountAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountAvatarText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  accountProfileInfo: {
    flex: 1,
    minWidth: 0,
  },
  accountNameText: {
    fontSize: 15,
    fontWeight: '900',
  },
  accountEmailText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  signOutBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  signOutBtnText: {
    color: '#ef4444',
    fontSize: 13.5,
    fontWeight: '800',
  },

  // Category Budget Card
  categoryBudgetCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  catCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  catSub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  catUsageBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catUsageText: {
    fontSize: 11,
    fontWeight: '900',
  },
  catTrackWrap: {
    gap: 4,
  },
  catTrackBg: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  catTrackFill: {
    height: '100%',
    borderRadius: 99,
  },
  catInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  catInputLabel: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  catLimitInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 13,
    fontWeight: '800',
    width: 100,
    textAlign: 'right',
  },

  // Security Banner
  securityFooterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
  },
  securityFooterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7c3aed',
    flex: 1,
  },

  // Theme Grid
  sheetSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  sheetSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  themeGrid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  themeCardBox: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: 16,
    padding: 10,
    gap: 8,
  },
  themeMiniBanner: {
    height: 64,
    borderRadius: 10,
    padding: 8,
    justifyContent: 'space-between',
  },
  themeMiniPill: {
    width: 32,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  themeMiniPillSmall: {
    width: 20,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  themeCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  themeLabelText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  themeSelectedCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Backup & Security Card
  securityCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  secTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  secSub: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
  },
  secIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backupOutput: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    fontSize: 12,
    textAlignVertical: 'top',
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  backupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 10,
  },
  backupBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // Sheet Modal
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '90%',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  sheetHandle: {
    alignSelf: 'center',
    borderRadius: 2,
    height: 4,
    marginBottom: 10,
    width: 42,
  },
  sheetHead: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 40,
    marginBottom: 12,
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
  },
  sheetTitle: { fontSize: 17, fontWeight: '900' },
  sheetContent: {
    gap: 10,
    paddingBottom: 36,
  },
});

import React from 'react';
import { Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { styles } from '../DashboardScreen.styles';

export type CashFlowCardProps = {
  theme: import('../../theme/appTheme').AppTheme;
  currentMonth: string;
  cashFlowChartScale: { maxScale: number; yLabels: string[]; formatCompact: (amt: number) => string; };
  onOpenTab: ((tab: import('../../types/index').Tab) => void) | undefined;
  onSelectCategory: ((category: string) => void) | undefined;
  monthIncome: number;
  monthDailyExpenses: number;
  monthInvested: number;
  monthEmisPaid: number;
};

export function CashFlowCard({ theme, currentMonth, cashFlowChartScale, onOpenTab, onSelectCategory, monthIncome, monthDailyExpenses, monthInvested, monthEmisPaid }: CashFlowCardProps) {
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.borderSoft || theme.border,
        },
      ]}
    >
      <View style={styles.cardHeaderRow}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          Monthly Cash Flow Breakdown
        </Text>
        <Text style={[styles.cardHeaderSub, { color: theme.subtle }]}>
          {currentMonth}
        </Text>
      </View>
    
      {/* Bar Chart Container */}
      <View style={styles.barChartContainer}>
        {/* Y Axis Labels */}
        <View style={styles.chartYAxis}>
          <Text style={[styles.axisLabel, { color: theme.subtle }]}>
            {cashFlowChartScale.yLabels[0]}
          </Text>
          <Text style={[styles.axisLabel, { color: theme.subtle }]}>
            {cashFlowChartScale.yLabels[1]}
          </Text>
          <Text style={[styles.axisLabel, { color: theme.subtle }]}>
            {cashFlowChartScale.yLabels[2]}
          </Text>
          <Text style={[styles.axisLabel, { color: theme.subtle }]}>
            {cashFlowChartScale.yLabels[3]}
          </Text>
        </View>
    
        {/* Bars Stage */}
        <View style={styles.barsStage}>
          {/* Gridlines Overlay */}
          <View style={styles.gridLinesOverlay} pointerEvents="none">
            <View
              style={[
                styles.gridLine,
                { borderColor: theme.borderSoft },
              ]}
            />
            <View
              style={[
                styles.gridLine,
                { borderColor: theme.borderSoft },
              ]}
            />
            <View
              style={[
                styles.gridLine,
                { borderColor: theme.borderSoft },
              ]}
            />
            <View
              style={[
                styles.gridLine,
                { borderColor: theme.borderSoft },
              ]}
            />
          </View>
    
          {/* 4 Bars Row */}
          <View style={styles.barsRow}>
            {/* Income Bar */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onOpenTab ? onOpenTab('salary') : onSelectCategory?.('Income')}
              style={styles.barColumn}
            >
              <View
                style={[
                  styles.floatingBarBadge,
                  {
                    backgroundColor: theme.successSoft,
                    borderColor: theme.successSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.floatingBarAmount,
                    { color: theme.success },
                  ]}
                  numberOfLines={1}
                >
                  {cashFlowChartScale.formatCompact(monthIncome)}
                </Text>
              </View>
              <View
                style={[
                  styles.barTube,
                  {
                    backgroundColor: theme.surfaceAlt,
                  },
                ]}
              >
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${Math.min(
                        Math.max(
                          (monthIncome / cashFlowChartScale.maxScale) * 100,
                          monthIncome > 0 ? 6 : 0
                        ),
                        100
                      )}%`,
                      backgroundColor: theme.success,
                    },
                  ]}
                />
              </View>
              <View style={styles.barFooterLabelRow}>
                <View style={[styles.dotIndicator, { backgroundColor: theme.success }]} />
                <Text
                  style={[styles.barColumnLabel, { color: theme.text }]}
                  numberOfLines={1}
                >
                  Income
                </Text>
              </View>
            </TouchableOpacity>
    
            {/* Daily Expenses Bar */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onSelectCategory ? onSelectCategory('all') : onOpenTab?.('hisab')}
              style={styles.barColumn}
            >
              <View
                style={[
                  styles.floatingBarBadge,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.dangerSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.floatingBarAmount,
                    { color: theme.danger },
                  ]}
                  numberOfLines={1}
                >
                  {cashFlowChartScale.formatCompact(monthDailyExpenses)}
                </Text>
              </View>
              <View
                style={[
                  styles.barTube,
                  {
                    backgroundColor: theme.surfaceAlt,
                  },
                ]}
              >
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${Math.min(
                        Math.max(
                          (monthDailyExpenses / cashFlowChartScale.maxScale) * 100,
                          monthDailyExpenses > 0 ? 6 : 0
                        ),
                        100
                      )}%`,
                      backgroundColor: theme.danger,
                    },
                  ]}
                />
              </View>
              <View style={styles.barFooterLabelRow}>
                <View style={[styles.dotIndicator, { backgroundColor: theme.danger }]} />
                <Text
                  style={[styles.barColumnLabel, { color: theme.text }]}
                  numberOfLines={1}
                >
                  Daily Exp
                </Text>
              </View>
            </TouchableOpacity>
    
            {/* Investments Bar */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onOpenTab ? onOpenTab('invest') : onSelectCategory?.('Investment')}
              style={styles.barColumn}
            >
              <View
                style={[
                  styles.floatingBarBadge,
                  {
                    backgroundColor: theme.primarySoft,
                    borderColor: theme.primarySoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.floatingBarAmount,
                    { color: theme.primary },
                  ]}
                  numberOfLines={1}
                >
                  {cashFlowChartScale.formatCompact(monthInvested)}
                </Text>
              </View>
              <View
                style={[
                  styles.barTube,
                  {
                    backgroundColor: theme.surfaceAlt,
                  },
                ]}
              >
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${Math.min(
                        Math.max(
                          (monthInvested / cashFlowChartScale.maxScale) * 100,
                          monthInvested > 0 ? 6 : 0
                        ),
                        100
                      )}%`,
                      backgroundColor: theme.primary,
                    },
                  ]}
                />
              </View>
              <View style={styles.barFooterLabelRow}>
                <View style={[styles.dotIndicator, { backgroundColor: theme.primary }]} />
                <Text
                  style={[styles.barColumnLabel, { color: theme.text }]}
                  numberOfLines={1}
                >
                  Invest
                </Text>
              </View>
            </TouchableOpacity>
    
            {/* EMIs Paid Bar */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onOpenTab ? onOpenTab('loans') : onSelectCategory?.('EMI')}
              style={styles.barColumn}
            >
              <View
                style={[
                  styles.floatingBarBadge,
                  {
                    backgroundColor: theme.warningSoft,
                    borderColor: theme.warningSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.floatingBarAmount,
                    { color: theme.warning },
                  ]}
                  numberOfLines={1}
                >
                  {cashFlowChartScale.formatCompact(monthEmisPaid)}
                </Text>
              </View>
              <View
                style={[
                  styles.barTube,
                  {
                    backgroundColor: theme.surfaceAlt,
                  },
                ]}
              >
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${Math.min(
                        Math.max(
                          (monthEmisPaid / cashFlowChartScale.maxScale) * 100,
                          monthEmisPaid > 0 ? 6 : 0
                        ),
                        100
                      )}%`,
                      backgroundColor: theme.warning,
                    },
                  ]}
                />
              </View>
              <View style={styles.barFooterLabelRow}>
                <View style={[styles.dotIndicator, { backgroundColor: theme.warning }]} />
                <Text
                  style={[styles.barColumnLabel, { color: theme.text }]}
                  numberOfLines={1}
                >
                  EMIs Paid
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

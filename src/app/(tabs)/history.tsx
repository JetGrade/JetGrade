import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SegmentedControl } from '@/components/SegmentedControl';
import { useMeasurementHistory } from '@/context/HistoryContext';
import { useAppTheme } from '@/context/ThemeContext';
import { formatLocaleNumber } from '@/domain/calculator';
import type { MeasurementRecord } from '@/domain/types';

type HistoryFilter = 'all' | 'used' | 'consulted' | 'favorites';

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function HistoryScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const {
    records,
    isLoading,
    consultRecord,
    markUsed,
    toggleFavorite,
    removeRecord,
    clearRecords,
  } = useMeasurementHistory();

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const stats = useMemo(() => {
    const usedCount = records.filter((r) => r.status === 'used').length;
    const consultedOnlyCount = records.filter((r) => r.status === 'consulted').length;
    const totalConsultations = records.reduce((acc, r) => acc + r.consultCount, 0);
    return { usedCount, consultedOnlyCount, totalConsultations, total: records.length };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((item) => {
      if (filter === 'used' && item.status !== 'used') return false;
      if (filter === 'consulted' && item.status !== 'consulted') return false;
      if (filter === 'favorites' && !item.isFavorite) return false;
      if (!q) return true;

      const haystack = [
        item.productName,
        item.result.concentrationUnit,
        String(item.result.concentrationValue),
        item.result.doseUnit,
        String(item.result.doseValue),
        item.input.syringe.type === 'insulin' ? `insulina ${item.input.syringe.insulinScale}` : 'convencional',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [records, filter, searchQuery]);

  const handleLoadAndConsult = async (record: MeasurementRecord) => {
    await consultRecord(record);
    router.navigate('/');
  };

  const renderItem = ({ item }: { item: MeasurementRecord }) => {
    const isInsulin = item.input.syringe.type === 'insulin';
    const isUsed = item.status === 'used';

    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.titleBlock}>
            <Text style={[styles.productTitle, { color: colors.text }]} numberOfLines={1}>
              {item.productName}
            </Text>
            <View style={styles.badgesRow}>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: isUsed ? colors.successSoft : colors.infoSoft },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: isUsed ? colors.success : colors.info },
                  ]}
                >
                  {isUsed ? 'Utilizada' : 'Consultada'}
                </Text>
              </View>
              <View
                style={[
                  styles.syringeBadge,
                  { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.syringeBadgeText, { color: colors.textSecondary }]}>
                  {isInsulin
                    ? `Insulina ${item.input.syringe.insulinScale} · ${formatLocaleNumber(item.result.syringeCapacityUI ?? 0, 0)} U.I.`
                    : `Seringa ${formatLocaleNumber(item.result.syringeCapacityMl, 2)} mL`}
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => toggleFavorite(item.id)}
            hitSlop={8}
            accessibilityLabel={item.isFavorite ? 'Remover dos favoritos' : 'Favoritar medida'}
          >
            <Ionicons
              name={item.isFavorite ? 'star' : 'star-outline'}
              size={22}
              color={item.isFavorite ? colors.warning : colors.textMuted}
            />
          </Pressable>
        </View>

        <View
          style={[
            styles.metricsStrip,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          <View style={styles.metricCell}>
            <Text style={[styles.metricCellLabel, { color: colors.textMuted }]}>
              Concentração
            </Text>
            <Text style={[styles.metricCellValue, { color: colors.text }]}>
              {formatLocaleNumber(item.result.concentrationValue, 2)} {item.result.concentrationUnit}
            </Text>
          </View>

          <View style={styles.metricCell}>
            <Text style={[styles.metricCellLabel, { color: colors.textMuted }]}>
              Dose
            </Text>
            <Text style={[styles.metricCellValue, { color: colors.text }]}>
              {formatLocaleNumber(item.result.doseValue, 3)} {item.result.doseUnit}
            </Text>
          </View>

          <View style={styles.metricCell}>
            <Text style={[styles.metricCellLabel, { color: colors.textMuted }]}>
              Medida na seringa
            </Text>
            <Text style={[styles.metricCellValue, { color: colors.primary }]}>
              {isInsulin
                ? `${formatLocaleNumber(item.result.syringeReadingUI ?? 0, 1)} U.I. (${formatLocaleNumber(item.result.volumeMl, 3)} mL)`
                : `${formatLocaleNumber(item.result.volumeMl, 3)} mL`}
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <Text style={[styles.metaText, { color: colors.textMuted }]}>
            Graduação: {formatLocaleNumber(item.result.graduationStep, 2)} {item.result.graduationUnit} ·{' '}
            {formatLocaleNumber(item.result.graduationTicks, 2)} traços
          </Text>
          <Text style={[styles.metaText, { color: colors.textMuted }]}>
            Consultas: {item.consultCount}x · Usos: {item.useCount}x ·{' '}
            {formatTimestamp(item.lastConsultedAt)}
          </Text>
        </View>

        <View style={styles.cardActions}>
          <Pressable
            onPress={() => handleLoadAndConsult(item)}
            style={({ pressed }) => [
              styles.smallBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="calculator-outline" size={15} color={colors.primary} />
            <Text style={[styles.smallBtnText, { color: colors.primary }]}>
              Consultar
            </Text>
          </Pressable>

          <Pressable
            onPress={() => markUsed(item.id)}
            style={({ pressed }) => [
              styles.smallBtn,
              {
                backgroundColor: colors.successSoft,
                borderColor: colors.success,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="checkmark-circle-outline" size={15} color={colors.success} />
            <Text style={[styles.smallBtnText, { color: colors.success }]}>
              {isUsed ? '+1 Uso' : 'Usar'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => removeRecord(item.id)}
            style={({ pressed }) => [
              styles.iconOnlyBtn,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
            accessibilityLabel="Remover registro do cache"
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredRecords}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerSection}>
            {/* Stats Strip */}
            <View style={styles.statsRow}>
              <View
                style={[
                  styles.statCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statNumber, { color: colors.success }]}>
                  {stats.usedCount}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Utilizadas
                </Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statNumber, { color: colors.info }]}>
                  {stats.consultedOnlyCount}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Consultadas
                </Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {stats.totalConsultations}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Acessos
                </Text>
              </View>
            </View>

            {/* Search Input */}
            <View
              style={[
                styles.searchRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Buscar produto, dose ou seringa..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {/* Filter Control */}
            <SegmentedControl
              options={[
                { value: 'all', label: 'Todas' },
                { value: 'used', label: 'Utilizadas' },
                { value: 'consulted', label: 'Consultadas' },
                { value: 'favorites', label: 'Favoritas' },
              ]}
              value={filter}
              onChange={setFilter}
            />

            {records.length > 0 ? (
              <View style={styles.clearRow}>
                {!confirmClear ? (
                  <Pressable onPress={() => setConfirmClear(true)}>
                    <Text style={[styles.clearLink, { color: colors.danger }]}>
                      Limpar cache do histórico
                    </Text>
                  </Pressable>
                ) : (
                  <View
                    style={[
                      styles.confirmBar,
                      { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                    ]}
                  >
                    <Text style={[styles.confirmText, { color: colors.danger }]}>
                      Apagar todos os {records.length} registros?
                    </Text>
                    <View style={styles.confirmButtons}>
                      <Pressable
                        onPress={() => setConfirmClear(false)}
                        style={[styles.confirmBtn, { backgroundColor: colors.surface }]}
                      >
                        <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
                          Cancelar
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={async () => {
                          await clearRecords('all');
                          setConfirmClear(false);
                        }}
                        style={[styles.confirmBtn, { backgroundColor: colors.danger }]}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                          Confirmar
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View
            style={[
              styles.emptyState,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="archive-outline" size={38} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {isLoading ? 'Carregando cache local...' : 'Nenhuma medida encontrada'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              Salve consultas ou registre aplicações na aba Calculadora para mantê-las em cache offline neste dispositivo.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  headerSection: {
    gap: 12,
    marginBottom: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
  },
  clearRow: {
    alignItems: 'flex-end',
  },
  clearLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  confirmBar: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  confirmText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
    gap: 6,
  },
  productTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  syringeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  syringeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  metricsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  metricCell: {
    minWidth: '28%',
    flex: 1,
  },
  metricCellLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  metricCellValue: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  metaRow: {
    gap: 3,
  },
  metaText: {
    fontSize: 11,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  smallBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconOnlyBtn: {
    width: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
  },
  emptyState: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});

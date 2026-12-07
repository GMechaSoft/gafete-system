import { StyleSheet, Text, View } from 'react-native';
import type { ApiHealth } from '../../api/check-api-health';
import { type ApiHealthState, useApiHealth } from '../../hooks/use-api-health';

const API_HEALTH_LABELS: Readonly<Record<ApiHealthState, string>> = {
  checking: 'comprobando…',
  ok: 'disponible',
  unreachable: 'sin conexión',
};

export interface HomeScreenProps {
  readonly checkApiHealth: () => Promise<ApiHealth>;
}

/** Placeholder of the role selector, Client or Collaborator (ADR-001 §1). */
export function HomeScreen({ checkApiHealth }: HomeScreenProps) {
  const apiHealth = useApiHealth(checkApiHealth);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Gafete</Text>
      <Text>API: {API_HEALTH_LABELS[apiHealth]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 24, fontWeight: '600' },
});

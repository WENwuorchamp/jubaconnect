import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:4000/api/v1';

interface Category {
  id: string;
  name: string;
  slug: string;
}

export default function App() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/directory/categories`)
      .then((res) => res.json())
      .then((json) => {
        if (json?.success) setCategories(json.data);
        else setError('Could not load JubaConnect categories.');
      })
      .catch(() => setError('Backend unreachable. Start backend on port 4000.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.brand}>JubaConnect</Text>
        <Text style={styles.slogan}>One City. One Platform. Every Service.</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Juba City Service Directory (Mobile Foundation)</Text>
        {loading ? (
          <ActivityIndicator size="large" color="#0F4C5C" style={{ marginTop: 24 }} />
        ) : error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : (
          categories.map((cat) => (
            <View key={cat.id} style={styles.card}>
              <Text style={styles.cardTitle}>{cat.name}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: '#0F4C5C', padding: 24, paddingTop: 48 },
  brand: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  slogan: { color: '#D5EBEE', fontSize: 13, marginTop: 4 },
  content: { padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  errorText: { color: '#DC2626', fontSize: 13, marginTop: 12 },
});

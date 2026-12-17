import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:4000/api/v1';

interface Category {
  id: string;
  name: string;
  slug: string;
  _count?: { services: number };
}

interface ServiceItem {
  id: string;
  title: string;
  summary: string;
  priceAmount?: string | number | null;
  currency: string;
  category: { name: string };
  location?: { neighbourhood?: { name: string } | null } | null;
}

interface EmergencyItem {
  id: string;
  serviceName: string;
  category: string;
  phoneNumber?: string | null;
  address?: string | null;
  verificationStatus: string;
}

type TabKey = 'explore' | 'services' | 'emergency' | 'account';

export default function App() {
  const [tab, setTab] = useState<TabKey>('explore');
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [emergency, setEmergency] = useState<EmergencyItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Mobile Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [userName, setUserName] = useState<string | null>(null);
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const loadDirectory = async (q = '') => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, svcRes, emRes] = await Promise.all([
        fetch(`${API_URL}/directory/categories`).then((r) => r.json()),
        fetch(`${API_URL}/directory/services${q ? `?q=${encodeURIComponent(q)}` : ''}`).then((r) => r.json()),
        fetch(`${API_URL}/civic/emergency`).then((r) => r.json()),
      ]);
      if (catRes?.success) setCategories(catRes.data);
      if (svcRes?.success) setServices(svcRes.data.items || []);
      if (emRes?.success) setEmergency(emRes.data.contacts || []);
    } catch {
      setError(`Could not reach JubaConnect API at ${API_URL}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  const handleLogin = async () => {
    setAuthMsg(null);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setAuthMsg(json?.error?.message || 'Sign in failed');
        return;
      }
      setUserName(json.data.user.profile?.displayName || json.data.user.email);
      setAuthMsg('Signed in successfully!');
    } catch {
      setAuthMsg('Network error reaching JubaConnect backend.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.brand}>JubaConnect</Text>
        <Text style={styles.slogan}>One City. One Platform. Every Service.</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'explore' && (
          <>
            <View style={styles.searchRow}>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search hospitals, hotels, taxis in Juba..."
                placeholderTextColor="#64748B"
                style={styles.searchInput}
              />
              <TouchableOpacity
                style={styles.searchBtn}
                onPress={() => {
                  loadDirectory(search);
                  setTab('services');
                }}
              >
                <Text style={styles.searchBtnText}>Go</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>25 Juba City Categories</Text>
            {loading ? (
              <ActivityIndicator size="large" color="#0F4C5C" style={{ marginTop: 24 }} />
            ) : error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : (
              categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.card}
                  onPress={() => {
                    loadDirectory(cat.name.split(' ')[0]);
                    setTab('services');
                  }}
                >
                  <Text style={styles.cardTitle}>{cat.name}</Text>
                  <Text style={styles.cardMeta}>{cat._count?.services || 0} listings</Text>
                </TouchableOpacity>
              ))
            )}
          </>
        )}

        {tab === 'services' && (
          <>
            <Text style={styles.sectionTitle}>Juba Services ({services.length})</Text>
            {services.length === 0 ? (
              <Text style={styles.cardMeta}>No matching services yet.</Text>
            ) : (
              services.map((s) => (
                <View key={s.id} style={styles.card}>
                  <Text style={styles.badgeText}>{s.category.name}</Text>
                  <Text style={styles.cardTitle}>{s.title}</Text>
                  <Text style={styles.cardMeta}>{s.summary}</Text>
                  <Text style={styles.priceText}>
                    {s.location?.neighbourhood?.name || 'Juba'} •{' '}
                    {s.priceAmount ? `${s.currency} ${s.priceAmount}` : 'Request quote'}
                  </Text>
                </View>
              ))
            )}
          </>
        )}

        {tab === 'emergency' && (
          <>
            <Text style={[styles.sectionTitle, { color: '#C82828' }]}>
              Juba Emergency Centre
            </Text>
            {emergency.map((e) => (
              <View key={e.id} style={[styles.card, { borderColor: '#FCA5A5' }]}>
                <Text style={styles.cardTitle}>{e.serviceName}</Text>
                <Text style={styles.cardMeta}>
                  {e.category} • {e.verificationStatus}
                </Text>
                <Text style={styles.phoneText}>
                  {e.phoneNumber || 'Awaiting official admin verification'}
                </Text>
              </View>
            ))}
          </>
        )}

        {tab === 'account' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {userName ? `Welcome, ${userName}` : 'Sign In to JubaConnect'}
            </Text>
            {!userName ? (
              <>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  placeholder="Email address"
                  style={[styles.searchInput, { marginBottom: 10 }]}
                />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="Password"
                  style={[styles.searchInput, { marginBottom: 12 }]}
                />
                <TouchableOpacity style={styles.searchBtn} onPress={handleLogin}>
                  <Text style={styles.searchBtnText}>Sign In</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={[styles.searchBtn, { backgroundColor: '#64748B' }]}
                onPress={() => setUserName(null)}
              >
                <Text style={styles.searchBtnText}>Sign Out</Text>
              </TouchableOpacity>
            )}
            {authMsg && <Text style={[styles.cardMeta, { marginTop: 10 }]}>{authMsg}</Text>}
          </View>
        )}
      </ScrollView>

      {/* Bottom Tab Navigation */}
      <View style={styles.tabBar}>
        {(
          [
            ['explore', 'Explore'],
            ['services', 'Services'],
            ['emergency', 'Emergency'],
            ['account', 'Profile'],
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <TouchableOpacity
            key={key}
            style={styles.tabBtn}
            onPress={() => setTab(key)}
          >
            <Text style={[styles.tabLabel, tab === key && styles.tabLabelActive]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#E7E2D8' },
  header: { backgroundColor: '#082B35', padding: 20, paddingTop: 44 },
  brand: { color: '#F4F1EA', fontSize: 24, fontWeight: '800' },
  slogan: { color: '#C8E0E4', fontSize: 12, marginTop: 3 },
  content: { padding: 16, paddingBottom: 32 },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  searchInput: {
    flex: 1,
    backgroundColor: '#FAF7F2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D5CEC2',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#142228',
  },
  searchBtn: {
    backgroundColor: '#0F4C5C',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#142228', marginBottom: 10 },
  card: {
    backgroundColor: '#F4F1EA',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#D5CEC2',
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#0F4C5C', marginBottom: 3 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#142228' },
  cardMeta: { fontSize: 12, color: '#475569', marginTop: 3 },
  priceText: { fontSize: 12, fontWeight: '700', color: '#C27414', marginTop: 6 },
  phoneText: { fontSize: 13, fontWeight: '700', color: '#C82828', marginTop: 6 },
  errorText: { color: '#C82828', fontSize: 13, marginTop: 12 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#082B35',
    borderTopWidth: 1,
    borderTopColor: '#0C3D4A',
    paddingVertical: 10,
  },
  tabBtn: { flex: 1, alignItems: 'center' },
  tabLabel: { color: '#9BC4CC', fontSize: 12, fontWeight: '600' },
  tabLabelActive: { color: '#E5A336', fontWeight: '800' },
});

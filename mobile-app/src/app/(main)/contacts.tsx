import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Fab } from '@/components/ui/fab';
import { Sheet } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { useContactList, useCreateContact, useTags } from '@/lib/queries';
import type { ContactRecord, Tag } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

const EMPTY = { name: '', phone: '', email: '', company: '' };

/** Web "/contacts": every contact of the business, search and create. */
export default function ContactsScreen() {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const search = useDeferredValue(query.trim());
  const list = useContactList(search);
  const tags = useTags();
  const create = useCreateContact();
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const contacts = list.data?.pages.flatMap((p) => p.contacts) ?? [];
  const total = list.data?.pages[0]?.count ?? 0;
  const tagsOf = new Map<string, Tag[]>();
  for (const p of list.data?.pages ?? [])
    for (const ct of p.contact_tags) {
      const t = tags.data?.find((x) => x.id === ct.tag_id);
      if (t) tagsOf.set(ct.contact_id, [...(tagsOf.get(ct.contact_id) ?? []), t]);
    }

  function submit() {
    create.mutate(
      {
        phone: form.phone.trim(),
        name: form.name.trim() || undefined,
        email: form.email.trim() || undefined,
        company: form.company.trim() || undefined,
      },
      {
        onSuccess: (res) => {
          setSheet(false);
          setForm(EMPTY);
          router.push({ pathname: '/contact/[id]', params: { id: res.contact.id } });
        },
        onError: (err) =>
          Alert.alert('No se pudo crear', err instanceof ApiError ? err.message : 'Revisa tu conexión.'),
      },
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={[styles.top, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.search, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por nombre, teléfono o correo"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            style={[styles.searchInput, { color: colors.text }]}
            accessibilityLabel="Buscar contactos"
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
          />
        </View>
        {list.data ? (
          <Text variant="caption" muted>
            {total === 1 ? '1 contacto' : `${total.toLocaleString('es-PE')} contactos`}
          </Text>
        ) : null}
      </View>

      {list.isPending ? (
        <StateView loading />
      ) : list.isError ? (
        <StateView
          icon="cloud-offline-outline"
          title="No pudimos cargar los contactos"
          action={{ title: 'Reintentar', onPress: () => list.refetch() }}
        />
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <ContactRow contact={item} tags={tagsOf.get(item.id) ?? []} />}
          onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={list.isRefetching && !list.isFetchingNextPage}
              onRefresh={() => void list.refetch()}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          keyboardDismissMode="on-drag"
          contentContainerStyle={contacts.length ? styles.listPad : styles.flexGrow}
          ListEmptyComponent={
            <StateView
              icon={search ? 'search-outline' : 'people-outline'}
              title={search ? 'Sin resultados' : 'Aún no tienes contactos'}
              message={
                search
                  ? 'Prueba con otro nombre o número.'
                  : 'Se crean solos cuando un cliente te escribe, o agrégalos con +.'
              }
            />
          }
          ListFooterComponent={
            list.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={styles.more} /> : undefined
          }
        />
      )}

      <Fab icon="person-add" label="Nuevo contacto" onPress={() => setSheet(true)} />

      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Nuevo contacto"
        footer={
          <Button title="Crear contacto" onPress={submit} disabled={!form.phone.trim()} loading={create.isPending} />
        }>
        <View style={styles.form}>
          <TextField
            label="Teléfono"
            value={form.phone}
            onChangeText={(v) => setForm({ ...form, phone: v })}
            keyboardType="phone-pad"
            placeholder="+51 999 999 999"
            maxLength={50}
          />
          <TextField
            label="Nombre"
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
            maxLength={200}
          />
          <TextField
            label="Correo"
            value={form.email}
            onChangeText={(v) => setForm({ ...form, email: v })}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={200}
          />
          <TextField
            label="Empresa"
            value={form.company}
            onChangeText={(v) => setForm({ ...form, company: v })}
            maxLength={200}
          />
        </View>
      </Sheet>
    </View>
  );
}

function ContactRow({ contact: c, tags }: { contact: ContactRecord; tags: Tag[] }) {
  const { colors } = useTheme();
  const name = c.name?.trim() || c.phone || 'Sin nombre';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/contact/[id]', params: { id: c.id } })}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' },
      ]}>
      <Avatar name={name} uri={c.avatar_url} size={42} />
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="caption" muted numberOfLines={1}>
          {[c.phone, c.email, c.company].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
        </Text>
        {tags.length ? (
          <View style={styles.tags}>
            {tags.slice(0, 3).map((t) => (
              <View key={t.id} style={[styles.tag, { backgroundColor: `${t.color || colors.textMuted}22` }]}>
                <Text variant="caption" color={t.color || colors.textMuted}>
                  {t.name}
                </Text>
              </View>
            ))}
            {tags.length > 3 ? (
              <Text variant="caption" muted>
                +{tags.length - 3}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  listPad: { paddingBottom: 100 },
  top: { paddingHorizontal: 16, paddingBottom: 10, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.lg, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, paddingVertical: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  tag: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: radius.pill },
  more: { padding: 16 },
  form: { gap: 14, paddingHorizontal: 8 },
});

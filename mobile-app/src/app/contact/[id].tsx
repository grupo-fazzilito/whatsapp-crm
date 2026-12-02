import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ContactTab } from '@/components/contact-tab';
import { CrmTab } from '@/components/crm-tab';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/lib/api';
import { useContact, useConversations, useDeleteContact } from '@/lib/queries';
import { useTheme } from '@/theme';

/** A contact opened from Contactos: details, CRM, open the chat, delete. */
export default function ContactScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const contact = useContact(id);
  const conversations = useConversations();
  const remove = useDeleteContact();
  const [tab, setTab] = useState<'contact' | 'crm'>('contact');

  if (contact.isPending) return <StateView loading />;
  if (!contact.data) return <StateView icon="person-outline" title="No encontramos este contacto" />;

  const ct = contact.data;
  const name = ct.name?.trim() || ct.phone || 'Sin nombre';
  // Most recent conversation of this contact (the list is newest first).
  const chat = conversations.data?.find((c) => c.contact_id === id);

  function confirmDelete() {
    Alert.alert(
      'Eliminar contacto',
      `Se borrará ${name} con sus conversaciones, notas y etiquetas. No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () =>
            remove.mutate(id, {
              onSuccess: () => router.back(),
              onError: (err) =>
                Alert.alert('No se pudo eliminar', err instanceof ApiError ? err.message : 'Revisa tu conexión.'),
            }),
        },
      ],
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <Pressable
              onPress={confirmDelete}
              accessibilityRole="button"
              accessibilityLabel="Eliminar contacto"
              hitSlop={10}>
              <Ionicons name="trash-outline" size={22} color={colors.danger} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Avatar name={name} uri={ct.avatar_url} size={72} />
          <Text variant="title" style={styles.center} numberOfLines={2}>
            {name}
          </Text>
          {chat ? (
            <Button
              title="Abrir chat"
              variant="secondary"
              onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: chat.id } })}
            />
          ) : null}
        </View>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'contact', label: 'Contacto' },
            { value: 'crm', label: 'Negocios y tareas' },
          ]}
        />
        {tab === 'contact' ? <ContactTab contactId={id} /> : <CrmTab contactId={id} conversationId={chat?.id} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  hero: { alignItems: 'center', gap: 10 },
  center: { textAlign: 'center' },
});

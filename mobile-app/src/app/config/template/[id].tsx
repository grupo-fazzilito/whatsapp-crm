import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { PickerRow } from '@/components/picker-row';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError, uploadTemplateMedia } from '@/lib/api';
import { pickFile } from '@/lib/pick-file';
import { useChannels } from '@/lib/queries';
import { useSaveButtonRules, useSaveTemplate, useTemplateRow } from '@/lib/settings-queries';
import {
  authenticationText,
  defaultVariable,
  draftFromRow,
  draftFromSuggestion,
  draftVariableKeys,
  emptyDraft,
  fillVariables,
  LANGUAGES,
  LIMITS,
  slugifyName,
  TEMPLATE_SUGGESTIONS,
  titleFromName,
  validateDraft,
  VARIABLE_PRESETS,
  variableKey,
  type ButtonType,
  type HeaderType,
  type TemplateButton,
  type TemplateCategory,
  type TemplateDraft,
  type TemplateRow,
  type TemplateVariable,
  type ValidationIssue,
  type VariableSource,
} from '@/lib/template-model';
import {
  BUTTON_LABELS,
  CATEGORY_HELP,
  CATEGORY_LABELS,
  HEADER_LABELS,
  ISSUE_TEXT,
  MEDIA_SPEC,
  reportSubmit,
  SOURCE_LABELS,
  STATUS_LABELS,
  statusColor,
} from '@/lib/template-ui';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

type Fields = Omit<TemplateDraft, 'variables'> & { title: string; nameTouched: boolean };

function fieldsFrom(d: TemplateDraft, title?: string): Fields {
  return {
    ...d,
    footer: d.footer ?? '',
    title: title ?? (d.name ? titleFromName(d.name) : ''),
    nameTouched: !!d.name && !title,
  };
}
const storeFrom = (vars: TemplateVariable[]) => Object.fromEntries(vars.map((v) => [v.key, v]));

/** Web Ajustes › Plantillas › editor: write, preview and submit a WhatsApp template. */
export default function TemplateEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const q = useTemplateRow(isNew ? null : id);

  if (!isNew && q.isPending) return <StateView loading />;
  if (!isNew && (q.isError || !q.data))
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudo cargar la plantilla"
        action={{ title: 'Reintentar', onPress: () => q.refetch() }}
      />
    );
  return <Editor key={q.data?.updated_at ?? 'new'} row={isNew ? null : q.data!} />;
}

function Editor({ row }: { row: (TemplateRow & { button_rules?: Record<string, string> }) | null }) {
  const { colors } = useTheme();
  const { can, workspace } = useSession();
  const isAdmin = can('admin');
  const channels = (useChannels().data?.channels ?? []).filter((c) => c.type === 'whatsapp');
  const save = useSaveTemplate();
  const saveRules = useSaveButtonRules();
  const defaultLanguage = workspace?.country === 'PE' || !workspace?.country ? 'es_PE' : 'es';

  const initial = row ? draftFromRow(row) : emptyDraft(defaultLanguage);
  const [savedId, setSavedId] = useState<string | null>(row?.id ?? null);
  const [fields, setFields] = useState<Fields>(() => fieldsFrom(initial));
  const [store, setStore] = useState<Record<string, TemplateVariable>>(() => storeFrom(initial.variables));
  const [rules, setRules] = useState<Record<string, string>>(() => ({ ...(row?.button_rules ?? {}) }));
  const [channelId, setChannelId] = useState(row?.channel_id ?? '');
  const [attempted, setAttempted] = useState(false);
  const [serverIssues, setServerIssues] = useState<ValidationIssue[]>([]);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [varSheet, setVarSheet] = useState(false);
  const [buttonSheet, setButtonSheet] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);

  const isAuth = fields.category === 'Authentication';
  const nameLocked = !!row?.meta_template_id;
  const locked = !!row && (row.status === 'Pending' || row.status === 'Approved');
  const readOnly = !isAdmin || locked;

  const draft: TemplateDraft = useMemo(() => {
    const keys = draftVariableKeys({ header: fields.header, body: fields.body });
    return {
      name: fields.name,
      category: fields.category,
      language: fields.language,
      header: fields.header.type === 'none' ? { type: 'none' } : fields.header,
      body: fields.body,
      footer: fields.footer,
      buttons: fields.buttons,
      variables: keys.map((k) => store[k] ?? defaultVariable(k, 'es')),
      codeExpiration: isAuth ? fields.codeExpiration : undefined,
    };
  }, [fields, store, isAuth]);

  const issues = attempted ? [...validateDraft(draft), ...serverIssues] : serverIssues;
  const issueText = (i: ValidationIssue) =>
    (ISSUE_TEXT[i.code] ?? i.code).replace(
      '{detail}',
      i.field === 'variables'
        ? (draft.variables.find((v) => v.key === i.detail)?.label ?? i.detail ?? '')
        : (i.detail ?? ''),
    );

  const update = (patch: Partial<Fields>) => {
    setFields((f) => ({ ...f, ...patch }));
    if (serverIssues.length) setServerIssues([]);
  };
  const setVariable = (key: string, patch: Partial<TemplateVariable>) =>
    setStore((s) => ({ ...s, [key]: { ...(s[key] ?? defaultVariable(key, 'es')), ...patch } }));

  function applySuggestion(sid: string) {
    const s = TEMPLATE_SUGGESTIONS.find((x) => x.id === sid);
    if (!s) return;
    const d = draftFromSuggestion(s, 'es', fields.language || defaultLanguage);
    setFields(fieldsFrom(d, s.title.es));
    setStore((st) => ({ ...st, ...storeFrom(d.variables) }));
    setServerIssues([]);
  }

  function insertVariable(v: TemplateVariable) {
    setStore((s) => (s[v.key] ? s : { ...s, [v.key]: v }));
    const body = fields.body;
    const sel = selection ?? { start: body.length, end: body.length };
    const token = `{{${v.key}}}`;
    const before = body.slice(0, sel.start);
    const pad = before && !/\s$/.test(before) ? ' ' : '';
    update({ body: `${before}${pad}${token}${body.slice(sel.end)}` });
    const caret = before.length + pad.length + token.length;
    setSelection({ start: caret, end: caret });
    setVarSheet(false);
  }

  function addCustomVariable() {
    const label = customLabel.trim();
    if (!label) return;
    const base = variableKey(label);
    let key = base;
    for (let n = 2; store[key] && store[key].label !== label; n++) key = `${base}_${n}`;
    insertVariable(store[key] ?? { key, label, example: '', source: 'manual' });
    setCustomLabel('');
  }

  async function uploadMedia() {
    const kind = fields.header.type as keyof typeof MEDIA_SPEC;
    const spec = MEDIA_SPEC[kind];
    try {
      const file =
        kind === 'image'
          ? await pickFile('library', { imagesOnly: true, noCrop: true })
          : await pickFile('document', { types: [...spec.types] });
      if (!file) return;
      if (!(spec.types as readonly string[]).includes(file.type)) {
        Alert.alert(
          'Archivo no válido',
          kind === 'image'
            ? 'La imagen debe ser JPG o PNG'
            : kind === 'video'
              ? 'El video debe ser MP4'
              : 'El documento debe ser PDF',
        );
        return;
      }
      setUploading(true);
      const url = await uploadTemplateMedia(file);
      update({ header: { type: kind, mediaUrl: url } });
    } catch (e) {
      Alert.alert('No se pudo subir el archivo', e instanceof Error ? e.message : '');
    } finally {
      setUploading(false);
    }
  }

  const count = (t: ButtonType) => fields.buttons.filter((b) => b.type === t).length;
  const canAdd = (t: ButtonType) =>
    fields.buttons.length < LIMITS.buttons &&
    (t === 'url' ? count('url') < 2 : t === 'phone' ? count('phone') < 1 : true);
  const setButton = (i: number, patch: Partial<TemplateButton>) => {
    const old = fields.buttons[i]?.text;
    if (patch.text !== undefined && old !== undefined && rules[old] !== undefined) {
      setRules(({ [old]: rule, ...rest }) => ({ ...rest, [patch.text!]: rule }));
    }
    update({ buttons: fields.buttons.map((b, k) => (k === i ? { ...b, ...patch } : b)) });
  };
  const quickReplies = fields.buttons.filter((b) => b.type === 'quick_reply' && b.text.trim());

  async function submitForm(submit: boolean) {
    setAttempted(true);
    if (validateDraft(draft).length) {
      Alert.alert('Revisa los campos', 'Corrige los datos marcados arriba antes de continuar.');
      return;
    }
    setBusy(submit ? 'submit' : 'save');
    try {
      const res = await save.mutateAsync({
        id: savedId,
        draft,
        submit,
        ...(channelId ? { channel_id: channelId } : {}),
      });
      setSavedId(res.template.id);
      if (Object.values(rules).some((v) => v.trim()) || savedId)
        await saveRules.mutateAsync({ id: res.template.id, rules }).catch(() => null);
      if (submit) {
        reportSubmit(res);
        if (res.submitted) router.back();
      } else {
        Alert.alert('Borrador guardado');
        router.back();
      }
    } catch (e) {
      const body = e instanceof ApiError ? (e.body as { issues?: ValidationIssue[] } | null) : null;
      if (e instanceof ApiError && e.status === 422 && Array.isArray(body?.issues)) setServerIssues(body.issues);
      else if (e instanceof ApiError && e.status === 409) setServerIssues([{ field: 'name', code: 'name_taken' }]);
      else Alert.alert('No se pudo guardar la plantilla', e instanceof Error ? e.message : '');
    } finally {
      setBusy(null);
    }
  }

  const sample = Object.fromEntries(draft.variables.map((v) => [v.key, v.example || `{{${v.key}}}`]));
  const auth = authenticationText(fields.language, fields.codeExpiration);
  const title = row ? titleFromName(row.name) : 'Nueva plantilla';

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {row ? (
          <View style={styles.row}>
            <Text variant="caption" muted style={styles.flex}>
              Estado
            </Text>
            <Text variant="label" color={statusColor(row.status, colors)}>
              {STATUS_LABELS[row.status]}
            </Text>
          </View>
        ) : null}
        {row?.status === 'Rejected' ? (
          <Text color={colors.danger}>
            Meta rechazó esta plantilla. Corrígela y vuelve a enviarla.
            {row.rejection_reason ? ` Motivo: ${row.rejection_reason}` : ''}
          </Text>
        ) : null}
        {locked ? (
          <Text muted>
            Esta plantilla ya fue enviada a Meta. Solo puedes editar borradores y plantillas rechazadas.
          </Text>
        ) : null}

        {/* Preview (how the customer sees it in WhatsApp) */}
        <View style={[styles.previewWrap, { backgroundColor: colors.surfaceAlt }]}>
          <View style={[styles.preview, { backgroundColor: colors.surface }]}>
            {isAuth ? (
              <>
                <Text>{auth.body.replace('{code}', '123456')}</Text>
                {auth.footer ? (
                  <Text variant="caption" muted>
                    {auth.footer}
                  </Text>
                ) : null}
                <PreviewButton label={auth.button} />
              </>
            ) : (
              <>
                {fields.header.type === 'text' && fields.header.text ? (
                  <Text variant="bodyStrong">{fillVariables(fields.header.text, sample)}</Text>
                ) : null}
                {fields.header.type === 'image' && fields.header.mediaUrl ? (
                  <Image
                    source={{ uri: fields.header.mediaUrl }}
                    style={styles.headerImage}
                    contentFit="cover"
                    accessibilityLabel="Archivo de ejemplo del encabezado"
                  />
                ) : fields.header.type === 'video' || fields.header.type === 'document' ? (
                  <Text variant="caption" muted>
                    {fields.header.type === 'video' ? '🎬 Video' : '📄 Documento'}
                    {fields.header.mediaUrl ? '' : ' (sin archivo)'}
                  </Text>
                ) : null}
                <Text>{fields.body ? fillVariables(fields.body, sample) : 'Hola {{nombre_cliente}}, …'}</Text>
                {fields.footer ? (
                  <Text variant="caption" muted>
                    {fields.footer}
                  </Text>
                ) : null}
                {fields.buttons.map((b, i) => (
                  <PreviewButton
                    key={i}
                    label={b.text || BUTTON_LABELS[b.type]}
                    icon={
                      b.type === 'url' ? 'open-outline' : b.type === 'phone' ? 'call-outline' : 'arrow-undo-outline'
                    }
                  />
                ))}
              </>
            )}
          </View>
        </View>

        {issues.length ? (
          <View style={[styles.issues, { borderColor: colors.danger }]}>
            {issues.map((i, k) => (
              <Text key={k} variant="caption" color={colors.danger}>
                • {issueText(i)}
              </Text>
            ))}
          </View>
        ) : null}

        {!row && isAdmin ? (
          <Section title="Empezar desde una sugerida">
            <PickerRow
              label="Plantilla sugerida"
              value={'' as string}
              options={[
                { value: '', label: 'Elige una plantilla sugerida' },
                ...TEMPLATE_SUGGESTIONS.map((s) => ({
                  value: s.id,
                  label: s.title.es,
                  description: CATEGORY_LABELS[s.category],
                })),
              ]}
              onChange={(v) => v && applySuggestion(v)}
              last
            />
          </Section>
        ) : null}

        <Section title="Datos básicos">
          <View style={styles.form}>
            <TextField
              label="Título"
              value={fields.title}
              onChangeText={(t) =>
                update({ title: t, ...(fields.nameTouched || nameLocked ? {} : { name: slugifyName(t) }) })
              }
              placeholder="Ej.: Confirmación de pedido"
              editable={!readOnly}
            />
            <TextField
              label={nameLocked ? 'Nombre en Meta (no se puede cambiar porque ya está en Meta)' : 'Nombre en Meta'}
              value={fields.name}
              onChangeText={(t) => update({ name: t.toLowerCase().replace(/[^a-z0-9_]/g, '_'), nameTouched: true })}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!readOnly && !nameLocked}
            />
            <Help text="Solo minúsculas, números y guion bajo (_). No se puede cambiar después de enviarla." />
          </View>
          {channels.length > 1 ? (
            <PickerRow
              label="Número de WhatsApp"
              value={channelId}
              options={[
                { value: '', label: 'Elige un número' },
                ...channels.map((c) => ({
                  value: c.id,
                  label: c.name,
                  description: [c.display_handle, c.status !== 'connected' ? 'desconectado' : null]
                    .filter(Boolean)
                    .join(' · '),
                })),
              ]}
              onChange={setChannelId}
              disabled={readOnly}
            />
          ) : null}
          <PickerRow
            label="Categoría"
            value={fields.category}
            options={(['Marketing', 'Utility', 'Authentication'] as TemplateCategory[]).map((c) => ({
              value: c,
              label: CATEGORY_LABELS[c],
              description: CATEGORY_HELP[c],
            }))}
            onChange={(c) => update({ category: c })}
            disabled={readOnly}
          />
          <PickerRow
            label="Idioma"
            value={fields.language}
            options={LANGUAGES.map((l) => ({ value: l.code, label: l.label, description: l.code }))}
            onChange={(l) => update({ language: l })}
            disabled={readOnly}
            last
          />
        </Section>
        <Help text="Meta puede cambiar la categoría si considera que el contenido corresponde a otra. El idioma debe ser el del mensaje." />

        {isAuth ? (
          <Section title="Código de verificación">
            <View style={styles.form}>
              <Text muted>
                En las plantillas de autenticación Meta escribe el texto, con un botón para copiar el código. Tú solo
                eliges cuánto dura el código.
              </Text>
              <TextField
                label="El código vence en (minutos)"
                value={String(fields.codeExpiration ?? 10)}
                onChangeText={(t) =>
                  update({ codeExpiration: Math.min(90, Math.max(1, Number(t.replace(/\D/g, '')) || 1)) })
                }
                keyboardType="number-pad"
                editable={!readOnly}
              />
            </View>
          </Section>
        ) : (
          <>
            <Section title="Encabezado">
              <PickerRow
                label="Tipo"
                value={fields.header.type}
                options={(Object.keys(HEADER_LABELS) as HeaderType[]).map((h) => ({
                  value: h,
                  label: HEADER_LABELS[h],
                }))}
                onChange={(type) =>
                  type !== fields.header.type &&
                  update({ header: { type, text: type === 'text' ? (fields.header.text ?? '') : undefined } })
                }
                disabled={readOnly}
                last={fields.header.type === 'none'}
              />
              {fields.header.type === 'text' ? (
                <View style={styles.form}>
                  <TextField
                    label="Texto del encabezado"
                    value={fields.header.text ?? ''}
                    onChangeText={(t) => update({ header: { type: 'text', text: t } })}
                    maxLength={LIMITS.headerText}
                    placeholder="Ej.: Tu pedido está confirmado"
                    editable={!readOnly}
                  />
                  <Help text="Máximo 60 caracteres y una sola variable." />
                </View>
              ) : fields.header.type !== 'none' ? (
                <View style={styles.form}>
                  <Text variant="caption" muted>
                    {MEDIA_SPEC[fields.header.type].hint} Es el ejemplo que Meta revisa; en cada envío puedes usar un
                    archivo distinto.
                  </Text>
                  {!readOnly ? (
                    <Button
                      title={fields.header.mediaUrl ? 'Cambiar archivo' : MEDIA_SPEC[fields.header.type].upload}
                      variant="secondary"
                      onPress={uploadMedia}
                      loading={uploading}
                    />
                  ) : null}
                  {fields.header.mediaUrl ? (
                    <Text variant="caption" color={colors.primary}>
                      ✓ Archivo de ejemplo cargado
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </Section>

            <Section
              title="Mensaje"
              action={readOnly ? undefined : { label: 'Insertar variable', onPress: () => setVarSheet(true) }}>
              <View style={styles.form}>
                <TextField
                  label="Texto del mensaje"
                  value={fields.body}
                  onChangeText={(t) => update({ body: t })}
                  onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
                  placeholder="Hola {{nombre_cliente}}, …"
                  multiline
                  maxLength={LIMITS.body}
                  textAlignVertical="top"
                  style={styles.area}
                  editable={!readOnly}
                />
                <Help text="Formato de WhatsApp: *negrita*, _cursiva_, ~tachado~. El mensaje no puede empezar ni terminar con una variable." />
              </View>
            </Section>

            {draft.variables.length ? (
              <Section title="Variables">
                <View style={styles.form}>
                  <Help text="Meta necesita un ejemplo de cada variable para revisar la plantilla. Elige también de dónde sale el dato al enviar." />
                  {draft.variables.map((v) => (
                    <View key={v.key} style={[styles.variable, { borderColor: colors.border }]}>
                      <Text variant="label">{`{{${v.key}}}`}</Text>
                      <TextField
                        label="Nombre"
                        value={v.label}
                        onChangeText={(t) => setVariable(v.key, { label: t })}
                        editable={!readOnly}
                      />
                      <TextField
                        label="Ejemplo"
                        value={v.example}
                        onChangeText={(t) => setVariable(v.key, { example: t })}
                        editable={!readOnly}
                      />
                      <View style={[styles.sourceBox, { borderColor: colors.border }]}>
                        <PickerRow
                          label="Se llena con"
                          value={v.source}
                          options={(Object.keys(SOURCE_LABELS) as VariableSource[]).map((s) => ({
                            value: s,
                            label: SOURCE_LABELS[s],
                          }))}
                          onChange={(s) => setVariable(v.key, { source: s })}
                          disabled={readOnly}
                          last
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}

            <Section title="Pie de mensaje">
              <View style={styles.form}>
                <TextField
                  label="Texto del pie"
                  value={fields.footer ?? ''}
                  onChangeText={(t) => update({ footer: t })}
                  maxLength={LIMITS.footer}
                  placeholder="Ej.: Responde STOP para no recibir más mensajes"
                  editable={!readOnly}
                />
                <Help text="Opcional. Texto pequeño en gris al final, sin variables." />
              </View>
            </Section>

            <Section
              title="Botones"
              action={
                readOnly || fields.buttons.length >= LIMITS.buttons
                  ? undefined
                  : { label: 'Agregar botón', onPress: () => setButtonSheet(true) }
              }>
              <View style={styles.form}>
                {fields.buttons.length === 0 ? (
                  <Help text="Opcional. Hasta 10 botones debajo del mensaje. Máximo 2 de enlace y 1 de llamada." />
                ) : null}
                {fields.buttons.map((b, i) => {
                  const dynamic = b.type === 'url' && /\{\{1\}\}$/.test(b.value ?? '');
                  return (
                    <View key={i} style={[styles.variable, { borderColor: colors.border }]}>
                      <View style={styles.row}>
                        <Text variant="label" style={styles.flex}>
                          {BUTTON_LABELS[b.type]}
                        </Text>
                        {!readOnly ? (
                          <Pressable
                            onPress={() => update({ buttons: fields.buttons.filter((_, k) => k !== i) })}
                            accessibilityRole="button"
                            accessibilityLabel={`Quitar botón ${i + 1}`}
                            hitSlop={8}>
                            <Ionicons name="trash-outline" size={18} color={colors.danger} />
                          </Pressable>
                        ) : null}
                      </View>
                      <TextField
                        label="Texto del botón"
                        value={b.text}
                        onChangeText={(t) => setButton(i, { text: t })}
                        maxLength={LIMITS.buttonText}
                        editable={!readOnly}
                      />
                      {b.type === 'url' ? (
                        <>
                          <TextField
                            label="Enlace (URL)"
                            value={(b.value ?? '').replace(/\{\{1\}\}$/, '')}
                            onChangeText={(t) => setButton(i, { value: dynamic ? `${t}{{1}}` : t })}
                            autoCapitalize="none"
                            keyboardType="url"
                            placeholder="https://"
                            editable={!readOnly}
                          />
                          <View style={styles.row}>
                            <Text style={styles.flex}>Termina con un dato variable</Text>
                            <Switch
                              value={dynamic}
                              disabled={readOnly}
                              trackColor={{ true: colors.primary }}
                              onValueChange={(on) => {
                                const base = (b.value ?? '').replace(/\{\{1\}\}$/, '');
                                setButton(i, {
                                  value: on ? `${base}{{1}}` : base,
                                  example: on ? b.example : undefined,
                                });
                              }}
                            />
                          </View>
                          {dynamic ? (
                            <TextField
                              label="Ejemplo del dato variable"
                              value={b.example ?? ''}
                              onChangeText={(t) => setButton(i, { example: t })}
                              autoCapitalize="none"
                              editable={!readOnly}
                            />
                          ) : null}
                        </>
                      ) : b.type === 'phone' ? (
                        <TextField
                          label="Número de teléfono"
                          value={b.value ?? ''}
                          onChangeText={(t) => setButton(i, { value: t })}
                          keyboardType="phone-pad"
                          placeholder="+51 999 999 999"
                          editable={!readOnly}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </Section>
          </>
        )}

        {quickReplies.length ? (
          <Section title="Qué hace la IA cuando presionan cada botón">
            <View style={styles.form}>
              <Help text="Opcional y no lo revisa Meta: puedes cambiarlo aunque la plantilla ya esté aprobada. Funciona en las conversaciones atendidas por un agente de IA." />
              {quickReplies.map((b) => (
                <TextField
                  key={b.text}
                  label={`Al presionar «${b.text}»`}
                  value={rules[b.text] ?? ''}
                  onChangeText={(t) => setRules((all) => ({ ...all, [b.text]: t }))}
                  placeholder="Ej.: Envíale el catálogo y pregúntale qué talla busca."
                  multiline
                  editable={isAdmin}
                />
              ))}
              {locked && isAdmin && savedId ? (
                <Button
                  title="Guardar reglas de la IA"
                  variant="secondary"
                  loading={saveRules.isPending}
                  onPress={() =>
                    saveRules.mutate(
                      { id: savedId, rules },
                      {
                        onSuccess: () => Alert.alert('Reglas de la IA guardadas'),
                        onError: () => Alert.alert('No se pudieron guardar las reglas de la IA'),
                      },
                    )
                  }
                />
              ) : null}
            </View>
          </Section>
        ) : null}

        {!readOnly ? (
          <View style={styles.actions}>
            <Button
              title="Enviar a WhatsApp para aprobación"
              onPress={() => submitForm(true)}
              loading={busy === 'submit'}
              disabled={!!busy}
            />
            <Button
              title="Guardar borrador"
              variant="secondary"
              onPress={() => submitForm(false)}
              loading={busy === 'save'}
              disabled={!!busy}
            />
          </View>
        ) : null}
      </ScrollView>

      <Sheet visible={varSheet} onClose={() => setVarSheet(false)} title="Insertar variable">
        {VARIABLE_PRESETS.map((p) => (
          <SheetOption
            key={p.key}
            label={p.label.es}
            description={`Ej.: ${p.example.es}`}
            onPress={() => insertVariable(store[p.key] ?? defaultVariable(p.key, 'es'))}
          />
        ))}
        <View style={styles.custom}>
          <TextField
            label="Variable personalizada"
            value={customLabel}
            onChangeText={setCustomLabel}
            placeholder="Ej.: Código de descuento"
          />
          <Button title="Agregar" variant="secondary" onPress={addCustomVariable} disabled={!customLabel.trim()} />
        </View>
      </Sheet>

      <Sheet visible={buttonSheet} onClose={() => setButtonSheet(false)} title="Agregar botón">
        {(Object.keys(BUTTON_LABELS) as ButtonType[]).map((t) => (
          <SheetOption
            key={t}
            label={BUTTON_LABELS[t]}
            description={canAdd(t) ? undefined : 'Ya llegaste al máximo de este tipo.'}
            onPress={() => {
              if (!canAdd(t)) return;
              setButtonSheet(false);
              update({
                buttons: [...fields.buttons, { type: t, text: '', value: t === 'quick_reply' ? undefined : '' }],
              });
            }}
          />
        ))}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

function PreviewButton({ label, icon = 'copy-outline' }: { label: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.previewButton, { borderTopColor: colors.border }]}>
      <Ionicons name={icon} size={14} color="#0ea5e9" />
      <Text variant="label" color="#0ea5e9">
        {label}
      </Text>
    </View>
  );
}

function Help({ text }: { text: string }) {
  return (
    <Text variant="caption" muted style={styles.help}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  form: { padding: 14, gap: 12 },
  help: { paddingHorizontal: 4 },
  area: { minHeight: 140 },
  previewWrap: { borderRadius: radius.xl, padding: 14 },
  preview: { borderRadius: radius.lg, padding: 12, gap: 6, maxWidth: '92%' },
  headerImage: { width: '100%', height: 140, borderRadius: radius.md },
  previewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  issues: { borderWidth: 1, borderRadius: radius.md, padding: 12, gap: 4 },
  variable: { borderWidth: 1, borderRadius: radius.md, padding: 12, gap: 10 },
  sourceBox: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  custom: { padding: 12, gap: 8 },
  actions: { gap: 10 },
  bold: { fontFamily: fonts.semibold },
});

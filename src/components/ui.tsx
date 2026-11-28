import { useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { brand } from '@/constants/brand';

export const C = {
  bg: '#FFF8EE',
  paper: '#FFFFFF',
  ink: '#293B5C',
  primary: '#456CC1',
  primaryDeep: '#31569B',
  muted: '#65738B',
  line: '#E1E8F4',
  green: '#DFF2E6',
  soft: '#EDF3FF',
  sky: '#E5F2FF',
  yellow: '#FFDD82',
  peach: '#FFE8DD',
  lavender: '#EFE7FB',
  red: '#B74357',
  amber: '#875A17',
};
export const ui = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  spread: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontSize: 29,
    lineHeight: 39,
    fontWeight: '800',
    color: C.ink,
    letterSpacing: -0.8,
  },
  h2: { fontSize: 18, fontWeight: '700', color: C.ink },
  body: { fontSize: 14, lineHeight: 22, color: C.ink },
  muted: { fontSize: 12, lineHeight: 19, color: C.muted },
  label: { fontSize: 12, fontWeight: '700', color: C.muted, marginBottom: 7 },
  card: {
    backgroundColor: C.paper,
    borderRadius: 27,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: C.line,
    padding: 18,
    gap: 12,
  },
  input: {
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#FCFDFF',
    color: C.ink,
    fontSize: 15,
    minHeight: 54,
  },
  error: { color: C.red, fontSize: 13, lineHeight: 21 },
  divider: { height: 1, backgroundColor: C.line },
});
export function Screen({
  title,
  subtitle,
  children,
  action,
  scroll = true,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  scroll?: boolean;
}) {
  const content = (
    <View
      style={{
        width: '100%',
        maxWidth: 760,
        alignSelf: 'center',
        padding: 20,
        gap: 18,
        flex: scroll ? undefined : 1,
      }}
    >
      <View style={ui.spread}>
        <View style={{ flex: 1, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Image
              source={brand.icon}
              style={{ width: 30, height: 30, borderRadius: 11 }}
              accessibilityIgnoresInvertColors
            />
            <Text
              style={{
                color: C.primary,
                fontSize: 13,
                fontWeight: '800',
                letterSpacing: 0.4,
              }}
            >
              {brand.name}
            </Text>
            <Text style={{ color: '#AD741A', fontSize: 13 }}>✦</Text>
          </View>
          <Text style={ui.title}>{title}</Text>
          {subtitle ? <Text style={ui.muted}>{subtitle}</Text> : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: C.bg }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Card({
  children,
  tone = 'paper',
}: {
  children: ReactNode;
  tone?: 'paper' | 'sky' | 'peach' | 'lavender' | 'green';
}) {
  return (
    <View style={[ui.card, { backgroundColor: C[tone] }]}>{children}</View>
  );
}
export function Btn({
  title,
  onPress,
  secondary,
  danger,
  disabled,
  small,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        backgroundColor: danger ? '#FFE9ED' : secondary ? C.soft : C.primary,
        borderColor: danger ? '#F0C8D0' : secondary ? '#D8E4FA' : C.primaryDeep,
        borderWidth: secondary || danger ? 1 : 0,
        borderBottomWidth: pressed ? 2 : 4,
        borderRadius: small ? 15 : 21,
        minHeight: small ? 40 : 55,
        paddingHorizontal: small ? 12 : 18,
        paddingVertical: small ? 9 : 14,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
        transform: [{ translateY: pressed ? 2 : 0 }],
      })}
    >
      <Text
        style={{
          color: danger ? C.red : secondary ? C.primaryDeep : 'white',
          fontSize: small ? 12 : 14,
          fontWeight: '700',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 0 }}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={props.accessibilityLabel || label}
        placeholderTextColor="#8A97AE"
        {...props}
        style={[
          ui.input,
          props.multiline && { minHeight: 90, textAlignVertical: 'top' },
          props.style,
        ]}
      />
    </View>
  );
}
export function Empty({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <Card tone="sky">
      <View style={{ paddingVertical: 15, gap: 13 }}>
        <Image
          source={brand.icon}
          style={{ width: 80, height: 80, borderRadius: 26 }}
          accessible={false}
        />
        <Text style={ui.h2}>{title}</Text>
        <Text style={ui.muted}>{description}</Text>
        {children}
      </View>
    </Card>
  );
}
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: selected ? '#E9C16B' : '#DFE8F8',
        backgroundColor: selected ? '#FFF0BC' : C.soft,
      }}
    >
      <Text style={{ fontSize: 12, color: C.ink, fontWeight: '700' }}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Sheet({
  title,
  visible,
  onClose,
  children,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{
          flex: 1,
          backgroundColor: 'rgba(35,49,84,0.35)',
          justifyContent: 'flex-end',
        }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={{
            maxHeight: '92%',
            width: '100%',
            maxWidth: 760,
            alignSelf: 'center',
            borderTopLeftRadius: 34,
            borderTopRightRadius: 34,
            padding: 22,
            paddingBottom: 30,
            backgroundColor: C.bg,
          }}
        >
          <View style={[ui.spread, { marginBottom: 18 }]}>
            <Text style={ui.h2}>{title}</Text>
            <Btn title="닫기" small secondary onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 16, paddingBottom: 20 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Picker({
  label,
  value,
  options,
  onChange,
  empty = '선택 안 함',
  disabled = false,
}: {
  label: string;
  value: string | null;
  options: { id: string; label: string }[];
  onChange: (id: string | null) => void;
  empty?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState('');
  return (
    <>
      <View>
        <Text style={ui.label}>{label}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => {
            setQuery('');
            setOpen(true);
          }}
          style={ui.input}
        >
          <Text style={ui.body}>
            {options.find((x) => x.id === value)?.label || empty} ▾
          </Text>
        </Pressable>
      </View>
      <Sheet title={label} visible={open} onClose={() => setOpen(false)}>
        <Field label="검색" value={query} onChangeText={setQuery} />
        <Btn
          title={empty}
          secondary
          onPress={() => {
            onChange(null);
            setOpen(false);
          }}
        />
        {options
          .filter((x) => x.label.toLowerCase().includes(query.toLowerCase()))
          .map((x) => (
            <Btn
              key={x.id}
              title={x.label}
              secondary={x.id !== value}
              onPress={() => {
                onChange(x.id);
                setOpen(false);
              }}
            />
          ))}
      </Sheet>
    </>
  );
}
export function notify(message: string) {
  if (Platform.OS === 'web') globalThis.alert(message);
  else Alert.alert(brand.name, message);
}
export function confirmAction(
  message: string,
  action: () => void,
  destructive = true,
) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(message)) action();
  } else
    Alert.alert('확인해 주세요', message, [
      { text: '취소', style: 'cancel' },
      {
        text: '확인',
        style: destructive ? 'destructive' : 'default',
        onPress: action,
      },
    ]);
}
export function useTask() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    lock = useRef(false);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      const message =
        e instanceof Error
          ? e.message
          : '처리하지 못했어요. 다시 시도해 주세요.';
      setError(message);
      notify(message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}
export function Loading() {
  return (
    <View style={{ padding: 50, alignItems: 'center' }}>
      <ActivityIndicator color={C.ink} />
    </View>
  );
}
export function dateLabel(iso: string) {
  return new Date(iso).toLocaleString('ko-KR');
}

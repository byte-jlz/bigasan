import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, Text, View } from 'react-native';
import { toDateValue, WebDateInput } from '@/components/web-date-input';
import { startOfDay } from '@/lib/format';
import { colors, isIOS, isWeb, radius } from '@/lib/theme';

/** A labelled date box that uses each platform's own date picker (iPhone, Android, or browser). */
export function DateField({ label, value, onChange, max }: { label: string; value: Date; onChange: (d: Date) => void; max?: Date }) {
  const text = value.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

  if (isWeb) {
    return (
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted }}>{label}</Text>
        <WebDateInput
          type="date"
          label={label}
          value={toDateValue(value)}
          onChange={(v) => {
            const [y, m, d] = v.split('-').map(Number);
            onChange(new Date(y, m - 1, d));
          }}
        />
      </View>
    );
  }

  if (isIOS) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.field, paddingHorizontal: 10, paddingVertical: 6, gap: 2 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted }}>{label}</Text>
        <DateTimePicker
          value={value}
          mode="date"
          display="compact"
          maximumDate={max}
          accentColor={colors.green}
          onChange={(_, d) => d && onChange(startOfDay(d))}
          style={{ alignSelf: 'flex-start', marginLeft: -8 }}
        />
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text}`}
      onPress={() =>
        DateTimePickerAndroid.open({ value, mode: 'date', maximumDate: max, onChange: (e, d) => e.type === 'set' && d && onChange(startOfDay(d)) })
      }
      style={{ flex: 1, borderWidth: 1, borderColor: '#727B75', borderRadius: 6, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 12, color: colors.muted }}>{label}</Text>
        <Text style={{ fontSize: 15, color: colors.ink }}>{text}</Text>
      </View>
      <Ionicons name="calendar-outline" size={20} color={colors.green} />
    </Pressable>
  );
}

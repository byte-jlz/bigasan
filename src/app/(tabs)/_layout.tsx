import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import { ColorValue, View } from 'react-native';
import { colors, isIOS } from '@/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** iPhone: plain tinted icon. Android: Material 3 pill behind the active icon. */
function TabIcon({ name, focused, color }: { name: IconName; focused: boolean; color: ColorValue }) {
  if (isIOS) return <Ionicons name={focused ? name : (`${name}-outline` as IconName)} size={26} color={color as string} />;
  return (
    <View
      style={{
        width: 64,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.greenTonal : 'transparent',
      }}
    >
      <Ionicons name={focused ? name : (`${name}-outline` as IconName)} size={22} color={focused ? colors.greenInk : colors.subtle} />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: isIOS ? colors.green : colors.ink,
        tabBarInactiveTintColor: isIOS ? colors.muted : colors.subtle,
        tabBarStyle: isIOS
          ? { backgroundColor: 'rgba(250,251,249,0.96)', borderTopColor: '#DDE1DB' }
          : { backgroundColor: '#EDF1EB', borderTopWidth: 0, elevation: 0 },
        tabBarLabelStyle: { fontSize: isIOS ? 11 : 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ focused, color }) => <TabIcon name="home" focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="sell"
        options={{ title: 'Sell', tabBarIcon: ({ focused, color }) => <TabIcon name="bag-handle" focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="utang"
        options={{ title: 'Utang', tabBarIcon: ({ focused, color }) => <TabIcon name="document-text" focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="stock"
        options={{ title: 'Stock', tabBarIcon: ({ focused, color }) => <TabIcon name="cube" focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="reports"
        options={{ title: 'Reports', tabBarIcon: ({ focused, color }) => <TabIcon name="stats-chart" focused={focused} color={color} /> }}
      />
    </Tabs>
  );
}

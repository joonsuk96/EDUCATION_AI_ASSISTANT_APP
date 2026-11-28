import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '@/components/ui';
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const tabIcon = (icon: string, focused: boolean) => (
    <View
      style={{
        width: 49,
        height: 34,
        borderRadius: 15,
        backgroundColor: focused ? '#FFF0BC' : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: 23 }}>{icon}</Text>
    </View>
  );
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.primaryDeep,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopColor: C.line,
          borderTopWidth: 2,
          height: 70 + Math.max(insets.bottom, 10),
          paddingTop: 7,
          paddingBottom: Math.max(insets.bottom, 10),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '800', marginTop: 3 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '배움교실',
          tabBarIcon: ({ focused }) => tabIcon('🏡', focused),
        }}
      />
      <Tabs.Screen
        name="students"
        options={{
          title: '배움친구',
          tabBarIcon: ({ focused }) => tabIcon('🧒', focused),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: '찰칵채점',
          tabBarIcon: ({ focused }) => tabIcon('📸', focused),
        }}
      />
      <Tabs.Screen
        name="rewards"
        options={{
          title: '칭찬상점',
          tabBarIcon: ({ focused }) => tabIcon('🎁', focused),
        }}
      />
    </Tabs>
  );
}

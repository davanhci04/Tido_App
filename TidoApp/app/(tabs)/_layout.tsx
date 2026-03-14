import { Tabs } from 'expo-router';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, AppState, Platform } from 'react-native';
import { BlurView } from 'expo-blur';

import { HapticTab } from '@/src/components/haptic-tab';
import { IconSymbol } from '@/src/components/ui/icon-symbol';
import { Colors } from '@/src/constants/theme';
import { useColorScheme } from '@/src/hooks/use-color-scheme';
import chatService from '@/src/services/chatService';
import notificationService from '@/src/services/notificationService';

// Badge component for tab icon
function TabIconWithBadge({
  icon,
  color,
  badge,
}: {
  icon: string;
  color: string;
  badge: number;
}) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <IconSymbol size={24} name={icon as any} color={color} />
      {badge > 0 && (
        <View style={badgeStyles.container}>
          <Text style={badgeStyles.text}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      )}
    </View>
  );
}

const badgeStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  text: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
});

const POLL_INTERVAL = 30000; // 30 seconds

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const [chatUnread, setChatUnread] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);

  const fetchUnread = useCallback(async () => {
    try {
      const [chatCount, notifCount] = await Promise.allSettled([
        chatService.getUnreadCount(),
        notificationService.getUnreadCount(),
      ]);

      if (chatCount.status === 'fulfilled') setChatUnread(chatCount.value || 0);
      if (notifCount.status === 'fulfilled') setNotifUnread(notifCount.value || 0);
    } catch {
      // silent
    }
  }, []);

  // Fetch on mount + poll every 30s
  useEffect(() => {
    fetchUnread();
    const timer = setInterval(fetchUnread, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [fetchUnread]);

  // Re-fetch when app becomes active
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') fetchUnread();
    });
    return () => sub.remove();
  }, [fetchUnread]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#0284c7', // Premium Ocean Blue
        tabBarInactiveTintColor: colorScheme === 'dark' ? '#94a3b8' : '#64748b',
        headerShown: false,
        tabBarShowLabel: true, // User requested labels back
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: -4,
          marginBottom: 4,
        },
        tabBarButton: HapticTab,
        tabBarBackground: () => (
          <View style={{ flex: 1, borderRadius: 24, overflow: 'hidden' }}>
            <BlurView
              tint={colorScheme === 'dark' ? 'dark' : 'light'}
              intensity={80}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ),
        tabBarStyle: {
          position: 'absolute',
          bottom: Platform.OS === 'ios' ? 24 : 16, // Reduced bottom offset
          left: 16,
          right: 16,
          height: 60, // Slimmer profile
          borderRadius: 24, // Matches BlurView
          borderTopWidth: 0,
          paddingBottom: 0, // Fix vertical alignment of text/icons
          paddingTop: 8,     // Push items down slightly
          elevation: 10,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.15,
          shadowRadius: 16,
          backgroundColor: Platform.OS === 'android'
            ? (colorScheme === 'dark' ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)')
            : 'transparent',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Trang chủ',
          tabBarIcon: ({ color }) => <IconSymbol size={24} name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Tìm kiếm',
          tabBarIcon: ({ color }) => <IconSymbol size={24} name="magnifyingglass" color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Tin nhắn',
          tabBarIcon: ({ color }) => (
            <TabIconWithBadge
              icon="bubble.left.and.bubble.right.fill"
              color={color}
              badge={chatUnread}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Thông báo',
          tabBarIcon: ({ color }) => (
            <TabIconWithBadge
              icon="bell.fill"
              color={color}
              badge={notifUnread}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Cá nhân',
          tabBarIcon: ({ color }) => <IconSymbol size={24} name="person.fill" color={color} />,
        }}
      />
      {/* Hidden screen for Create Post (accessed via FAB on Home) */}
      <Tabs.Screen
        name="create-post"
        options={{
          href: null, // This hides it from the bottom tab bar
        }}
      />
    </Tabs>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  Linking,
  Image,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '@/src/context/AuthContext';
import userService, { UserProfile, UpdateProfileData } from '@/src/services/userService';
import postService from '@/src/services/postService';

// ─── Menu Item Component ───
function MenuItem({
  icon,
  label,
  value,
  onPress,
  color = '#6366f1',
  showChevron = true,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string | number;
  onPress?: () => void;
  color?: string;
  showChevron?: boolean;
}) {
  return (
    <TouchableOpacity style={menuStyles.row} onPress={onPress} activeOpacity={0.7} disabled={!onPress}>
      <View style={[menuStyles.iconWrap, { backgroundColor: color + '15' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={menuStyles.label}>{label}</Text>
      <View style={menuStyles.right}>
        {value !== undefined && <Text style={menuStyles.value}>{value}</Text>}
        {showChevron && onPress && <Ionicons name="chevron-forward" size={18} color="#d1d5db" />}
      </View>
    </TouchableOpacity>
  );
}

const menuStyles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    paddingHorizontal: 16, gap: 14,
  },
  iconWrap: {
    width: 36, height: 36, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
  },
  label: { flex: 1, fontSize: 15, color: '#111827', fontWeight: '500' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { fontSize: 14, color: '#9ca3af', fontWeight: '500' },
});

// ─── Edit Profile Modal ───
function EditProfileModal({
  visible,
  profile,
  onClose,
  onSave,
}: {
  visible: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  onSave: (data: UpdateProfileData) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile && visible) {
      setFullName(profile.fullName || '');
      setPhoneNumber(profile.phoneNumber || '');
      setFacebookUrl(profile.facebookUrl || '');
    }
  }, [profile, visible]);

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Lỗi', 'Tên không được để trống');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        facebookUrl: facebookUrl.trim() || undefined,
      });
      onClose();
    } catch {
      Alert.alert('Lỗi', 'Cập nhật thất bại, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={editStyles.overlay} onPress={onClose}>
        <Pressable style={editStyles.sheet}>
          <View style={editStyles.sheetHeader}>
            <TouchableOpacity onPress={onClose}>
              <Text style={editStyles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <Text style={editStyles.sheetTitle}>Chỉnh sửa hồ sơ</Text>
            <TouchableOpacity onPress={handleSave} disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color="#6366f1" />
              ) : (
                <Text style={editStyles.saveText}>Lưu</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView style={editStyles.form} keyboardShouldPersistTaps="handled">
            <Text style={editStyles.fieldLabel}>Họ và tên *</Text>
            <TextInput
              style={editStyles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nhập họ tên"
              placeholderTextColor="#9ca3af"
              maxLength={50}
            />

            <Text style={editStyles.fieldLabel}>Số điện thoại</Text>
            <TextInput
              style={editStyles.input}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              placeholder="VD: 0912345678"
              placeholderTextColor="#9ca3af"
              keyboardType="phone-pad"
              maxLength={15}
            />

            <Text style={editStyles.fieldLabel}>Facebook URL</Text>
            <TextInput
              style={editStyles.input}
              value={facebookUrl}
              onChangeText={setFacebookUrl}
              placeholder="https://facebook.com/..."
              placeholderTextColor="#9ca3af"
              autoCapitalize="none"
              keyboardType="url"
            />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const editStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingBottom: 34, maxHeight: '80%',
  },
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  cancelText: { fontSize: 15, color: '#6b7280' },
  saveText: { fontSize: 15, fontWeight: '700', color: '#6366f1' },
  form: { paddingHorizontal: 20, paddingTop: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6, marginTop: 14 },
  input: {
    backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#111827',
  },
});

// ─── Main Profile Screen ───
export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [myPostsCount, setMyPostsCount] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const fetchProfileData = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [profileData, saved, myPosts] = await Promise.allSettled([
        userService.getProfile(),
        postService.getSavedPosts(),
        postService.getMyPosts(user.id),
      ]);

      if (profileData.status === 'fulfilled') setProfile(profileData.value);
      if (saved.status === 'fulfilled') {
        const savedArr = saved.value as any[];
        setSavedCount(Array.isArray(savedArr) ? savedArr.length : 0);
      }
      if (myPosts.status === 'fulfilled') {
        const arr = myPosts.value as any[];
        setMyPostsCount(Array.isArray(arr) ? arr.length : 0);
      }
    } catch (error) {
      console.log('[Profile] Error:', error);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchProfileData();
  }, [fetchProfileData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProfileData();
    setRefreshing(false);
  }, [fetchProfileData]);

  const handleUpdateProfile = async (data: UpdateProfileData) => {
    const updated = await userService.updateProfile(data);
    setProfile(updated);
  };

  const handleSignOut = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
          } catch {
            Alert.alert('Lỗi', 'Đăng xuất thất bại.');
          }
        },
      },
    ]);
  };

  const displayProfile = profile || {
    id: user?.id || '',
    email: user?.email || '',
    fullName: user?.fullName || '',
  };

  const initial = displayProfile.fullName?.trim()?.charAt(0)?.toUpperCase() || '?';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 96 }} // Prevent tab bar occlusion
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" colors={['#6366f1']} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Hồ sơ</Text>
        </View>

        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            {(() => {
              const hasRealAvatar = !!displayProfile.avatarUrl && 
                                  !displayProfile.avatarUrl.includes('ui-avatars.com') && 
                                  displayProfile.avatarUrl !== 'null';
              
              if (hasRealAvatar) {
                return <Image source={{ uri: displayProfile.avatarUrl! }} style={styles.avatarImage} />;
              }
              return (
                <Text style={styles.avatarText}>
                  {displayProfile.fullName?.charAt(0)?.toUpperCase() || 'T'}
                </Text>
              );
            })()}
          </View>
          <Text style={styles.userName}>{displayProfile.fullName}</Text>
          <Text style={styles.userEmail}>{displayProfile.email}</Text>
          {(profile?.phoneNumber) && (
            <Text style={styles.userPhone}>{profile.phoneNumber}</Text>
          )}
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => setShowEditModal(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={16} color="#6366f1" />
            <Text style={styles.editButtonText}>Chỉnh sửa</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Row — tappable */}
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={styles.statItem}
            onPress={() => router.push('/my-posts')}
            activeOpacity={0.7}
          >
            <Text style={styles.statNumber}>{myPostsCount}</Text>
            <Text style={styles.statLabel}>Bài đăng</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.statItem}
            onPress={() => router.push('/saved-posts')}
            activeOpacity={0.7}
          >
            <Text style={styles.statNumber}>{savedCount}</Text>
            <Text style={styles.statLabel}>Đã lưu</Text>
          </TouchableOpacity>
        </View>

        {/* Menu Sections */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bài đăng</Text>
          <View style={styles.sectionCard}>
            <MenuItem
              icon="list-outline"
              label="Bài đăng của tôi"
              value={myPostsCount}
              onPress={() => router.push('/my-posts')}
              color="#6366f1"
            />
            <View style={styles.menuDivider} />
            <MenuItem
              icon="bookmark-outline"
              label="Bài đã lưu"
              value={savedCount}
              onPress={() => router.push('/saved-posts')}
              color="#f59e0b"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Liên kết</Text>
          <View style={styles.sectionCard}>
            {profile?.facebookUrl ? (
              <MenuItem
                icon="logo-facebook"
                label="Facebook"
                onPress={() => Linking.openURL(profile.facebookUrl!)}
                color="#1877f2"
              />
            ) : (
              <MenuItem
                icon="logo-facebook"
                label="Thêm Facebook"
                onPress={() => setShowEditModal(true)}
                color="#1877f2"
              />
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tài khoản</Text>
          <View style={styles.sectionCard}>
            <MenuItem
              icon="person-outline"
              label="Chỉnh sửa hồ sơ"
              onPress={() => setShowEditModal(true)}
            />
            <View style={styles.menuDivider} />
            <MenuItem
              icon="log-out-outline"
              label="Đăng xuất"
              onPress={handleSignOut}
              color="#dc2626"
              showChevron={false}
            />
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Edit Modal */}
      <EditProfileModal
        visible={showEditModal}
        profile={profile}
        onClose={() => setShowEditModal(false)}
        onSave={handleUpdateProfile}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { paddingHorizontal: 20, paddingVertical: 12 },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#111827' },

  // User Card
  userCard: {
    alignItems: 'center', paddingVertical: 24, paddingHorizontal: 20,
    marginHorizontal: 20, marginBottom: 16,
    backgroundColor: '#ffffff', borderRadius: 20,
    borderWidth: 1, borderColor: '#f3f4f6',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#6366f1',
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontSize: 32, fontWeight: '700', color: '#ffffff' },
  userName: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 4 },
  userEmail: { fontSize: 14, color: '#6b7280', marginBottom: 2 },
  userPhone: { fontSize: 13, color: '#9ca3af', marginBottom: 12 },
  editButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, backgroundColor: '#eef2ff', marginTop: 8,
  },
  editButtonText: { fontSize: 13, fontWeight: '600', color: '#6366f1' },

  // Stats
  statsRow: {
    flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center',
    marginHorizontal: 20, marginBottom: 24,
    backgroundColor: '#ffffff', borderRadius: 16,
    paddingVertical: 18, borderWidth: 1, borderColor: '#f3f4f6',
  },
  statItem: { alignItems: 'center', flex: 1 },
  statNumber: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 4 },
  statLabel: { fontSize: 12, color: '#9ca3af' },
  statDivider: { width: 1, height: 32, backgroundColor: '#f3f4f6' },

  // Sections
  section: { marginBottom: 8, paddingHorizontal: 20 },
  sectionTitle: { fontSize: 13, fontWeight: '600', color: '#9ca3af', marginBottom: 8, marginLeft: 4 },
  sectionCard: {
    backgroundColor: '#ffffff', borderRadius: 14,
    borderWidth: 1, borderColor: '#f3f4f6', overflow: 'hidden',
  },
  menuDivider: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 66 },
});

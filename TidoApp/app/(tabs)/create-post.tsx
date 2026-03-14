import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Switch,
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  FlatList,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '@/src/context/AuthContext';
import categoryService, { Category } from '@/src/services/categoryService';
import postService from '@/src/services/postService';
import uploadService from '@/src/services/uploadService';
import { pickImages, takePhoto } from '@/src/utils/imagePicker';
import { PostType } from '@/src/types/post';

const MAX_IMAGES = 5;

// ─── Animated Toggle Component ───
function TypeToggle({
  value,
  onChange,
}: {
  value: PostType;
  onChange: (v: PostType) => void;
}) {
  const slideAnim = useRef(new Animated.Value(value === 'LOST' ? 0 : 1)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: value === 'LOST' ? 0 : 1,
      useNativeDriver: false,
      friction: 8,
      tension: 60,
    }).start();
  }, [value]);

  const thumbLeft = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['2%', '50%'],
  });

  const lostColor = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#111827', '#9ca3af'],
  });

  const foundColor = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#9ca3af', '#111827'],
  });

  const thumbBg = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#fef2f2', '#f0fdf4'],
  });

  return (
    <View style={toggleStyles.track}>
      <Animated.View
        style={[
          toggleStyles.thumb,
          {
            left: thumbLeft,
            backgroundColor: thumbBg,
          },
        ]}
      />
      <TouchableOpacity
        style={toggleStyles.option}
        onPress={() => onChange('LOST')}
        activeOpacity={0.7}
      >
        <Animated.Text style={[toggleStyles.optionText, { color: lostColor }]}>
          Thất lạc
        </Animated.Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={toggleStyles.option}
        onPress={() => onChange('FOUND')}
        activeOpacity={0.7}
      >
        <Animated.Text style={[toggleStyles.optionText, { color: foundColor }]}>
          Tìm thấy
        </Animated.Text>
      </TouchableOpacity>
    </View>
  );
}

const toggleStyles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    borderRadius: 14,
    padding: 4,
    position: 'relative',
    height: 48,
  },
  thumb: {
    position: 'absolute',
    top: 4,
    width: '48%',
    height: 40,
    borderRadius: 11,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  option: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  optionText: {
    fontSize: 15,
    fontWeight: '700',
  },
});

// ─── Date Picker Modal ───
function DatePickerModal({
  visible,
  onClose,
  onSelect,
  initialDate,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (date: Date) => void;
  initialDate?: Date;
}) {
  const now = new Date();
  const [year, setYear] = useState(initialDate?.getFullYear() || now.getFullYear());
  const [month, setMonth] = useState(initialDate?.getMonth() || now.getMonth());
  const [day, setDay] = useState(initialDate?.getDate() || now.getDate());
  const [hour, setHour] = useState(initialDate?.getHours() || now.getHours());
  const [minute, setMinute] = useState(initialDate?.getMinutes() || 0);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const clampedDay = Math.min(day, daysInMonth);

  const confirm = () => {
    const d = new Date(year, month, clampedDay, hour, minute);
    if (d > now) {
      Alert.alert('Lỗi', 'Thời gian không được ở tương lai.');
      return;
    }
    onSelect(d);
    onClose();
  };

  const renderWheel = (
    items: { label: string; value: number }[],
    selected: number,
    onPick: (v: number) => void,
    width: number,
  ) => (
    <ScrollView
      style={[wheelStyles.wheel, { width }]}
      showsVerticalScrollIndicator={false}
      snapToInterval={40}
      decelerationRate="fast"
    >
      {items.map((item) => (
        <TouchableOpacity
          key={item.value}
          style={[wheelStyles.wheelItem, selected === item.value && wheelStyles.wheelItemActive]}
          onPress={() => onPick(item.value)}
        >
          <Text style={[wheelStyles.wheelText, selected === item.value && wheelStyles.wheelTextActive]}>
            {item.label}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const years = Array.from({ length: 5 }, (_, i) => ({
    label: `${now.getFullYear() - 4 + i}`,
    value: now.getFullYear() - 4 + i,
  }));
  const months = Array.from({ length: 12 }, (_, i) => ({
    label: `Th${i + 1}`,
    value: i,
  }));
  const days = Array.from({ length: daysInMonth }, (_, i) => ({
    label: `${i + 1}`,
    value: i + 1,
  }));
  const hours = Array.from({ length: 24 }, (_, i) => ({
    label: `${i.toString().padStart(2, '0')}`,
    value: i,
  }));
  const minutes = Array.from({ length: 12 }, (_, i) => ({
    label: `${(i * 5).toString().padStart(2, '0')}`,
    value: i * 5,
  }));

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={wheelStyles.overlay} onPress={onClose}>
        <Pressable style={wheelStyles.sheet}>
          <View style={wheelStyles.sheetHeader}>
            <TouchableOpacity onPress={onClose}>
              <Text style={wheelStyles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <Text style={wheelStyles.sheetTitle}>Chọn thời gian</Text>
            <TouchableOpacity onPress={confirm}>
              <Text style={wheelStyles.confirmText}>Xong</Text>
            </TouchableOpacity>
          </View>
          <View style={wheelStyles.wheelsRow}>
            {renderWheel(days, clampedDay, setDay, 50)}
            {renderWheel(months, month, setMonth, 60)}
            {renderWheel(years, year, setYear, 65)}
            <Text style={wheelStyles.separator}>–</Text>
            {renderWheel(hours, hour, setHour, 45)}
            <Text style={wheelStyles.separator}>:</Text>
            {renderWheel(minutes, minute, setMinute, 45)}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const wheelStyles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingBottom: 34, paddingTop: 8,
  },
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  cancelText: { fontSize: 15, color: '#6b7280' },
  confirmText: { fontSize: 15, fontWeight: '700', color: '#6366f1' },
  wheelsRow: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    paddingVertical: 16, paddingHorizontal: 10, gap: 2,
  },
  wheel: { maxHeight: 200 },
  wheelItem: { height: 40, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  wheelItemActive: { backgroundColor: '#eef2ff' },
  wheelText: { fontSize: 15, color: '#9ca3af' },
  wheelTextActive: { fontSize: 16, fontWeight: '700', color: '#6366f1' },
  separator: { fontSize: 18, fontWeight: '700', color: '#374151', marginHorizontal: 2 },
});

// ─── Main Screen ───
export default function CreatePostScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [type, setType] = useState<PostType>('LOST');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [happenedAt, setHappenedAt] = useState<Date | null>(null);
  const [location, setLocation] = useState('');
  const [hasReward, setHasReward] = useState(false);
  const [securityQuestion, setSecurityQuestion] = useState('');
  const [contactVisible, setContactVisible] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);

  const isLost = type === 'LOST';

  useEffect(() => {
    categoryService.getAll().then(setCategories).catch(console.log);
  }, []);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  const handlePickImages = async () => {
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      Alert.alert('Giới hạn', `Tối đa ${MAX_IMAGES} ảnh.`);
      return;
    }
    const uris = await pickImages(remaining);
    if (uris.length > 0) setImages((prev) => [...prev, ...uris].slice(0, MAX_IMAGES));
  };

  const handleTakePhoto = async () => {
    if (images.length >= MAX_IMAGES) {
      Alert.alert('Giới hạn', `Tối đa ${MAX_IMAGES} ảnh.`);
      return;
    }
    const uri = await takePhoto();
    if (uri) setImages((prev) => [...prev, uri]);
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setTitle('');
    setCategoryId(null);
    setImages([]);
    setDescription('');
    setHappenedAt(null);
    setLocation('');
    setHasReward(false);
    setSecurityQuestion('');
    setContactVisible(true);
  };

  const formatDateTime = (date: Date) => {
    return date.toLocaleDateString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tiêu đề bài đăng.');
      return;
    }
    if (!categoryId) {
      Alert.alert('Thiếu thông tin', 'Vui lòng chọn danh mục.');
      return;
    }

    setIsSubmitting(true);

    try {
      let uploadedUrls: string[] = [];
      if (images.length > 0) {
        uploadedUrls = await uploadService.uploadMultipleImages(images);
      }

      const payload: any = {
        title: title.trim(),
        type,
        categoryId,
        images: uploadedUrls,
        contactVisible,
        hasReward: isLost ? hasReward : false,
      };

      if (description.trim()) payload.description = description.trim();
      if (happenedAt) payload.happenedAt = happenedAt.toISOString();
      if (location.trim()) payload.location = location.trim();
      if (!isLost && securityQuestion.trim()) payload.securityQuestion = securityQuestion.trim();

      await postService.createPost(payload);

      Alert.alert('Đăng tin thành công!', 'Bài đăng của bạn đã được tạo.', [
        { text: 'OK', onPress: () => { resetForm(); router.navigate('/(tabs)'); } },
      ]);
    } catch (error: any) {
      console.log('[CreatePost] Error:', JSON.stringify(error?.response?.data || error?.message));
      const errData = error.response?.data;
      // Handle both unwrapped { message } and wrapped { statusCode, message, data }
      const msg = errData?.message || error.message || 'Đăng tin thất bại, vui lòng thử lại.';
      Alert.alert('Lỗi', Array.isArray(msg) ? msg.join('\n') : String(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Đăng tin</Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 1. Type Toggle — animated switch */}
          <View style={{ marginTop: 8 }}>
            <TypeToggle value={type} onChange={setType} />
          </View>

          {/* 2. Title */}
          <Text style={styles.label}>Tiêu đề *</Text>
          <TextInput
            style={styles.input}
            placeholder="VD: Rơi ví tại nhà xe C1"
            placeholderTextColor="#9ca3af"
            value={title}
            onChangeText={setTitle}
            maxLength={120}
          />

          {/* 3. Category Dropdown */}
          <Text style={styles.label}>Danh mục *</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setShowCategoryDropdown(true)}
            activeOpacity={0.7}
          >
            <Text style={selectedCategory ? styles.dropdownValue : styles.dropdownPlaceholder}>
              {selectedCategory
                ? `${selectedCategory.iconCode ? selectedCategory.iconCode + ' ' : ''}${selectedCategory.name}`
                : 'Chọn danh mục'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#9ca3af" />
          </TouchableOpacity>

          {/* Category Modal */}
          <Modal visible={showCategoryDropdown} transparent animationType="fade">
            <Pressable
              style={styles.modalOverlay}
              onPress={() => setShowCategoryDropdown(false)}
            >
              <Pressable style={styles.modalContent}>
                <Text style={styles.modalTitle}>Chọn danh mục</Text>
                <FlatList
                  data={categories}
                  keyExtractor={(item) => item.id.toString()}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[
                        styles.modalItem,
                        categoryId === item.id && styles.modalItemActive,
                      ]}
                      onPress={() => {
                        setCategoryId(item.id);
                        setShowCategoryDropdown(false);
                      }}
                    >
                      <Text style={[
                        styles.modalItemText,
                        categoryId === item.id && styles.modalItemTextActive,
                      ]}>
                        {item.iconCode ? `${item.iconCode} ` : ''}{item.name}
                      </Text>
                      {categoryId === item.id && (
                        <Ionicons name="checkmark" size={20} color="#6366f1" />
                      )}
                    </TouchableOpacity>
                  )}
                  style={{ maxHeight: 300 }}
                />
              </Pressable>
            </Pressable>
          </Modal>

          {/* 4. Description */}
          <Text style={styles.label}>Mô tả chi tiết</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Mô tả thêm về đồ vật, đặc điểm nhận dạng..."
            placeholderTextColor="#9ca3af"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            maxLength={500}
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{description.length}/500</Text>

          {/* 5. Images */}
          <Text style={styles.label}>Hình ảnh ({images.length}/{MAX_IMAGES})</Text>
          <View style={styles.imageGrid}>
            {images.map((uri, index) => (
              <View key={index} style={styles.imageContainer}>
                <Image source={{ uri }} style={styles.imagePreview} contentFit="cover" />
                <TouchableOpacity style={styles.removeImageBtn} onPress={() => removeImage(index)}>
                  <Ionicons name="close-circle" size={22} color="#dc2626" />
                </TouchableOpacity>
              </View>
            ))}
            {images.length < MAX_IMAGES && (
              <View style={styles.addImageButtons}>
                <TouchableOpacity style={styles.addImageBtn} onPress={handlePickImages}>
                  <Ionicons name="images-outline" size={24} color="#6366f1" />
                  <Text style={styles.addImageText}>Thư viện</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.addImageBtn} onPress={handleTakePhoto}>
                  <Ionicons name="camera-outline" size={24} color="#6366f1" />
                  <Text style={styles.addImageText}>Chụp ảnh</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* 6. Date Picker */}
          <Text style={styles.label}>Thời gian xảy ra</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="calendar-outline" size={18} color="#6b7280" />
            <Text style={happenedAt ? styles.dropdownValue : styles.dropdownPlaceholder}>
              {happenedAt ? formatDateTime(happenedAt) : 'Chọn thời gian'}
            </Text>
          </TouchableOpacity>
          <DatePickerModal
            visible={showDatePicker}
            onClose={() => setShowDatePicker(false)}
            onSelect={setHappenedAt}
            initialDate={happenedAt || undefined}
          />

          {/* 7. Location */}
          <Text style={styles.label}>Địa điểm</Text>
          <TextInput
            style={styles.input}
            placeholder="VD: Nhà xe C1, Khu A"
            placeholderTextColor="#9ca3af"
            value={location}
            onChangeText={setLocation}
            maxLength={120}
          />

          {/* Reward — LOST only */}
          {isLost && (
            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleLabel}>Có hậu tạ?</Text>
                <Text style={styles.toggleHint}>Thông báo bạn sẽ hậu tạ người tìm được</Text>
              </View>
              <Switch
                value={hasReward}
                onValueChange={setHasReward}
                trackColor={{ false: '#e5e7eb', true: '#c7d2fe' }}
                thumbColor={hasReward ? '#6366f1' : '#f3f4f6'}
              />
            </View>
          )}

          {/* Security Question — FOUND only */}
          {!isLost && (
            <>
              <Text style={styles.label}>Câu hỏi bảo mật</Text>
              <Text style={styles.hintText}>
                Đặt câu hỏi để xác minh chủ nhân thật sự
              </Text>
              <TextInput
                style={[styles.input, styles.textArea, { minHeight: 70 }]}
                placeholder="VD: Bên trong có gì đặc biệt?"
                placeholderTextColor="#9ca3af"
                value={securityQuestion}
                onChangeText={setSecurityQuestion}
                multiline
                maxLength={200}
                textAlignVertical="top"
              />
            </>
          )}

          {/* Contact toggle */}
          <View style={styles.toggleRow}>
            <View>
              <Text style={styles.toggleLabel}>Hiển thị liên hệ</Text>
              <Text style={styles.toggleHint}>Cho phép người khác thấy email/SĐT</Text>
            </View>
            <Switch
              value={contactVisible}
              onValueChange={setContactVisible}
              trackColor={{ false: '#e5e7eb', true: '#c7d2fe' }}
              thumbColor={contactVisible ? '#6366f1' : '#f3f4f6'}
            />
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={isSubmitting}
            activeOpacity={0.8}
          >
            {isSubmitting ? (
              <View style={styles.submitLoading}>
                <ActivityIndicator color="#ffffff" />
                <Text style={styles.submitButtonText}>
                  {images.length > 0 ? 'Đang tải ảnh...' : 'Đang đăng...'}
                </Text>
              </View>
            ) : (
              <Text style={styles.submitButtonText}>Đăng tin</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { paddingHorizontal: 20, paddingVertical: 12 },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#111827' },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8, marginTop: 18 },
  hintText: { fontSize: 12, color: '#9ca3af', marginBottom: 8, lineHeight: 18 },
  input: {
    backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e5e7eb',
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, color: '#111827',
  },
  textArea: { minHeight: 100, paddingTop: 13 },
  charCount: { fontSize: 12, color: '#9ca3af', textAlign: 'right', marginTop: 4 },

  // Dropdown
  dropdown: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e5e7eb',
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, gap: 10,
  },
  dropdownValue: { fontSize: 15, color: '#111827', flex: 1 },
  dropdownPlaceholder: { fontSize: 15, color: '#9ca3af', flex: 1 },

  // Category Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center', paddingHorizontal: 30,
  },
  modalContent: {
    backgroundColor: '#ffffff', borderRadius: 16, paddingVertical: 16, paddingHorizontal: 8,
    maxHeight: '60%',
  },
  modalTitle: {
    fontSize: 17, fontWeight: '700', color: '#111827',
    textAlign: 'center', marginBottom: 12,
  },
  modalItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 13, paddingHorizontal: 16, borderRadius: 10, marginHorizontal: 4,
  },
  modalItemActive: { backgroundColor: '#eef2ff' },
  modalItemText: { fontSize: 15, color: '#374151' },
  modalItemTextActive: { color: '#6366f1', fontWeight: '600' },

  // Images
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  imageContainer: { position: 'relative' },
  imagePreview: { width: 90, height: 90, borderRadius: 12, backgroundColor: '#e5e7eb' },
  removeImageBtn: { position: 'absolute', top: -6, right: -6, backgroundColor: '#ffffff', borderRadius: 11 },
  addImageButtons: { flexDirection: 'row', gap: 10 },
  addImageBtn: {
    width: 90, height: 90, borderRadius: 12, borderWidth: 1.5, borderColor: '#e5e7eb',
    borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', backgroundColor: '#ffffff', gap: 4,
  },
  addImageText: { fontSize: 11, color: '#6366f1', fontWeight: '500' },

  // Toggles
  toggleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginTop: 18,
    borderWidth: 1, borderColor: '#f3f4f6',
  },
  toggleLabel: { fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 2 },
  toggleHint: { fontSize: 12, color: '#9ca3af', maxWidth: 240 },

  // Submit
  submitButton: {
    backgroundColor: '#6366f1', borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', justifyContent: 'center', marginTop: 28,
    shadowColor: '#6366f1', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  submitButtonDisabled: { opacity: 0.7 },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  submitLoading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

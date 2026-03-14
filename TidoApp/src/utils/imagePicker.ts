import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

/**
 * Pick multiple images from gallery
 */
export async function pickImages(maxCount: number = 5): Promise<string[]> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (status !== 'granted') {
    Alert.alert(
      'Cần quyền truy cập',
      'Vui lòng cho phép truy cập thư viện ảnh trong cài đặt.'
    );
    return [];
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: maxCount,
    quality: 0.8,
  });

  if (result.canceled) return [];

  return result.assets.map((asset) => asset.uri);
}

/**
 * Take a photo with camera
 */
export async function takePhoto(): Promise<string | null> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();

  if (status !== 'granted') {
    Alert.alert(
      'Cần quyền truy cập',
      'Vui lòng cho phép truy cập camera trong cài đặt.'
    );
    return null;
  }

  const result = await ImagePicker.launchCameraAsync({
    quality: 0.8,
  });

  if (result.canceled) return null;

  return result.assets[0].uri;
}

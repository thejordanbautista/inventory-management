import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';

export async function readPhoto(camera) {
  if (camera && Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    if (result !== PermissionsAndroid.RESULTS.GRANTED) {
      throw new Error(
        'Camera access is off. Choose a photo or paste the tag text.',
      );
    }
  }
  const pick = camera ? launchCamera : launchImageLibrary;
  const result = await pick({
    mediaType: 'photo',
    selectionLimit: 1,
    maxWidth: 1600,
    maxHeight: 1600,
    quality: 0.9,
    saveToPhotos: false,
    includeExtra: false,
  });
  if (result.didCancel) {
    return null;
  }
  const uri = result.assets?.[0]?.uri;
  if (!uri || result.errorCode || !NativeModules.MTJTagReader) {
    throw new Error(
      'Photo unavailable. Choose another image or paste the tag text.',
    );
  }
  try {
    const text = await NativeModules.MTJTagReader.read(uri);
    if (text.trim()) {
      return text.slice(0, 2000);
    }
  } catch {
    // Show the same recovery path for a bad image and an unreadable label.
  }
  throw new Error('No clear text. Try a close, well-lit photo of one label.');
}

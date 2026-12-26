import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {readPhoto} from '../src/readPhoto';

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));
jest.mock('react-native', () => ({
  Platform: {OS: 'android'},
  PermissionsAndroid: {
    request: jest.fn(),
    PERMISSIONS: {CAMERA: 'camera'},
    RESULTS: {GRANTED: 'granted'},
  },
  NativeModules: {MTJTagReader: {read: jest.fn()}},
}));

const reader = NativeModules.MTJTagReader.read;
beforeEach(() => {
  jest.resetAllMocks();
  Platform.OS = 'android';
});

it('keeps photo selection available without Android camera permission', async () => {
  PermissionsAndroid.request.mockResolvedValueOnce('denied');
  await expect(readPhoto(true)).rejects.toThrow('Camera access is off');
  expect(launchCamera).not.toHaveBeenCalled();
  launchImageLibrary.mockResolvedValueOnce({
    assets: [{uri: 'content://picker/test'}],
  });
  reader.mockResolvedValueOnce('Size S');
  await expect(readPhoto(false)).resolves.toBe('Size S');
  expect(reader).toHaveBeenCalledWith('content://picker/test');
  expect(PermissionsAndroid.request).toHaveBeenCalledTimes(1);
});

it('handles cancellation without reading a photo or saving a camera roll copy', async () => {
  Platform.OS = 'ios';
  launchCamera.mockResolvedValueOnce({didCancel: true});
  await expect(readPhoto(true)).resolves.toBeNull();
  expect(launchCamera).toHaveBeenCalledWith(
    expect.objectContaining({saveToPhotos: false, includeExtra: false}),
  );
  expect(reader).not.toHaveBeenCalled();
  expect(PermissionsAndroid.request).not.toHaveBeenCalled();
});

it('handles missing files, blank labels and native recognition failures', async () => {
  launchImageLibrary
    .mockResolvedValueOnce({assets: []})
    .mockResolvedValue({assets: [{uri: 'file:///sample.jpg'}]});
  await expect(readPhoto(false)).rejects.toThrow('Photo unavailable');
  reader
    .mockResolvedValueOnce(' ')
    .mockRejectedValueOnce(new Error('Private file name'));
  await expect(readPhoto(false)).rejects.toThrow('No clear text');
  await expect(readPhoto(false)).rejects.toThrow('No clear text');
});

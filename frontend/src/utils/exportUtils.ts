import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Platform, Alert } from 'react-native';

export type ExportFormat = 'png' | 'jpg' | 'webp';

export interface ExportOptions {
  format: ExportFormat;
  quality?: number; // 0-1 for jpg/webp
  filename?: string;
}

export const requestMediaLibraryPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'web') return true;
  
  const { status } = await MediaLibrary.requestPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Permiso requerido',
      'Necesitamos acceso a tu galería para guardar el dibujo.',
      [{ text: 'OK' }]
    );
    return false;
  }
  return true;
};

export const getMimeType = (format: ExportFormat): string => {
  switch (format) {
    case 'jpg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'png':
    default:
      return 'image/png';
  }
};

export const getFileExtension = (format: ExportFormat): string => {
  switch (format) {
    case 'jpg':
      return '.jpg';
    case 'webp':
      return '.webp';
    case 'png':
    default:
      return '.png';
  }
};

export const saveToGallery = async (
  base64Data: string,
  options: ExportOptions
): Promise<boolean> => {
  try {
    const hasPermission = await requestMediaLibraryPermission();
    if (!hasPermission) return false;

    const filename = options.filename || `drawing_${Date.now()}`;
    const extension = getFileExtension(options.format);
    const fullFilename = `${filename}${extension}`;
    
    // Create file path
    const fileUri = `${FileSystem.cacheDirectory}${fullFilename}`;
    
    // Write base64 to file
    await FileSystem.writeAsStringAsync(fileUri, base64Data, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Save to media library
    if (Platform.OS !== 'web') {
      const asset = await MediaLibrary.createAssetAsync(fileUri);
      
      // Try to save to a specific album
      try {
        const album = await MediaLibrary.getAlbumAsync('SketchApp');
        if (album) {
          await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
        } else {
          await MediaLibrary.createAlbumAsync('SketchApp', asset, false);
        }
      } catch (albumError) {
        // Album creation might fail on some devices, but asset is saved
        console.log('Album error:', albumError);
      }
    }

    // Clean up cache file
    await FileSystem.deleteAsync(fileUri, { idempotent: true });

    return true;
  } catch (error) {
    console.error('Error saving to gallery:', error);
    Alert.alert('Error', 'No se pudo guardar la imagen en la galería.');
    return false;
  }
};

export const shareImage = async (
  base64Data: string,
  options: ExportOptions
): Promise<boolean> => {
  try {
    const filename = options.filename || `drawing_${Date.now()}`;
    const extension = getFileExtension(options.format);
    const fullFilename = `${filename}${extension}`;
    const mimeType = getMimeType(options.format);
    
    // Create file path
    const fileUri = `${FileSystem.cacheDirectory}${fullFilename}`;
    
    // Write base64 to file
    await FileSystem.writeAsStringAsync(fileUri, base64Data, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Share the file
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, {
        mimeType,
        dialogTitle: 'Compartir dibujo',
      });
    } else {
      Alert.alert('Error', 'Compartir no está disponible en este dispositivo.');
      return false;
    }

    // Clean up cache file after a delay
    setTimeout(async () => {
      await FileSystem.deleteAsync(fileUri, { idempotent: true });
    }, 5000);

    return true;
  } catch (error) {
    console.error('Error sharing image:', error);
    Alert.alert('Error', 'No se pudo compartir la imagen.');
    return false;
  }
};

export const downloadImage = async (
  base64Data: string,
  options: ExportOptions
): Promise<string | null> => {
  try {
    const filename = options.filename || `drawing_${Date.now()}`;
    const extension = getFileExtension(options.format);
    const fullFilename = `${filename}${extension}`;
    
    if (Platform.OS === 'web') {
      // For web, create a download link
      const mimeType = getMimeType(options.format);
      const link = document.createElement('a');
      link.href = `data:${mimeType};base64,${base64Data}`;
      link.download = fullFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return fullFilename;
    } else {
      // For mobile, save to documents directory
      const fileUri = `${FileSystem.documentDirectory}${fullFilename}`;
      await FileSystem.writeAsStringAsync(fileUri, base64Data, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return fileUri;
    }
  } catch (error) {
    console.error('Error downloading image:', error);
    Alert.alert('Error', 'No se pudo descargar la imagen.');
    return null;
  }
};

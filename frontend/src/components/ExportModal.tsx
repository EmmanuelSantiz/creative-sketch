import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Modal,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ExportFormat,
  ExportOptions,
  saveToGallery,
  shareImage,
  downloadImage,
} from '../utils/exportUtils';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ExportModalProps {
  visible: boolean;
  onClose: () => void;
  getCanvasBase64: () => Promise<string | null>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  visible,
  onClose,
  getCanvasBase64,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(0.9);
  const [isExporting, setIsExporting] = useState(false);
  const [exportAction, setExportAction] = useState<'gallery' | 'share' | 'download' | null>(null);

  const formats: { type: ExportFormat; label: string; description: string }[] = [
    { type: 'png', label: 'PNG', description: 'Alta calidad, transparencia' },
    { type: 'jpg', label: 'JPG', description: 'Menor tamaño, sin transparencia' },
    { type: 'webp', label: 'WEBP', description: 'Moderno, mejor compresión' },
  ];

  const qualityLevels = [
    { value: 0.5, label: 'Baja' },
    { value: 0.7, label: 'Media' },
    { value: 0.9, label: 'Alta' },
    { value: 1, label: 'Máxima' },
  ];

  const handleExport = async (action: 'gallery' | 'share' | 'download') => {
    setIsExporting(true);
    setExportAction(action);

    try {
      const base64 = await getCanvasBase64();
      if (!base64) {
        throw new Error('No se pudo obtener la imagen del lienzo');
      }

      const options: ExportOptions = {
        format: selectedFormat,
        quality: selectedFormat !== 'png' ? quality : undefined,
        filename: `sketch_${Date.now()}`,
      };

      let success = false;

      switch (action) {
        case 'gallery':
          success = await saveToGallery(base64, options);
          break;
        case 'share':
          success = await shareImage(base64, options);
          break;
        case 'download':
          const result = await downloadImage(base64, options);
          success = !!result;
          break;
      }

      if (success && action !== 'share') {
        onClose();
      }
    } catch (error) {
      console.error('Export error:', error);
    } finally {
      setIsExporting(false);
      setExportAction(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Exportar Dibujo</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>

          {/* Format selection */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Formato</Text>
            <View style={styles.formatGrid}>
              {formats.map((format) => (
                <TouchableOpacity
                  key={format.type}
                  style={[
                    styles.formatCard,
                    selectedFormat === format.type && styles.selectedFormatCard,
                  ]}
                  onPress={() => setSelectedFormat(format.type)}
                >
                  <Text style={[
                    styles.formatLabel,
                    selectedFormat === format.type && styles.selectedFormatLabel,
                  ]}>
                    {format.label}
                  </Text>
                  <Text style={[
                    styles.formatDescription,
                    selectedFormat === format.type && styles.selectedFormatDescription,
                  ]}>
                    {format.description}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Quality selection (for JPG and WEBP) */}
          {selectedFormat !== 'png' && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Calidad</Text>
              <View style={styles.qualityRow}>
                {qualityLevels.map((level) => (
                  <TouchableOpacity
                    key={level.value}
                    style={[
                      styles.qualityButton,
                      quality === level.value && styles.selectedQualityButton,
                    ]}
                    onPress={() => setQuality(level.value)}
                  >
                    <Text style={[
                      styles.qualityLabel,
                      quality === level.value && styles.selectedQualityLabel,
                    ]}>
                      {level.label}
                    </Text>
                    <Text style={[
                      styles.qualityPercent,
                      quality === level.value && styles.selectedQualityPercent,
                    ]}>
                      {Math.round(level.value * 100)}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Export actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actionButton, styles.galleryButton]}
              onPress={() => handleExport('gallery')}
              disabled={isExporting}
            >
              {isExporting && exportAction === 'gallery' ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <>
                  <Ionicons name="images" size={22} color="#FFF" />
                  <Text style={styles.actionButtonText}>Guardar en Galería</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.shareButton]}
              onPress={() => handleExport('share')}
              disabled={isExporting}
            >
              {isExporting && exportAction === 'share' ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <>
                  <Ionicons name="share-social" size={22} color="#FFF" />
                  <Text style={styles.actionButtonText}>Compartir</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.downloadButton]}
              onPress={() => handleExport('download')}
              disabled={isExporting}
            >
              {isExporting && exportAction === 'download' ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <>
                  <Ionicons name="download" size={22} color="#FFF" />
                  <Text style={styles.actionButtonText}>Descargar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  section: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
  },
  formatGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  formatCard: {
    flex: 1,
    padding: 16,
    backgroundColor: '#F8F8F8',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
  },
  selectedFormatCard: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  formatLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  selectedFormatLabel: {
    color: '#007AFF',
  },
  formatDescription: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
  },
  selectedFormatDescription: {
    color: '#007AFF',
  },
  qualityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  qualityButton: {
    flex: 1,
    padding: 12,
    backgroundColor: '#F8F8F8',
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedQualityButton: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  qualityLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  selectedQualityLabel: {
    color: '#007AFF',
  },
  qualityPercent: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  selectedQualityPercent: {
    color: '#007AFF',
  },
  actions: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 12,
  },
  galleryButton: {
    backgroundColor: '#007AFF',
  },
  shareButton: {
    backgroundColor: '#34C759',
  },
  downloadButton: {
    backgroundColor: '#FF9500',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
});

export default ExportModal;

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  TextInput,
  Modal,
  Dimensions,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDrawingStore } from '../stores/drawingStore';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface SaveModalProps {
  visible: boolean;
  onClose: () => void;
  getCanvasThumbnail: () => Promise<string | null>;
  canvasWidth: number;
  canvasHeight: number;
}

export const SaveModal: React.FC<SaveModalProps> = ({
  visible,
  onClose,
  getCanvasThumbnail,
  canvasWidth,
  canvasHeight,
}) => {
  const { currentDrawingId, drawings, saveDrawing } = useDrawingStore();
  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const currentDrawing = drawings.find(d => d.id === currentDrawingId);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Por favor ingresa un nombre para el dibujo.');
      return;
    }

    setIsSaving(true);
    try {
      const thumbnail = await getCanvasThumbnail();
      await saveDrawing(name.trim(), thumbnail || '', canvasWidth, canvasHeight);
      Alert.alert('Éxito', 'Dibujo guardado correctamente.');
      setName('');
      onClose();
    } catch (error) {
      console.error('Error saving drawing:', error);
      Alert.alert('Error', 'No se pudo guardar el dibujo.');
    } finally {
      setIsSaving(false);
    }
  };

  React.useEffect(() => {
    if (visible && currentDrawing) {
      setName(currentDrawing.name);
    } else if (visible) {
      setName(`Dibujo ${drawings.length + 1}`);
    }
  }, [visible, currentDrawing, drawings.length]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {currentDrawingId ? 'Guardar Cambios' : 'Guardar Dibujo'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            <Text style={styles.label}>Nombre del dibujo</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Mi dibujo..."
              autoFocus
              maxLength={50}
            />
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, isSaving && styles.disabledButton]}
              onPress={handleSave}
              disabled={isSaving}
            >
              <Ionicons name="save" size={20} color="#FFF" />
              <Text style={styles.saveButtonText}>
                {isSaving ? 'Guardando...' : 'Guardar'}
              </Text>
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
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: Math.min(SCREEN_WIDTH - 40, 400),
    backgroundColor: '#FFF',
    borderRadius: 16,
    overflow: 'hidden',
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
  content: {
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    backgroundColor: '#F8F8F8',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    paddingTop: 0,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  saveButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  disabledButton: {
    opacity: 0.6,
  },
});

export default SaveModal;

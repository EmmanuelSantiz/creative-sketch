import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useDrawingStore, Layer } from '../stores/drawingStore';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface LayerPanelProps {
  onClose: () => void;
}

export const LayerPanel: React.FC<LayerPanelProps> = ({ onClose }) => {
  const {
    layers,
    activeLayerId,
    addLayer,
    removeLayer,
    setActiveLayer,
    toggleLayerVisibility,
    setLayerOpacity,
    toggleLayerLock,
    reorderLayers,
  } = useDrawingStore();

  const opacityLevels = [0.25, 0.5, 0.75, 1];

  const handleMoveLayer = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index + 1 : index - 1;
    if (newIndex >= 0 && newIndex < layers.length) {
      reorderLayers(index, newIndex);
    }
  };

  const renderLayer = (layer: Layer, index: number) => {
    const isActive = layer.id === activeLayerId;
    const pathCount = layer.paths.length;

    return (
      <View
        key={layer.id}
        style={[
          styles.layerItem,
          isActive && styles.activeLayerItem,
        ]}
      >
        <TouchableOpacity
          style={styles.layerContent}
          onPress={() => setActiveLayer(layer.id)}
        >
          {/* Preview thumbnail */}
          <View style={[styles.layerPreview, { opacity: layer.opacity }]}>
            <View style={styles.previewPlaceholder}>
              <Ionicons
                name={pathCount > 0 ? 'brush' : 'document-outline'}
                size={16}
                color="#999"
              />
            </View>
          </View>

          {/* Layer info */}
          <View style={styles.layerInfo}>
            <Text style={[
              styles.layerName,
              isActive && styles.activeLayerName,
              !layer.visible && styles.hiddenLayerName,
            ]}>
              {layer.name}
            </Text>
            <Text style={styles.layerMeta}>
              {pathCount} trazo{pathCount !== 1 ? 's' : ''} • {Math.round(layer.opacity * 100)}%
            </Text>
          </View>
        </TouchableOpacity>

        {/* Layer actions */}
        <View style={styles.layerActions}>
          {/* Move buttons */}
          <View style={styles.moveButtons}>
            <TouchableOpacity
              style={[styles.moveButton, index === layers.length - 1 && styles.disabledButton]}
              onPress={() => handleMoveLayer(index, 'up')}
              disabled={index === layers.length - 1}
            >
              <Ionicons
                name="chevron-up"
                size={16}
                color={index === layers.length - 1 ? '#CCC' : '#666'}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.moveButton, index === 0 && styles.disabledButton]}
              onPress={() => handleMoveLayer(index, 'down')}
              disabled={index === 0}
            >
              <Ionicons
                name="chevron-down"
                size={16}
                color={index === 0 ? '#CCC' : '#666'}
              />
            </TouchableOpacity>
          </View>

          {/* Visibility toggle */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => toggleLayerVisibility(layer.id)}
          >
            <Ionicons
              name={layer.visible ? 'eye' : 'eye-off'}
              size={20}
              color={layer.visible ? '#007AFF' : '#999'}
            />
          </TouchableOpacity>

          {/* Lock toggle */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => toggleLayerLock(layer.id)}
          >
            <Ionicons
              name={layer.locked ? 'lock-closed' : 'lock-open'}
              size={18}
              color={layer.locked ? '#FF9500' : '#999'}
            />
          </TouchableOpacity>

          {/* Delete button */}
          <TouchableOpacity
            style={[styles.actionButton, layers.length <= 1 && styles.disabledButton]}
            onPress={() => removeLayer(layer.id)}
            disabled={layers.length <= 1}
          >
            <Ionicons
              name="trash-outline"
              size={18}
              color={layers.length <= 1 ? '#CCC' : '#FF3B30'}
            />
          </TouchableOpacity>
        </View>

        {/* Opacity selector (shown when layer is active) */}
        {isActive && (
          <View style={styles.opacitySelector}>
            <Text style={styles.opacityLabel}>Opacidad:</Text>
            <View style={styles.opacityButtons}>
              {opacityLevels.map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.opacityButton,
                    layer.opacity === level && styles.activeOpacityButton,
                  ]}
                  onPress={() => setLayerOpacity(layer.id, level)}
                >
                  <Text style={[
                    styles.opacityButtonText,
                    layer.opacity === level && styles.activeOpacityButtonText,
                  ]}>
                    {Math.round(level * 100)}%
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.overlay}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Capas</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.addButton} onPress={addLayer}>
              <Ionicons name="add" size={24} color="#007AFF" />
              <Text style={styles.addButtonText}>Nueva Capa</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Layers list */}
        <ScrollView style={styles.layerList} showsVerticalScrollIndicator={false}>
          {/* Render layers in reverse order (top layer first) */}
          {[...layers].reverse().map((layer, index) => 
            renderLayer(layer, layers.length - 1 - index)
          )}
        </ScrollView>

        {/* Footer info */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {layers.length} capa{layers.length !== 1 ? 's' : ''} •
            Toca para seleccionar • Mantén presionado para renombrar
          </Text>
        </View>
      </View>
    </View>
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
    maxHeight: SCREEN_HEIGHT * 0.7,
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F0F7FF',
    borderRadius: 8,
  },
  addButtonText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  closeButton: {
    padding: 4,
  },
  layerList: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  layerItem: {
    backgroundColor: '#F8F8F8',
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
  activeLayerItem: {
    backgroundColor: '#E3F2FD',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  layerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  layerPreview: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    overflow: 'hidden',
  },
  previewPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerInfo: {
    flex: 1,
  },
  layerName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
    marginBottom: 2,
  },
  activeLayerName: {
    color: '#007AFF',
  },
  hiddenLayerName: {
    color: '#999',
    fontStyle: 'italic',
  },
  layerMeta: {
    fontSize: 12,
    color: '#666',
  },
  layerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  moveButtons: {
    flexDirection: 'row',
    gap: 2,
    marginRight: 8,
  },
  moveButton: {
    padding: 6,
    backgroundColor: '#FFF',
    borderRadius: 6,
  },
  actionButton: {
    padding: 8,
    backgroundColor: '#FFF',
    borderRadius: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  opacitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 12,
  },
  opacityLabel: {
    fontSize: 12,
    color: '#666',
  },
  opacityButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  opacityButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  activeOpacityButton: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  opacityButtonText: {
    fontSize: 12,
    color: '#666',
  },
  activeOpacityButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
});

export default LayerPanel;

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ScrollView,
  Modal,
  Dimensions,
  Platform,
  Switch,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useDrawingStore, BrushType, ToolType, ShapeType } from '../stores/drawingStore';
import ColorPicker from './ColorPicker';
import LayerPanel from './LayerPanel';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ToolbarProps {
  onSave: () => void;
  onExport: () => void;
  onGallery: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({ onSave, onExport, onGallery }) => {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showFillColorPicker, setShowFillColorPicker] = useState(false);
  const [showBrushOptions, setShowBrushOptions] = useState(false);
  const [showShapeOptions, setShowShapeOptions] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [showSizeSlider, setShowSizeSlider] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const {
    currentTool,
    currentBrush,
    currentShape,
    strokeColor,
    fillColor,
    strokeWidth,
    fillEnabled,
    pressureSensitivity,
    setTool,
    setBrush,
    setShape,
    setStrokeWidth,
    setFillEnabled,
    setPressureSensitivity,
    undo,
    redo,
    clearCanvas,
    resetView,
    history,
    historyIndex,
  } = useDrawingStore();

  const tools: { type: ToolType; icon: string; iconSet: 'ionicons' | 'material' | 'feather'; label: string }[] = [
    { type: 'brush', icon: 'brush', iconSet: 'ionicons', label: 'Pincel' },
    { type: 'eraser', icon: 'eraser', iconSet: 'material', label: 'Borrador' },
    { type: 'shape', icon: 'shapes', iconSet: 'ionicons', label: 'Formas' },
    { type: 'fill', icon: 'format-color-fill', iconSet: 'material', label: 'Relleno' },
  ];

  const brushTypes: { type: BrushType; icon: string; label: string }[] = [
    { type: 'pencil', icon: 'pencil', label: 'Lápiz' },
    { type: 'brush', icon: 'brush', label: 'Pincel' },
    { type: 'marker', icon: 'marker', label: 'Marcador' },
    { type: 'airbrush', icon: 'spray', label: 'Aerógrafo' },
  ];

  const shapeTypes: { type: ShapeType; icon: string; label: string }[] = [
    { type: 'rectangle', icon: 'square-outline', label: 'Rectángulo' },
    { type: 'circle', icon: 'ellipse-outline', label: 'Círculo' },
    { type: 'line', icon: 'remove-outline', label: 'Línea' },
    { type: 'triangle', icon: 'triangle-outline', label: 'Triángulo' },
  ];

  const sizes = [2, 4, 8, 12, 16, 24, 32, 48];

  const renderIcon = (icon: string, iconSet: string, isActive: boolean) => {
    const color = isActive ? '#007AFF' : '#333';
    const size = 24;

    switch (iconSet) {
      case 'material':
        return <MaterialCommunityIcons name={icon as any} size={size} color={color} />;
      case 'feather':
        return <Feather name={icon as any} size={size} color={color} />;
      default:
        return <Ionicons name={icon as any} size={size} color={color} />;
    }
  };

  const closeAllDropdowns = () => {
    setShowBrushOptions(false);
    setShowShapeOptions(false);
    setShowSizeSlider(false);
    setShowSettings(false);
  };

  return (
    <View style={styles.container}>
      {/* Top toolbar */}
      <View style={styles.topBar}>
        <View style={styles.leftActions}>
          <TouchableOpacity
            style={[styles.actionButton, historyIndex <= 0 && styles.disabledButton]}
            onPress={undo}
            disabled={historyIndex <= 0}
          >
            <Ionicons name="arrow-undo" size={22} color={historyIndex <= 0 ? '#CCC' : '#333'} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, historyIndex >= history.length - 1 && styles.disabledButton]}
            onPress={redo}
            disabled={historyIndex >= history.length - 1}
          >
            <Ionicons name="arrow-redo" size={22} color={historyIndex >= history.length - 1 ? '#CCC' : '#333'} />
          </TouchableOpacity>
        </View>

        <View style={styles.centerActions}>
          <TouchableOpacity style={styles.actionButton} onPress={resetView}>
            <Ionicons name="scan-outline" size={22} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => setShowLayerPanel(true)}>
            <Ionicons name="layers-outline" size={22} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.actionButton} 
            onPress={() => {
              closeAllDropdowns();
              setShowSettings(!showSettings);
            }}
          >
            <Ionicons name="settings-outline" size={22} color="#333" />
          </TouchableOpacity>
        </View>

        <View style={styles.rightActions}>
          <TouchableOpacity style={styles.actionButton} onPress={onGallery}>
            <Ionicons name="images-outline" size={22} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={onSave}>
            <Ionicons name="save-outline" size={22} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={onExport}>
            <Ionicons name="share-outline" size={22} color="#333" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom toolbar */}
      <View style={styles.bottomBar}>
        {/* Tools */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          style={styles.toolsScroll}
          contentContainerStyle={styles.toolsContainer}
        >
          {tools.map((tool) => (
            <TouchableOpacity
              key={tool.type}
              style={[
                styles.toolButton,
                currentTool === tool.type && styles.activeToolButton,
              ]}
              onPress={() => {
                setTool(tool.type);
                closeAllDropdowns();
                if (tool.type === 'shape') {
                  setShowShapeOptions(true);
                }
              }}
            >
              {renderIcon(tool.icon, tool.iconSet, currentTool === tool.type)}
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Brush/Shape type selector */}
        {(currentTool === 'brush' || currentTool === 'eraser') && (
          <TouchableOpacity
            style={styles.brushSelector}
            onPress={() => {
              closeAllDropdowns();
              setShowBrushOptions(!showBrushOptions);
            }}
          >
            <MaterialCommunityIcons
              name={currentBrush === 'pencil' ? 'pencil' : currentBrush === 'marker' ? 'marker' : currentBrush === 'airbrush' ? 'spray' : 'brush'}
              size={20}
              color="#333"
            />
            <Ionicons name="chevron-down" size={14} color="#666" />
          </TouchableOpacity>
        )}

        {currentTool === 'shape' && (
          <TouchableOpacity
            style={styles.brushSelector}
            onPress={() => {
              closeAllDropdowns();
              setShowShapeOptions(!showShapeOptions);
            }}
          >
            <Ionicons
              name={currentShape === 'rectangle' ? 'square-outline' : currentShape === 'circle' ? 'ellipse-outline' : currentShape === 'triangle' ? 'triangle-outline' : 'remove-outline'}
              size={20}
              color="#333"
            />
            <Ionicons name="chevron-down" size={14} color="#666" />
          </TouchableOpacity>
        )}

        {/* Size selector */}
        <TouchableOpacity
          style={styles.sizeSelector}
          onPress={() => {
            closeAllDropdowns();
            setShowSizeSlider(!showSizeSlider);
          }}
        >
          <View style={[styles.sizePreview, { width: Math.min(strokeWidth, 24), height: Math.min(strokeWidth, 24) }]} />
          <Text style={styles.sizeText}>{strokeWidth}px</Text>
        </TouchableOpacity>

        {/* Color selectors */}
        <TouchableOpacity
          style={styles.colorSelector}
          onPress={() => setShowColorPicker(true)}
        >
          <View style={[styles.colorPreview, { backgroundColor: strokeColor }]} />
        </TouchableOpacity>

        {(currentTool === 'shape' || currentTool === 'fill') && (
          <TouchableOpacity
            style={[styles.colorSelector, styles.fillColorSelector]}
            onPress={() => setShowFillColorPicker(true)}
          >
            <View style={[styles.colorPreview, { backgroundColor: fillColor }]}>
              <MaterialCommunityIcons name="format-color-fill" size={16} color={fillColor === '#FFFFFF' ? '#333' : '#FFF'} />
            </View>
          </TouchableOpacity>
        )}

        {/* Clear button */}
        <TouchableOpacity style={styles.clearButton} onPress={clearCanvas}>
          <Ionicons name="trash-outline" size={22} color="#FF3B30" />
        </TouchableOpacity>
      </View>

      {/* Brush options dropdown */}
      {showBrushOptions && (
        <View style={styles.dropdown}>
          {brushTypes.map((brush) => (
            <TouchableOpacity
              key={brush.type}
              style={[
                styles.dropdownItem,
                currentBrush === brush.type && styles.activeDropdownItem,
              ]}
              onPress={() => {
                setBrush(brush.type);
                setShowBrushOptions(false);
              }}
            >
              <MaterialCommunityIcons
                name={brush.icon as any}
                size={20}
                color={currentBrush === brush.type ? '#007AFF' : '#333'}
              />
              <Text style={[
                styles.dropdownText,
                currentBrush === brush.type && styles.activeDropdownText,
              ]}>
                {brush.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Shape options dropdown */}
      {showShapeOptions && (
        <View style={[styles.dropdown, styles.shapeDropdown]}>
          {shapeTypes.map((shape) => (
            <TouchableOpacity
              key={shape.type}
              style={[
                styles.dropdownItem,
                currentShape === shape.type && styles.activeDropdownItem,
              ]}
              onPress={() => {
                setShape(shape.type);
                setShowShapeOptions(false);
              }}
            >
              <Ionicons
                name={shape.icon as any}
                size={20}
                color={currentShape === shape.type ? '#007AFF' : '#333'}
              />
              <Text style={[
                styles.dropdownText,
                currentShape === shape.type && styles.activeDropdownText,
              ]}>
                {shape.label}
              </Text>
            </TouchableOpacity>
          ))}
          
          {/* Fill toggle */}
          <View style={styles.fillToggleContainer}>
            <Text style={styles.fillToggleLabel}>Rellenar forma</Text>
            <Switch
              value={fillEnabled}
              onValueChange={setFillEnabled}
              trackColor={{ false: '#E0E0E0', true: '#007AFF' }}
              thumbColor="#FFF"
            />
          </View>
        </View>
      )}

      {/* Size options dropdown */}
      {showSizeSlider && (
        <View style={[styles.dropdown, styles.sizeDropdown]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {sizes.map((size) => (
              <TouchableOpacity
                key={size}
                style={[
                  styles.sizeOption,
                  strokeWidth === size && styles.activeSizeOption,
                ]}
                onPress={() => {
                  setStrokeWidth(size);
                  setShowSizeSlider(false);
                }}
              >
                <View
                  style={[
                    styles.sizeCircle,
                    { width: Math.min(size, 32), height: Math.min(size, 32) },
                    strokeWidth === size && styles.activeSizeCircle,
                  ]}
                />
                <Text style={styles.sizeLabel}>{size}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Settings dropdown */}
      {showSettings && (
        <View style={[styles.dropdown, styles.settingsDropdown]}>
          <Text style={styles.settingsTitle}>Configuración</Text>
          
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="finger-print-outline" size={20} color="#333" />
              <Text style={styles.settingLabel}>Sensibilidad a presión</Text>
            </View>
            <Switch
              value={pressureSensitivity}
              onValueChange={setPressureSensitivity}
              trackColor={{ false: '#E0E0E0', true: '#007AFF' }}
              thumbColor="#FFF"
            />
          </View>
          
          <Text style={styles.settingHint}>
            Activa para usar stylus con sensibilidad a la presión
          </Text>
        </View>
      )}

      {/* Color Picker Modal */}
      <Modal
        visible={showColorPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowColorPicker(false)}
      >
        <ColorPicker onClose={() => setShowColorPicker(false)} colorType="stroke" />
      </Modal>

      {/* Fill Color Picker Modal */}
      <Modal
        visible={showFillColorPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFillColorPicker(false)}
      >
        <ColorPicker onClose={() => setShowFillColorPicker(false)} colorType="fill" />
      </Modal>

      {/* Layer Panel Modal */}
      <Modal
        visible={showLayerPanel}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLayerPanel(false)}
      >
        <LayerPanel onClose={() => setShowLayerPanel(false)} />
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8F8F8',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  leftActions: {
    flexDirection: 'row',
    gap: 8,
  },
  centerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  rightActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  disabledButton: {
    opacity: 0.5,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    gap: 8,
  },
  toolsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  toolsContainer: {
    flexDirection: 'row',
    gap: 4,
  },
  toolButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  activeToolButton: {
    backgroundColor: '#E3F2FD',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  brushSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFF',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sizeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFF',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sizePreview: {
    backgroundColor: '#333',
    borderRadius: 12,
    minWidth: 8,
    minHeight: 8,
  },
  sizeText: {
    fontSize: 12,
    color: '#666',
  },
  colorSelector: {
    padding: 4,
    backgroundColor: '#FFF',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  fillColorSelector: {
    marginLeft: -4,
  },
  colorPreview: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E0E0E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButton: {
    padding: 10,
    backgroundColor: '#FFF',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  dropdown: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 140 : 110,
    left: 12,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 100,
  },
  shapeDropdown: {
    left: 100,
    minWidth: 160,
  },
  sizeDropdown: {
    left: SCREEN_WIDTH / 2 - 100,
    width: 200,
  },
  settingsDropdown: {
    left: SCREEN_WIDTH / 2 - 100,
    width: 220,
    padding: 16,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  activeDropdownItem: {
    backgroundColor: '#E3F2FD',
  },
  dropdownText: {
    fontSize: 14,
    color: '#333',
  },
  activeDropdownText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  fillToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    marginTop: 8,
  },
  fillToggleLabel: {
    fontSize: 14,
    color: '#333',
  },
  sizeOption: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  activeSizeOption: {
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
  },
  sizeCircle: {
    backgroundColor: '#333',
    borderRadius: 16,
    marginBottom: 4,
  },
  activeSizeCircle: {
    backgroundColor: '#007AFF',
  },
  sizeLabel: {
    fontSize: 10,
    color: '#666',
  },
  settingsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingLabel: {
    fontSize: 14,
    color: '#333',
  },
  settingHint: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
});

export default Toolbar;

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
  Alert,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useDrawingStore, BrushType, ToolType, ShapeType } from '../stores/drawingStore';
import ColorPicker from './ColorPicker';
import LayerPanel from './LayerPanel';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ToolbarProps {
  onSave: () => void;
  onExport: () => void;
  onGallery: () => void;
  onImagePicked?: (uri: string, base64: string, width: number, height: number) => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({ onSave, onExport, onGallery, onImagePicked }) => {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showFillColorPicker, setShowFillColorPicker] = useState(false);
  const [showBrushOptions, setShowBrushOptions] = useState(false);
  const [showShapeOptions, setShowShapeOptions] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [showSizeSlider, setShowSizeSlider] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showBrushEffects, setShowBrushEffects] = useState(false);

  const {
    currentTool,
    currentBrush,
    currentShape,
    strokeColor,
    fillColor,
    strokeWidth,
    fillEnabled,
    pressureSensitivity,
    brushSoftness,
    brushTexture,
    selectedPathIds,
    setTool,
    setBrush,
    setShape,
    setStrokeWidth,
    setFillEnabled,
    setPressureSensitivity,
    setBrushSoftness,
    setBrushTexture,
    deleteSelected,
    undo,
    redo,
    clearCanvas,
    resetView,
    history,
    historyIndex,
    addImage,
    saveToHistory,
  } = useDrawingStore();

  const tools: { type: ToolType; icon: string; iconSet: 'ionicons' | 'material' | 'feather'; label: string }[] = [
    { type: 'brush', icon: 'brush', iconSet: 'ionicons', label: 'Pincel' },
    { type: 'eraser', icon: 'eraser', iconSet: 'material', label: 'Borrador' },
    { type: 'shape', icon: 'shapes', iconSet: 'ionicons', label: 'Formas' },
    { type: 'fill', icon: 'format-color-fill', iconSet: 'material', label: 'Relleno' },
    { type: 'select', icon: 'scan-outline', iconSet: 'ionicons', label: 'Selección' },
    { type: 'image', icon: 'image', iconSet: 'ionicons', label: 'Imagen' },
  ];

  const brushTypes: { type: BrushType; icon: string; label: string; description: string }[] = [
    { type: 'pencil', icon: 'pencil', label: 'Lápiz', description: 'Trazo fino y preciso' },
    { type: 'brush', icon: 'brush', label: 'Pincel', description: 'Trazo suave estándar' },
    { type: 'marker', icon: 'marker', label: 'Marcador', description: 'Trazo grueso opaco' },
    { type: 'airbrush', icon: 'spray', label: 'Aerógrafo', description: 'Spray difuminado' },
    { type: 'calligraphy', icon: 'fountain-pen-tip', label: 'Caligrafía', description: 'Variación de grosor' },
    { type: 'watercolor', icon: 'water', label: 'Acuarela', description: 'Efecto transparente' },
    { type: 'neon', icon: 'flashlight', label: 'Neón', description: 'Brillo luminoso' },
  ];

  const shapeTypes: { type: ShapeType; icon: string; label: string }[] = [
    { type: 'rectangle', icon: 'square-outline', label: 'Rectángulo' },
    { type: 'circle', icon: 'ellipse-outline', label: 'Círculo' },
    { type: 'line', icon: 'remove-outline', label: 'Línea' },
    { type: 'triangle', icon: 'triangle-outline', label: 'Triángulo' },
    { type: 'star', icon: 'star-outline', label: 'Estrella' },
    { type: 'arrow', icon: 'arrow-forward', label: 'Flecha' },
  ];

  const textures: { type: 'none' | 'paper' | 'canvas' | 'rough'; label: string }[] = [
    { type: 'none', label: 'Sin textura' },
    { type: 'paper', label: 'Papel' },
    { type: 'canvas', label: 'Lienzo' },
    { type: 'rough', label: 'Rugoso' },
  ];

  const sizes = [2, 4, 8, 12, 16, 24, 32, 48];

  const renderIcon = (icon: string, iconSet: string, isActive: boolean) => {
    const color = isActive ? '#007AFF' : '#333';
    const size = 22;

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
    setShowBrushEffects(false);
  };

  const handleImagePick = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (!permissionResult.granted) {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para importar imágenes.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64 && onImagePicked) {
          onImagePicked(
            asset.uri,
            asset.base64,
            asset.width || 200,
            asset.height || 200
          );
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'No se pudo cargar la imagen.');
    }
  };

  const handleToolPress = (tool: ToolType) => {
    if (tool === 'image') {
      handleImagePick();
    } else {
      setTool(tool);
      closeAllDropdowns();
      if (tool === 'shape') {
        setShowShapeOptions(true);
      }
    }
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
            <Ionicons name="arrow-undo" size={20} color={historyIndex <= 0 ? '#CCC' : '#333'} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, historyIndex >= history.length - 1 && styles.disabledButton]}
            onPress={redo}
            disabled={historyIndex >= history.length - 1}
          >
            <Ionicons name="arrow-redo" size={20} color={historyIndex >= history.length - 1 ? '#CCC' : '#333'} />
          </TouchableOpacity>
          
          {/* Delete selected button */}
          {selectedPathIds.length > 0 && (
            <TouchableOpacity style={[styles.actionButton, styles.deleteButton]} onPress={deleteSelected}>
              <Ionicons name="trash" size={20} color="#FF3B30" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.centerActions}>
          <TouchableOpacity style={styles.actionButton} onPress={resetView}>
            <Ionicons name="scan-outline" size={20} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => setShowLayerPanel(true)}>
            <Ionicons name="layers-outline" size={20} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.actionButton} 
            onPress={() => {
              closeAllDropdowns();
              setShowSettings(!showSettings);
            }}
          >
            <Ionicons name="settings-outline" size={20} color="#333" />
          </TouchableOpacity>
        </View>

        <View style={styles.rightActions}>
          <TouchableOpacity style={styles.actionButton} onPress={onGallery}>
            <Ionicons name="images-outline" size={20} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={onSave}>
            <Ionicons name="save-outline" size={20} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={onExport}>
            <Ionicons name="share-outline" size={20} color="#333" />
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
              onPress={() => handleToolPress(tool.type)}
            >
              {renderIcon(tool.icon, tool.iconSet, currentTool === tool.type)}
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Brush/Shape type selector */}
        {(currentTool === 'brush' || currentTool === 'eraser') && (
          <>
            <TouchableOpacity
              style={styles.brushSelector}
              onPress={() => {
                closeAllDropdowns();
                setShowBrushOptions(!showBrushOptions);
              }}
            >
              <MaterialCommunityIcons
                name={
                  currentBrush === 'pencil' ? 'pencil' : 
                  currentBrush === 'marker' ? 'marker' : 
                  currentBrush === 'airbrush' ? 'spray' : 
                  currentBrush === 'calligraphy' ? 'fountain-pen-tip' :
                  currentBrush === 'watercolor' ? 'water' :
                  currentBrush === 'neon' ? 'flashlight' :
                  'brush'
                }
                size={18}
                color="#333"
              />
            </TouchableOpacity>
            
            {/* Brush effects button */}
            <TouchableOpacity
              style={styles.effectsButton}
              onPress={() => {
                closeAllDropdowns();
                setShowBrushEffects(!showBrushEffects);
              }}
            >
              <MaterialCommunityIcons name="tune-variant" size={18} color="#333" />
            </TouchableOpacity>
          </>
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
              name={
                currentShape === 'rectangle' ? 'square-outline' : 
                currentShape === 'circle' ? 'ellipse-outline' : 
                currentShape === 'triangle' ? 'triangle-outline' : 
                currentShape === 'star' ? 'star-outline' :
                currentShape === 'arrow' ? 'arrow-forward' :
                'remove-outline'
              }
              size={18}
              color="#333"
            />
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
          <View style={[styles.sizePreview, { width: Math.min(strokeWidth, 20), height: Math.min(strokeWidth, 20) }]} />
          <Text style={styles.sizeText}>{strokeWidth}</Text>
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
              <MaterialCommunityIcons name="format-color-fill" size={14} color={fillColor === '#FFFFFF' ? '#333' : '#FFF'} />
            </View>
          </TouchableOpacity>
        )}

        {/* Clear button */}
        <TouchableOpacity style={styles.clearButton} onPress={clearCanvas}>
          <Ionicons name="trash-outline" size={20} color="#FF3B30" />
        </TouchableOpacity>
      </View>

      {/* Brush options dropdown */}
      {showBrushOptions && (
        <View style={[styles.dropdown, styles.brushDropdown]}>
          <Text style={styles.dropdownTitle}>Tipo de Pincel</Text>
          <ScrollView style={styles.dropdownScroll} showsVerticalScrollIndicator={false}>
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
                <View style={styles.brushInfo}>
                  <Text style={[
                    styles.dropdownText,
                    currentBrush === brush.type && styles.activeDropdownText,
                  ]}>
                    {brush.label}
                  </Text>
                  <Text style={styles.brushDescription}>{brush.description}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Brush effects dropdown */}
      {showBrushEffects && (
        <View style={[styles.dropdown, styles.effectsDropdown]}>
          <Text style={styles.dropdownTitle}>Efectos de Pincel</Text>
          
          {/* Softness/Blur */}
          <View style={styles.effectRow}>
            <Text style={styles.effectLabel}>Suavidad</Text>
            <View style={styles.effectButtons}>
              {[0, 0.25, 0.5, 0.75, 1].map((value) => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.effectButton,
                    brushSoftness === value && styles.activeEffectButton,
                  ]}
                  onPress={() => setBrushSoftness(value)}
                >
                  <Text style={[
                    styles.effectButtonText,
                    brushSoftness === value && styles.activeEffectButtonText,
                  ]}>
                    {Math.round(value * 100)}%
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Texture */}
          <View style={styles.effectRow}>
            <Text style={styles.effectLabel}>Textura</Text>
            <View style={styles.textureButtons}>
              {textures.map((tex) => (
                <TouchableOpacity
                  key={tex.type}
                  style={[
                    styles.textureButton,
                    brushTexture === tex.type && styles.activeTextureButton,
                  ]}
                  onPress={() => setBrushTexture(tex.type)}
                >
                  <Text style={[
                    styles.textureButtonText,
                    brushTexture === tex.type && styles.activeTextureButtonText,
                  ]}>
                    {tex.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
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
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  leftActions: {
    flexDirection: 'row',
    gap: 6,
  },
  centerActions: {
    flexDirection: 'row',
    gap: 6,
  },
  rightActions: {
    flexDirection: 'row',
    gap: 6,
  },
  actionButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FFF',
  },
  deleteButton: {
    backgroundColor: '#FFE5E5',
  },
  disabledButton: {
    opacity: 0.5,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    gap: 6,
  },
  toolsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    maxWidth: SCREEN_WIDTH * 0.45,
  },
  toolsContainer: {
    flexDirection: 'row',
    gap: 4,
  },
  toolButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeToolButton: {
    backgroundColor: '#E3F2FD',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  brushSelector: {
    padding: 10,
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  effectsButton: {
    padding: 10,
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  sizeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  sizePreview: {
    backgroundColor: '#333',
    borderRadius: 10,
    minWidth: 6,
    minHeight: 6,
  },
  sizeText: {
    fontSize: 11,
    color: '#666',
  },
  colorSelector: {
    padding: 3,
    backgroundColor: '#FFF',
    borderRadius: 18,
  },
  fillColorSelector: {
    marginLeft: -2,
  },
  colorPreview: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#E0E0E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButton: {
    padding: 10,
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  dropdown: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 140 : 100,
    left: 8,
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
  brushDropdown: {
    left: 50,
    width: 200,
    maxHeight: 280,
  },
  effectsDropdown: {
    left: 90,
    width: 240,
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
  dropdownTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  dropdownScroll: {
    maxHeight: 220,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  activeDropdownItem: {
    backgroundColor: '#E3F2FD',
  },
  brushInfo: {
    flex: 1,
  },
  dropdownText: {
    fontSize: 14,
    color: '#333',
  },
  activeDropdownText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  brushDescription: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  effectRow: {
    marginBottom: 16,
  },
  effectLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#666',
    marginBottom: 8,
  },
  effectButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  effectButton: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#F0F0F0',
    borderRadius: 6,
    alignItems: 'center',
  },
  activeEffectButton: {
    backgroundColor: '#007AFF',
  },
  effectButtonText: {
    fontSize: 11,
    color: '#666',
  },
  activeEffectButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
  textureButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  textureButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F0F0F0',
    borderRadius: 6,
  },
  activeTextureButton: {
    backgroundColor: '#007AFF',
  },
  textureButtonText: {
    fontSize: 12,
    color: '#666',
  },
  activeTextureButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
  fillToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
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

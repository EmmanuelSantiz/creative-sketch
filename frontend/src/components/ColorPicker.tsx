import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  TextInput,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDrawingStore } from '../stores/drawingStore';
import Animated, {
  useAnimatedStyle,
  withSpring,
  useSharedValue,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ColorPickerProps {
  onClose: () => void;
  colorType?: 'stroke' | 'fill';
}

const PRESET_COLORS = [
  // Grayscale
  '#000000', '#333333', '#666666', '#999999', '#CCCCCC', '#FFFFFF',
  // Primary
  '#FF0000', '#FF4444', '#FF8888', '#00FF00', '#44FF44', '#88FF88',
  '#0000FF', '#4444FF', '#8888FF',
  // Secondary
  '#FFFF00', '#FF00FF', '#00FFFF',
  // Warm
  '#FF6600', '#FF9900', '#FFCC00', '#FF3366', '#FF6699', '#CC3399',
  // Cool
  '#3366FF', '#6699FF', '#99CCFF', '#00CC99', '#33FFCC', '#66FFFF',
  // Earth
  '#8B4513', '#A0522D', '#CD853F', '#DEB887', '#F5DEB3', '#FFE4C4',
  // Pastels
  '#FFB6C1', '#FFDAB9', '#E6E6FA', '#B0E0E6', '#98FB98', '#FFFACD',
];

export const ColorPicker: React.FC<ColorPickerProps> = ({ onClose, colorType = 'stroke' }) => {
  const {
    strokeColor,
    fillColor,
    opacity,
    setStrokeColor,
    setFillColor,
    setOpacity,
    recentColors,
    customPalette,
    addToPalette,
    removeFromPalette,
  } = useDrawingStore();

  const currentColor = colorType === 'fill' ? fillColor : strokeColor;
  const setCurrentColor = colorType === 'fill' ? setFillColor : setStrokeColor;

  const [hexInput, setHexInput] = useState(currentColor);
  const [rgbValues, setRgbValues] = useState(() => hexToRgb(currentColor));
  const [hslValues, setHslValues] = useState(() => hexToHsl(currentColor));
  const [activeTab, setActiveTab] = useState<'palette' | 'custom' | 'recent'>('palette');

  function hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16),
        }
      : { r: 0, g: 0, b: 0 };
  }

  function rgbToHex(r: number, g: number, b: number): string {
    return (
      '#' +
      [r, g, b]
        .map((x) => {
          const hex = Math.max(0, Math.min(255, x)).toString(16);
          return hex.length === 1 ? '0' + hex : hex;
        })
        .join('')
    ).toUpperCase();
  }

  function hexToHsl(hex: string): { h: number; s: number; l: number } {
    const { r, g, b } = hexToRgb(hex);
    const rNorm = r / 255;
    const gNorm = g / 255;
    const bNorm = b / 255;

    const max = Math.max(rNorm, gNorm, bNorm);
    const min = Math.min(rNorm, gNorm, bNorm);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rNorm:
          h = ((gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0)) / 6;
          break;
        case gNorm:
          h = ((bNorm - rNorm) / d + 2) / 6;
          break;
        case bNorm:
          h = ((rNorm - gNorm) / d + 4) / 6;
          break;
      }
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
    };
  }

  function hslToHex(h: number, s: number, l: number): string {
    const sNorm = s / 100;
    const lNorm = l / 100;

    const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = lNorm - c / 2;

    let r = 0, g = 0, b = 0;

    if (h >= 0 && h < 60) {
      r = c; g = x; b = 0;
    } else if (h >= 60 && h < 120) {
      r = x; g = c; b = 0;
    } else if (h >= 120 && h < 180) {
      r = 0; g = c; b = x;
    } else if (h >= 180 && h < 240) {
      r = 0; g = x; b = c;
    } else if (h >= 240 && h < 300) {
      r = x; g = 0; b = c;
    } else {
      r = c; g = 0; b = x;
    }

    return rgbToHex(
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255)
    );
  }

  const handleColorSelect = (color: string) => {
    setCurrentColor(color);
    setHexInput(color);
    setRgbValues(hexToRgb(color));
    setHslValues(hexToHsl(color));
  };

  const handleHexChange = (text: string) => {
    let hex = text.toUpperCase();
    if (!hex.startsWith('#')) hex = '#' + hex;
    setHexInput(hex);

    if (/^#[0-9A-F]{6}$/i.test(hex)) {
      setCurrentColor(hex);
      setRgbValues(hexToRgb(hex));
      setHslValues(hexToHsl(hex));
    }
  };

  const handleRgbChange = (key: 'r' | 'g' | 'b', value: string) => {
    const numValue = parseInt(value) || 0;
    const newRgb = { ...rgbValues, [key]: Math.max(0, Math.min(255, numValue)) };
    setRgbValues(newRgb);

    const hex = rgbToHex(newRgb.r, newRgb.g, newRgb.b);
    setCurrentColor(hex);
    setHexInput(hex);
    setHslValues(hexToHsl(hex));
  };

  const handleHslChange = (key: 'h' | 's' | 'l', value: string) => {
    const numValue = parseInt(value) || 0;
    const max = key === 'h' ? 360 : 100;
    const newHsl = { ...hslValues, [key]: Math.max(0, Math.min(max, numValue)) };
    setHslValues(newHsl);

    const hex = hslToHex(newHsl.h, newHsl.s, newHsl.l);
    setCurrentColor(hex);
    setHexInput(hex);
    setRgbValues(hexToRgb(hex));
  };

  return (
    <View style={styles.overlay}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{colorType === 'fill' ? 'Color de Relleno' : 'Color de Trazo'}</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
        </View>

        {/* Preview */}
        <View style={styles.previewContainer}>
          <View style={[styles.colorPreview, { backgroundColor: currentColor, opacity }]} />
          <View style={styles.previewInfo}>
            <Text style={styles.previewLabel}>Color Actual</Text>
            <Text style={styles.previewHex}>{currentColor}</Text>
          </View>
        </View>

        {/* Opacity slider */}
        <View style={styles.opacityContainer}>
          <Text style={styles.sliderLabel}>Opacidad: {Math.round(opacity * 100)}%</Text>
          <View style={styles.opacitySlider}>
            {[0.1, 0.25, 0.5, 0.75, 1].map((val) => (
              <TouchableOpacity
                key={val}
                style={[
                  styles.opacityButton,
                  opacity === val && styles.activeOpacityButton,
                ]}
                onPress={() => setOpacity(val)}
              >
                <View
                  style={[
                    styles.opacityPreview,
                    { backgroundColor: strokeColor, opacity: val },
                  ]}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'palette' && styles.activeTab]}
            onPress={() => setActiveTab('palette')}
          >
            <Text style={[styles.tabText, activeTab === 'palette' && styles.activeTabText]}>
              Paleta
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'custom' && styles.activeTab]}
            onPress={() => setActiveTab('custom')}
          >
            <Text style={[styles.tabText, activeTab === 'custom' && styles.activeTabText]}>
              Personalizado
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'recent' && styles.activeTab]}
            onPress={() => setActiveTab('recent')}
          >
            <Text style={[styles.tabText, activeTab === 'recent' && styles.activeTabText]}>
              Recientes
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {activeTab === 'palette' && (
            <View style={styles.paletteGrid}>
              {PRESET_COLORS.map((color, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.colorSwatch,
                    { backgroundColor: color },
                    strokeColor === color && styles.selectedSwatch,
                  ]}
                  onPress={() => handleColorSelect(color)}
                />
              ))}
            </View>
          )}

          {activeTab === 'custom' && (
            <View style={styles.customContainer}>
              {/* Hex input */}
              <View style={styles.inputRow}>
                <Text style={styles.inputLabel}>HEX</Text>
                <TextInput
                  style={styles.input}
                  value={hexInput}
                  onChangeText={handleHexChange}
                  placeholder="#000000"
                  maxLength={7}
                  autoCapitalize="characters"
                />
              </View>

              {/* RGB inputs */}
              <View style={styles.rgbRow}>
                <View style={styles.rgbInput}>
                  <Text style={styles.inputLabel}>R</Text>
                  <TextInput
                    style={styles.smallInput}
                    value={rgbValues.r.toString()}
                    onChangeText={(v) => handleRgbChange('r', v)}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                </View>
                <View style={styles.rgbInput}>
                  <Text style={styles.inputLabel}>G</Text>
                  <TextInput
                    style={styles.smallInput}
                    value={rgbValues.g.toString()}
                    onChangeText={(v) => handleRgbChange('g', v)}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                </View>
                <View style={styles.rgbInput}>
                  <Text style={styles.inputLabel}>B</Text>
                  <TextInput
                    style={styles.smallInput}
                    value={rgbValues.b.toString()}
                    onChangeText={(v) => handleRgbChange('b', v)}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                </View>
              </View>

              {/* HSL inputs */}
              <View style={styles.rgbRow}>
                <View style={styles.rgbInput}>
                  <Text style={styles.inputLabel}>H</Text>
                  <TextInput
                    style={styles.smallInput}
                    value={hslValues.h.toString()}
                    onChangeText={(v) => handleHslChange('h', v)}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                </View>
                <View style={styles.rgbInput}>
                  <Text style={styles.inputLabel}>S</Text>
                  <TextInput
                    style={styles.smallInput}
                    value={hslValues.s.toString()}
                    onChangeText={(v) => handleHslChange('s', v)}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                </View>
                <View style={styles.rgbInput}>
                  <Text style={styles.inputLabel}>L</Text>
                  <TextInput
                    style={styles.smallInput}
                    value={hslValues.l.toString()}
                    onChangeText={(v) => handleHslChange('l', v)}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.addToPaletteButton}
                onPress={() => addToPalette(strokeColor)}
              >
                <Ionicons name="add-circle-outline" size={20} color="#007AFF" />
                <Text style={styles.addToPaletteText}>Añadir a paleta</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === 'recent' && (
            <View style={styles.recentContainer}>
              <Text style={styles.sectionTitle}>Colores Recientes</Text>
              <View style={styles.paletteGrid}>
                {recentColors.map((color, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: color },
                      strokeColor === color && styles.selectedSwatch,
                    ]}
                    onPress={() => handleColorSelect(color)}
                  />
                ))}
              </View>

              <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Mi Paleta</Text>
              <View style={styles.paletteGrid}>
                {customPalette.map((color, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: color },
                      strokeColor === color && styles.selectedSwatch,
                    ]}
                    onPress={() => handleColorSelect(color)}
                    onLongPress={() => removeFromPalette(color)}
                  />
                ))}
              </View>
            </View>
          )}
        </ScrollView>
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
    maxHeight: SCREEN_HEIGHT * 0.8,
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
  previewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  colorPreview: {
    width: 60,
    height: 60,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E0E0E0',
  },
  previewInfo: {
    flex: 1,
  },
  previewLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  previewHex: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  opacityContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  sliderLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  opacitySlider: {
    flexDirection: 'row',
    gap: 8,
  },
  opacityButton: {
    flex: 1,
    padding: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  activeOpacityButton: {
    borderColor: '#007AFF',
  },
  opacityPreview: {
    height: 30,
    borderRadius: 6,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
  },
  activeTabText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    maxHeight: 300,
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorSwatch: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  selectedSwatch: {
    borderWidth: 3,
    borderColor: '#007AFF',
  },
  customContainer: {
    gap: 16,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    width: 30,
  },
  input: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  rgbRow: {
    flexDirection: 'row',
    gap: 12,
  },
  rgbInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    textAlign: 'center',
  },
  addToPaletteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: '#F0F7FF',
    borderRadius: 8,
  },
  addToPaletteText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
  },
  recentContainer: {},
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
  },
});

export default ColorPicker;

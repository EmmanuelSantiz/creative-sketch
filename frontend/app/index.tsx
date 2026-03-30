import React, { useRef, useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  StatusBar,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Path, G, Rect } from 'react-native-svg';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';
import { useDrawingStore, PathData, BrushType, PathPoint } from '../src/stores/drawingStore';
import Toolbar from '../src/components/Toolbar';
import ExportModal from '../src/components/ExportModal';
import SaveModal from '../src/components/SaveModal';
import { captureRef } from 'react-native-view-shot';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CANVAS_WIDTH = SCREEN_WIDTH;
const CANVAS_HEIGHT = SCREEN_HEIGHT - (Platform.OS === 'ios' ? 220 : 180);

const pointsToSvgPath = (points: PathPoint[]): string => {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y} L ${points[0].x} ${points[0].y}`;
  }
  
  let path = `M ${points[0].x} ${points[0].y}`;
  
  for (let i = 1; i < points.length; i++) {
    const point = points[i];
    const prevPoint = points[i - 1];
    const midX = (prevPoint.x + point.x) / 2;
    const midY = (prevPoint.y + point.y) / 2;
    path += ` Q ${prevPoint.x} ${prevPoint.y} ${midX} ${midY}`;
  }
  
  const lastPoint = points[points.length - 1];
  path += ` L ${lastPoint.x} ${lastPoint.y}`;
  
  return path;
};

export default function DrawingApp() {
  const router = useRouter();
  const canvasRef = useRef<View>(null);
  const [currentPoints, setCurrentPoints] = useState<PathPoint[]>([]);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const {
    currentTool,
    currentBrush,
    strokeColor,
    strokeWidth,
    opacity,
    layers,
    activeLayerId,
    zoom,
    panX,
    panY,
    addPath,
    saveToHistory,
    setZoom,
    setPan,
    loadDrawings,
  } = useDrawingStore();

  // Initialize
  useEffect(() => {
    loadDrawings();
  }, []);

  // Shared values for gestures
  const scale = useSharedValue(zoom);
  const savedScale = useSharedValue(zoom);
  const translateX = useSharedValue(panX);
  const translateY = useSharedValue(panY);
  const savedTranslateX = useSharedValue(panX);
  const savedTranslateY = useSharedValue(panY);
  const isDrawing = useSharedValue(false);

  useEffect(() => {
    scale.value = zoom;
    translateX.value = panX;
    translateY.value = panY;
  }, [zoom, panX, panY]);

  const getBrushWidth = (brushType: BrushType, baseWidth: number): number => {
    switch (brushType) {
      case 'pencil':
        return baseWidth * 0.5;
      case 'brush':
        return baseWidth;
      case 'marker':
        return baseWidth * 1.5;
      case 'airbrush':
        return baseWidth * 2;
      default:
        return baseWidth;
    }
  };

  const finishPath = useCallback(() => {
    if (currentPoints.length > 0) {
      const pathData: PathData = {
        id: Date.now().toString(),
        points: [...currentPoints],
        color: currentTool === 'eraser' ? '#FFFFFF' : strokeColor,
        strokeWidth: currentTool === 'eraser' ? strokeWidth * 2 : getBrushWidth(currentBrush, strokeWidth),
        opacity: currentTool === 'eraser' ? 1 : opacity,
        brushType: currentBrush,
        isEraser: currentTool === 'eraser',
      };
      addPath(pathData);
      setCurrentPoints([]);
    }
  }, [currentPoints, strokeColor, strokeWidth, opacity, currentBrush, currentTool, addPath]);

  const startPath = useCallback((x: number, y: number) => {
    saveToHistory();
    setCurrentPoints([{ x, y }]);
  }, [saveToHistory]);

  const updatePath = useCallback((x: number, y: number) => {
    setCurrentPoints(prev => [...prev, { x, y }]);
  }, []);

  // Drawing gesture
  const drawGesture = Gesture.Pan()
    .minPointers(1)
    .maxPointers(1)
    .onBegin((event) => {
      if (currentTool === 'brush' || currentTool === 'eraser') {
        const x = (event.x - translateX.value) / scale.value;
        const y = (event.y - translateY.value) / scale.value;
        isDrawing.value = true;
        runOnJS(startPath)(x, y);
      }
    })
    .onUpdate((event) => {
      if ((currentTool === 'brush' || currentTool === 'eraser') && isDrawing.value) {
        const x = (event.x - translateX.value) / scale.value;
        const y = (event.y - translateY.value) / scale.value;
        runOnJS(updatePath)(x, y);
      }
    })
    .onEnd(() => {
      if (isDrawing.value) {
        isDrawing.value = false;
        runOnJS(finishPath)();
      }
    });

  // Pinch gesture for zoom
  const pinchGesture = Gesture.Pinch()
    .onStart(() => {
      savedScale.value = scale.value;
    })
    .onUpdate((event) => {
      scale.value = Math.max(0.1, Math.min(5, savedScale.value * event.scale));
    })
    .onEnd(() => {
      runOnJS(setZoom)(scale.value);
    });

  // Pan gesture for canvas movement (two fingers)
  const panGesture = Gesture.Pan()
    .minPointers(2)
    .maxPointers(2)
    .onStart(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    })
    .onUpdate((event) => {
      translateX.value = savedTranslateX.value + event.translationX;
      translateY.value = savedTranslateY.value + event.translationY;
    })
    .onEnd(() => {
      runOnJS(setPan)(translateX.value, translateY.value);
    });

  const composedGesture = Gesture.Simultaneous(
    drawGesture,
    Gesture.Simultaneous(pinchGesture, panGesture)
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const currentBrushWidth = getBrushWidth(currentBrush, strokeWidth);

  // Get canvas as base64
  const getCanvasBase64 = useCallback(async (): Promise<string | null> => {
    try {
      if (canvasRef.current) {
        const uri = await captureRef(canvasRef, {
          format: 'png',
          quality: 1,
        });
        // Convert uri to base64
        const response = await fetch(uri);
        const blob = await response.blob();
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64 = reader.result as string;
            resolve(base64.split(',')[1]);
          };
          reader.readAsDataURL(blob);
        });
      }
      return null;
    } catch (error) {
      console.error('Error capturing canvas:', error);
      return null;
    }
  }, []);

  const handleExport = () => {
    setShowExportModal(true);
  };

  const handleSave = () => {
    setShowSaveModal(true);
  };

  const handleGallery = () => {
    router.push('/gallery');
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="dark-content" />
        
        {/* Canvas Area */}
        <View style={styles.canvasWrapper}>
          <GestureDetector gesture={composedGesture}>
            <Animated.View style={[styles.canvasContainer, animatedStyle]}>
              <View ref={canvasRef} collapsable={false} style={styles.canvasInner}>
                <Svg width={CANVAS_WIDTH} height={CANVAS_HEIGHT} style={styles.svg}>
                  {/* White background */}
                  <Rect x="0" y="0" width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="#FFFFFF" />
                  
                  {/* Render all layers */}
                  {layers.map((layer) => (
                    layer.visible && (
                      <G key={layer.id} opacity={layer.opacity}>
                        {layer.paths.map((pathData) => (
                          <Path
                            key={pathData.id}
                            d={pointsToSvgPath(pathData.points)}
                            stroke={pathData.color}
                            strokeWidth={pathData.strokeWidth}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                            opacity={pathData.opacity}
                          />
                        ))}
                      </G>
                    )
                  ))}

                  {/* Current drawing path */}
                  {currentPoints.length > 0 && (
                    <Path
                      d={pointsToSvgPath(currentPoints)}
                      stroke={currentTool === 'eraser' ? '#CCCCCC' : strokeColor}
                      strokeWidth={currentTool === 'eraser' ? strokeWidth * 2 : currentBrushWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                      opacity={currentTool === 'eraser' ? 0.5 : opacity}
                    />
                  )}
                </Svg>
              </View>
            </Animated.View>
          </GestureDetector>
        </View>

        {/* Toolbar */}
        <Toolbar
          onSave={handleSave}
          onExport={handleExport}
          onGallery={handleGallery}
        />

        {/* Export Modal */}
        <ExportModal
          visible={showExportModal}
          onClose={() => setShowExportModal(false)}
          getCanvasBase64={getCanvasBase64}
        />

        {/* Save Modal */}
        <SaveModal
          visible={showSaveModal}
          onClose={() => setShowSaveModal(false)}
          getCanvasThumbnail={getCanvasBase64}
          canvasWidth={CANVAS_WIDTH}
          canvasHeight={CANVAS_HEIGHT}
        />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5E5E5',
  },
  safeArea: {
    flex: 1,
  },
  canvasWrapper: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    overflow: 'hidden',
  },
  canvasContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasInner: {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  svg: {
    backgroundColor: '#FFFFFF',
  },
});

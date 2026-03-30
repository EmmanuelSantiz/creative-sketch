import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Path, G, Rect, Circle, Line, Polygon } from 'react-native-svg';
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
import { useDrawingStore, PathData, BrushType, PathPoint, ShapeType } from '../src/stores/drawingStore';
import Toolbar from '../src/components/Toolbar';
import ExportModal from '../src/components/ExportModal';
import SaveModal from '../src/components/SaveModal';
import { captureRef } from 'react-native-view-shot';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CANVAS_WIDTH = SCREEN_WIDTH;
const CANVAS_HEIGHT = SCREEN_HEIGHT - (Platform.OS === 'ios' ? 220 : 180);

// Convert points to SVG path with pressure sensitivity
const pointsToSvgPath = (points: PathPoint[], pressureSensitive: boolean = false): string => {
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

// Calculate stroke width based on pressure
const getStrokeWidthWithPressure = (baseWidth: number, pressure: number = 1, enabled: boolean = true): number => {
  if (!enabled) return baseWidth;
  // Pressure affects stroke width: 0.3x to 1.5x of base width
  return baseWidth * (0.3 + pressure * 1.2);
};

// Render shape based on type
interface ShapeRendererProps {
  pathData: PathData;
}

const ShapeRenderer: React.FC<ShapeRendererProps> = React.memo(({ pathData }) => {
  if (pathData.type !== 'shape' || !pathData.shapeType || pathData.points.length < 2) {
    return null;
  }

  const start = pathData.points[0];
  const end = pathData.points[pathData.points.length - 1];
  const fillColor = pathData.filled ? pathData.fillColor || pathData.color : 'none';
  const strokeColor = pathData.color;
  const strokeWidth = pathData.strokeWidth;

  switch (pathData.shapeType) {
    case 'rectangle':
      const rectX = Math.min(start.x, end.x);
      const rectY = Math.min(start.y, end.y);
      const rectWidth = Math.abs(end.x - start.x);
      const rectHeight = Math.abs(end.y - start.y);
      return (
        <Rect
          x={rectX}
          y={rectY}
          width={rectWidth}
          height={rectHeight}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          opacity={pathData.opacity}
        />
      );

    case 'circle':
      const centerX = (start.x + end.x) / 2;
      const centerY = (start.y + end.y) / 2;
      const radiusX = Math.abs(end.x - start.x) / 2;
      const radiusY = Math.abs(end.y - start.y) / 2;
      const radius = Math.max(radiusX, radiusY);
      return (
        <Circle
          cx={centerX}
          cy={centerY}
          r={radius}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          opacity={pathData.opacity}
        />
      );

    case 'line':
      return (
        <Line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={pathData.opacity}
        />
      );

    case 'triangle':
      const triMidX = (start.x + end.x) / 2;
      const triPoints = `${triMidX},${start.y} ${start.x},${end.y} ${end.x},${end.y}`;
      return (
        <Polygon
          points={triPoints}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          opacity={pathData.opacity}
        />
      );

    default:
      return null;
  }
});

// Optimized path renderer with memoization
interface PathRendererProps {
  pathData: PathData;
  pressureSensitivity: boolean;
}

const PathRenderer: React.FC<PathRendererProps> = React.memo(({ pathData, pressureSensitivity }) => {
  if (pathData.type === 'shape') {
    return <ShapeRenderer pathData={pathData} />;
  }

  const svgPath = useMemo(() => pointsToSvgPath(pathData.points, pressureSensitivity), [pathData.points, pressureSensitivity]);
  
  // For pressure-sensitive paths, we render multiple segments with varying widths
  if (pressureSensitivity && pathData.pressureSensitive && pathData.points.length > 1) {
    return (
      <G>
        {pathData.points.slice(0, -1).map((point, index) => {
          const nextPoint = pathData.points[index + 1];
          const pressure = point.pressure || 1;
          const width = getStrokeWidthWithPressure(pathData.strokeWidth, pressure, true);
          return (
            <Line
              key={index}
              x1={point.x}
              y1={point.y}
              x2={nextPoint.x}
              y2={nextPoint.y}
              stroke={pathData.color}
              strokeWidth={width}
              strokeLinecap="round"
              opacity={pathData.opacity}
            />
          );
        })}
      </G>
    );
  }

  return (
    <Path
      d={svgPath}
      stroke={pathData.color}
      strokeWidth={pathData.strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      opacity={pathData.opacity}
    />
  );
});

export default function DrawingApp() {
  const router = useRouter();
  const canvasRef = useRef<View>(null);
  const [currentPoints, setCurrentPoints] = useState<PathPoint[]>([]);
  const [shapeStart, setShapeStart] = useState<PathPoint | null>(null);
  const [shapeEnd, setShapeEnd] = useState<PathPoint | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const {
    currentTool,
    currentBrush,
    currentShape,
    strokeColor,
    fillColor,
    strokeWidth,
    opacity,
    fillEnabled,
    pressureSensitivity,
    layers,
    activeLayerId,
    zoom,
    panX,
    panY,
    addPath,
    addShape,
    fillAtPoint,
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

  // Finish drawing path
  const finishPath = useCallback(() => {
    if (currentPoints.length > 0) {
      const pathData: PathData = {
        id: Date.now().toString(),
        type: 'path',
        points: [...currentPoints],
        color: currentTool === 'eraser' ? '#FFFFFF' : strokeColor,
        strokeWidth: currentTool === 'eraser' ? strokeWidth * 2 : getBrushWidth(currentBrush, strokeWidth),
        opacity: currentTool === 'eraser' ? 1 : opacity,
        brushType: currentBrush,
        isEraser: currentTool === 'eraser',
        pressureSensitive: pressureSensitivity,
      };
      addPath(pathData);
      setCurrentPoints([]);
    }
  }, [currentPoints, strokeColor, strokeWidth, opacity, currentBrush, currentTool, addPath, pressureSensitivity]);

  // Finish drawing shape
  const finishShape = useCallback(() => {
    if (shapeStart && shapeEnd) {
      const shapeData: PathData = {
        id: Date.now().toString(),
        type: 'shape',
        points: [shapeStart, shapeEnd],
        color: strokeColor,
        strokeWidth: strokeWidth,
        opacity: opacity,
        brushType: currentBrush,
        isEraser: false,
        shapeType: currentShape,
        filled: fillEnabled,
        fillColor: fillColor,
      };
      addShape(shapeData);
      setShapeStart(null);
      setShapeEnd(null);
    }
  }, [shapeStart, shapeEnd, strokeColor, strokeWidth, opacity, currentBrush, currentShape, fillEnabled, fillColor, addShape]);

  const startPath = useCallback((x: number, y: number, pressure: number = 1) => {
    saveToHistory();
    setCurrentPoints([{ x, y, pressure }]);
  }, [saveToHistory]);

  const updatePath = useCallback((x: number, y: number, pressure: number = 1) => {
    setCurrentPoints(prev => [...prev, { x, y, pressure }]);
  }, []);

  const startShape = useCallback((x: number, y: number) => {
    saveToHistory();
    setShapeStart({ x, y });
    setShapeEnd({ x, y });
  }, [saveToHistory]);

  const updateShape = useCallback((x: number, y: number) => {
    setShapeEnd({ x, y });
  }, []);

  const handleFill = useCallback((x: number, y: number) => {
    saveToHistory();
    fillAtPoint(x, y, fillColor);
  }, [saveToHistory, fillAtPoint, fillColor]);

  // Drawing gesture
  const drawGesture = Gesture.Pan()
    .minPointers(1)
    .maxPointers(1)
    .onBegin((event) => {
      const x = (event.x - translateX.value) / scale.value;
      const y = (event.y - translateY.value) / scale.value;
      // Get pressure from event if available (Apple Pencil, etc.)
      const pressure = (event as any).pressure || 1;
      
      if (currentTool === 'brush' || currentTool === 'eraser') {
        isDrawing.value = true;
        runOnJS(startPath)(x, y, pressure);
      } else if (currentTool === 'shape') {
        isDrawing.value = true;
        runOnJS(startShape)(x, y);
      } else if (currentTool === 'fill') {
        runOnJS(handleFill)(x, y);
      }
    })
    .onUpdate((event) => {
      const x = (event.x - translateX.value) / scale.value;
      const y = (event.y - translateY.value) / scale.value;
      const pressure = (event as any).pressure || 1;
      
      if ((currentTool === 'brush' || currentTool === 'eraser') && isDrawing.value) {
        runOnJS(updatePath)(x, y, pressure);
      } else if (currentTool === 'shape' && isDrawing.value) {
        runOnJS(updateShape)(x, y);
      }
    })
    .onEnd(() => {
      if (isDrawing.value) {
        isDrawing.value = false;
        if (currentTool === 'brush' || currentTool === 'eraser') {
          runOnJS(finishPath)();
        } else if (currentTool === 'shape') {
          runOnJS(finishShape)();
        }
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

  // Current shape preview
  const renderShapePreview = () => {
    if (!shapeStart || !shapeEnd || currentTool !== 'shape') return null;

    const previewPath: PathData = {
      id: 'preview',
      type: 'shape',
      points: [shapeStart, shapeEnd],
      color: strokeColor,
      strokeWidth: strokeWidth,
      opacity: opacity * 0.5,
      brushType: currentBrush,
      isEraser: false,
      shapeType: currentShape,
      filled: fillEnabled,
      fillColor: fillColor,
    };

    return <ShapeRenderer pathData={previewPath} />;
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
                          <PathRenderer 
                            key={pathData.id} 
                            pathData={pathData} 
                            pressureSensitivity={pressureSensitivity}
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

                  {/* Shape preview */}
                  {renderShapePreview()}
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

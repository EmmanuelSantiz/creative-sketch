import React, { useCallback, useRef, useEffect, useState } from 'react';
import { View, StyleSheet, Dimensions, Platform } from 'react-native';
import {
  Canvas,
  Path,
  Skia,
  useCanvasRef,
  Group,
  Paint,
  BlendMode,
  SkPath,
  SkRect,
  Fill,
  SkPaint,
} from '@shopify/react-native-skia';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { useDrawingStore, PathData, BrushType } from '../stores/drawingStore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface DrawingCanvasProps {
  canvasWidth?: number;
  canvasHeight?: number;
}

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  canvasWidth = SCREEN_WIDTH,
  canvasHeight = SCREEN_HEIGHT - 200,
}) => {
  const canvasRef = useCanvasRef();
  const currentPath = useRef<SkPath | null>(null);
  const [currentPathState, setCurrentPathState] = useState<SkPath | null>(null);
  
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
  } = useDrawingStore();

  // Shared values for gestures
  const scale = useSharedValue(zoom);
  const savedScale = useSharedValue(zoom);
  const translateX = useSharedValue(panX);
  const translateY = useSharedValue(panY);
  const savedTranslateX = useSharedValue(panX);
  const savedTranslateY = useSharedValue(panY);
  const isDrawing = useSharedValue(false);
  const focalX = useSharedValue(0);
  const focalY = useSharedValue(0);

  useEffect(() => {
    scale.value = zoom;
    translateX.value = panX;
    translateY.value = panY;
  }, [zoom, panX, panY]);

  const getBrushSettings = (brushType: BrushType, baseWidth: number) => {
    switch (brushType) {
      case 'pencil':
        return { width: baseWidth * 0.5, cap: 'round' as const };
      case 'brush':
        return { width: baseWidth, cap: 'round' as const };
      case 'marker':
        return { width: baseWidth * 1.5, cap: 'square' as const };
      case 'airbrush':
        return { width: baseWidth * 2, cap: 'round' as const };
      default:
        return { width: baseWidth, cap: 'round' as const };
    }
  };

  const finishPath = useCallback(() => {
    if (currentPath.current) {
      const brushSettings = getBrushSettings(currentBrush, strokeWidth);
      const pathData: PathData = {
        path: currentPath.current,
        color: currentTool === 'eraser' ? '#FFFFFF' : strokeColor,
        strokeWidth: currentTool === 'eraser' ? strokeWidth * 2 : brushSettings.width,
        opacity: currentTool === 'eraser' ? 1 : opacity,
        brushType: currentBrush,
        isEraser: currentTool === 'eraser',
      };
      addPath(pathData);
      currentPath.current = null;
      setCurrentPathState(null);
    }
  }, [strokeColor, strokeWidth, opacity, currentBrush, currentTool, addPath]);

  const startPath = useCallback((x: number, y: number) => {
    saveToHistory();
    currentPath.current = Skia.Path.Make();
    currentPath.current.moveTo(x, y);
    setCurrentPathState(Skia.Path.MakeFromSVGString(currentPath.current.toSVGString()));
  }, [saveToHistory]);

  const updatePath = useCallback((x: number, y: number) => {
    if (currentPath.current) {
      currentPath.current.lineTo(x, y);
      setCurrentPathState(Skia.Path.MakeFromSVGString(currentPath.current.toSVGString()));
    }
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
    .onStart((event) => {
      savedScale.value = scale.value;
      focalX.value = event.focalX;
      focalY.value = event.focalY;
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

  const activeLayer = layers.find(l => l.id === activeLayerId);
  const brushSettings = getBrushSettings(currentBrush, strokeWidth);

  return (
    <GestureHandlerRootView style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[styles.canvasContainer, animatedStyle]}>
          <Canvas ref={canvasRef} style={[styles.canvas, { width: canvasWidth, height: canvasHeight }]}>
            <Fill color="#FFFFFF" />
            
            {/* Render all layers */}
            {layers.map((layer) => (
              layer.visible && (
                <Group key={layer.id} opacity={layer.opacity}>
                  {layer.paths.map((pathData, index) => (
                    <Path
                      key={`${layer.id}-${index}`}
                      path={pathData.path}
                      color={pathData.color}
                      style="stroke"
                      strokeWidth={pathData.strokeWidth}
                      strokeCap="round"
                      strokeJoin="round"
                      opacity={pathData.opacity}
                      blendMode={pathData.isEraser ? BlendMode.Clear : BlendMode.SrcOver}
                    />
                  ))}
                </Group>
              )
            ))}

            {/* Current drawing path */}
            {currentPathState && (
              <Path
                path={currentPathState}
                color={currentTool === 'eraser' ? '#CCCCCC' : strokeColor}
                style="stroke"
                strokeWidth={currentTool === 'eraser' ? strokeWidth * 2 : brushSettings.width}
                strokeCap="round"
                strokeJoin="round"
                opacity={currentTool === 'eraser' ? 0.5 : opacity}
              />
            )}
          </Canvas>
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    overflow: 'hidden',
  },
  canvasContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
});

export default DrawingCanvas;

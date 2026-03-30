import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  StatusBar,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { 
  Path, 
  G, 
  Rect, 
  Circle, 
  Line, 
  Polygon, 
  Defs, 
  LinearGradient, 
  Stop,
  Filter,
  FeGaussianBlur,
  Image as SvgImage,
} from 'react-native-svg';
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
import { useDrawingStore, PathData, BrushType, PathPoint, ShapeType, SelectionBox } from '../src/stores/drawingStore';
import Toolbar from '../src/components/Toolbar';
import ExportModal from '../src/components/ExportModal';
import SaveModal from '../src/components/SaveModal';
import { captureRef } from 'react-native-view-shot';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CANVAS_WIDTH = SCREEN_WIDTH;
const CANVAS_HEIGHT = SCREEN_HEIGHT - (Platform.OS === 'ios' ? 220 : 180);

// Convert points to SVG path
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

// Get brush color with effects
const getBrushColor = (color: string, brushType: BrushType, opacity: number): string => {
  if (brushType === 'neon') {
    return color; // Neon uses glow filter
  }
  if (brushType === 'watercolor') {
    // Make watercolor more transparent
    return color;
  }
  return color;
};

// Calculate stroke width based on pressure
const getStrokeWidthWithPressure = (baseWidth: number, pressure: number = 1, enabled: boolean = true): number => {
  if (!enabled) return baseWidth;
  return baseWidth * (0.3 + pressure * 1.2);
};

// Get brush opacity based on type
const getBrushOpacity = (baseOpacity: number, brushType: BrushType): number => {
  switch (brushType) {
    case 'watercolor':
      return baseOpacity * 0.4;
    case 'airbrush':
      return baseOpacity * 0.6;
    case 'neon':
      return baseOpacity;
    default:
      return baseOpacity;
  }
};

// Star shape points generator
const generateStarPoints = (cx: number, cy: number, outerRadius: number, innerRadius: number, numPoints: number = 5): string => {
  const points: string[] = [];
  const angle = Math.PI / numPoints;
  
  for (let i = 0; i < numPoints * 2; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const x = cx + radius * Math.sin(i * angle);
    const y = cy - radius * Math.cos(i * angle);
    points.push(`${x},${y}`);
  }
  
  return points.join(' ');
};

// Arrow shape path generator
const generateArrowPath = (x1: number, y1: number, x2: number, y2: number, headSize: number = 15): string => {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headAngle = Math.PI / 6;
  
  const headX1 = x2 - headSize * Math.cos(angle - headAngle);
  const headY1 = y2 - headSize * Math.sin(angle - headAngle);
  const headX2 = x2 - headSize * Math.cos(angle + headAngle);
  const headY2 = y2 - headSize * Math.sin(angle + headAngle);
  
  return `M ${x1} ${y1} L ${x2} ${y2} M ${headX1} ${headY1} L ${x2} ${y2} L ${headX2} ${headY2}`;
};

// Shape renderer component
interface ShapeRendererProps {
  pathData: PathData;
}

const ShapeRenderer: React.FC<ShapeRendererProps> = React.memo(({ pathData }) => {
  if (pathData.type === 'image' && pathData.imageBase64) {
    const start = pathData.points[0];
    return (
      <SvgImage
        x={start.x}
        y={start.y}
        width={pathData.width || 200}
        height={pathData.height || 200}
        href={`data:image/png;base64,${pathData.imageBase64}`}
        opacity={pathData.opacity}
        preserveAspectRatio="xMidYMid meet"
      />
    );
  }

  if (pathData.type !== 'shape' || !pathData.shapeType || pathData.points.length < 2) {
    return null;
  }

  const start = pathData.points[0];
  const end = pathData.points[pathData.points.length - 1];
  const fillColor = pathData.filled ? pathData.fillColor || pathData.color : 'none';
  const strokeColor = pathData.color;
  const strokeWidth = pathData.strokeWidth;
  const isSelected = pathData.selected;

  const selectionStyle = isSelected ? {
    strokeDasharray: '5,5',
    stroke: '#007AFF',
  } : {};

  switch (pathData.shapeType) {
    case 'rectangle':
      const rectX = Math.min(start.x, end.x);
      const rectY = Math.min(start.y, end.y);
      const rectWidth = Math.abs(end.x - start.x);
      const rectHeight = Math.abs(end.y - start.y);
      return (
        <G>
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
          {isSelected && (
            <Rect
              x={rectX - 2}
              y={rectY - 2}
              width={rectWidth + 4}
              height={rectHeight + 4}
              fill="none"
              stroke="#007AFF"
              strokeWidth={2}
              strokeDasharray="5,5"
            />
          )}
        </G>
      );

    case 'circle':
      const centerX = (start.x + end.x) / 2;
      const centerY = (start.y + end.y) / 2;
      const radiusX = Math.abs(end.x - start.x) / 2;
      const radiusY = Math.abs(end.y - start.y) / 2;
      const radius = Math.max(radiusX, radiusY);
      return (
        <G>
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            opacity={pathData.opacity}
          />
          {isSelected && (
            <Circle
              cx={centerX}
              cy={centerY}
              r={radius + 2}
              fill="none"
              stroke="#007AFF"
              strokeWidth={2}
              strokeDasharray="5,5"
            />
          )}
        </G>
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

    case 'star':
      const starCenterX = (start.x + end.x) / 2;
      const starCenterY = (start.y + end.y) / 2;
      const starOuterRadius = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y)) / 2;
      const starInnerRadius = starOuterRadius * 0.4;
      const starPoints = generateStarPoints(starCenterX, starCenterY, starOuterRadius, starInnerRadius);
      return (
        <Polygon
          points={starPoints}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          opacity={pathData.opacity}
        />
      );

    case 'arrow':
      const arrowPath = generateArrowPath(start.x, start.y, end.x, end.y, strokeWidth * 3);
      return (
        <Path
          d={arrowPath}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={pathData.opacity}
        />
      );

    default:
      return null;
  }
});

// Path renderer with brush effects
interface PathRendererProps {
  pathData: PathData;
  pressureSensitivity: boolean;
  brushSoftness: number;
}

const PathRenderer: React.FC<PathRendererProps> = React.memo(({ pathData, pressureSensitivity, brushSoftness }) => {
  if (pathData.type === 'shape' || pathData.type === 'image') {
    return <ShapeRenderer pathData={pathData} />;
  }

  const svgPath = useMemo(() => pointsToSvgPath(pathData.points), [pathData.points]);
  const brushOpacity = getBrushOpacity(pathData.opacity, pathData.brushType);
  const isSelected = pathData.selected;
  
  // Filter ID for blur effect
  const filterId = `blur-${pathData.id}`;
  const effectiveSoftness = brushSoftness * 3; // Scale for visible effect
  
  // Neon glow effect
  const isNeon = pathData.brushType === 'neon';
  const neonFilterId = `neon-${pathData.id}`;

  return (
    <G>
      {/* Blur filter definition */}
      {effectiveSoftness > 0 && (
        <Defs>
          <Filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
            <FeGaussianBlur in="SourceGraphic" stdDeviation={effectiveSoftness} />
          </Filter>
        </Defs>
      )}
      
      {/* Neon glow filter */}
      {isNeon && (
        <Defs>
          <Filter id={neonFilterId} x="-100%" y="-100%" width="300%" height="300%">
            <FeGaussianBlur in="SourceGraphic" stdDeviation="4" />
          </Filter>
        </Defs>
      )}

      {/* Neon glow layer */}
      {isNeon && (
        <Path
          d={svgPath}
          stroke={pathData.color}
          strokeWidth={pathData.strokeWidth * 2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={brushOpacity * 0.5}
          filter={`url(#${neonFilterId})`}
        />
      )}

      {/* Main path */}
      <Path
        d={svgPath}
        stroke={pathData.color}
        strokeWidth={pathData.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity={brushOpacity}
        filter={effectiveSoftness > 0 ? `url(#${filterId})` : undefined}
      />

      {/* Selection indicator */}
      {isSelected && (
        <Path
          d={svgPath}
          stroke="#007AFF"
          strokeWidth={pathData.strokeWidth + 4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.3}
          strokeDasharray="10,5"
        />
      )}
    </G>
  );
});

// Selection box component
interface SelectionBoxRendererProps {
  selection: SelectionBox;
}

const SelectionBoxRenderer: React.FC<SelectionBoxRendererProps> = ({ selection }) => {
  return (
    <G>
      <Rect
        x={selection.x}
        y={selection.y}
        width={selection.width}
        height={selection.height}
        fill="rgba(0, 122, 255, 0.1)"
        stroke="#007AFF"
        strokeWidth={2}
        strokeDasharray="8,4"
      />
      {/* Corner handles */}
      {[
        { x: selection.x, y: selection.y },
        { x: selection.x + selection.width, y: selection.y },
        { x: selection.x, y: selection.y + selection.height },
        { x: selection.x + selection.width, y: selection.y + selection.height },
      ].map((corner, index) => (
        <Circle
          key={index}
          cx={corner.x}
          cy={corner.y}
          r={6}
          fill="#FFF"
          stroke="#007AFF"
          strokeWidth={2}
        />
      ))}
    </G>
  );
};

export default function DrawingApp() {
  const router = useRouter();
  const canvasRef = useRef<View>(null);
  const [currentPoints, setCurrentPoints] = useState<PathPoint[]>([]);
  const [shapeStart, setShapeStart] = useState<PathPoint | null>(null);
  const [shapeEnd, setShapeEnd] = useState<PathPoint | null>(null);
  const [selectionStart, setSelectionStart] = useState<PathPoint | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<PathPoint | null>(null);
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
    brushSoftness,
    brushTexture,
    selection,
    selectedPathIds,
    layers,
    activeLayerId,
    zoom,
    panX,
    panY,
    addPath,
    addShape,
    addImage,
    fillAtPoint,
    saveToHistory,
    setZoom,
    setPan,
    setSelection,
    selectPath,
    deselectAll,
    moveSelected,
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
      case 'calligraphy':
        return baseWidth * 0.8;
      case 'watercolor':
        return baseWidth * 1.8;
      case 'neon':
        return baseWidth * 1.2;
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

  // Finish selection
  const finishSelection = useCallback(() => {
    if (selectionStart && selectionEnd) {
      const x = Math.min(selectionStart.x, selectionEnd.x);
      const y = Math.min(selectionStart.y, selectionEnd.y);
      const width = Math.abs(selectionEnd.x - selectionStart.x);
      const height = Math.abs(selectionEnd.y - selectionStart.y);
      
      if (width > 10 && height > 10) {
        setSelection({ x, y, width, height, rotation: 0 });
        
        // Find paths within selection
        const activeLayer = layers.find(l => l.id === activeLayerId);
        if (activeLayer) {
          activeLayer.paths.forEach(path => {
            const pathBounds = getPathBounds(path);
            if (pathBounds && isIntersecting(pathBounds, { x, y, width, height })) {
              selectPath(path.id);
            }
          });
        }
      }
      
      setSelectionStart(null);
      setSelectionEnd(null);
    }
  }, [selectionStart, selectionEnd, setSelection, layers, activeLayerId, selectPath]);

  const getPathBounds = (path: PathData) => {
    if (path.points.length === 0) return null;
    
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    path.points.forEach(p => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    });
    
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  };

  const isIntersecting = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) => {
    return !(a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y);
  };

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

  const startSelection = useCallback((x: number, y: number) => {
    deselectAll();
    setSelectionStart({ x, y });
    setSelectionEnd({ x, y });
  }, [deselectAll]);

  const updateSelection = useCallback((x: number, y: number) => {
    setSelectionEnd({ x, y });
  }, []);

  const handleFill = useCallback((x: number, y: number) => {
    saveToHistory();
    fillAtPoint(x, y, fillColor);
  }, [saveToHistory, fillAtPoint, fillColor]);

  const handleMoveSelected = useCallback((dx: number, dy: number) => {
    moveSelected(dx, dy);
  }, [moveSelected]);

  // Drawing gesture
  const drawGesture = Gesture.Pan()
    .minPointers(1)
    .maxPointers(1)
    .onBegin((event) => {
      const x = (event.x - translateX.value) / scale.value;
      const y = (event.y - translateY.value) / scale.value;
      const pressure = (event as any).pressure || 1;
      
      if (currentTool === 'brush' || currentTool === 'eraser') {
        isDrawing.value = true;
        runOnJS(startPath)(x, y, pressure);
      } else if (currentTool === 'shape') {
        isDrawing.value = true;
        runOnJS(startShape)(x, y);
      } else if (currentTool === 'fill') {
        runOnJS(handleFill)(x, y);
      } else if (currentTool === 'select') {
        if (selection && selectedPathIds.length > 0) {
          // Check if clicking inside selection to move
          if (x >= selection.x && x <= selection.x + selection.width &&
              y >= selection.y && y <= selection.y + selection.height) {
            isDrawing.value = true;
            // Store initial position for move
          } else {
            isDrawing.value = true;
            runOnJS(startSelection)(x, y);
          }
        } else {
          isDrawing.value = true;
          runOnJS(startSelection)(x, y);
        }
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
      } else if (currentTool === 'select' && isDrawing.value) {
        if (selectionStart) {
          runOnJS(updateSelection)(x, y);
        } else if (selection && selectedPathIds.length > 0) {
          // Moving selected items
          runOnJS(handleMoveSelected)(event.translationX / scale.value, event.translationY / scale.value);
        }
      }
    })
    .onEnd(() => {
      if (isDrawing.value) {
        isDrawing.value = false;
        if (currentTool === 'brush' || currentTool === 'eraser') {
          runOnJS(finishPath)();
        } else if (currentTool === 'shape') {
          runOnJS(finishShape)();
        } else if (currentTool === 'select') {
          runOnJS(finishSelection)();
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

  const handleImagePicked = (uri: string, base64: string, width: number, height: number) => {
    saveToHistory();
    const imageData: PathData = {
      id: Date.now().toString(),
      type: 'image',
      points: [{ x: 50, y: 50 }],
      color: '#000000',
      strokeWidth: 0,
      opacity: 1,
      brushType: 'brush',
      isEraser: false,
      imageUri: uri,
      imageBase64: base64,
      width: Math.min(width, CANVAS_WIDTH - 100),
      height: Math.min(height, CANVAS_HEIGHT - 100),
      rotation: 0,
    };
    addImage(imageData);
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

  // Selection preview
  const renderSelectionPreview = () => {
    if (!selectionStart || !selectionEnd || currentTool !== 'select') return null;

    const x = Math.min(selectionStart.x, selectionEnd.x);
    const y = Math.min(selectionStart.y, selectionEnd.y);
    const width = Math.abs(selectionEnd.x - selectionStart.x);
    const height = Math.abs(selectionEnd.y - selectionStart.y);

    return (
      <Rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill="rgba(0, 122, 255, 0.1)"
        stroke="#007AFF"
        strokeWidth={1}
        strokeDasharray="5,5"
      />
    );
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
                            brushSoftness={brushSoftness}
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
                      opacity={currentTool === 'eraser' ? 0.5 : getBrushOpacity(opacity, currentBrush)}
                    />
                  )}

                  {/* Shape preview */}
                  {renderShapePreview()}

                  {/* Selection preview */}
                  {renderSelectionPreview()}

                  {/* Active selection box */}
                  {selection && selectedPathIds.length > 0 && (
                    <SelectionBoxRenderer selection={selection} />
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
          onImagePicked={handleImagePicked}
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

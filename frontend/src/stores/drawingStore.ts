import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Web storage fallback
const webStorage = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      localStorage.setItem(key, value);
    } catch {
      console.error('Error saving to localStorage');
    }
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      localStorage.removeItem(key);
    } catch {
      console.error('Error removing from localStorage');
    }
  },
};

// Use web storage on web platform, AsyncStorage on native
const storage = Platform.OS === 'web' ? webStorage : AsyncStorage;

export type BrushType = 'pencil' | 'brush' | 'marker' | 'airbrush';
export type ToolType = 'brush' | 'eraser' | 'shape' | 'fill';
export type ShapeType = 'rectangle' | 'circle' | 'line' | 'triangle';

export interface PathPoint {
  x: number;
  y: number;
  pressure?: number; // 0-1 for stylus pressure
}

export interface PathData {
  id: string;
  type: 'path' | 'shape';
  points: PathPoint[];
  color: string;
  strokeWidth: number;
  opacity: number;
  brushType: BrushType;
  isEraser: boolean;
  // Shape specific
  shapeType?: ShapeType;
  filled?: boolean;
  fillColor?: string;
  // Pressure sensitivity
  pressureSensitive?: boolean;
}

export interface Layer {
  id: string;
  name: string;
  paths: PathData[];
  visible: boolean;
  opacity: number;
  locked: boolean;
}

export interface Drawing {
  id: string;
  name: string;
  thumbnail: string;
  layers: Layer[];
  canvasWidth: number;
  canvasHeight: number;
  createdAt: number;
  updatedAt: number;
}

interface DrawingState {
  // Tools
  currentTool: ToolType;
  currentBrush: BrushType;
  currentShape: ShapeType;
  
  // Drawing properties
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  fillEnabled: boolean;
  pressureSensitivity: boolean;
  
  // Layers
  layers: Layer[];
  activeLayerId: string;
  
  // History
  history: Layer[][];
  historyIndex: number;
  
  // Canvas
  zoom: number;
  panX: number;
  panY: number;
  
  // Color palette
  recentColors: string[];
  customPalette: string[];
  
  // Gallery
  drawings: Drawing[];
  currentDrawingId: string | null;
  
  // Actions
  setTool: (tool: ToolType) => void;
  setBrush: (brush: BrushType) => void;
  setShape: (shape: ShapeType) => void;
  setStrokeColor: (color: string) => void;
  setFillColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setOpacity: (opacity: number) => void;
  setFillEnabled: (enabled: boolean) => void;
  setPressureSensitivity: (enabled: boolean) => void;
  
  addPath: (pathData: PathData) => void;
  addShape: (shapeData: PathData) => void;
  fillAtPoint: (x: number, y: number, color: string) => void;
  clearCanvas: () => void;
  
  addLayer: () => void;
  removeLayer: (id: string) => void;
  setActiveLayer: (id: string) => void;
  toggleLayerVisibility: (id: string) => void;
  setLayerOpacity: (id: string, opacity: number) => void;
  toggleLayerLock: (id: string) => void;
  reorderLayers: (fromIndex: number, toIndex: number) => void;
  
  undo: () => void;
  redo: () => void;
  saveToHistory: () => void;
  
  setZoom: (zoom: number) => void;
  setPan: (x: number, y: number) => void;
  resetView: () => void;
  
  addRecentColor: (color: string) => void;
  addToPalette: (color: string) => void;
  removeFromPalette: (color: string) => void;
  
  saveDrawing: (name: string, thumbnail: string, width: number, height: number) => Promise<void>;
  loadDrawing: (id: string) => void;
  deleteDrawing: (id: string) => Promise<void>;
  loadDrawings: () => Promise<void>;
  newDrawing: () => void;
}

const createDefaultLayer = (): Layer => ({
  id: Date.now().toString(),
  name: 'Capa 1',
  paths: [],
  visible: true,
  opacity: 1,
  locked: false,
});

const defaultColors = [
  '#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF',
  '#FFFF00', '#FF00FF', '#00FFFF', '#FF8000', '#8000FF',
];

const initialLayer = createDefaultLayer();

export const useDrawingStore = create<DrawingState>((set, get) => ({
  // Initial state
  currentTool: 'brush',
  currentBrush: 'pencil',
  currentShape: 'rectangle',
  strokeColor: '#000000',
  fillColor: '#FFFFFF',
  strokeWidth: 4,
  opacity: 1,
  fillEnabled: false,
  pressureSensitivity: true,
  layers: [initialLayer],
  activeLayerId: initialLayer.id,
  history: [[initialLayer]],
  historyIndex: 0,
  zoom: 1,
  panX: 0,
  panY: 0,
  recentColors: ['#000000'],
  customPalette: defaultColors,
  drawings: [],
  currentDrawingId: null,

  // Tool actions
  setTool: (tool) => set({ currentTool: tool }),
  setBrush: (brush) => set({ currentBrush: brush }),
  setShape: (shape) => set({ currentShape: shape }),
  setStrokeColor: (color) => {
    set({ strokeColor: color });
    get().addRecentColor(color);
  },
  setFillColor: (color) => {
    set({ fillColor: color });
    get().addRecentColor(color);
  },
  setStrokeWidth: (width) => set({ strokeWidth: width }),
  setOpacity: (opacity) => set({ opacity: opacity }),
  setFillEnabled: (enabled) => set({ fillEnabled: enabled }),
  setPressureSensitivity: (enabled) => set({ pressureSensitivity: enabled }),

  // Path actions
  addPath: (pathData) => {
    const { layers, activeLayerId } = get();
    const updatedLayers = layers.map(layer => {
      if (layer.id === activeLayerId && !layer.locked) {
        return {
          ...layer,
          paths: [...layer.paths, pathData],
        };
      }
      return layer;
    });
    set({ layers: updatedLayers });
  },

  addShape: (shapeData) => {
    const { layers, activeLayerId } = get();
    const updatedLayers = layers.map(layer => {
      if (layer.id === activeLayerId && !layer.locked) {
        return {
          ...layer,
          paths: [...layer.paths, shapeData],
        };
      }
      return layer;
    });
    set({ layers: updatedLayers });
  },

  fillAtPoint: (x, y, color) => {
    // Create a fill shape at the point - simplified flood fill
    const { layers, activeLayerId, opacity } = get();
    const fillPath: PathData = {
      id: Date.now().toString(),
      type: 'shape',
      points: [{ x, y }],
      color: color,
      strokeWidth: 0,
      opacity: opacity,
      brushType: 'brush',
      isEraser: false,
      shapeType: 'circle',
      filled: true,
      fillColor: color,
    };
    
    const updatedLayers = layers.map(layer => {
      if (layer.id === activeLayerId && !layer.locked) {
        return {
          ...layer,
          paths: [...layer.paths, fillPath],
        };
      }
      return layer;
    });
    set({ layers: updatedLayers });
  },

  clearCanvas: () => {
    get().saveToHistory();
    const defaultLayer = createDefaultLayer();
    set({ 
      layers: [defaultLayer],
      activeLayerId: defaultLayer.id,
    });
  },

  // Layer actions
  addLayer: () => {
    const { layers } = get();
    const newLayer: Layer = {
      id: Date.now().toString(),
      name: `Capa ${layers.length + 1}`,
      paths: [],
      visible: true,
      opacity: 1,
      locked: false,
    };
    set({ 
      layers: [...layers, newLayer],
      activeLayerId: newLayer.id,
    });
  },

  removeLayer: (id) => {
    const { layers } = get();
    if (layers.length <= 1) return;
    
    get().saveToHistory();
    const updatedLayers = layers.filter(l => l.id !== id);
    const newActiveId = updatedLayers[updatedLayers.length - 1]?.id || '';
    set({ 
      layers: updatedLayers,
      activeLayerId: newActiveId,
    });
  },

  setActiveLayer: (id) => set({ activeLayerId: id }),

  toggleLayerVisibility: (id) => {
    const { layers } = get();
    set({
      layers: layers.map(l => 
        l.id === id ? { ...l, visible: !l.visible } : l
      ),
    });
  },

  setLayerOpacity: (id, opacity) => {
    const { layers } = get();
    set({
      layers: layers.map(l => 
        l.id === id ? { ...l, opacity } : l
      ),
    });
  },

  toggleLayerLock: (id) => {
    const { layers } = get();
    set({
      layers: layers.map(l => 
        l.id === id ? { ...l, locked: !l.locked } : l
      ),
    });
  },

  reorderLayers: (fromIndex, toIndex) => {
    const { layers } = get();
    const newLayers = [...layers];
    const [removed] = newLayers.splice(fromIndex, 1);
    newLayers.splice(toIndex, 0, removed);
    set({ layers: newLayers });
  },

  // History actions
  saveToHistory: () => {
    const { layers, history, historyIndex } = get();
    const newHistory = history.slice(0, historyIndex + 1);
    const layersCopy = JSON.parse(JSON.stringify(layers));
    newHistory.push(layersCopy);
    
    // Limit history to 50 steps
    if (newHistory.length > 50) {
      newHistory.shift();
    }
    
    set({ 
      history: newHistory,
      historyIndex: newHistory.length - 1,
    });
  },

  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex > 0) {
      const prevLayers = JSON.parse(JSON.stringify(history[historyIndex - 1]));
      set({ 
        layers: prevLayers,
        historyIndex: historyIndex - 1,
        activeLayerId: prevLayers[0]?.id || '',
      });
    }
  },

  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex < history.length - 1) {
      const nextLayers = JSON.parse(JSON.stringify(history[historyIndex + 1]));
      set({ 
        layers: nextLayers,
        historyIndex: historyIndex + 1,
        activeLayerId: nextLayers[0]?.id || '',
      });
    }
  },

  // Canvas view actions
  setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(5, zoom)) }),
  setPan: (x, y) => set({ panX: x, panY: y }),
  resetView: () => set({ zoom: 1, panX: 0, panY: 0 }),

  // Color actions
  addRecentColor: (color) => {
    const { recentColors } = get();
    const filtered = recentColors.filter(c => c !== color);
    const updated = [color, ...filtered].slice(0, 10);
    set({ recentColors: updated });
  },

  addToPalette: (color) => {
    const { customPalette } = get();
    if (!customPalette.includes(color)) {
      set({ customPalette: [...customPalette, color] });
    }
  },

  removeFromPalette: (color) => {
    const { customPalette } = get();
    set({ customPalette: customPalette.filter(c => c !== color) });
  },

  // Gallery actions
  saveDrawing: async (name, thumbnail, width, height) => {
    const { layers, drawings, currentDrawingId } = get();
    
    const now = Date.now();
    let updatedDrawings: Drawing[];
    let drawingId = currentDrawingId;

    if (currentDrawingId) {
      // Update existing
      updatedDrawings = drawings.map(d => 
        d.id === currentDrawingId 
          ? { ...d, name, thumbnail, layers: JSON.parse(JSON.stringify(layers)), updatedAt: now }
          : d
      );
    } else {
      // Create new
      drawingId = now.toString();
      const newDrawing: Drawing = {
        id: drawingId,
        name,
        thumbnail,
        layers: JSON.parse(JSON.stringify(layers)),
        canvasWidth: width,
        canvasHeight: height,
        createdAt: now,
        updatedAt: now,
      };
      updatedDrawings = [...drawings, newDrawing];
    }

    set({ drawings: updatedDrawings, currentDrawingId: drawingId });
    await storage.setItem('drawings', JSON.stringify(updatedDrawings));
  },

  loadDrawing: (id) => {
    const { drawings } = get();
    const drawing = drawings.find(d => d.id === id);
    if (!drawing) return;

    const layers = JSON.parse(JSON.stringify(drawing.layers));
    set({ 
      layers,
      activeLayerId: layers[0]?.id || '',
      currentDrawingId: id,
      history: [layers],
      historyIndex: 0,
    });
  },

  deleteDrawing: async (id) => {
    const { drawings, currentDrawingId } = get();
    const updatedDrawings = drawings.filter(d => d.id !== id);
    set({ 
      drawings: updatedDrawings,
      currentDrawingId: currentDrawingId === id ? null : currentDrawingId,
    });
    await storage.setItem('drawings', JSON.stringify(updatedDrawings));
  },

  loadDrawings: async () => {
    try {
      const data = await storage.getItem('drawings');
      if (data) {
        set({ drawings: JSON.parse(data) });
      }
    } catch (error) {
      console.error('Error loading drawings:', error);
    }
  },

  newDrawing: () => {
    const defaultLayer = createDefaultLayer();
    set({
      layers: [defaultLayer],
      activeLayerId: defaultLayer.id,
      currentDrawingId: null,
      history: [[defaultLayer]],
      historyIndex: 0,
    });
  },
}));

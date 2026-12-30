import type { CSSProperties, FC, MutableRefObject } from 'react';

export interface CircularGalleryHandle {
  wake: () => void;
  open: (index: number) => void;
  focus: (index: number) => void;
  setPosition: (slotFloat: number) => void;
  close: () => void;
}

export interface CircularGalleryItem {
  image: string;
  text?: string;
  description?: string;
  alt?: string;
}

export interface CircularGalleryProps {
  items?: CircularGalleryItem[];
  bend?: number;
  textColor?: string;
  borderRadius?: number;
  font?: string;
  fontUrl?: string;
  scrollSpeed?: number;
  scrollEase?: number;
  itemSize?: number;
  itemAspect?: number;
  gap?: number;
  wave?: number;
  fadeEdges?: number;
  shadow?: number;
  grayscale?: boolean;
  showTitles?: boolean;
  snap?: boolean;
  autoScroll?: number;
  openOnClick?: boolean;
  intro?: boolean;
  captureWheel?: boolean;
  controlRef?: MutableRefObject<CircularGalleryHandle | null>;
  onItemClick?: (item: CircularGalleryItem, index: number) => void;
  onActiveChange?: (index: number) => void;
  dpr?: number;
  className?: string;
  style?: CSSProperties;
}

declare const CircularGallery: FC<CircularGalleryProps>;
export default CircularGallery;

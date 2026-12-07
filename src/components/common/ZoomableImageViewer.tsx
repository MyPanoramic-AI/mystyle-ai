/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react';
import { lockBodyScroll, unlockBodyScroll } from '../../utils/bodyScrollLock';

interface ZoomableImageViewerProps {
  src: string;
  alt: string;
  caption?: string;
  'data-testid'?: string;
  mediaId?: string;
  viewLabel?: string;
  /** When true, always show the full-screen zoom stage (e.g. Profile virtual likeness lightbox). */
  fullscreenOnly?: boolean;
  /** Called when leaving fullscreen-only mode (Escape / Close). */
  onClose?: () => void;
  /** Optional max zoom multiplier (default 5). */
  maxScale?: number;
  className?: string;
}

const MIN_SCALE = 1;
const DEFAULT_MAX_SCALE = 5;
const SCALE_STEP = 0.4;

export const ZoomableImageViewer: React.FC<ZoomableImageViewerProps> = ({
  src,
  alt,
  caption,
  'data-testid': testId,
  mediaId,
  viewLabel,
  fullscreenOnly = false,
  onClose,
  maxScale = DEFAULT_MAX_SCALE,
  className,
}) => {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [fullscreen, setFullscreen] = useState(fullscreenOnly);
  const dragOrigin = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const pinchRef = useRef<{ distance: number; scale: number } | null>(null);
  const ceiling = Math.max(MIN_SCALE + SCALE_STEP, maxScale);

  const resetView = useCallback(() => {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  const closeFullscreen = useCallback(() => {
    if (fullscreenOnly) {
      onClose?.();
      return;
    }
    setFullscreen(false);
  }, [fullscreenOnly, onClose]);

  useEffect(() => {
    resetView();
  }, [src, resetView]);

  useEffect(() => {
    if (fullscreenOnly) setFullscreen(true);
  }, [fullscreenOnly]);

  useEffect(() => {
    if (!fullscreen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeFullscreen();
    };
    lockBodyScroll();
    window.addEventListener('keydown', onKey);
    return () => {
      unlockBodyScroll();
      window.removeEventListener('keydown', onKey);
    };
  }, [fullscreen, closeFullscreen]);

  const zoomBy = (delta: number) => {
    setScale((current) => {
      const next = Math.min(ceiling, Math.max(MIN_SCALE, Number((current + delta).toFixed(2))));
      if (next === MIN_SCALE) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (scale <= MIN_SCALE) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOrigin.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!dragOrigin.current) return;
    setOffset({
      x: dragOrigin.current.ox + (event.clientX - dragOrigin.current.x),
      y: dragOrigin.current.oy + (event.clientY - dragOrigin.current.y),
    });
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragOrigin.current = null;
    setDragging(false);
  };

  const onWheel = (event: React.WheelEvent) => {
    event.preventDefault();
    zoomBy(event.deltaY < 0 ? SCALE_STEP : -SCALE_STEP);
  };

  const touchDistance = (touches: React.TouchList) => {
    if (touches.length < 2) return 0;
    const a = touches.item(0);
    const b = touches.item(1);
    if (!a || !b) return 0;
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };

  const onTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length < 2) return;
    pinchRef.current = { distance: touchDistance(event.touches), scale };
  };

  const onTouchMove = (event: React.TouchEvent) => {
    if (!pinchRef.current || event.touches.length < 2) return;
    event.preventDefault();
    const distance = touchDistance(event.touches);
    if (!pinchRef.current.distance) return;
    const next = Math.min(
      ceiling,
      Math.max(MIN_SCALE, Number((pinchRef.current.scale * (distance / pinchRef.current.distance)).toFixed(2))),
    );
    setScale(next);
    if (next === MIN_SCALE) setOffset({ x: 0, y: 0 });
  };

  const onTouchEnd = () => {
    pinchRef.current = null;
  };

  const darkControls = fullscreen || fullscreenOnly;
  const controlButton = darkControls
    ? 'inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white hover:bg-white/25 disabled:opacity-40 cursor-pointer'
    : 'inline-flex items-center justify-center w-8 h-8 rounded-xl bg-white border border-[#242326]/12 text-[#242326] hover:bg-[#FAF7F2] disabled:opacity-40 cursor-pointer';
  const controlChip = darkControls
    ? 'inline-flex items-center px-2.5 h-9 rounded-xl bg-white/15 border border-white/20 text-[11px] font-semibold text-white hover:bg-white/25 cursor-pointer'
    : 'inline-flex items-center px-2.5 h-8 rounded-xl bg-white border border-[#242326]/12 text-[11px] font-semibold text-[#5C585E] hover:text-[#242326] hover:bg-[#FAF7F2] cursor-pointer';

  const controls = (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => zoomBy(-SCALE_STEP)}
        disabled={scale <= MIN_SCALE}
        className={controlButton}
        aria-label="Zoom out"
      >
        <ZoomOut className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => zoomBy(SCALE_STEP)}
        disabled={scale >= ceiling}
        className={controlButton}
        aria-label="Zoom in"
      >
        <ZoomIn className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => setRotation((value) => value - 90)}
        className={controlButton}
        aria-label="Rotate left"
      >
        <RotateCcw className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => setRotation((value) => value + 90)}
        className={controlButton}
        aria-label="Rotate right"
      >
        <RotateCw className="w-4 h-4" />
      </button>
      <button type="button" onClick={resetView} className={controlChip}>
        Reset
      </button>
      <span className={`text-[11px] px-1 tabular-nums ${darkControls ? 'text-white/80' : 'text-[#5C585E]'}`}>
        {Math.round(scale * 100)}%
      </span>
      {!fullscreenOnly ? (
        <button
          type="button"
          onClick={() => setFullscreen((open) => !open)}
          className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl bg-[#9C6A61] hover:bg-[#83554D] text-white text-[11px] font-semibold cursor-pointer ml-auto"
          aria-label={fullscreen ? 'Exit full screen' : 'Open full screen'}
        >
          {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span>{fullscreen ? 'Close' : 'Full view'}</span>
        </button>
      ) : null}
    </div>
  );

  const stage = (
    <div
      ref={frameRef}
      className={`relative overflow-hidden select-none ${
        fullscreen || fullscreenOnly || scale > MIN_SCALE
          ? 'touch-none'
          : 'touch-pan-y'
      } ${
        fullscreen || fullscreenOnly
          ? 'flex-1 min-h-0 rounded-none bg-transparent flex items-center justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))]'
          : 'aspect-3/4 sm:aspect-auto sm:max-h-[70vh] bg-[#FAF7F2]'
      }`}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      style={{ cursor: scale > MIN_SCALE ? (dragging ? 'grabbing' : 'grab') : 'zoom-in' }}
      onDoubleClick={() => zoomBy(scale >= 2.5 ? -(scale - 1) : SCALE_STEP * 3)}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className={`object-contain transition-transform duration-150 ease-out ${
          fullscreen || fullscreenOnly
            ? 'max-h-full max-w-full rounded-lg shadow-2xl'
            : 'w-full h-full'
        }`}
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotation}deg)`,
          transformOrigin: 'center center',
        }}
        data-testid={testId}
        data-result-media-id={mediaId}
        data-result-view={viewLabel}
      />
    </div>
  );

  if (fullscreen || fullscreenOnly) {
    return (
      <div
        className={`fixed inset-0 z-[120] bg-[#242326]/92 backdrop-blur-sm flex flex-col ${className ?? ''}`}
        data-testid="tryon-zoom-fullscreen"
        role="dialog"
        aria-modal="true"
        aria-label={caption || alt}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 bg-[#242326] text-white">
          <p className="text-sm font-semibold truncate">{caption || alt}</p>
          <button
            type="button"
            onClick={closeFullscreen}
            className="inline-flex items-center gap-1.5 shrink-0 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
            aria-label="Close full view"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        </div>
        <div className="px-4 py-2 bg-[#242326]/80 border-b border-white/10">
          {controls}
          <p className="text-[10px] text-white/55 mt-1.5">
            Pinch or scroll to zoom · drag to pan · double-click to enlarge
          </p>
        </div>
        {stage}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-[#B49361]/40 overflow-hidden bg-white space-y-0 ${className ?? ''}`} data-testid="tryon-after">
      <div className="p-2.5 border-b border-[#242326]/8 bg-[#FAF7F2]/80">
        {controls}
      </div>
      {stage}
      {caption ? (
        <p className="text-[11px] p-2 text-[#5C585E]">{caption}</p>
      ) : null}
      <p className="text-[10px] px-2 pb-2 text-[#5C585E]/80">
        Pinch or scroll to zoom · drag to pan · double-click to enlarge · rotate to change the view
      </p>
    </div>
  );
};

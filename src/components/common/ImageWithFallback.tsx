/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { displayableImageUrl } from '../../utils/stockImages';

interface ImageWithFallbackProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  className?: string;
  imageClassName?: string;
  aspectRatioClass?: string;
  /** Skip lazy-loading (needed for looks inside nested overflow scrollers on mobile). */
  priority?: boolean;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src: rawSrc,
  alt = 'Photo',
  fallbackTitle = 'IStyleU',
  className = '',
  imageClassName = '',
  aspectRatioClass = '',
  priority = false,
  ...props
}) => {
  // Stock imagery is never allowed to render; fall through to the placeholder instead.
  const src = displayableImageUrl(typeof rawSrc === 'string' ? rawSrc : '');
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
    // Cached images often fire onLoad before React attaches the handler, or the
    // effect above clears isLoaded after a prior onLoad — sync from the DOM.
    const img = imgRef.current;
    if (img?.complete) {
      if (img.naturalWidth > 0) setIsLoaded(true);
      else setHasError(true);
    }
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        className={`w-full h-full min-h-[140px] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F6F2EC] via-[#E5CDBE]/30 to-[#F6F2EC] border border-[#242326]/5 ${aspectRatioClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-9 h-9 rounded-full bg-[#E5CDBE]/50 flex items-center justify-center text-[#9C6A61] mb-2">
          <Sparkles className="w-4 h-4" />
        </div>
        <p className="text-xs font-serif italic text-[#242326]/80 tracking-wide">
          {fallbackTitle}
        </p>
        <span className="text-[10px] text-[#5C585E] mt-0.5">Photo not available</span>
      </div>
    );
  }

  // Prefer an explicit object-* fit from callers (e.g. object-contain for full-body looks).
  const hasExplicitFit = /\bobject-(?:contain|cover|fill|none|scale-down)\b/.test(imageClassName);
  const fitClass = hasExplicitFit ? '' : 'object-cover';

  return (
    <div className={`relative overflow-hidden w-full h-full ${aspectRatioClass} ${className}`}>
      {/* Skeleton / Ambient background while loading */}
      {!isLoaded && (
        <div className="absolute inset-0 bg-[#E5CDBE]/25 animate-pulse transition-opacity duration-300" />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        className={`w-full h-full ${fitClass} transition-opacity duration-300 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } ${imageClassName}`}
        {...props}
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
      />
    </div>
  );
};

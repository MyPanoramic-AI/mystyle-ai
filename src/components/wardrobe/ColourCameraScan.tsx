/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';

interface ColourCameraScanProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (hex: string) => void;
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function sampleCentreColour(video: HTMLVideoElement, canvas: HTMLCanvasElement): string | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const sample = 14;
  const x = Math.max(0, Math.floor(canvas.width / 2 - sample / 2));
  const y = Math.max(0, Math.floor(canvas.height / 2 - sample / 2));
  const { data } = ctx.getImageData(x, y, sample, sample);
  let r = 0;
  let g = 0;
  let b = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]!;
    g += data[i + 1]!;
    b += data[i + 2]!;
  }
  return rgbToHex(r / pixels, g / pixels, b / pixels);
}

export const ColourCameraScan: React.FC<ColourCameraScanProps> = ({
  isOpen,
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [hex, setHex] = useState('#9C6A61');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    let raf = 0;

    const stopStream = () => {
      if (raf) cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };

    const tick = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas) {
        const sampled = sampleCentreColour(video, canvas);
        if (sampled) setHex(sampled);
      }
      raf = requestAnimationFrame(tick);
    };

    const start = async () => {
      setError(null);
      setReady(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera access is not available in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        setReady(true);
        raf = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setError('Could not open the camera. Allow camera access, then try again.');
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div
        className="relative w-full max-w-md bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#242326]/10"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242326]/8 bg-[#F6F2EC]/70">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9C6A61]">
              Colour scan
            </p>
            <h3 className="font-serif text-base font-semibold text-[#242326]">
              Point at the fabric
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 text-[#5C585E] cursor-pointer"
            aria-label="Close colour scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#242326]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
            {ready && (
              <>
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full border-2 border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.25)]" />
                  <div className="absolute w-1.5 h-1.5 rounded-full bg-white shadow" />
                </div>
                <div className="absolute left-3 right-3 bottom-3 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-black/55 text-white text-[11px] font-medium backdrop-blur-xs">
                    <span
                      className="w-4 h-4 rounded-full border border-white/70 shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                    {hex}
                  </div>
                </div>
              </>
            )}
            {!ready && !error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 text-xs">
                <Camera className="w-6 h-6 animate-pulse" />
                Opening camera…
              </div>
            )}
          </div>

          {error ? (
            <p className="text-xs text-[#91635a] leading-relaxed">{error}</p>
          ) : (
            <p className="text-xs text-[#5C585E] leading-relaxed">
              Hold the garment under the centre circle. The sampled colour updates live — tap use when it matches.
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-3 py-2.5 rounded-xl text-xs font-semibold border border-[#242326]/12 text-[#242326] hover:bg-[#F6F2EC] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!ready || Boolean(error)}
              onClick={() => onCapture(hex)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold bg-[#242326] text-white hover:bg-[#3a383c] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Use this colour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

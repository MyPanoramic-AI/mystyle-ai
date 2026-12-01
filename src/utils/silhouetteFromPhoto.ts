import {
  classifyFromWidths,
  estimateSilhouetteFromImageData,
  type PhotoSilhouetteEstimate,
} from './silhouettePhotoAnalysis';

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // Same-origin /api/media URLs need cookies; blob: and data: ignore this.
    if (url.startsWith('http') || url.startsWith('/')) {
      image.crossOrigin = 'use-credentials';
    }
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The styling photograph could not be loaded for scanning.'));
    image.src = url;
  });
}

function toImageData(image: HTMLImageElement): ImageData {
  // Higher resolution keeps waist/hip landmarks sharper for silhouette classification.
  const maxWidth = 720;
  const scale = Math.min(1, maxWidth / Math.max(image.naturalWidth || image.width, 1));
  const width = Math.max(48, Math.round((image.naturalWidth || image.width) * scale));
  const height = Math.max(96, Math.round((image.naturalHeight || image.height) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Photograph scanning is unavailable in this browser.');
  context.drawImage(image, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

/** Scan a full-body photograph in the browser — pixels never leave the device for this path. */
export async function estimateSilhouetteFromPhotoUrl(url: string): Promise<PhotoSilhouetteEstimate> {
  const image = await loadImageElement(url);
  const pixels = toImageData(image);
  return estimateSilhouetteFromImageData(pixels);
}

export type SilhouettePhotoUrls = {
  frontUrl?: string | null;
  additionalUrl?: string | null;
  backUrl?: string | null;
};

/**
 * Prefer the front full-body photo. Optionally blend a light 45° reading.
 * Back photos are skipped — rear widths distort fashion silhouette classification.
 */
export async function estimateSilhouetteFromPhotoUrls(
  urls: string[] | SilhouettePhotoUrls,
): Promise<PhotoSilhouetteEstimate> {
  const ordered: string[] = [];
  if (Array.isArray(urls)) {
    for (const url of urls) {
      if (url) ordered.push(url);
    }
  } else {
    if (urls.frontUrl) ordered.push(urls.frontUrl);
    if (urls.additionalUrl) ordered.push(urls.additionalUrl);
    // Intentionally ignore backUrl for width-based silhouette.
  }

  if (!ordered.length) {
    throw new Error('Add a full-body front photograph first, then scan for your styling silhouette.');
  }

  const estimates: PhotoSilhouetteEstimate[] = [];
  const errors: string[] = [];
  for (const url of ordered.slice(0, 2)) {
    try {
      estimates.push(await estimateSilhouetteFromPhotoUrl(url));
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Scan failed.');
    }
  }
  if (!estimates.length) {
    throw new Error(errors[0] || 'Photograph scan failed.');
  }
  if (estimates.length === 1) return estimates[0]!;

  // Weight front more heavily than the supporting angle.
  const front = estimates[0]!;
  const side = estimates[1]!;
  const shoulder = front.bands.shoulder * 0.75 + side.bands.shoulder * 0.25;
  const waist = front.bands.waist * 0.75 + side.bands.waist * 0.25;
  const hip = front.bands.hip * 0.75 + side.bands.hip * 0.25;
  const coverage = front.bands.coverage * 0.75 + side.bands.coverage * 0.25;
  const merged = classifyFromWidths(shoulder, waist, hip);
  return { ...merged, bands: { shoulder, waist, hip, coverage } };
}

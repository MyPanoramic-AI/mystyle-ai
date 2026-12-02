/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  WardrobeCategory,
  WardrobeSeason,
  WardrobeOccasion,
  WardrobeItem,
} from '../../types/wardrobe';
import { SOUTH_AFRICAN_RETAILERS } from '../../data/saRetailers';
import { ColourCameraScan } from './ColourCameraScan';
import { X, Camera, Upload, Check } from 'lucide-react';

const DEFAULT_BRAND = 'Woolworths';

function resolveBrandOption(value?: string | null): string {
  const raw = (value || '').trim();
  if (!raw) return DEFAULT_BRAND;
  const exact = SOUTH_AFRICAN_RETAILERS.find((name) => name.toLowerCase() === raw.toLowerCase());
  if (exact) return exact;
  const partial = SOUTH_AFRICAN_RETAILERS.find((name) =>
    raw.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(raw.toLowerCase()),
  );
  return partial ?? raw;
}

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  initial?: WardrobeItem | null;
  uploadPhoto?: (file: File) => Promise<string>;
  onSave: (item: Omit<WardrobeItem, 'id' | 'dateAdded' | 'timesWorn'> & { id?: string }, file?: File | null) => Promise<void> | void;
}

/** Downscale a user photo to a compact data URL so guest wardrobes fit in local storage. */
function fileToCompactDataUrl(file: File, maxEdge = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Unable to read this photo.'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to read this photo.'));
    };
    img.src = objectUrl;
  });
}
const COLOR_SWATCH_PRESETS = [
  { name: 'Pure White', hex: '#FFFFFF', border: true },
  { name: 'Ivory Cream', hex: '#F5F2EB', border: true },
  { name: 'Warm Ivory', hex: '#F6F2EC', border: true },
  { name: 'Soft Blush', hex: '#E5CDBE', border: false },
  { name: 'Oatmeal Natural', hex: '#D6C9B6', border: false },
  { name: 'Sand Stone', hex: '#C8B8A8', border: false },
  { name: 'Camel Tan', hex: '#9E7453', border: false },
  { name: 'Camel / Tan', hex: '#C49A6C', border: false },
  { name: 'Burnished Tan', hex: '#7C4623', border: false },
  { name: 'Terracotta Rust', hex: '#B85848', border: false },
  { name: 'Muted Rose', hex: '#9C6A61', border: false },
  { name: 'Soft Coral', hex: '#D9896C', border: false },
  { name: 'Burgundy Wine', hex: '#5E1914', border: false },
  { name: 'Deep Plum Wine', hex: '#4C1D2A', border: false },
  { name: 'Forest Pine', hex: '#253B30', border: false },
  { name: 'Forest Emerald', hex: '#1B382B', border: false },
  { name: 'Deep Olive', hex: '#4B5320', border: false },
  { name: 'Sage Soft', hex: '#8A9A84', border: false },
  { name: 'Navy Midnight', hex: '#1D2A44', border: false },
  { name: 'Navy Blue', hex: '#1B263B', border: false },
  { name: 'Slate Blue', hex: '#4E6B8A', border: false },
  { name: 'Charcoal Grey', hex: '#242326', border: false },
  { name: 'Onyx Black', hex: '#1E1D20', border: false },
  { name: 'Rich Chocolate', hex: '#3E2723', border: false },
  { name: 'Chocolate Espresso', hex: '#38281F', border: false },
  { name: 'Gold Champagne', hex: '#CCA762', border: false },
  { name: 'Soft Gold', hex: '#B49361', border: false },
  { name: 'Silver Mist', hex: '#B9AFA1', border: false },
];

type ColourSwatch = { name: string; hex: string };

function parseInitialColours(initial?: WardrobeItem | null): ColourSwatch[] {
  if (!initial) return [{ name: 'Ivory Cream', hex: '#F5F2EB' }];
  const names = initial.color.split(',').map((part) => part.trim()).filter(Boolean);
  if (names.length === 0) return [{ name: 'Ivory Cream', hex: initial.colorHex || '#F5F2EB' }];
  return names.map((name, index) => {
    const preset = COLOR_SWATCH_PRESETS.find((swatch) => swatch.name.toLowerCase() === name.toLowerCase());
    return {
      name,
      hex: index === 0 ? (initial.colorHex || preset?.hex || '#F5F2EB') : (preset?.hex || initial.colorHex || '#F5F2EB'),
    };
  });
}

function needsLightCheck(hex: string): boolean {
  const value = hex.replace('#', '');
  if (value.length !== 6) return false;
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 170;
}

export const AddItemModal: React.FC<AddItemModalProps> = ({
  isOpen,
  onClose,
  initial = null,
  uploadPhoto,
  onSave,
}) => {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<WardrobeCategory>(initial?.category ?? 'tops');
  const [subcategory, setSubcategory] = useState(initial?.subcategory ?? 'Blouse');
  const [brand, setBrand] = useState(() => resolveBrandOption(initial?.brand ?? DEFAULT_BRAND));
  const brandOptions = useMemo(() => {
    const options = [...SOUTH_AFRICAN_RETAILERS] as string[];
    if (brand && !options.some((name) => name.toLowerCase() === brand.toLowerCase())) {
      options.unshift(brand);
    }
    return options;
  }, [brand]);
  const [sizeLabel, setSizeLabel] = useState(initial?.sizeLabel ?? '');
  const [selectedColours, setSelectedColours] = useState<ColourSwatch[]>(() => parseInitialColours(initial));
  const [colourScanOpen, setColourScanOpen] = useState(false);
  const [seasons, setSeasons] = useState<WardrobeSeason[]>(initial?.seasons ?? ['all-season']);
  const [occasions, setOccasions] = useState<WardrobeOccasion[]>(initial?.occasions ?? ['work', 'casual']);
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || '');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fabric, setFabric] = useState(initial?.fabric ?? '100% Cotton');
  const [careNote, setCareNote] = useState(initial?.careNote ?? 'Gentle wash, cool iron');
  const [pairingNotes, setPairingNotes] = useState(initial?.pairingNotes ?? '');
  const [isCapsuleStaple, setIsCapsuleStaple] = useState(initial?.isCapsuleStaple ?? true);

  if (!isOpen) return null;

  const primaryColour = selectedColours[0] ?? { name: 'Ivory Cream', hex: '#F5F2EB' };
  const colourLabel = selectedColours.map((swatch) => swatch.name).join(', ');

  const handleToggleColour = (swatch: ColourSwatch) => {
    setSelectedColours((prev) => {
      const exists = prev.some((item) => item.name === swatch.name);
      if (exists) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item.name !== swatch.name);
      }
      if (prev.length >= 6) return prev;
      return [...prev, swatch];
    });
  };

  const handleScannedColour = (hex: string) => {
    const normalised = hex.toUpperCase();
    const label = `Scanned ${normalised}`;
    setSelectedColours((prev) => {
      if (prev.some((item) => item.hex.toUpperCase() === normalised)) return prev;
      if (prev.length >= 6) return prev;
      return [...prev, { name: label, hex: normalised }];
    });
    setColourScanOpen(false);
  };

  const handleToggleSeason = (season: WardrobeSeason) => {
    if (seasons.includes(season)) {
      if (seasons.length > 1) {
        setSeasons(seasons.filter((s) => s !== season));
      }
    } else {
      setSeasons([...seasons, season]);
    }
  };

  const handleToggleOccasion = (occ: WardrobeOccasion) => {
    if (occasions.includes(occ)) {
      if (occasions.length > 1) {
        setOccasions(occasions.filter((o) => o !== occ));
      }
    } else {
      setOccasions([...occasions, occ]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setFormError('Enter a garment name before saving.');
      return;
    }
    if (!imageUrl.trim()) {
      setFormError('Upload a photo of the piece before saving.');
      return;
    }
    setSaving(true);
    setFormError(null);
    void Promise.resolve(onSave({
      id: initial?.id,
      name: name.trim(),
      category,
      subcategory: subcategory.trim() || 'Garment',
      brand: brand.trim() || 'Wardrobe Classic',
      sizeLabel: sizeLabel.trim() || undefined,
      color: colourLabel || primaryColour.name,
      colorHex: primaryColour.hex,
      seasons,
      occasions,
      imageUrl,
      fabric,
      careNote,
      pairingNotes,
      isFavorite: initial?.isFavorite ?? false,
      isCapsuleStaple,
    }, photoFile)).then(() => {
      onClose();
    }).catch((error: unknown) => {
      const status = typeof error === 'object' && error && 'status' in error ? Number((error as { status: number }).status) : 0;
      const message = error instanceof Error && error.message.trim() ? error.message : 'Unable to save. Please retry.';
      setFormError(status === 401 ? 'Session expired. Sign in again, then retry.' : message);
    }).finally(() => {
      setSaving(false);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl max-h-[92dvh] sm:max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-[#242326]/10 pb-[env(safe-area-inset-bottom,0px)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#242326]/8 bg-[#F6F2EC]/60">
          <div className="min-w-0">
            <span className="text-[10px] font-mono tracking-wider text-[#9C6A61] uppercase font-semibold">
              Wardrobe Digitisation
            </span>
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#242326] leading-tight">
              Add Piece to Your Digital Wardrobe
            </h3>
          </div>
          <button
            onClick={onClose}
            className="min-h-11 min-w-11 rounded-full hover:bg-black/5 text-[#5C585E] hover:text-[#242326] transition-colors cursor-pointer flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {/* Garment Image Preview & URL */}
          <div className="flex items-center gap-4 p-3 bg-[#F6F2EC]/50 rounded-2xl border border-[#242326]/6">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Preview"
                className="w-16 h-20 rounded-xl object-cover bg-white shadow-2xs border border-[#242326]/8 shrink-0"
              />
            ) : (
              <div className="w-16 h-20 rounded-xl bg-white border border-[#242326]/8 shrink-0" aria-hidden="true" />
            )}
            <div className="flex-1 min-w-0">
              <label className="text-[10px] font-mono uppercase text-[#5C585E] block mb-1">
                Your photo of this piece
              </label>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#242326] bg-white border border-[#242326]/15 hover:border-[#9C6A61] cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-[#9C6A61]" />
                <span>{imageUrl ? 'Replace photo' : 'Upload photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label="Upload a photo of this piece"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (!file) return;
                    setFormError(null);
                    if (uploadPhoto) {
                      setPhotoFile(file);
                      setImageUrl(URL.createObjectURL(file));
                      return;
                    }
                    setPhotoFile(null);
                    void fileToCompactDataUrl(file)
                      .then((dataUrl) => setImageUrl(dataUrl))
                      .catch((error: unknown) => {
                        setFormError(error instanceof Error ? error.message : 'Unable to read this photo.');
                      });
                  }}
                />
              </label>
              {!imageUrl && (
                <p className="text-[11px] text-[#5C585E] mt-1.5">
                  Add a clear photo of the garment you own. It stays private to you.
                </p>
              )}
            </div>
          </div>
          {/* Item Name */}
          <div>
            <label className="text-xs font-semibold text-[#242326] block mb-1">
              Garment Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Silk Satin Camisole, Belted Trench Coat"
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#242326]/15 rounded-xl focus:outline-none focus:border-[#9C6A61]"
            />
          </div>

          {/* Category & Subcategory */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#242326] block mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WardrobeCategory)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#242326]/15 rounded-xl capitalize focus:outline-none focus:border-[#9C6A61]"
              >
                <option value="tops">Tops & Blouses</option>
                <option value="bottoms">Bottoms & Trousers</option>
                <option value="dresses">Dresses & Jumpsuits</option>
                <option value="outerwear">Outerwear & Blazers</option>
                <option value="shoes">Shoes</option>
                <option value="bags">Bags</option>
                <option value="accessories">Accessories & Jewellery</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#242326] block mb-1">
                Subcategory / Silhouette
              </label>
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="e.g. Wide-Leg Trousers, Blazer"
                className="w-full px-3 py-2 text-xs bg-white border border-[#242326]/15 rounded-xl focus:outline-none focus:border-[#9C6A61]"
              />
            </div>
          </div>

          {/* Brand & Fabric */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#242326] block mb-1">
                Brand / Retailer
              </label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#242326]/15 rounded-xl focus:outline-none focus:border-[#9C6A61] cursor-pointer"
              >
                {brandOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#242326] block mb-1">
                Size
              </label>
              <input
                type="text"
                value={sizeLabel}
                onChange={(e) => setSizeLabel(e.target.value)}
                placeholder="e.g. M, 32, UK 6"
                className="w-full px-3 py-2 text-xs bg-white border border-[#242326]/15 rounded-xl focus:outline-none focus:border-[#9C6A61]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#242326] block mb-1">
                Fabric Composition
              </label>
              <input
                type="text"
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                placeholder="e.g. 100% Silk, French Linen"
                className="w-full px-3 py-2 text-xs bg-white border border-[#242326]/15 rounded-xl focus:outline-none focus:border-[#9C6A61]"
              />
            </div>
          </div>

          {/* Color Swatches — multi-select for prints, colour-blocked, and tonal pieces */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-[#242326]">
                Colour Palette
              </label>
              <span className="text-[10px] text-[#5C585E]">
                Select up to 6 · first is primary
              </span>
            </div>
            <p className="text-[11px] text-[#5C585E] mb-2 leading-relaxed">
              Selected: <span className="font-medium text-[#242326]">{colourLabel}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCH_PRESETS.map((swatch) => {
                const isSelected = selectedColours.some((item) => item.name === swatch.name);
                const isPrimary = selectedColours[0]?.name === swatch.name;
                return (
                  <button
                    type="button"
                    key={swatch.name}
                    onClick={() => handleToggleColour({ name: swatch.name, hex: swatch.hex })}
                    className={`relative w-8 h-8 rounded-full border-2 transition-all cursor-pointer shadow-xs ${
                      isSelected
                        ? 'ring-2 ring-[#9C6A61] scale-110 border-white'
                        : swatch.border
                          ? 'border-[#242326]/25'
                          : 'border-black/10'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                    title={`${swatch.name}${isPrimary ? ' (primary)' : ''}`}
                    aria-pressed={isSelected}
                    aria-label={swatch.name}
                  >
                    {isSelected && (
                      <Check
                        className={`absolute inset-0 m-auto w-3.5 h-3.5 ${
                          needsLightCheck(swatch.hex) ? 'text-[#242326]' : 'text-white'
                        }`}
                        strokeWidth={3}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setColourScanOpen(true)}
                disabled={selectedColours.length >= 6}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#242326] text-white hover:bg-[#3a383c] disabled:opacity-50 disabled:cursor-not-allowed border border-[#242326] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Scan colour with camera
              </button>
              <span className="text-[11px] text-[#5C585E]">
                Point the camera at the garment fabric
              </span>
            </div>
          </div>

          {/* Seasons */}
          <div>
            <label className="text-xs font-semibold text-[#242326] block mb-1.5">
              Suitable Seasons
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(['all-season', 'summer', 'autumn', 'winter', 'spring'] as WardrobeSeason[]).map((s) => {
                const isSelected = seasons.includes(s);
                return (
                  <button
                    type="button"
                    key={s}
                    onClick={() => handleToggleSeason(s)}
                    className={`px-3 py-1 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#242326] text-white font-medium'
                        : 'bg-[#F6F2EC] text-[#5C585E] hover:text-[#242326]'
                    }`}
                  >
                    {s.replace('-', ' ')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Occasions */}
          <div>
            <label className="text-xs font-semibold text-[#242326] block mb-1.5">
              Appropriate Occasions
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(['work', 'evening', 'casual', 'cocktail', 'formal', 'weekend', 'vacation'] as WardrobeOccasion[]).map((occ) => {
                const isSelected = occasions.includes(occ);
                return (
                  <button
                    type="button"
                    key={occ}
                    onClick={() => handleToggleOccasion(occ)}
                    className={`px-3 py-1 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#9C6A61] text-white font-medium'
                        : 'bg-[#F6F2EC] text-[#5C585E] hover:text-[#242326]'
                    }`}
                  >
                    {occ}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Capsule Staple Toggle */}
          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isCapsule"
              checked={isCapsuleStaple}
              onChange={(e) => setIsCapsuleStaple(e.target.checked)}
              className="w-4 h-4 text-[#9C6A61] rounded-sm focus:ring-[#9C6A61]"
            />
            <label htmlFor="isCapsule" className="text-xs font-medium text-[#242326] cursor-pointer">
              Mark as a Capsule Wardrobe Essential Foundation Piece
            </label>
          </div>

          {/* Submit */}
          <div className="pt-3 space-y-2">
            {formError && <p className="text-xs text-[#9C6A61]">{formError}</p>}
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-[#9C6A61] hover:bg-[#8A5B53] disabled:opacity-60 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-sm cursor-pointer"
            >
              {saving ? 'Saving your item.' : initial ? 'Save changes' : 'Save Piece to Wardrobe'}
            </button>
          </div>
        </form>
      </div>

      <ColourCameraScan
        isOpen={colourScanOpen}
        onClose={() => setColourScanOpen(false)}
        onCapture={handleScannedColour}
      />
    </div>
  );
};

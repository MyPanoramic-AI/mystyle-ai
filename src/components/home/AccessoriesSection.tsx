/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Camera, Gem, ShoppingBag } from 'lucide-react';
import type { PreloadedGarment, Product, ProductCategory } from '../../types/shop';
import { ensureLiveCatalogueSearch } from '../../services/liveCatalogueCache';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { Button } from '../common/Button';
import { ProductDetailModal } from '../shop/ProductDetailModal';

const ACCESSORY_CATEGORIES: ProductCategory[] = ['Shoes', 'Bags', 'Jewellery & Accessories'];

type AccessoryFilter = 'All' | ProductCategory;

interface AccessoriesSectionProps {
  onTryItem: (garment: PreloadedGarment) => void;
  onBrowseShop: (category: ProductCategory) => void;
}

function formatZar(value: number): string {
  return `R${value.toLocaleString('en-ZA')}`;
}

export const AccessoriesSection: React.FC<AccessoriesSectionProps> = ({
  onTryItem,
  onBrowseShop,
}) => {
  const [filter, setFilter] = useState<AccessoryFilter>('All');
  const [selected, setSelected] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [liveAccessories, setLiveAccessories] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;
    void ensureLiveCatalogueSearch({ q: "women's shoes bags jewellery accessories", category: null }).then((products) => {
      if (cancelled) return;
      const filtered = products.filter((product) => ACCESSORY_CATEGORIES.includes(product.category));
      setLiveAccessories(filtered);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const accessories = liveAccessories;

  const visible = useMemo(() => {
    const list = filter === 'All' ? accessories : accessories.filter((item) => item.category === filter);
    return list.slice(0, 8);
  }, [accessories, filter]);

  const filters: AccessoryFilter[] = ['All', 'Shoes', 'Bags', 'Jewellery & Accessories'];

  return (
    <section className="mb-10 sm:mb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold tracking-wider uppercase text-[#866a40]">
              Finish the look
            </span>
            <span className="text-[10px] font-semibold text-[#6b433e] bg-[#E5CDBE]/30 px-2 py-0.5 rounded-md">
              Try on · Compare · Buy
            </span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#242326]">
            Accessories to try and shop
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#5C585E] max-w-2xl leading-relaxed">
            Shoes, bags, jewellery, and finishing pieces from live South African storefront search when available.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onBrowseShop('Jewellery & Accessories')}
          icon={<ArrowRight className="w-3.5 h-3.5" />}
          className="shrink-0 self-start sm:self-auto"
        >
          Browse all accessories
        </Button>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4 pb-1">
        {filters.map((item) => {
          const active = filter === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[#242326] text-white border-[#242326]'
                  : 'bg-white text-[#5C585E] border-[#242326]/12 hover:border-[#9C6A61]/50'
              }`}
            >
              {item === 'All' ? 'All finishing' : item}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-[#242326]/10 bg-white p-5 text-sm text-[#5C585E]">
          No live accessory listings yet. Browse the shop to pull shoes, bags, and jewellery from South African storefronts.
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={() => onBrowseShop('Jewellery & Accessories')}>
              Open live shop
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {visible.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => setSelected(product)}
              className="text-left group rounded-2xl overflow-hidden border border-[#242326]/10 bg-white hover:border-[#9C6A61]/40 transition-colors"
            >
              <div className="aspect-[3/4] bg-[#FAF7F2] overflow-hidden">
                <ImageWithFallback
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-3 space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-[#91635a] font-semibold">
                  {product.retailer}
                </p>
                <p className="text-xs sm:text-sm font-medium text-[#242326] line-clamp-2">{product.name}</p>
                <p className="text-xs text-[#5C585E]">{formatZar(product.demoPriceZar)}</p>
                <div className="flex items-center gap-2 pt-1 text-[10px] text-[#866a40]">
                  <Camera className="w-3 h-3" />
                  <span>Try on</span>
                  <ShoppingBag className="w-3 h-3 ml-1" />
                  <span>Shop</span>
                  <Gem className="w-3 h-3 ml-1" />
                  <span>{product.category === 'Shoes' ? 'Shoes' : 'Finish'}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {toast && (
        <p className="mt-3 text-xs text-[#5C585E]">{toast}</p>
      )}

      <ProductDetailModal
        product={selected}
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        onTryItem={(garment) => {
          onTryItem(garment);
          setSelected(null);
          setToast(`Sent “${garment.productName}” to try-on.`);
        }}
        onToast={setToast}
      />
    </section>
  );
};

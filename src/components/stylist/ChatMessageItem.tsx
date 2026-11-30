/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChatMessage, StylistQuickAction, TemporaryPhotos, UserProfile } from '../../types';
import type { StylistOutfitRecommendation } from '../../types/stylist';
import { OutfitRecommendationCard } from './OutfitRecommendationCard';
import { BeautyTipCard } from './BeautyTipCard';
import { Maximize2, Sparkles, Paperclip, X } from 'lucide-react';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { ShareToFriendButton } from '../common/ShareToFriendButton';
import { imageSharePayload } from '../../services/shareToFriend';

interface ChatMessageItemProps {
  message: ChatMessage;
  profile: UserProfile;
  photos: TemporaryPhotos;
  onNavigateToShop: () => void;
  onShopNow?: (outfit: StylistOutfitRecommendation) => void;
  onGenerateLook?: (outfit: StylistOutfitRecommendation) => void | Promise<void>;
  generateLookBusy?: boolean;
  onSelectPrompt: (prompt: string) => void;
  onSelectAction?: (action: StylistQuickAction) => void;
}

export const ChatMessageItem: React.FC<ChatMessageItemProps> = ({
  message,
  profile,
  photos,
  onNavigateToShop,
  onShopNow,
  onGenerateLook,
  generateLookBusy,
  onSelectPrompt,
  onSelectAction,
}) => {
  const isStylist = message.sender === 'stylist';
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [lookExpanded, setLookExpanded] = useState(false);
  const showShareToast = (msg: string) => {
    setShareToast(msg);
    window.setTimeout(() => setShareToast(null), 2500);
  };

  useEffect(() => {
    if (!lookExpanded) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLookExpanded(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [lookExpanded]);

  // Format simple markdown bolding and linebreaks
  const renderFormattedText = (rawText: string) => {
    const paragraphs = rawText.split('\n\n');
    return paragraphs.map((para, pIdx) => {
      const lines = para.split('\n');
      return (
        <p key={pIdx} className="mb-2 last:mb-0 leading-relaxed">
          {lines.map((line, lIdx) => {
            // Check for bullets
            const isBullet = line.trim().startsWith('•') || line.trim().startsWith('-');
            const cleanLine = isBullet ? line.trim().replace(/^[•-]\s*/, '') : line;

            // Simple parser for **bold**
            const parts = cleanLine.split(/(\*\*.*?\*\*)/g);

            return (
              <span key={lIdx} className={isBullet ? 'flex items-start gap-1.5 my-1' : 'block'}>
                {isBullet && <span className="text-[#9C6A61] font-bold mt-0.5">•</span>}
                <span>
                  {parts.map((part, partIdx) => {
                    if (part.startsWith('**') && part.endsWith('**')) {
                      return (
                        <strong key={partIdx} className="font-semibold text-[#242326]">
                          {part.slice(2, -2)}
                        </strong>
                      );
                    }
                    return part;
                  })}
                </span>
              </span>
            );
          })}
        </p>
      );
    });
  };

  return (
    <div className={`flex gap-3 sm:gap-3.5 ${isStylist ? 'items-start' : 'items-start flex-row-reverse'}`}>
      {/* Avatar */}
      {isStylist ? (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#9C6A61] text-white flex items-center justify-center shrink-0 shadow-xs border border-white">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
      ) : (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#242326] text-[#E5CDBE] flex items-center justify-center shrink-0 overflow-hidden border border-[#242326]/10">
          {photos.profilePhotoUrl ? (
            <img
              src={photos.profilePhotoUrl}
              alt="You"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-xs font-semibold">
              {(profile.personal.firstName || 'U').charAt(0).toUpperCase()}
            </span>
          )}
        </div>
      )}

      {/* Message Content Container */}
      <div className={`max-w-[min(100%,22rem)] sm:max-w-[min(100%,36rem)] w-full space-y-2 ${isStylist ? 'text-left' : 'text-right'}`}>
        {/* Name and time */}
        <div className={`flex items-center gap-2 text-[11px] text-[#5C585E] ${isStylist ? 'justify-start' : 'justify-end'}`}>
          <span className="font-semibold text-[#242326]">
            {isStylist
              ? `${(profile.stylistPersona?.name || 'Aria').trim() || 'Aria'} · Personal Stylist`
              : profile.personal.firstName || 'You'}
          </span>
          <span>·</span>
          <span>{message.timestamp}</span>
        </div>

        {/* User image attachment(s) — single upload or assembled look gallery */}
        {(message.userAttachments?.length || message.userAttachmentUrl) && (
          <div className={`inline-block rounded-2xl overflow-hidden border border-[#242326]/10 shadow-xs text-left bg-white p-2 ${
            (message.userAttachments?.length ?? 0) > 1 ? 'max-w-sm' : 'max-w-xs'
          }`}>
            {message.userAttachments && message.userAttachments.length > 0 ? (
              <div className={`grid gap-1.5 ${message.userAttachments.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {message.userAttachments.map((item) => (
                  <div key={`${item.url}-${item.name}`} className="rounded-xl overflow-hidden bg-[#242326]/5">
                    <div className="aspect-square relative">
                      <img
                        src={item.url}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1.5 right-1.5">
                        <ShareToFriendButton
                          variant="icon"
                          className="w-8 h-8 bg-white/95 shadow-xs"
                          label={`Share ${item.name} to a friend`}
                          payload={imageSharePayload({
                            title: item.name,
                            caption: `A piece from my IStyleU chat: ${item.name}`,
                            imageUrl: item.url,
                          })}
                          onToast={showShareToast}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 px-1.5 py-1 text-[10px] text-[#5C585E]">
                      <Paperclip className="w-2.5 h-2.5 text-[#9C6A61] shrink-0" />
                      <span className="truncate">{item.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="w-48 h-48 rounded-xl overflow-hidden bg-[#242326]/5 relative">
                  <img
                    src={message.userAttachmentUrl}
                    alt={message.userAttachmentName || 'Attached clothing item'}
                    className="w-full h-full object-cover"
                  />
                  {message.userAttachmentUrl && (
                    <div className="absolute top-1.5 right-1.5">
                      <ShareToFriendButton
                        variant="icon"
                        className="w-8 h-8 bg-white/95 shadow-xs"
                        label="Share image to a friend"
                        payload={imageSharePayload({
                          title: message.userAttachmentName || 'Chat image',
                          caption: message.userAttachmentName
                            ? `A piece from my IStyleU chat: ${message.userAttachmentName}`
                            : 'An image from my IStyleU stylist chat.',
                          imageUrl: message.userAttachmentUrl,
                        })}
                        onToast={showShareToast}
                      />
                    </div>
                  )}
                </div>
                {message.userAttachmentName && (
                  <div className="flex items-center gap-1.5 pt-1.5 px-1 text-[11px] text-[#5C585E]">
                    <Paperclip className="w-3 h-3 text-[#9C6A61]" />
                    <span className="truncate">{message.userAttachmentName}</span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Bubble text */}
        <div
          className={`rounded-2xl px-4 py-3 sm:px-4.5 sm:py-3.5 text-xs sm:text-[13px] shadow-xs text-left ${
            isStylist
              ? 'bg-white text-[#242326] border border-[#242326]/10'
              : 'bg-[#242326] text-white ml-auto'
          }`}
        >
          {renderFormattedText(message.text)}
        </div>

        {/* Generated look visualization (hair, accessories, styled finish) */}
        {isStylist && message.lookImageUrl && (
          <div className="rounded-2xl overflow-hidden border border-[#242326]/10 shadow-xs bg-white max-w-xs sm:max-w-sm">
            <button
              type="button"
              onClick={() => setLookExpanded(true)}
              className="aspect-[4/5] max-h-[14rem] sm:max-h-[16rem] w-full bg-[#FAF7F2] relative flex items-center justify-center cursor-zoom-in group text-left"
              aria-label="View full look picture"
              title="Click to view full picture"
            >
              <ImageWithFallback
                src={message.lookImageUrl}
                alt="Generated look"
                className="w-full h-full"
                imageClassName="object-contain object-center"
                fallbackTitle="Generated look"
              />
              <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#242326]/75 px-2 py-1 text-[10px] font-semibold text-white opacity-90 group-hover:opacity-100">
                <Maximize2 className="w-3 h-3" />
                Full picture
              </span>
              <div
                className="absolute top-2 right-2"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <ShareToFriendButton
                  variant="icon"
                  className="w-8 h-8 bg-white/95 shadow-xs"
                  label="Share look to a friend"
                  payload={imageSharePayload({
                    title: 'Look visualization',
                    caption: message.text?.slice(0, 160) || 'A look from my IStyleU stylist.',
                    imageUrl: message.lookImageUrl,
                  })}
                  onToast={showShareToast}
                />
              </div>
            </button>
            <div className="px-3 py-2 text-[11px] text-[#5C585E] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3 h-3 text-[#9C6A61] shrink-0" />
                <span className="truncate">Look visualization · tap to enlarge</span>
              </span>
              <ShareToFriendButton
                variant="chip"
                label="Share look to a friend"
                payload={imageSharePayload({
                  title: 'Look visualization',
                  caption: message.text?.slice(0, 160) || 'A look from my IStyleU stylist.',
                  imageUrl: message.lookImageUrl,
                })}
                onToast={showShareToast}
              />
            </div>
          </div>
        )}

        {lookExpanded && message.lookImageUrl && typeof document !== 'undefined'
          ? createPortal(
              <div
                className="fixed inset-0 z-[120] bg-[#242326]/92 backdrop-blur-sm flex flex-col"
                role="dialog"
                aria-modal="true"
                aria-label="Full look picture"
              >
                <div className="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
                  <p className="text-sm font-semibold text-white truncate">Look visualization</p>
                  <button
                    type="button"
                    onClick={() => setLookExpanded(false)}
                    className="inline-flex items-center gap-1.5 shrink-0 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                    aria-label="Close full picture"
                  >
                    <X className="w-3.5 h-3.5" />
                    Close
                  </button>
                </div>
                <button
                  type="button"
                  className="flex-1 min-h-0 flex items-center justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))] cursor-zoom-out"
                  onClick={() => setLookExpanded(false)}
                  aria-label="Close full picture"
                >
                  <img
                    src={message.lookImageUrl}
                    alt="Full look visualization"
                    className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
                    onClick={(event) => event.stopPropagation()}
                  />
                </button>
              </div>,
              document.body,
            )
          : null}

        {/* Outfit option cards with garment previews — keep even when a look image is present */}
        {(message.outfitCards?.length ? message.outfitCards : message.outfitCard ? [message.outfitCard] : []).map((outfit) => (
          <OutfitRecommendationCard
            key={outfit.id}
            outfit={outfit}
            profile={profile}
            photos={photos}
            onNavigateToShop={onNavigateToShop}
            onShopNow={onShopNow}
            onGenerateLook={onGenerateLook}
            generateLookBusy={generateLookBusy}
            onSelectPrompt={onSelectPrompt}
          />
        ))}

        {/* Embedded Beauty Tip Card */}
        {message.beautyTip && <BeautyTipCard tip={message.beautyTip} />}

        {/* Quick action buttons attached to this message */}
        {message.quickActions && message.quickActions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {message.quickActions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => (onSelectAction ? onSelectAction(action) : onSelectPrompt(action.prompt))}
                className="inline-flex items-center gap-1 text-left text-[11px] sm:text-xs font-medium px-3 py-2 min-h-11 max-w-full rounded-2xl bg-white hover:bg-[#FAF7F2] text-[#242326] border border-[#242326]/15 hover:border-[#9C6A61] transition-all cursor-pointer shadow-2xs"
              >
                <span className="leading-snug">{action.label}</span>
              </button>
            ))}
          </div>
        )}

        {shareToast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#242326] text-white text-xs font-medium shadow-lg">
            {shareToast}
          </div>
        )}
      </div>
    </div>
  );
};

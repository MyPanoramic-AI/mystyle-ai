/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { lockBodyScroll, unlockBodyScroll } from '../../utils/bodyScrollLock';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (!isOpen) return undefined;
    lockBodyScroll();
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unlockBodyScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  // Portal outside overflow-hidden app shells so dialogs stay visible and clickable.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#242326]/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop tap to close */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Modal Surface */}
      <div className="relative w-full sm:max-w-lg bg-[#F6F2EC] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#242326]/10 max-h-[92dvh] sm:max-h-[90vh] overflow-hidden flex flex-col z-10 animate-slideUp pb-[env(safe-area-inset-bottom,0px)]">
        {/* Mobile Grab Handle */}
        <div className="sm:hidden w-12 h-1 bg-[#242326]/20 rounded-full mx-auto my-2.5" />

        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-3 pb-3 border-b border-[#242326]/8">
          <div className="min-w-0">
            {title && (
              <h3 className="text-base sm:text-lg font-serif font-medium text-[#242326] tracking-tight truncate">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-[#5C585E] mt-0.5 line-clamp-2">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-11 h-11 rounded-full flex items-center justify-center text-[#242326]/70 hover:text-[#242326] hover:bg-[#E5CDBE]/30 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto no-scrollbar overscroll-contain">{children}</div>
      </div>
    </div>,
    document.body,
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Send, Image, Mic, MicOff, X, Sparkles, Paperclip, Phone, ChevronUp } from 'lucide-react';
import { STARTER_SUGGESTIONS } from '../../data/stylistKnowledge';
import { useSpeechDictation } from '../../hooks/useSpeechDictation';
import type { StylistQuickAction } from '../../types';

interface StylistInputBarProps {
  onSendMessage: (text: string, attachment?: { name: string; url: string; file?: File }) => void;
  isGenerating: boolean;
  onSelectPrompt: (prompt: string) => void;
  onSelectAction?: (action: StylistQuickAction) => void;
  inputPrefill?: string;
  stylistName?: string;
  contextualActions?: StylistQuickAction[];
  contextualLabel?: string;
  /** When true, nest inside a parent composer dock (no duplicate border/background). */
  embedded?: boolean;
  /** Live voice entry — rendered as a compact control in the input row. */
  onTalk?: () => void;
  talkDisabled?: boolean;
  talkBusy?: boolean;
  talkTitle?: string;
}

export const StylistInputBar: React.FC<StylistInputBarProps> = ({
  onSendMessage,
  isGenerating,
  onSelectPrompt,
  onSelectAction,
  inputPrefill = '',
  stylistName = 'Aria',
  contextualActions,
  contextualLabel,
  embedded = false,
  onTalk,
  talkDisabled = false,
  talkBusy = false,
  talkTitle,
}) => {
  const [inputText, setInputText] = useState(inputPrefill);
  const [attachment, setAttachment] = useState<{ name: string; url: string; file?: File } | null>(null);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    isListening,
    isSupported,
    error: voiceError,
    clearError: clearVoiceError,
    stop: stopListening,
    toggle: toggleListening,
  } = useSpeechDictation({
    onTranscript: setInputText,
  });

  // Sync incoming inputPrefill
  React.useEffect(() => {
    if (inputPrefill) {
      setInputText(inputPrefill);
    }
  }, [inputPrefill]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && !attachment) || isGenerating) return;

    stopListening();
    onSendMessage(inputText.trim(), attachment || undefined);
    setInputText('');
    setAttachment(null);
    setShowAttachmentMenu(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setAttachment({
        name: file.name,
        url,
        file,
      });
      setShowAttachmentMenu(false);
    }
    e.target.value = '';
  };

  const handleToggleVoice = () => {
    clearVoiceError();
    if (!isSupported) {
      return;
    }
    toggleListening(inputText);
  };

  const suggestionLabel = contextualActions?.length ? (contextualLabel || 'Complete look') : 'Try asking';
  const suggestions = contextualActions?.length ? contextualActions : STARTER_SUGGESTIONS;

  return (
    <div
      className={`shrink-0 z-30 ${
        embedded
          ? 'px-3 sm:px-4 pt-2 pb-2 sm:pb-3'
          : 'bg-[#F6F2EC]/95 backdrop-blur-md border-t border-[#242326]/8 p-2.5 sm:p-3 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] lg:pb-3'
      }`}
    >
      <div className="max-w-3xl mx-auto space-y-1.5">
        {/* Collapsible prompt chips — collapsed by default to free chat height */}
        {(showSuggestions || Boolean(contextualActions?.length)) && (
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowSuggestions((open) => !open)}
              className="inline-flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-medium tracking-wide text-[#866a40] hover:bg-[#242326]/5 cursor-pointer"
              aria-expanded={showSuggestions}
            >
              {suggestionLabel}
              <ChevronUp className={`w-3 h-3 transition-transform ${showSuggestions ? '' : 'rotate-180'}`} />
            </button>
            {showSuggestions ? (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none min-w-0">
                {suggestions.map((sug) => (
                  <button
                    key={sug.id}
                    type="button"
                    onClick={() => {
                      if ('followUpId' in sug && sug.followUpId && onSelectAction) {
                        onSelectAction(sug as StylistQuickAction);
                        return;
                      }
                      onSelectPrompt(sug.prompt);
                    }}
                    disabled={isGenerating}
                    className="shrink-0 px-2.5 py-1 rounded-full bg-white hover:bg-[#FAF7F2] text-[#242326] text-[11px] font-medium border border-[#242326]/10 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {sug.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
        {!showSuggestions && !contextualActions?.length && (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => setShowSuggestions(true)}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium text-[#866a40]/80 hover:text-[#794E46] hover:bg-[#242326]/5 cursor-pointer"
              aria-expanded={false}
            >
              Suggestions
              <ChevronUp className="w-3 h-3 rotate-180" />
            </button>
          </div>
        )}

        {/* Attachment Thumbnail Preview */}
        {attachment && (
          <div className="flex items-center gap-2 p-1.5 bg-[#FAF7F2] rounded-xl border border-[#9C6A61]/30 max-w-sm animate-in fade-in duration-150">
            <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-black/10 bg-white">
              <img
                src={attachment.url}
                alt={attachment.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0 text-xs">
              <span className="text-[10px] uppercase font-bold text-[#9C6A61] block">
                Attached Garment
              </span>
              <p className="font-medium text-[#242326] truncate">{attachment.name}</p>
            </div>
            <button
              onClick={() => setAttachment(null)}
              className="w-6 h-6 rounded-full hover:bg-black/5 text-[#5C585E] flex items-center justify-center cursor-pointer"
              aria-label="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Listening / voice status */}
        {isListening && (
          <div className="flex items-center gap-2 text-[11px] text-[#9C6A61] font-medium bg-[#FAF7F2] px-2.5 py-1 rounded-lg border border-[#9C6A61]/20">
            <span className="w-2 h-2 rounded-full bg-[#9C6A61] animate-pulse" />
            <span>Listening — tap mic to stop.</span>
          </div>
        )}
        {!isListening && voiceError && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#794E46] bg-[#FAF7F2] px-2.5 py-1 rounded-lg border border-[#9C6A61]/25" role="status">
            <span>{voiceError}</span>
            <button type="button" onClick={clearVoiceError} className="text-[11px] font-semibold cursor-pointer shrink-0">
              Dismiss
            </button>
          </div>
        )}

        {/* Input Form — single rounded composer like ChatGPT */}
        <form
          onSubmit={handleSubmit}
          className="relative flex items-end gap-1 rounded-2xl border border-[#242326]/12 bg-white shadow-[0_2px_12px_rgba(36,35,38,0.06)] px-1.5 py-1.5 focus-within:border-[#9C6A61]/50 focus-within:ring-1 focus-within:ring-[#9C6A61]/25"
        >
          {onTalk ? (
            <button
              type="button"
              disabled={talkDisabled || talkBusy}
              aria-busy={talkBusy}
              title={talkTitle || `Talk to ${stylistName}`}
              onClick={onTalk}
              className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-xl text-[#5C585E] hover:bg-[#F6F2EC] hover:text-[#794E46] transition-colors disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Phone className="w-4 h-4" />
            </button>
          ) : null}

          {/* Attachment button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
              className="w-8 h-8 rounded-xl text-[#5C585E] hover:bg-[#F6F2EC] hover:text-[#242326] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Attach photo or garment"
              aria-label="Attach photo"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {/* Attachment popover menu */}
            {showAttachmentMenu && (
              <div className="absolute bottom-12 left-0 w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-[#242326]/10 p-3 z-40 space-y-2 animate-in fade-in zoom-in-95 duration-150">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9C6A61]">
                  Style from Photo
                </div>

                {/* Real File Upload */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full text-left p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F6F2EC] text-xs font-medium text-[#242326] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Image className="w-4 h-4 text-[#9C6A61]" />
                  <span>Upload your own clothing photo</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>
            )}
          </div>

          {/* Voice input button — live browser speech-to-text */}
          <button
            type="button"
            onClick={handleToggleVoice}
            disabled={!isSupported || isGenerating}
            className={`w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
              isListening
                ? 'bg-[#9C6A61] text-white'
                : 'text-[#5C585E] hover:bg-[#F6F2EC] hover:text-[#242326]'
            }`}
            title={isSupported ? (isListening ? 'Stop listening' : 'Dictate with microphone') : 'Voice dictation not supported in this browser'}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            aria-pressed={isListening}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          {/* Textarea */}
          <div className="flex-1 min-w-0 relative">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${stylistName}…`}
              rows={1}
              className="w-full bg-transparent text-[#242326] placeholder-[#5C585E]/65 px-1.5 py-2 text-base sm:text-sm outline-none resize-none max-h-28 min-h-[40px]"
            />
          </div>

          {/* Send button */}
          <button
            type="submit"
            disabled={(!inputText.trim() && !attachment) || isGenerating}
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-[#9C6A61] hover:bg-[#83554D] disabled:opacity-35 disabled:hover:bg-[#9C6A61] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Send message"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};

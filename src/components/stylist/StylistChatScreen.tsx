/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState, useEffect, useRef } from 'react';
import {
  UserProfile,
  TemporaryPhotos,
  NavigationTab,
  StylistNavigationState,
  StylistLookConsultation,
  ChatMessage,
  StylistFilterLens,
  StylistQuickAction,
} from '../../types';
import {
  getInitialConversation,
  generateStylistResponse,
} from '../../data/stylistKnowledge';
import {
  GARMENT_FOLLOW_UPS,
  garmentFollowUpActions,
  inferGarmentLabel,
  shopSearchForFollowUp,
  type GarmentFollowUpId,
} from '../../data/garmentFollowUps';
import { StylistHeader } from './StylistHeader';
import { ChatMessageItem } from './ChatMessageItem';
import { StylistInputBar } from './StylistInputBar';
import { StylistLiveVoicePanel } from './StylistLiveVoicePanel';
import { ProfileLensModal } from './ProfileLensModal';
import { StylistChatLibrary, type StylistLibraryItem } from './StylistChatLibrary';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { ShieldCheck, Sparkles, X } from 'lucide-react';
import { AccountApiError, accountApi, type StylistServerMessage } from '../../services/accountApi';
import { toChatMessage } from '../../services/stylistView';
import {
  enrichOutfitWithShopMatches,
  hydrateLiveShopMatchesForIntent,
  hydrateLiveShopMatchesForOutfit,
  shopContextFromOutfit,
} from '../../services/stylistShopMatch';
import { fileToBase64 } from '../../services/profilePhotosClient';
import type { PreloadedGarment } from '../../types/shop';
import type { StylistOutfitRecommendation } from '../../types/stylist';
import type { WardrobeItem } from '../../types/wardrobe';
import { getWardrobeItems } from '../../services/wardrobeService';
import { itemFromRecord } from '../../services/wardrobeAccount';

function isPhotoConsentNotice(message: string): boolean {
  return /external photograph AI consent|photograph can leave this account|External AI photograph consent|photo not sent\. external AI|private photograph storage consent/i.test(message);
}
import { resolveStylistPersona } from '../../data/stylistPersona';
import type { ShopPreloadedContext } from '../pages/ShopPlaceholder';
import { useGptLiveVoice, type GptLiveTranscriptTurn } from '../../hooks/useGptLiveVoice';
import { voiceAssistantPromisedLook, voiceWantsLookVisualization } from '../../utils/voiceVisualIntent';
import { spokenTextHasOutfitOptions, voiceOutfitCardsFromText } from '../../utils/voiceOutfitCards';
import type { VoiceLookVisual } from './StylistLiveVoicePanel';

const STYLING_WAIT_LINES = [
  'Still thinking how this would look…',
  'Playing with colours and proportions…',
  'Imagining the finished look on you…',
  'Tweaking hair and accessories…',
  'Holding fabrics up to the light…',
  'Almost ready with your look…',
  'Finding the piece that flatters you most…',
  'Sketching a little magic for you…',
] as const;

function waitLineFor(stylistName: string, index: number, demo: boolean): string {
  if (demo) {
    const demoLines = [
      `${stylistName} is preparing a demonstration reply…`,
      'Putting together a sample suggestion…',
      'Almost ready with a demo look…',
    ];
    return demoLines[index % demoLines.length]!;
  }
  const line = STYLING_WAIT_LINES[index % STYLING_WAIT_LINES.length]!;
  if (index % 4 === 0) return `${stylistName} is styling your look…`;
  return line;
}

export interface StylistConnection {
  aiConsent: boolean;
  onEnableConsent: () => Promise<void>;
  availability: () => Promise<{
    acceptingMessages: boolean;
    liveEnabled: boolean;
    label: string;
    voice?: { voiceEnabled: boolean; label: string };
  }>;
  list: () => Promise<{ conversations: StylistLibraryItem[] }>;
  open: (id: string) => Promise<{ id: string; title?: string; messages: StylistServerMessage[] }>;
  restore: () => Promise<{ id: string; messages: StylistServerMessage[] }>;
  /** Always create an empty conversation for a focused look consult. */
  startFresh: () => Promise<{ id: string; messages: StylistServerMessage[] }>;
  send: (id: string, text: string, idempotencyKey: string, mediaIds?: string[]) => Promise<StylistServerMessage>;
  remove: (id: string) => Promise<void>;
}

interface StylistChatScreenProps {
  profile: UserProfile;
  photos: TemporaryPhotos;
  state: StylistNavigationState;
  onNavigate: (tab: NavigationTab) => void;
  onClearState: () => void;
  onOpenDiscover?: () => void;
  onSendToTryOn?: (garment: PreloadedGarment) => void;
  onShopForGarment?: (context: ShopPreloadedContext) => void;
  onOpenBeautyStudio?: () => void;
  /** Opens Membership → Privacy & Data so the customer can grant photograph consents. */
  onOpenPrivacyConsent?: () => void;
  connection?: StylistConnection;
}

export const StylistChatScreen: React.FC<StylistChatScreenProps> = ({
  profile,
  photos,
  state,
  onNavigate,
  onClearState,
  onOpenDiscover,
  onSendToTryOn,
  onShopForGarment,
  onOpenBeautyStudio,
  onOpenPrivacyConsent,
  connection,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    getInitialConversation(profile, state)
  );
  const [wardrobeItems, setWardrobeItems] = useState<WardrobeItem[]>([]);
  const wardrobeItemsRef = useRef<WardrobeItem[]>([]);
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [waitLineIndex, setWaitLineIndex] = useState(0);
  const [isLensModalOpen, setIsLensModalOpen] = useState<boolean>(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [newChatBusy, setNewChatBusy] = useState(false);
  const [inputPrefill, setInputPrefill] = useState<string>('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [serviceLabel, setServiceLabel] = useState(connection ? 'Checking the stylist' : 'Demonstration replies on this device');
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);
  const [localDemo, setLocalDemo] = useState(false);
  const [serverReady, setServerReady] = useState(!connection);
  const [offerLocalDemo, setOfferLocalDemo] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<StylistLibraryItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [garmentContext, setGarmentContext] = useState<{ name: string; url: string } | null>(null);
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceLookVisual, setVoiceLookVisual] = useState<VoiceLookVisual | null>(null);
  const [voiceLookLoading, setVoiceLookLoading] = useState(false);
  const [voiceLookError, setVoiceLookError] = useState<string | null>(null);
  const [voiceOutfitCards, setVoiceOutfitCards] = useState<StylistOutfitRecommendation[]>([]);
  const [cardLookBusy, setCardLookBusy] = useState(false);
  /** Latest outfit + generated look so Shop the Look can attach them automatically. */
  const [activeShopOutfit, setActiveShopOutfit] = useState<StylistOutfitRecommendation | null>(null);
  const [activeLookImageUrl, setActiveLookImageUrl] = useState<string | null>(null);
  const [lens, setLens] = useState<StylistFilterLens>({
    occasion: state.occasionTitle || 'Everyday Versatile',
    formality: 'Smart-Casual',
    budgetTier: profile.shopping.itemBudget || '300-600',
  });
  const pendingVoiceTranscripts = useRef<GptLiveTranscriptTurn[]>([]);
  const voiceVisualInFlightRef = useRef(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const voiceVisualDoneForPromptRef = useRef<string | null>(null);
  const recentUserVoiceRef = useRef<string[]>([]);
  const conversationIdRef = useRef<string | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  /** Bumps when the user starts a new chat so a late restore cannot overwrite it. */
  const chatSessionEpochRef = useRef(0);
  const voiceAnnounceRef = useRef<(title: string) => void>(() => undefined);

  const stylistName = resolveStylistPersona(profile).name;

  const persistVoiceTurn = useCallback((turn: GptLiveTranscriptTurn) => {
    if (!turn.final || !turn.text.trim()) return;
    pendingVoiceTranscripts.current.push(turn);
    const conversation = conversationIdRef.current;
    if (!conversation || !connection) return;
    const batch = pendingVoiceTranscripts.current.splice(0, pendingVoiceTranscripts.current.length);
    void accountApi.appendStylistVoiceTranscripts(
      conversation,
      batch.map((item) => ({
        role: item.role,
        content: item.text,
        idempotencyKey: item.id,
      })),
    ).catch(() => {
      pendingVoiceTranscripts.current.unshift(...batch);
    });
  }, [connection]);

  const lookPromptFromOutfit = useCallback((outfit: StylistOutfitRecommendation) => {
    const garmentPieces = outfit.pieces.filter((piece) => {
      const label = piece.name.trim().toLowerCase();
      if (!label) return false;
      if (/^(hairstyle|hairdo|hair style|makeup|make-up|nails?)\b/.test(label)) return false;
      if (/\bhairstyle\s*:/.test(label)) return false;
      return true;
    });
    const pieces = garmentPieces
      .map((piece) => `${piece.category}: ${piece.name.trim()}`)
      .filter(Boolean)
      .join('; ');
    const hasPiecePhotos = garmentPieces.some((piece) => Boolean(piece.imageUrl));
    return [
      'NEW COMPLETE OUTFIT visualization — replace any previous look; do not keep old garments.',
      `Show me a full-body look visualization of me wearing ${outfit.title}.`,
      outfit.occasion ? `Occasion: ${outfit.occasion}.` : '',
      outfit.aesthetic ? `Aesthetic: ${outfit.aesthetic}.` : '',
      pieces ? `Outfit pieces: ${pieces}. Must wear exactly these garments.` : '',
      hasPiecePhotos
        ? 'Use the attached product/wardrobe photos as the exact clothes to put on my body.'
        : '',
      outfit.stylistRationale ? `Styling note: ${outfit.stylistRationale}` : '',
      'Keep my face and body from my profile photos. Head-to-toe fashion photograph, not a product shot.',
    ].filter(Boolean).join(' ').slice(0, 900);
  }, []);

  const requestVoiceLookVisual = useCallback(async (
    prompt: string,
    opts?: {
      force?: boolean;
      mode?: 'new' | 'edit';
      outfit?: StylistOutfitRecommendation;
    },
  ) => {
    const cleaned = prompt.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 8) {
      setVoiceLookError('Add a bit more outfit detail before generating a look.');
      return;
    }
    if (localDemo || !connection) {
      const message = 'Sign in and use the live stylist chat to generate a look visualization.';
      setVoiceLookError(message);
      setServiceNotice(message);
      return;
    }
    if (voiceVisualInFlightRef.current) {
      setVoiceLookError('A look is already being created — please wait a moment.');
      return;
    }

    // Avoid regenerating the same ask repeatedly in one call (force bypasses for See this look).
    const dedupeKey = cleaned.slice(0, 160).toLowerCase();
    if (!opts?.force && voiceVisualDoneForPromptRef.current === dedupeKey) {
      setVoiceLookError('That look was already generated. Tap See this look again to refresh it.');
      return;
    }

    voiceVisualInFlightRef.current = true;
    setVoiceLookLoading(true);
    setCardLookBusy(true);
    setVoiceLookError(null);
    setServiceNotice(null);

    // Safety: never leave the button stuck if a request hangs past the client timeout.
    const stuckTimer = window.setTimeout(() => {
      if (!voiceVisualInFlightRef.current) return;
      voiceVisualInFlightRef.current = false;
      setVoiceLookLoading(false);
      setCardLookBusy(false);
      setVoiceLookError('Look generation timed out. Please try See this look again.');
    }, 95_000);

    try {
      let conversation = conversationIdRef.current;
      if (!conversation) {
        const fresh = await connection.startFresh();
        conversation = fresh.id;
        setConversationId(fresh.id);
        conversationIdRef.current = fresh.id;
      }
      const outfitPayload = opts?.outfit
        ? {
            title: opts.outfit.title,
            occasion: opts.outfit.occasion,
            aesthetic: opts.outfit.aesthetic,
            rationale: opts.outfit.stylistRationale,
            pieces: opts.outfit.pieces
              .filter((piece) => piece.name.trim())
              .map((piece) => {
                const name = piece.name.trim();
                const colourMatch = name.match(
                  /\b(black|white|navy|charcoal|cream|beige|red|blue|green|brown|grey|gray|pink|gold|silver|nude|tan|rust|orange|purple|burgundy|olive|camel|ivory|stone|denim)\b/i,
                );
                return {
                  name,
                  category: piece.category,
                  imageUrl: piece.imageUrl || undefined,
                  colour: colourMatch?.[1],
                };
              }),
          }
        : undefined;
      const result = await accountApi.createStylistVoiceVisual(conversation, cleaned, {
        mode: opts?.mode ?? (outfitPayload ? 'new' : undefined),
        outfit: outfitPayload,
      });
      voiceVisualDoneForPromptRef.current = dedupeKey;
      setVoiceLookVisual({
        imageUrl: result.imageUrl,
        title: result.title,
        promptUsed: result.promptUsed,
      });
      setActiveLookImageUrl(result.imageUrl);
      const outfitId = opts?.outfit?.id;
      setMessages((prev) => {
        const withHero = outfitId
          ? prev.map((message) => {
            if (message.outfitCard?.id === outfitId) {
              // Hero only — never copy the look onto piece.imageUrl.
              return { ...message, outfitCard: { ...message.outfitCard, imageUrl: result.imageUrl } };
            }
            if (message.outfitCards?.some((card) => card.id === outfitId)) {
              return {
                ...message,
                outfitCards: message.outfitCards.map((card) => (
                  card.id === outfitId ? { ...card, imageUrl: result.imageUrl } : card
                )),
              };
            }
            return message;
          })
          : prev;
        return [
          ...withHero,
          {
            id: `voice-look-${result.mediaId}`,
            sender: 'stylist' as const,
            text: `Here is a look visualization for what we discussed.`,
            timestamp: new Date().toISOString(),
            lookImageUrl: result.imageUrl,
          },
        ];
      });
      setVoiceLookError(null);
      voiceAnnounceRef.current(result.title);
      window.setTimeout(() => {
        const pane = chatScrollRef.current;
        if (pane) pane.scrollTo({ top: pane.scrollHeight, behavior: 'smooth' });
      }, 80);
    } catch (error) {
      let message = error instanceof AccountApiError
        ? error.message
        : 'Could not create a look visualization right now.';
      if (error instanceof AccountApiError && error.code === 'external_photo_ai_consent_required') {
        message = 'Grant External AI photograph consent in Privacy, then tap See this look again.';
      } else if (error instanceof AccountApiError && error.code === 'look_image_disabled') {
        message = 'Look visualization is not enabled on the server right now.';
      } else if (error instanceof AccountApiError && error.code === 'look_identity_required') {
        message = 'Upload a profile portrait (and ideally a full-body photo) so looks can show you — not a model.';
      }
      setVoiceLookError(message);
      setServiceNotice(message);
    } finally {
      window.clearTimeout(stuckTimer);
      voiceVisualInFlightRef.current = false;
      setVoiceLookLoading(false);
      setCardLookBusy(false);
    }
  }, [connection, localDemo]);

  const handleGenerateLook = useCallback(async (outfit: StylistOutfitRecommendation) => {
    // Prefer live product photos as garment refs before generation.
    try {
      await hydrateLiveShopMatchesForOutfit(outfit, profile);
    } catch {
      // Catalogue miss is fine — concept text path still runs on the server.
    }
    const enriched = enrichOutfitWithShopMatches(outfit, profile, wardrobeItemsRef.current);
    setActiveShopOutfit(enriched);
    setMessages((prev) => prev.map((message) => {
      if (message.outfitCard?.id === outfit.id) {
        return { ...message, outfitCard: enriched };
      }
      if (message.outfitCards?.some((card) => card.id === outfit.id)) {
        return {
          ...message,
          outfitCards: message.outfitCards.map((card) => (card.id === outfit.id ? enriched : card)),
        };
      }
      return message;
    }));
    await requestVoiceLookVisual(lookPromptFromOutfit(enriched), {
      force: true,
      mode: 'new',
      outfit: enriched,
    });
  }, [lookPromptFromOutfit, profile, requestVoiceLookVisual]);

  const buildVoiceLookPrompt = useCallback((seed: string) => {
    const recentAssistant = [...messagesRef.current].reverse().find((message) => message.sender === 'stylist');
    const recentUser = recentUserVoiceRef.current.slice(-3).join(' ');
    return [seed, recentUser, recentAssistant?.text].filter(Boolean).join('. ').slice(0, 700);
  }, []);

  const voice = useGptLiveVoice({
    createSession: async (sdp) => {
      let id = conversationIdRef.current;
      if (!id && connection) {
        const fresh = await connection.startFresh();
        id = fresh.id;
        setConversationId(id);
        setMessages([]);
      }
      return accountApi.createStylistVoiceSession({
        sdp,
        conversationId: id,
        audioVoice: resolveStylistPersona(profile).audioVoice,
      });
    },
    closeSession: async (sessionId, body) => {
      await accountApi.closeStylistVoiceSession(sessionId, body);
      const leftover = pendingVoiceTranscripts.current.splice(0, pendingVoiceTranscripts.current.length);
      const conversation = conversationIdRef.current;
      if (leftover.length && conversation) {
        await accountApi.appendStylistVoiceTranscripts(
          conversation,
          leftover.map((item) => ({
            role: item.role,
            content: item.text,
            idempotencyKey: item.id,
          })),
        ).catch(() => undefined);
      }
    },
    onFinalTranscript: (turn) => {
      persistVoiceTurn(turn);
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        const sender = turn.role === 'user' ? 'user' : 'stylist';
        if (last && last.sender === sender && last.text === turn.text) return prev;
        return [
          ...prev,
          {
            id: turn.id,
            sender,
            text: turn.text,
            timestamp: new Date().toISOString(),
          },
        ];
      });
      if (turn.role === 'user') {
        recentUserVoiceRef.current = [...recentUserVoiceRef.current.slice(-4), turn.text.trim()].filter(Boolean);
        const combinedUser = recentUserVoiceRef.current.join(' ');
        const hasPriorLook = messagesRef.current.some((message) => Boolean(message.lookImageUrl));
        if (
          voiceWantsLookVisualization(turn.text, hasPriorLook)
          || voiceWantsLookVisualization(combinedUser, hasPriorLook)
        ) {
          void requestVoiceLookVisual(buildVoiceLookPrompt(combinedUser || turn.text));
        }
      } else if (turn.role === 'assistant') {
        if (spokenTextHasOutfitOptions(turn.text)) {
          void (async () => {
          let cards = voiceOutfitCardsFromText(turn.text, {
            idPrefix: `voice-${turn.id}`,
            profile,
            wardrobeItems: wardrobeItemsRef.current,
            occasion: lens.occasion || 'Outfit options',
          });
          for (const card of cards) {
            await hydrateLiveShopMatchesForOutfit(card, profile);
          }
          cards = cards.map((card) => enrichOutfitWithShopMatches(card, profile, wardrobeItemsRef.current));
          if (cards.length) {
            setVoiceOutfitCards(cards);
            setActiveShopOutfit(cards[0]);
            setMessages((prev) => {
              const already = prev.some((message) => message.id === `voice-cards-${turn.id}`);
              if (already) return prev;
              return [
                ...prev,
                {
                  id: `voice-cards-${turn.id}`,
                  sender: 'stylist',
                  text: 'Here are garment previews for the options we just discussed.',
                  timestamp: new Date().toISOString(),
                  outfitCards: cards,
                  outfitCard: cards[0],
                },
              ];
            });
          }
          })();
        }
        if (voiceAssistantPromisedLook(turn.text)) {
          // Aria promised a look on screen — generate even if the user's ask was fragmented.
          const seed = recentUserVoiceRef.current.slice(-3).join(' ') || turn.text;
          void requestVoiceLookVisual(buildVoiceLookPrompt(seed));
        }
      }
    },
    onError: (message) => setServiceNotice(message),
  });

  voiceAnnounceRef.current = voice.announceOnScreenLook;
  conversationIdRef.current = conversationId;
  messagesRef.current = messages;

  const lastStateTimestampRef = useRef<number | undefined>(state.timestamp);

  const rememberGarmentFromMessages = (mapped: ChatMessage[]) => {
    const lastUpload = [...mapped].reverse().find((message) => message.userAttachmentUrl);
    if (lastUpload?.userAttachmentUrl) {
      setGarmentContext({
        name: lastUpload.userAttachmentName || 'Uploaded garment',
        url: lastUpload.userAttachmentUrl,
      });
      return;
    }
    setGarmentContext(null);
  };

  // Scroll only the chat pane — never the document (scrollIntoView blows the page up).
  const scrollToBottom = useCallback((smooth = true) => {
    const pane = chatScrollRef.current;
    if (!pane) return;
    if (smooth) {
      pane.scrollTo({ top: pane.scrollHeight, behavior: 'smooth' });
      return;
    }
    pane.scrollTop = pane.scrollHeight;
  }, []);

  useEffect(() => {
    scrollToBottom(true);
  }, [messages, isTyping, waitLineIndex, scrollToBottom]);

  useEffect(() => {
    if (!isTyping) {
      setWaitLineIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setWaitLineIndex((current) => current + 1);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isTyping]);

  useEffect(() => {
    let cancelled = false;
    const loadWardrobe = async () => {
      try {
        if (connection) {
          const listed = await accountApi.wardrobeItems();
          if (cancelled) return;
          const items = listed.items.map(itemFromRecord);
          wardrobeItemsRef.current = items;
          setWardrobeItems(items);
          return;
        }
        const local = getWardrobeItems();
        if (cancelled) return;
        wardrobeItemsRef.current = local;
        setWardrobeItems(local);
      } catch {
        if (cancelled) return;
        const local = getWardrobeItems();
        wardrobeItemsRef.current = local;
        setWardrobeItems(local);
      }
    };
    void loadWardrobe();
    return () => {
      cancelled = true;
    };
  }, [connection]);

  useEffect(() => {
    if (!connection) return;
    let cancelled = false;
    const openForLook = Boolean(state.lookConsultation?.pieces.length);
    void connection.availability().then(async (availability) => {
      if (cancelled) return;
      setServiceLabel(availability.label);
      setVoiceEnabled(Boolean(availability.voice?.voiceEnabled));
      if (!availability.acceptingMessages) {
        setServiceNotice('Live AI is switched off. You can continue with the labelled demonstration on this device.');
        setOfferLocalDemo(true);
        setServerReady(true);
        return;
      }
      // Look consults start a dedicated fresh chat — do not restore an older thread over it.
      if (openForLook) {
        setServiceNotice(availability.liveEnabled ? null : 'These replies come from the demonstration stylist, not a live model.');
        setServerReady(true);
        return;
      }
      const restoreEpoch = chatSessionEpochRef.current;
      const restored = await connection.restore();
      if (cancelled) return;
      // User may have already pressed New Chat while restore was in flight.
      if (restoreEpoch !== chatSessionEpochRef.current) {
        setServerReady(true);
        return;
      }
      setConversationId(restored.id);
      if (restored.messages.length) {
        const mapped = restored.messages.map((message) => toChatMessage(message, {
          profile,
          wardrobeItems: wardrobeItemsRef.current,
        }));
        setMessages(mapped);
        rememberGarmentFromMessages(mapped);
      }
      setServiceNotice(availability.liveEnabled ? null : 'These replies come from the demonstration stylist, not a live model.');
      setServerReady(true);
    }).catch((error: unknown) => {
      if (cancelled) return;
      setServiceNotice(error instanceof AccountApiError ? error.message : 'The stylist could not be reached.');
      setOfferLocalDemo(true);
      setServerReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const lookCatalogText = (look: StylistLookConsultation): string => {
    const lines = look.pieces.map((piece, index) => {
      const details = [piece.category, piece.brand, piece.color].filter(Boolean).join(' · ');
      return `${index + 1}. ${piece.name}${details ? ` (${details})` : ''}`;
    });
    const foundation = look.base === 'dress' ? 'dress-based' : look.base === 'separates' ? 'top and bottoms' : 'assembled';
    return [
      `I've assembled this ${foundation} look: "${look.title}"${look.occasion ? ` for ${look.occasion}` : ''}.`,
      '',
      'Selected wardrobe pieces (images shown in chat for reference):',
      ...lines,
      '',
      'Please keep these exact pieces in mind. I will ask questions about this specific look.',
    ].join('\n');
  };

  const lookAckResponse = (look: StylistLookConsultation): ChatMessage => {
    const firstName = profile.personal.firstName || 'there';
    const pieceNames = look.pieces.map((piece) => piece.name).join(', ');
    return {
      id: `stylist-look-${Date.now()}`,
      sender: 'stylist',
      timestamp: 'Just now',
      text: `Perfect, ${firstName} — I have your look **${look.title}** open with these pieces: ${pieceNames}.\n\nAsk me anything about this specific combination — proportion, colour harmony, shoes, outerwear, occasion fit, or how to swap one piece.`,
      quickActions: [
        { id: 'look-qa-1', label: 'Does this work together?', prompt: `Does this assembled look "${look.title}" work well together, and what would you tweak first?` },
        { id: 'look-qa-2', label: 'Best shoes for this?', prompt: `What footwear would finish "${look.title}" best with these exact pieces?` },
        { id: 'look-qa-3', label: 'Occasion check', prompt: `Is "${look.title}" appropriate for ${look.occasion || 'my occasion'}, or should I adjust formality?` },
      ],
    };
  };

  const sendServerText = (id: string, typed: string, mediaIds: string[] = []) => {
    const idempotencyKey = `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const withGarmentFollowUps = mediaIds.length > 0 || Boolean(garmentContext);
    void connection!.send(id, typed, idempotencyKey, mediaIds).then(async (message) => {
      const intent = message.recommendation?.shoppingSearchIntent;
      if (typeof intent === 'string' && intent.trim()) {
        await hydrateLiveShopMatchesForIntent(intent, profile);
      }
      let chatMessage = toChatMessage(message, {
        includeGarmentFollowUps: withGarmentFollowUps,
        profile,
        wardrobeItems: wardrobeItemsRef.current,
      });
      const draftCards = chatMessage.outfitCards?.length
        ? chatMessage.outfitCards
        : chatMessage.outfitCard
          ? [chatMessage.outfitCard]
          : [];
      for (const card of draftCards) {
        await hydrateLiveShopMatchesForOutfit(card, profile);
      }
      if (chatMessage.outfitCards?.length) {
        const enrichedCards = chatMessage.outfitCards.map((card) =>
          enrichOutfitWithShopMatches(card, profile, wardrobeItemsRef.current),
        );
        chatMessage = {
          ...chatMessage,
          outfitCards: enrichedCards,
          outfitCard: enrichedCards[0],
        };
      } else if (chatMessage.outfitCard) {
        chatMessage = {
          ...chatMessage,
          outfitCard: enrichOutfitWithShopMatches(chatMessage.outfitCard, profile, wardrobeItemsRef.current),
        };
      }
      const nextOutfit = chatMessage.outfitCards?.[0] || chatMessage.outfitCard || null;
      if (nextOutfit) setActiveShopOutfit(nextOutfit);
      if (chatMessage.lookImageUrl) setActiveLookImageUrl(chatMessage.lookImageUrl);
      setMessages((prev) => [...prev, chatMessage]);
      setIsTyping(false);
      if (mediaIds.length) {
        setServiceNotice(null);
      }
    }).catch((error: unknown) => {
      setIsTyping(false);
      const failed: ChatMessage = {
        id: `failed-${Date.now()}`,
        sender: 'stylist',
        timestamp: 'Just now',
        text: error instanceof AccountApiError ? error.message : 'That message could not be sent.',
      };
      setMessages((prev) => [...prev, failed]);
    });
  };

  const beginLookConsultation = async (look: StylistLookConsultation) => {
    const typed = lookCatalogText(look);
    const userMsg: ChatMessage = {
      id: `user-look-${Date.now()}`,
      sender: 'user',
      timestamp: 'Just now',
      text: typed,
      userAttachments: look.pieces
        .filter((piece) => Boolean(piece.imageUrl))
        .map((piece) => ({ name: piece.name, url: piece.imageUrl })),
    };

    setIsTyping(true);
    setInputPrefill('');
    setServiceNotice('Your look photos stay in this chat for reference. The stylist receives a written piece list so you can ask follow-up questions.');

    if (!connection || localDemo) {
      setConversationId(null);
      setMessages([userMsg]);
      setTimeout(() => {
        setMessages((prev) => [...prev, lookAckResponse(look)]);
        setIsTyping(false);
      }, 500);
      return;
    }

    try {
      const fresh = await connection.startFresh();
      setConversationId(fresh.id);
      setMessages([userMsg]);
      setServerReady(true);
      sendServerText(fresh.id, typed);
    } catch (error: unknown) {
      setMessages([userMsg, lookAckResponse(look)]);
      setIsTyping(false);
      setLocalDemo(true);
      setServiceNotice(
        error instanceof AccountApiError
          ? `${error.message} Continuing with an on-device look consult.`
          : 'Continuing with an on-device look consult.',
      );
    }
  };

  // Handle incoming navigation state (prompts or wardrobe look consults)
  useEffect(() => {
    if (state.timestamp && state.timestamp !== lastStateTimestampRef.current) {
      lastStateTimestampRef.current = state.timestamp;

      if (state.occasionTitle) {
        setLens((prev) => ({ ...prev, occasion: state.occasionTitle! }));
      }

      if (state.lookConsultation && state.lookConsultation.pieces.length > 0) {
        void beginLookConsultation(state.lookConsultation);
        return;
      }

      if (state.suggestedPrompt) {
        handleUserSend(state.suggestedPrompt);
      }
    }
  }, [state.timestamp]);

  const handleUserSend = (
    text: string,
    attachment?: { name: string; url: string; file?: File }
  ) => {
    if (!text.trim() && !attachment) return;
    const typed = text.trim();

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      timestamp: 'Just now',
      text: typed || 'I attached a photo for styling advice.',
      userAttachmentUrl: attachment?.url,
      userAttachmentName: attachment?.name,
      userAttachments: attachment ? [{ name: attachment.name, url: attachment.url }] : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);
    if (attachment) {
      setGarmentContext({ name: attachment.name, url: attachment.url });
    }

    if (!connection || localDemo) {
      setTimeout(() => {
        const response = generateStylistResponse(typed, profile, attachment);
        if (response.outfitCard) setActiveShopOutfit(response.outfitCard);
        const stylistMsg: ChatMessage = {
          id: `stylist-${Date.now()}`,
          sender: 'stylist',
          timestamp: 'Just now',
          text: response.text,
          outfitCard: response.outfitCard,
          beautyTip: response.beautyTip,
          quickActions: attachment
            ? (response.quickActions?.length
              ? response.quickActions
              : garmentFollowUpActions(`stylist-${Date.now()}`))
            : response.quickActions,
        };
        setMessages((prev) => [...prev, stylistMsg]);
        setIsTyping(false);
      }, 600);
      return;
    }

    if (!serverReady) {
      setIsTyping(false);
      setServiceNotice(serviceNotice ?? 'The stylist is not ready for a saved conversation.');
      return;
    }

    void (async () => {
      try {
        let activeConversationId = conversationId || conversationIdRef.current;
        if (!activeConversationId) {
          const fresh = await connection.startFresh();
          activeConversationId = fresh.id;
          setConversationId(fresh.id);
          conversationIdRef.current = fresh.id;
        }

        if (!attachment) {
          sendServerText(activeConversationId, typed);
          return;
        }

        let file = attachment.file;
        if (!file && attachment.url.startsWith('blob:')) {
          const blob = await fetch(attachment.url).then((response) => response.blob());
          file = new File([blob], attachment.name || 'stylist-photo.jpg', { type: blob.type || 'image/jpeg' });
        }
        if (!file) {
          // Sample Unsplash garments: fetch and upload so the live stylist can see them too.
          const blob = await fetch(attachment.url).then((response) => response.blob());
          file = new File([blob], attachment.name || 'sample-garment.jpg', { type: blob.type || 'image/jpeg' });
        }
        await accountApi.setPrivacyConsent({
          purpose: 'private_photo_storage',
          granted: true,
          captureMethod: 'stylist_photo_attach',
        });
        const consentState = await accountApi.privacyConsent();
        const externalGranted = Array.isArray(consentState.current)
          && consentState.current.some((item) => item.purpose === 'external_photo_ai' && item.granted);
        if (!externalGranted) {
          setIsTyping(false);
          setServiceNotice(
            'External photograph AI consent is required before any photograph can leave this account for AI analysis.',
          );
          return;
        }
        const uploaded = await accountApi.uploadStylistAttachment(await fileToBase64(file));
        setGarmentContext({
          name: attachment.name,
          url: `/api/media/${uploaded.id}`,
        });
        setServiceNotice(`${stylistName} can see your photo and will style from it.`);
        sendServerText(activeConversationId, typed, [uploaded.id]);
      } catch (error: unknown) {
        const detail = error instanceof AccountApiError
          ? error.message
          : 'That photograph could not be uploaded to the stylist.';
        if (typed && (conversationId || conversationIdRef.current)) {
          setServiceNotice(`${detail} Your message was still sent without the photo.`);
          sendServerText((conversationId || conversationIdRef.current)!, typed);
          return;
        }
        setIsTyping(false);
        setServiceNotice(detail);
      }
    })();
  };

  const handleSelectPrompt = (prompt: string) => {
    handleUserSend(prompt);
  };

  const openGarmentFollowUp = (followUpId: GarmentFollowUpId) => {
    const definition = GARMENT_FOLLOW_UPS.find((item) => item.id === followUpId);
    if (!definition) return;
    const label = inferGarmentLabel(garmentContext?.name);
    if (definition.openBeauty) {
      handleUserSend(definition.prompt);
      onOpenBeautyStudio?.();
      return;
    }
    if (definition.shop && onShopForGarment) {
      // Prefer the outfit/look just generated so Shop the Look includes those pieces.
      const recentOutfit = activeShopOutfit
        || [...messagesRef.current].reverse().find((message) => message.outfitCards?.length)?.outfitCards?.[0]
        || [...messagesRef.current].reverse().find((message) => message.outfitCard)?.outfitCard
        || null;
      const lookUrl = activeLookImageUrl
        || [...messagesRef.current].reverse().find((message) => message.lookImageUrl)?.lookImageUrl
        || null;
      if (recentOutfit) {
        onShopForGarment(shopContextFromOutfit(recentOutfit, profile, wardrobeItemsRef.current, {
          lookImageUrl: lookUrl,
          categoryOverride: definition.shop.category,
          searchQueryOverride: shopSearchForFollowUp(followUpId, label) || definition.shop.search || '',
        }));
      } else {
        onShopForGarment({
          outfitTitle: definition.shop.title.replace('your garment', label),
          category: definition.shop.category,
          pieces: lookUrl || garmentContext?.url
            ? [garmentContext?.name || label]
            : [`Complete ${label}`],
          searchQuery: shopSearchForFollowUp(followUpId, label) || definition.shop.search || '',
          lookImageUrl: lookUrl || undefined,
          completeWith: lookUrl
            ? {
                name: garmentContext?.name || label,
                imageUrl: lookUrl,
                category: 'dresses',
              }
            : garmentContext?.url
              ? {
                  name: garmentContext.name || label,
                  imageUrl: garmentContext.url,
                  category: 'dresses',
                }
              : undefined,
        });
      }
      handleUserSend(definition.prompt);
      return;
    }
    handleUserSend(definition.prompt);
  };

  const handleShopNow = (outfit: StylistOutfitRecommendation) => {
    setActiveShopOutfit(outfit);
    const lookUrl = activeLookImageUrl
      || [...messagesRef.current].reverse().find((message) => message.lookImageUrl)?.lookImageUrl
      || null;
    const context = shopContextFromOutfit(outfit, profile, wardrobeItemsRef.current, {
      lookImageUrl: lookUrl,
    });
    if (onShopForGarment) {
      onShopForGarment(context);
      return;
    }
    onNavigate('shop');
  };

  const handleSelectAction = (action: StylistQuickAction) => {
    if (action.followUpId) {
      openGarmentFollowUp(action.followUpId);
      return;
    }
    handleUserSend(action.prompt);
  };

  const refreshLibrary = async () => {
    if (!connection) return;
    setLibraryLoading(true);
    setLibraryError(null);
    try {
      const listed = await connection.list();
      setLibraryItems(listed.conversations);
    } catch (error: unknown) {
      setLibraryError(error instanceof AccountApiError ? error.message : 'Your chat library could not be loaded.');
    } finally {
      setLibraryLoading(false);
    }
  };

  const handleOpenLibrary = () => {
    if (!connection || localDemo) {
      setServiceNotice('Sign in to save and reopen chats with your stylist.');
      return;
    }
    setLibraryOpen(true);
    void refreshLibrary();
  };

  const handleOpenLibraryChat = (id: string) => {
    if (!connection) return;
    setLibraryLoading(true);
    setLibraryError(null);
    void connection.open(id).then((opened) => {
      setConversationId(opened.id);
      const mapped = opened.messages.length
        ? opened.messages.map((message) => toChatMessage(message, {
          profile,
          wardrobeItems: wardrobeItemsRef.current,
        }))
        : getInitialConversation(profile, undefined);
      setMessages(mapped);
      rememberGarmentFromMessages(mapped);
      setLibraryOpen(false);
      setServiceNotice(null);
      onClearState();
    }).catch((error: unknown) => {
      setLibraryError(error instanceof AccountApiError ? error.message : 'That chat could not be opened.');
    }).finally(() => {
      setLibraryLoading(false);
    });
  };

  const handleDeleteLibraryChat = (id: string) => {
    if (!connection) return;
    void connection.remove(id).then(async () => {
      setLibraryItems((prev) => prev.filter((item) => item.id !== id));
      if (conversationId === id) {
        const next = await connection.restore();
        setConversationId(next.id);
        const mapped = next.messages.length
          ? next.messages.map((message) => toChatMessage(message, {
            profile,
            wardrobeItems: wardrobeItemsRef.current,
          }))
          : getInitialConversation(profile, undefined);
        setMessages(mapped);
        rememberGarmentFromMessages(mapped);
      }
      await refreshLibrary();
    }).catch((error: unknown) => {
      setLibraryError(error instanceof AccountApiError ? error.message : 'That chat could not be deleted.');
    });
  };

  const handleStartFreshChat = () => {
    if (newChatBusy) return;
    const epoch = chatSessionEpochRef.current + 1;
    chatSessionEpochRef.current = epoch;

    // Clear the thread immediately so New Chat never looks like a no-op.
    const welcome = getInitialConversation(profile, undefined);
    setMessages(welcome);
    setConversationId(null);
    setGarmentContext(null);
    setActiveShopOutfit(null);
    setActiveLookImageUrl(null);
    setVoiceOutfitCards([]);
    setVoiceLookVisual(null);
    setVoiceLookError(null);
    setVoiceLookLoading(false);
    setCardLookBusy(false);
    setInputPrefill('');
    setIsTyping(false);
    setLibraryOpen(false);
    setIsResetConfirmOpen(false);
    onClearState();
    window.setTimeout(() => scrollToBottom(false), 40);

    if (!connection || localDemo) {
      setNewChatBusy(false);
      setServiceNotice('Started a new chat.');
      return;
    }

    setNewChatBusy(true);
    setServiceNotice('Starting a new chat…');
    void connection.startFresh().then((fresh) => {
      if (chatSessionEpochRef.current !== epoch) return;
      setConversationId(fresh.id);
      setServiceNotice('Started a new chat. Earlier conversations stay in your library.');
      setNewChatBusy(false);
      void refreshLibrary();
    }).catch((error: unknown) => {
      if (chatSessionEpochRef.current !== epoch) return;
      setNewChatBusy(false);
      setServiceNotice(error instanceof AccountApiError
        ? `${error.message} You can still type here — messages will save once the new chat connects.`
        : 'A new chat could not be started on the server. You can still type here.');
    });
  };

  return (
    <div className="relative flex flex-col h-full min-h-0 overflow-hidden bg-[#F6F2EC]">
      {/* Stylist Top Header */}
      <StylistHeader
        profile={profile}
        lens={lens}
        onOpenLensModal={() => setIsLensModalOpen(true)}
        onResetSession={handleStartFreshChat}
        onNavigateHome={() => onNavigate('home')}
        onOpenDiscover={onOpenDiscover}
        onOpenLibrary={connection && !localDemo ? handleOpenLibrary : undefined}
        newChatBusy={newChatBusy}
      />

      <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
      <StylistChatLibrary
        open={libraryOpen}
        stylistName={stylistName}
        conversations={libraryItems}
        activeId={conversationId}
        loading={libraryLoading}
        error={libraryError}
        onClose={() => setLibraryOpen(false)}
        onRefresh={() => void refreshLibrary()}
        onOpen={handleOpenLibraryChat}
        onDelete={handleDeleteLibraryChat}
        onNewChat={handleStartFreshChat}
      />

      {/* Chat Messages Scroll Container — content hugs the composer */}
      <div
        ref={chatScrollRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] px-3 sm:px-4"
      >
        <div className="max-w-3xl w-full mx-auto min-h-full flex flex-col justify-end py-2 sm:py-3">
          <div className="space-y-5 sm:space-y-6">
            {/* Session Intro Kicker */}
            <div className="text-center">
              <span className="text-[10px] font-medium tracking-wide text-[#866a40]/90 inline-flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#B49361]" />
                {localDemo || !connection ? 'Demonstration replies on this device' : serviceLabel}
              </span>
              {connection && !connection.aiConsent && !localDemo && (
                <div className="mt-2 rounded-xl border border-[#242326]/8 bg-white/70 px-3 py-2.5 text-xs text-[#5C585E] text-left">
                  <p>Personalised styling is off, so saved colours, sizes, and budget stay out of the stylist. Your Wardrobe pieces are still available for outfit ideas.</p>
                  <button type="button" className="mt-2 font-semibold text-[#9C6A61]" onClick={() => void connection.onEnableConsent().catch((error: unknown) => {
                    setServiceNotice(error instanceof AccountApiError ? error.message : 'Personalised styling could not be turned on.');
                  })}>
                    Allow personalised styling
                  </button>
                </div>
              )}
              {serviceNotice && !isPhotoConsentNotice(serviceNotice) && (
                <div className="mt-2 rounded-xl border border-[#242326]/8 bg-white/70 px-3 py-2.5 text-xs text-[#5C585E] text-left">
                  <p>{serviceNotice}</p>
                  {offerLocalDemo && connection && !localDemo && (
                    <button type="button" className="mt-2 font-semibold text-[#9C6A61]" onClick={() => {
                      setLocalDemo(true);
                      setServiceLabel('Demonstration replies on this device');
                      setServiceNotice('You are using the on-device demonstration. It is not a live model, and it can show sample shop cards.');
                    }}>
                      Use the on-device demonstration
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Message Stream */}
            {messages.map((message) => (
              <ChatMessageItem
                key={message.id}
                message={message}
                profile={profile}
                photos={photos}
                onNavigateToShop={() => onNavigate('shop')}
                onShopNow={handleShopNow}
                onGenerateLook={handleGenerateLook}
                generateLookBusy={cardLookBusy}
                onSelectPrompt={handleSelectPrompt}
                onSelectAction={handleSelectAction}
              />
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex items-center gap-2 animate-in fade-in duration-200 px-0.5">
                <span
                  key={waitLineIndex}
                  className="text-xs text-[#5C585E] font-medium animate-in fade-in duration-300"
                >
                  {waitLineFor(
                    stylistName,
                    waitLineIndex,
                    localDemo || !connection || serviceLabel.toLowerCase().includes('not a live'),
                  )}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9C6A61] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9C6A61] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9C6A61] animate-bounce" />
                </div>
              </div>
            )}

            <div ref={chatBottomRef} />
          </div>
        </div>
      </div>

      {voiceMode ? (
        <StylistLiveVoicePanel
          stylistName={stylistName}
          status={voice.status}
          muted={voice.muted}
          error={voice.error}
          elapsedSeconds={voice.elapsedSeconds}
          maxSessionSeconds={voice.limits?.maxSessionSeconds ?? null}
          transcripts={voice.transcripts}
          hearingYou={voice.hearingYou}
          promptingReply={voice.promptingReply}
          micLevel={voice.micLevel}
          micSilent={voice.micSilent}
          lookVisual={voiceLookVisual}
          lookVisualLoading={voiceLookLoading}
          lookVisualError={voiceLookError}
          outfitCards={voiceOutfitCards}
          profile={profile}
          photos={photos}
          onShopNow={(outfit) => {
            handleShopNow(outfit);
            void voice.endConversation().then(() => {
              setVoiceMode(false);
              setVoiceLookLoading(false);
              setVoiceLookError(null);
            });
          }}
          onGenerateLook={handleGenerateLook}
          generateLookBusy={cardLookBusy || voiceLookLoading}
          onNavigateToShop={() => {
            onNavigate('shop');
            void voice.endConversation().then(() => {
              setVoiceMode(false);
              setVoiceLookLoading(false);
              setVoiceLookError(null);
            });
          }}
          onMuteToggle={voice.toggleMute}
          onPlayAudio={() => {
            void voice.playAssistantAudio();
          }}
          onEnd={() => {
            void voice.endConversation().then(() => {
              setVoiceMode(false);
              setVoiceLookLoading(false);
              setVoiceLookError(null);
            });
          }}
          onBackToText={() => {
            void voice.endConversation().then(() => {
              setVoiceMode(false);
              setVoiceLookLoading(false);
              setVoiceLookError(null);
            });
          }}
        />
      ) : (
        <div className="shrink-0 border-t border-[#242326]/8 bg-[#F6F2EC]/95 backdrop-blur-md">
          {(cardLookBusy || voiceLookError) && (
            <div
              className="px-3 sm:px-4 pt-2 max-w-3xl mx-auto"
              role="status"
              aria-live="polite"
            >
              <div className="rounded-xl border border-[#242326]/10 bg-white px-3 py-2 text-[11px] text-[#5C585E] leading-relaxed">
                {cardLookBusy
                  ? 'Creating your look visualization… it will appear in the chat when ready.'
                  : voiceLookError}
              </div>
            </div>
          )}
          <StylistInputBar
            onSendMessage={handleUserSend}
            isGenerating={isTyping}
            onSelectPrompt={handleSelectPrompt}
            onSelectAction={handleSelectAction}
            inputPrefill={inputPrefill}
            stylistName={stylistName}
            contextualActions={garmentContext ? garmentFollowUpActions('composer') : undefined}
            contextualLabel={garmentContext ? `Complete ${inferGarmentLabel(garmentContext.name)}` : undefined}
            embedded
            onTalk={connection && !localDemo ? () => {
              void (async () => {
                if (!voice.support.ok) {
                  const reason = voice.support.reason ?? 'Live voice is not available in this browser.';
                  setServiceNotice(reason);
                  return;
                }
                let enabled = voiceEnabled;
                if (!enabled) {
                  try {
                    const availability = await accountApi.stylistVoiceAvailability();
                    enabled = Boolean(availability.voiceEnabled);
                    setVoiceEnabled(enabled);
                    if (!enabled) {
                      const reason = typeof availability.label === 'string'
                        ? availability.label
                        : 'Live voice is switched off on the server. Text chat still works.';
                      setServiceNotice(reason);
                      return;
                    }
                  } catch (error) {
                    const reason = error instanceof AccountApiError
                      ? error.message
                      : 'Could not check live voice availability.';
                    setServiceNotice(reason);
                    return;
                  }
                }
                setVoiceMode(true);
                setVoiceLookVisual(null);
                setVoiceLookError(null);
                setVoiceLookLoading(false);
                setVoiceOutfitCards([]);
                voiceVisualDoneForPromptRef.current = null;
                recentUserVoiceRef.current = [];
                setServiceNotice(null);
                await voice.startConversation();
              })();
            } : undefined}
            talkDisabled={!serverReady || isTyping || voice.isActive}
            talkBusy={voice.isActive}
            talkTitle={
              !voice.support.ok
                ? (voice.support.reason ?? 'Live voice is not available in this browser.')
                : !voiceEnabled
                  ? 'Checking whether live voice is available…'
                  : `Start a live voice conversation with ${stylistName}`
            }
          />
        </div>
      )}

      {serviceNotice && isPhotoConsentNotice(serviceNotice) ? (
        <div
          className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-[#242326]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stylist-consent-popup-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#F6F2EC] border border-[#242326]/10 shadow-2xl overflow-hidden mb-[env(safe-area-inset-bottom,0px)]">
            <div className="px-5 pt-4 pb-2 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-[#9C6A61]/15 text-[#9C6A61] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h2 id="stylist-consent-popup-title" className="font-serif text-lg text-[#242326] tracking-tight">
                    Photograph consent needed
                  </h2>
                  <p className="mt-1.5 text-xs text-[#5C585E] leading-relaxed">
                    {serviceNotice}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setServiceNotice(null)}
                className="w-8 h-8 rounded-full hover:bg-[#242326]/5 text-[#5C585E] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Dismiss consent notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 pb-5 pt-2 flex flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="charcoal"
                size="sm"
                className="flex-1"
                onClick={() => {
                  setServiceNotice(null);
                  if (onOpenPrivacyConsent) {
                    onOpenPrivacyConsent();
                    return;
                  }
                  onNavigate('profile');
                }}
              >
                Open privacy & consent
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setServiceNotice(null)}
              >
                Not now
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      </div>

      {/* Profile Lens Modal */}
      <ProfileLensModal
        isOpen={isLensModalOpen}
        onClose={() => setIsLensModalOpen(false)}
        lens={lens}
        onSaveLens={(newLens) => {
          setLens(newLens);
          handleUserSend(
            `I've updated my styling lens for **${newLens.occasion}** with a **${newLens.formality}** dress code. Please refine recommendations.`
          );
        }}
        profile={profile}
      />

      {/* Reset Confirmation Modal (kept for any legacy open state) */}
      <Modal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        title="Start a new chat?"
        subtitle={`Begin a fresh conversation with ${stylistName}.`}
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-[#5C585E] leading-relaxed">
            Your current chat stays in the library so you can reopen it anytime. Wardrobe items and style preferences are unchanged.
          </p>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#242326]/10">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsResetConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="charcoal"
              size="sm"
              onClick={handleStartFreshChat}
              disabled={newChatBusy}
            >
              {newChatBusy ? 'Starting…' : 'New Chat'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

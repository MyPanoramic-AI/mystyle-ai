import type { WardrobeItem, WardrobeOccasion, WardrobeOutfit, WardrobeSeason } from '../types/wardrobe';

export class AccountApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AccountApiError';
  }
}

export interface AuthResult {
  userId: string;
  csrfToken: string;
  emailVerified?: boolean;
}

export interface SessionResponse extends AuthResult {
  email: string;
  emailVerified: boolean;
  expiresAt: string;
}

export interface AccountApi {
  health(): Promise<{ ok: boolean; status?: string; database?: string }>;
  ready(): Promise<{ ok: boolean; status: string; database: string; persistence?: 'persistent' | 'ephemeral' | 'local' }>;
  session(): Promise<SessionResponse>;
  register(email: string, password: string): Promise<AuthResult>;
  login(email: string, password: string): Promise<AuthResult>;
  logout(): Promise<void>;
  emailStatus(): Promise<{ email: string; emailVerified: boolean; verifiedAt: string | null }>;
  requestEmailVerification(): Promise<{ ok: boolean; sent: boolean; message: string }>;
  confirmEmailVerification(token: string): Promise<{ ok: boolean; emailVerified: boolean }>;
  requestPasswordReset(email: string): Promise<{ ok: boolean; message: string }>;
  confirmPasswordReset(token: string, password: string): Promise<{ ok: boolean; message: string }>;
  devMailbox(): Promise<{ messages: { id: string; kind: string; recipient: string; subject: string; createdAt: string }[] }>;
  devMailboxAction(id: string): Promise<{ id: string; kind: string; path: string }>;
  getProfile(): Promise<Record<string, unknown>>;
  saveProfile(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  estimateSilhouette(
    save?: boolean,
    photoScan?: { id: string; confidence?: string },
    options?: { fromPhotos?: boolean },
  ): Promise<{
    estimate: {
      id: string;
      label: string;
      note: string;
      source: string;
      confidence: string;
      photosReady: boolean;
      usedPhotoAi: boolean;
      disclaimer: string;
    };
    saved: Record<string, unknown> | null;
    profile?: Record<string, unknown>;
  }>;
  silhouetteOptions(): Promise<{ options: { id: string; label: string; note: string }[] }>;
  getPreferences(): Promise<Record<string, unknown>>;
  savePreferences(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  pushStatus(): Promise<{
    enabled: boolean;
    publicKey: string | null;
    subscribed: boolean;
    subscriptionCount: number;
    channels?: Array<'web_push' | 'in_app'>;
  }>;
  pushVapidPublicKey(): Promise<{ publicKey: string }>;
  pushSubscribe(body: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<{
    ok: boolean;
    id: string;
    endpoint: string;
    channel?: 'web_push' | 'in_app';
  }>;
  pushUnsubscribe(endpoint: string): Promise<{ deleted: boolean }>;
  pushPending(): Promise<{ alerts: Array<{ id: string; kind: string; title: string; body: string; url: string; tag: string | null; createdAt: string }> }>;
  pushPendingAck(ids: string[]): Promise<{ acknowledged: number }>;
  pushTest(): Promise<{ ok: boolean; delivered: number; attempted: number }>;
  stylistAvailability(): Promise<StylistAvailability>;
  stylistVoiceAvailability(): Promise<StylistVoiceAvailability>;
  previewStylistVoice(body: { voice: string; stylistName?: string | null }): Promise<Blob>;
  createStylistVoiceSession(body: {
    sdp: string;
    conversationId?: string | null;
    audioVoice?: string | null;
  }): Promise<StylistVoiceSessionCreateResult>;
  closeStylistVoiceSession(sessionId: string, body?: {
    durationSeconds?: number;
    providerUsageSeconds?: number | null;
  }): Promise<{ closed: boolean; durationSeconds: number; costUsd: number | null; costStatus: string }>;
  appendStylistVoiceTranscripts(conversationId: string, turns: Array<{
    role: 'user' | 'assistant';
    content: string;
    idempotencyKey?: string | null;
  }>): Promise<{ inserted: number }>;
  createStylistVoiceVisual(
    conversationId: string,
    prompt: string,
    options?: {
      mode?: 'new' | 'edit';
      outfit?: {
        title?: string;
        occasion?: string;
        aesthetic?: string;
        rationale?: string;
        pieces?: Array<{
          name: string;
          category?: string;
          colour?: string;
          notes?: string;
          imageUrl?: string;
        }>;
      };
    },
  ): Promise<StylistVoiceVisualResult>;
  stylistConversations(): Promise<{ conversations: { id: string; title: string; lastActivityAt: string; createdAt?: string }[] }>;
  createStylistConversation(): Promise<{ id: string; title?: string; createdAt?: string; lastActivityAt?: string }>;
  stylistConversation(id: string): Promise<{ id: string; title?: string; createdAt?: string; lastActivityAt?: string; messages: StylistServerMessage[] }>;
  sendStylistMessage(
    id: string,
    text: string,
    idempotencyKey: string,
    mediaIds?: string[],
  ): Promise<{ message: StylistServerMessage }>;
  deleteStylistConversation(id: string): Promise<void>;
  uploadStylistAttachment(imageBase64: string): Promise<{ id: string; contentType: string; byteSize: number }>;
  stylistTryOnOpinion(body: {
    pieces: { name: string; category?: string | null }[];
    view?: 'front' | 'back';
    demonstration?: boolean;
  }): Promise<{
    stylistName: string;
    voiceLabel: string;
    verdict: 'flatters' | 'mixed' | 'miss';
    headline: string;
    body: string;
    tips: string[];
    source: 'local' | 'live';
  }>;
  wardrobeItems(): Promise<{ items: WardrobeRecord[] }>;
  wardrobeCapsule(): Promise<WardrobeCapsuleResponse>;
  createWardrobeItem(body: Record<string, unknown>): Promise<WardrobeRecord>;
  updateWardrobeItem(id: string, body: Record<string, unknown>): Promise<WardrobeRecord>;
  deleteWardrobeItem(id: string): Promise<void>;
  looks(): Promise<{ looks: LookRecord[] }>;
  createLook(body: Record<string, unknown>): Promise<LookRecord>;
  updateLook(id: string, body: Record<string, unknown>): Promise<LookRecord>;
  deleteLook(id: string): Promise<void>;
  outfitPlans(): Promise<{ plans: PlanRecord[] }>;
  createOutfitPlan(body: Record<string, unknown>): Promise<PlanRecord>;
  updateOutfitPlan(id: string, body: Record<string, unknown>): Promise<PlanRecord>;
  deleteOutfitPlan(id: string): Promise<void>;
  uploadWardrobePhoto(imageBase64: string): Promise<{ id: string }>;
  profilePhotos(): Promise<ProfilePhotosResponse>;
  uploadProfilePhotoSlot(slot: ProfilePhotoSlot, imageBase64: string): Promise<ProfilePhotoUploadResult>;
  deleteProfilePhotoSlot(slot: ProfilePhotoSlot): Promise<{ slot: ProfilePhotoSlot; removedMediaId: string | null }>;
  bakeStyleAvatar(hairstyles: string[], makeups: string[]): Promise<StyleAvatarBakeResult>;
  getHairstylePreviews(): Promise<HairstylePreviewsResponse>;
  generateHairstylePreviews(force?: boolean): Promise<HairstylePreviewsResponse>;
  getMakeupPreviews(): Promise<MakeupPreviewsResponse>;
  generateMakeupPreviews(force?: boolean): Promise<MakeupPreviewsResponse>;
  saveAvatarLookPreferences(body: {
    hairstyles?: string[];
    makeups?: string[];
  }): Promise<AvatarLookPreferencesResult>;
  savedProducts(): Promise<{ products: SavedProductRecord[] }>;
  saveProduct(body: { retailerSource?: string; externalProductId: string }): Promise<SavedProductRecord>;
  deleteSavedProduct(id: string): Promise<void>;
  familyMembers(): Promise<{ members: Record<string, unknown>[] }>;
  createFamilyMember(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  updateFamilyMember(id: string, body: Record<string, unknown>): Promise<Record<string, unknown>>;
  deleteFamilyMember(id: string): Promise<void>;
  familyLinkInvites(): Promise<{
    outgoing: FamilyLinkInvite[];
    incoming: FamilyLinkInvite[];
  }>;
  createFamilyLinkInvite(body: { email: string; relationshipLabel?: string }): Promise<FamilyLinkInviteCreateResult>;
  acceptFamilyLinkInvite(id: string): Promise<{ id: string; status: string }>;
  declineFamilyLinkInvite(id: string): Promise<{ id: string; status: string }>;
  cancelFamilyLinkInvite(id: string): Promise<{ id: string; status: string }>;
  familyEvents(): Promise<{ events: Record<string, unknown>[] }>;
  createFamilyEvent(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  updateFamilyEvent(id: string, body: Record<string, unknown>): Promise<Record<string, unknown>>;
  deleteFamilyEvent(id: string): Promise<void>;
  beautyPreferences(): Promise<Record<string, unknown>>;
  saveBeautyPreferences(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  beautyLooks(query?: string): Promise<{ looks: Record<string, unknown>[] }>;
  createBeautyLook(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  updateBeautyLook(id: string, body: Record<string, unknown>): Promise<Record<string, unknown>>;
  deleteBeautyLook(id: string): Promise<void>;
  linkBeautyLook(id: string, body: Record<string, unknown>): Promise<Record<string, unknown>>;
  unlinkBeautyLook(id: string, linkId: string): Promise<Record<string, unknown>>;
  membershipPlans(): Promise<MembershipPlansResponse>;
  membershipEntitlement(): Promise<MembershipEntitlementResponse>;
  setMembershipEntitlement(planCode: string): Promise<MembershipEntitlementResponse & { planCode: string; status: string }>;
  membershipCredits(): Promise<MembershipCreditsResponse>;
  membershipHistory(): Promise<MembershipCreditsResponse>;
  membershipUsage(): Promise<{ operations: unknown[]; note: string }>;
  privacyNotice(): Promise<Record<string, unknown>>;
  privacyConsent(): Promise<ConsentStateResponse>;
  setPrivacyConsent(body: { purpose: string; granted: boolean; captureMethod?: string }): Promise<ConsentStateResponse>;
  privacyMedia(): Promise<{ items: { id: string; purpose: string; byteSize: number; createdAt: string }[]; externalPhotoAiActive: boolean; note: string }>;
  requestPrivacyExport(password: string): Promise<{ exportId: string; status: string; downloadPath: string; expiresAt: string }>;
  privacyExportStatus(id: string): Promise<Record<string, unknown>>;
  downloadPrivacyExport(id: string): Promise<Blob>;
  privacyDeletionStatus(): Promise<Record<string, unknown>>;
  startPrivacyDeletion(): Promise<Record<string, unknown>>;
  cancelPrivacyDeletion(): Promise<Record<string, unknown>>;
  confirmPrivacyDeletion(password: string): Promise<Record<string, unknown>>;
  privacyRetentionPreview(): Promise<Record<string, unknown>>;
  deleteMedia(id: string): Promise<void>;
  tryOnAvailability(): Promise<TryOnAvailabilityResponse>;
  listTryOnGarments(): Promise<TryOnGarmentsResponse>;
  prepareTryOnJob(body: TryOnPrepareBody): Promise<TryOnPrepareResponse>;
  createTryOnJob(body: TryOnJobCreateBody): Promise<TryOnJobRecord>;
  getTryOnJob(id: string): Promise<TryOnJobRecord>;
  listTryOnJobs(): Promise<{ jobs: TryOnJobRecord[] }>;
  listTryOnFittings(): Promise<{ fittings: TryOnJobRecord[] }>;
  cancelTryOnJob(id: string): Promise<TryOnJobRecord>;
  deleteTryOnJob(id: string): Promise<{ deleted: true; id: string }>;
  whatsappStatus(): Promise<WhatsAppStatusResponse>;
  createWhatsAppLinkCode(): Promise<WhatsAppLinkCodeResponse>;
  unlinkWhatsApp(): Promise<void>;
  notifyWhatsAppNewPiece(body: {
    pieceName: string;
    reason?: string;
    colour?: string;
    category?: string;
  }): Promise<WhatsAppNotifyResult>;
}

export interface WhatsAppLinkState {
  linked: boolean;
  phoneE164: string | null;
  linkedAt: string | null;
  lastInboundAt?: string | null;
  lastOutboundAt?: string | null;
  proactiveOptIn?: boolean;
}

export interface WhatsAppStatusResponse {
  enabled: boolean;
  fromNumberConfigured: boolean;
  fromNumber?: string | null;
  fromNumberMasked: string | null;
  proactiveTemplatesConfigured?: boolean;
  linkInstructions: string;
  link: WhatsAppLinkState;
}

export interface WhatsAppLinkCodeResponse {
  code: string;
  expiresAt: string;
  fromNumber: string | null;
  messageHint: string;
}

export interface WhatsAppNotifyResult {
  ok: boolean;
  kind: string;
  delivery: string;
  phoneE164Masked: string | null;
  stylistName: string;
  pieceName: string;
  twilioSid: string | null;
}

export type TryOnCategory = 'tops' | 'bottoms' | 'one-pieces' | 'outerwear' | 'shoes' | 'bags' | 'accessories';
export type TryOnProviderId = 'mock' | 'fashn-tryon-v1.6' | 'fashn-tryon-max';

export interface TryOnAvailabilityResponse {
  liveEnabled: boolean;
  allowCustomerMock?: boolean;
  generationMode?: 'live' | 'local_mock' | 'unavailable';
  defaultLiveProviderId?: TryOnProviderId;
  maxBudgetUsd: number;
  spentUsd?: number;
  remainingBudgetUsd?: number;
  externalPhotoAiConsent: boolean;
  privatePhotoStorageConsent: boolean;
  aiImageEntitlement?: boolean;
  creditBalance?: number;
  estimatedCustomerCredits?: number;
  providers: {
    id: string;
    label: string;
    model: string;
    availability: string;
    liveCapable: boolean;
    note: string;
  }[];
  readiness?: {
    mockReady: boolean;
    liveReady: boolean;
    checks: Record<string, boolean>;
  };
  estimatedLiveCostUsd?: Record<string, number>;
  note: string;
}

export interface TryOnGarmentOption {
  id: string;
  source: 'wardrobe' | 'garment_reference';
  wardrobeItemId: string | null;
  name: string;
  category: string | null;
  mediaId: string;
  previewUrl: string;
  authorised: true;
  note: string;
  fabric?: string | null;
  pairingNotes?: string | null;
}

export interface TryOnGarmentsResponse {
  garments: TryOnGarmentOption[];
  preferredSource: 'wardrobe' | 'garment_reference' | 'upload';
  shop: { selection: 'client_preload'; note: string };
}

export interface TryOnPrepareBody {
  personMediaId: string;
  garmentMediaId?: string;
  wardrobeItemId?: string;
  garmentImageUrl?: string;
  garmentImageBase64?: string;
  category: TryOnCategory;
  providerId?: TryOnProviderId;
  quality?: 'draft' | 'standard' | 'high';
}

export interface TryOnPrepareResponse {
  ok: boolean;
  providerId: TryOnProviderId;
  live: boolean;
  demonstration: boolean;
  estimatedCredits: number;
  estimatedCostUsd: number;
  personMediaId: string;
  garmentMediaId: string;
  category: TryOnCategory;
  quality: string;
  blockers: string[];
  note: string;
}

export interface TryOnJobCreateBody {
  personMediaId: string;
  garmentMediaId?: string;
  wardrobeItemId?: string;
  garmentImageUrl?: string;
  garmentImageBase64?: string;
  category: TryOnCategory;
  providerId?: TryOnProviderId;
  quality?: 'draft' | 'standard' | 'high';
  idempotencyKey: string;
}

export interface TryOnJobRecord {
  id: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  providerId: string;
  model: string;
  category: TryOnCategory;
  quality: string;
  personMediaId: string;
  garmentMediaId: string;
  resultMediaId: string | null;
  resultKind: 'demonstration' | 'provider' | null;
  demonstration: boolean;
  label: string;
  errorCode: string | null;
  errorMessage: string | null;
  creditsReserved: number | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  duplicate?: boolean;
}

export interface ConsentStateResponse {
  noticeVersion: string;
  current: { purpose: string; granted: boolean; status: string; updatedAt: string | null }[];
  history: { purpose: string; status: string; createdAt: string }[];
  notes: Record<string, string>;
}

export type ProfilePhotoSlot = 'portrait' | 'full_body_front' | 'full_body_back' | 'full_body_additional';

export interface ProfilePhotoSlots {
  portraitMediaId: string | null;
  fullBodyFrontMediaId: string | null;
  fullBodyBackMediaId: string | null;
  fullBodyAdditionalMediaId: string | null;
  styleAvatarMediaId: string | null;
  styleAvatarHairstyles?: string[];
  styleAvatarMakeups?: string[];
}

export interface StyleAvatarBakeResult {
  mediaId: string;
  contentType: string;
  byteSize: number;
  previousMediaId: string | null;
  photos: ProfilePhotoSlots;
  hairstyles: string[];
  makeups: string[];
}

export interface HairstylePreviewItem {
  label: string;
  mediaId: string;
}

export interface HairstylePreviewCache {
  sourcePortraitMediaId: string;
  sourceFrontMediaId: string | null;
  hair: {
    colour: string;
    length: 'short' | 'medium' | 'long';
    lengthLabel: string;
    texture: string;
  };
  previews: HairstylePreviewItem[];
  updatedAt: string;
}

export interface HairstylePreviewsResponse {
  previews: HairstylePreviewCache | null;
}

export interface MakeupPreviewItem {
  label: string;
  mediaId: string;
}

export interface MakeupPreviewCache {
  sourcePortraitMediaId: string;
  sourceFrontMediaId: string | null;
  previews: MakeupPreviewItem[];
  updatedAt: string;
}

export interface MakeupPreviewsResponse {
  previews: MakeupPreviewCache | null;
}

export interface AvatarLookPreferencesResult {
  hairstyles: string[];
  makeups: string[];
  photos: ProfilePhotoSlots;
}

export interface ProfilePhotosResponse {
  photos: ProfilePhotoSlots;
  storageConsentRequired: string;
  externalAiConsent: string;
  note: string;
}

export interface ProfilePhotoUploadResult {
  slot: ProfilePhotoSlot;
  mediaId: string;
  contentType: string;
  byteSize: number;
  previousMediaId: string | null;
}

export interface FamilyLinkInvite {
  id: string;
  direction: 'incoming' | 'outgoing';
  status: string;
  relationshipLabel: string | null;
  fromUserId: string;
  fromEmail?: string | null;
  fromDisplayName?: string | null;
  toEmail: string;
  toUserId: string | null;
  createdAt: string;
  updatedAt: string;
  respondedAt: string | null;
}

export interface FamilyLinkInviteCreateResult {
  id: string;
  status: string;
  toEmail: string;
  toUserId: string | null;
  relationshipLabel: string | null;
  createdAt: string;
  emailed?: boolean;
  note: string;
}

export interface SavedProductRecord {
  id: string;
  retailerSource: string;
  externalProductId: string;
  savedAt: string;
  demonstration?: boolean;
  sourceKind?: string;
  label?: string;
  duplicate?: boolean;
}

export interface MembershipPlanDefinition {
  planCode: string;
  displayName: string;
  indicativeMonthlyZar: number | null;
  priceStatus: string;
  allowanceStatus: string;
  proposedMonthlyCredits: number;
  priceNote: string;
  allowanceNote: string;
}

export interface MembershipPlansResponse {
  paymentsEnabled: boolean;
  plans: MembershipPlanDefinition[];
}

export interface MembershipEntitlementResponse {
  paid: boolean;
  paymentsEnabled?: boolean;
  entitlements?: Array<{
    id: string;
    planCode: string;
    status: string;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    source: string;
  }>;
  current: {
    id?: string;
    planCode: string;
    status: string;
    featureKeys: string[];
    source: string;
    effectiveFrom?: string | null;
    effectiveTo?: string | null;
    planVersion?: number;
    entitlementVersion?: number;
    paid?: boolean;
  } | null;
}

export interface MembershipCreditEntry {
  entryType: string;
  delta: number;
  reason: string;
  createdAt: string;
}

export interface MembershipCreditsResponse {
  balance: number;
  unit: string;
  label?: string;
  entries: MembershipCreditEntry[];
}

export interface WardrobeCapsulePiece {
  name: string;
  category: WardrobeItem['category'];
  subcategory: string;
  brand: string;
  colour: string;
  colourHex: string;
  seasons: string[];
  occasions: string[];
  fabric: string;
  careNote: string;
  pairingNotes: string;
  imageUrl: string;
  sizeLabel: string | null;
  owned: boolean;
  wardrobeItemId: string | null;
  purchaseUrl?: string | null;
  retailerId?: string | null;
  retailerName?: string | null;
  priceZar?: number | null;
  productId?: string | null;
  shopAvailable?: boolean;
  listingTitle?: string | null;
}

export interface WardrobeCapsuleResponse {
  style: string | null;
  title?: string;
  department?: 'women' | 'men' | 'unisex';
  clothingGender?: string;
  bodyShape?: string | null;
  bodyShapeLabel?: string | null;
  bodyShapeNote?: string | null;
  silhouetteGuidance?: string | null;
  rules?: string[];
  palette?: { name: string; hex: string }[];
  retailersQueried?: string[];
  shopNote?: string | null;
  pieces: WardrobeCapsulePiece[];
}

export interface WardrobeRecord {
  id: string;
  name: string;
  category: WardrobeItem['category'];
  colour: string | null;
  colourHex: string | null;
  sizeLabel: string | null;
  mediaId: string | null;
  brand: string | null;
  subcategory: string | null;
  seasons: WardrobeSeason[];
  occasions: WardrobeOccasion[];
  notes: string | null;
  fabric: string | null;
  careNote: string | null;
  pairingNotes: string | null;
  imageUrl: string | null;
  isFavorite: boolean;
  isCapsule: boolean;
  timesWorn: number;
  lastWornAt: string | null;
  createdAt: string;
}

export interface LookRecord {
  id: string;
  title: string;
  notes: string | null;
  kind: 'wardrobe_outfit' | 'inspiration' | 'concept';
  occasion: string | null;
  season: string | null;
  description: string | null;
  sourceKey: string | null;
  slots: WardrobeOutfit['slots'] | null;
  isFavorite: boolean;
  wearCount: number;
  lastWornAt: string | null;
  harmonyScore: number | null;
  harmonyNote: string | null;
  colorPalette: { name: string; hex: string }[] | null;
  wardrobeItemIds: string[];
  createdAt: string;
  duplicate?: boolean;
}

export interface PlanRecord {
  id: string;
  title: string;
  planDate: string;
  occasion: string | null;
  notes: string | null;
  outfitId: string | null;
  timeLabel: string | null;
  locationLabel: string | null;
  weatherLabel: string | null;
  completed: boolean;
}

export interface StylistVoiceAvailability {
  voiceEnabled: boolean;
  model: string;
  audioVoice: string;
  supportedAudioVoices: string[];
  maxSessionSeconds: number;
  dailySecondsLimit: number;
  inactivitySeconds: number;
  label: string;
  shopping?: string;
  tryOn?: string;
  beauty?: string;
  wardrobe?: string;
}

export interface StylistAvailability {
  provider: string;
  liveEnabled: boolean;
  acceptingMessages: boolean;
  label: string;
  voice?: StylistVoiceAvailability;
}

export interface StylistVoiceSessionCreateResult {
  session: { id: string };
  transport: { type: 'webrtc'; sdp: string };
  limits: {
    maxSessionSeconds: number;
    inactivitySeconds: number;
    estimatedReserveUsd: number;
  };
  persona: { name: string; voice: string; audioVoice: string };
}

export interface StylistVoiceVisualResult {
  mediaId: string;
  imageUrl: string;
  title: string;
  promptUsed: string;
}

export interface StylistServerMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendation: Record<string, unknown> | null;
  provider: string | null;
  createdAt: string;
  duplicate?: boolean;
  attachmentMediaIds?: string[];
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  csrf?: boolean;
  headers?: Record<string, string>;
  /** Optional client-side abort for hung boot/network requests. */
  timeoutMs?: number;
}

export function createAccountApi(options?: { baseUrl?: string; fetchImpl?: typeof fetch }): AccountApi {
  const baseUrl = options?.baseUrl ?? '';
  const fetchImpl = options?.fetchImpl ?? fetch;
  let csrfToken: string | null = null;

  function remember<T extends { csrfToken: string }>(payload: T): T {
    csrfToken = payload.csrfToken;
    return payload;
  }

  function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function isTransientGateway(status: number, text: string): boolean {
    if (status === 502 || status === 503 || status === 504) return true;
    const trimmed = text.trim().toLowerCase();
    return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.includes('bad gateway');
  }

  async function requestOnce<T>(path: string, requestOptions: RequestOptions, allowCsrfRetry: boolean): Promise<T> {
    const method = requestOptions.method ?? 'GET';
    const headers: Record<string, string> = {};
    if (requestOptions.body !== undefined) headers['content-type'] = 'application/json';
    if (requestOptions.csrf && csrfToken) headers['x-csrf-token'] = csrfToken;
    Object.assign(headers, requestOptions.headers);
    let response: Response;
    const timeoutMs = requestOptions.timeoutMs;
    const controller = typeof timeoutMs === 'number' && timeoutMs > 0 && typeof AbortController !== 'undefined'
      ? new AbortController()
      : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        credentials: 'include',
        headers,
        body: requestOptions.body !== undefined ? JSON.stringify(requestOptions.body) : undefined,
        signal: controller?.signal,
      });
    } catch {
      if (controller?.signal.aborted) {
        throw new AccountApiError('network_timeout', 'The account service timed out.', 0);
      }
      throw new AccountApiError('network_error', 'The account service could not be reached.', 0);
    } finally {
      if (timer != null) clearTimeout(timer);
    }
    const text = await response.text();
    let payload: { code?: string; message?: string; csrfToken?: string } = {};
    if (text) {
      try {
        payload = JSON.parse(text) as typeof payload;
      } catch {
        throw new AccountApiError(
          'invalid_response',
          isTransientGateway(response.status, text)
            ? 'The account service is waking up. Trying again…'
            : 'The account service returned an unexpected response.',
          response.status,
        );
      }
    }
    if (response.status === 403 && payload.code === 'invalid_csrf' && allowCsrfRetry) {
      const session = await request<SessionResponse>('/api/auth/session');
      remember(session);
      return requestOnce<T>(path, requestOptions, false);
    }
    if (!response.ok) {
      throw new AccountApiError(payload.code ?? 'request_failed', payload.message ?? 'The request was not accepted.', response.status);
    }
    return payload as T;
  }

  async function request<T>(path: string, requestOptions: RequestOptions = {}, allowCsrfRetry = true): Promise<T> {
    // Gateway HTML/502s are common while a free Render instance wakes; keep retrying those.
    // Hard network failures get a shorter retry window so truly offline clients fail faster.
    const gatewayDelaysMs = [0, 1500, 3000, 6000, 12000];
    const networkDelaysMs = [0, 1200, 2500];
    let lastError: unknown;
    for (let attempt = 0; attempt < gatewayDelaysMs.length; attempt += 1) {
      const delayMs = gatewayDelaysMs[attempt] ?? 0;
      if (delayMs > 0) await sleep(delayMs);
      try {
        return await requestOnce<T>(path, requestOptions, allowCsrfRetry);
      } catch (error) {
        lastError = error;
        if (!(error instanceof AccountApiError)) throw error;
        const gateway = error.code === 'invalid_response'
          || error.status === 502
          || error.status === 503
          || error.status === 504;
        const network = error.code === 'network_error' || error.code === 'network_timeout';
        if (gateway && attempt < gatewayDelaysMs.length - 1) continue;
        if (network && attempt < networkDelaysMs.length - 1) continue;
        throw error;
      }
    }
    throw lastError;
  }

  return {
    health: () => request('/api/health'),
    ready: () => request('/api/ready', { timeoutMs: 8_000 }),
    session: async () => remember(await request<SessionResponse>('/api/auth/session', { timeoutMs: 8_000 })),
    register: async (email, password) => remember(await request<AuthResult>('/api/auth/register', { method: 'POST', body: { email, password } })),
    login: async (email, password) => remember(await request<AuthResult>('/api/auth/login', { method: 'POST', body: { email, password } })),
    logout: async () => {
      await request('/api/auth/logout', { method: 'POST', csrf: true });
      csrfToken = null;
    },
    emailStatus: () => request('/api/auth/email-status'),
    requestEmailVerification: () => request('/api/auth/verify-email/request', { method: 'POST', csrf: true }),
    confirmEmailVerification: (token) => request('/api/auth/verify-email/confirm', { method: 'POST', body: { token } }),
    requestPasswordReset: (email) => request('/api/auth/password-reset/request', { method: 'POST', body: { email } }),
    confirmPasswordReset: async (token, password) => {
      const result = await request<{ ok: boolean; message: string }>('/api/auth/password-reset/confirm', { method: 'POST', body: { token, password } });
      csrfToken = null;
      return result;
    },
    devMailbox: () => request('/api/dev/mailbox'),
    devMailboxAction: (id) => request(`/api/dev/mailbox/${id}/action`),
    getProfile: () => request('/api/profile', { timeoutMs: 8_000 }),
    saveProfile: (body) => request('/api/profile', { method: 'PUT', body, csrf: true }),
    estimateSilhouette: (save = true, photoScan, options) => request('/api/profile/silhouette/estimate', {
      method: 'POST',
      body: {
        save,
        photoScan: photoScan ?? undefined,
        fromPhotos: options?.fromPhotos === true,
      },
      csrf: true,
      // Vision silhouette can take a bit longer with full-body photos.
      timeoutMs: options?.fromPhotos ? 60_000 : undefined,
    }),
    silhouetteOptions: () => request('/api/profile/silhouette/options'),
    getPreferences: () => request('/api/preferences', { timeoutMs: 8_000 }),
    savePreferences: (body) => request('/api/preferences', { method: 'PUT', body, csrf: true }),
    pushStatus: () => request('/api/push/status', { timeoutMs: 8_000 }),
    pushVapidPublicKey: () => request('/api/push/vapid-public-key', { timeoutMs: 8_000 }),
    pushSubscribe: (body) => request('/api/push/subscribe', { method: 'POST', body, csrf: true }),
    pushUnsubscribe: (endpoint) => request('/api/push/subscribe', { method: 'DELETE', body: { endpoint }, csrf: true }),
    pushPending: () => request('/api/push/pending', { timeoutMs: 8_000 }),
    pushPendingAck: (ids) => request('/api/push/pending/ack', { method: 'POST', body: { ids }, csrf: true }),
    pushTest: () => request('/api/push/test', { method: 'POST', body: {}, csrf: true }),
    stylistAvailability: () => request('/api/stylist/availability'),
    stylistVoiceAvailability: () => request('/api/stylist/voice/availability'),
    previewStylistVoice: async (body) => {
      const run = async (allowCsrfRetry: boolean): Promise<Blob> => {
        const headers: Record<string, string> = { 'content-type': 'application/json' };
        if (csrfToken) headers['x-csrf-token'] = csrfToken;
        const response = await fetchImpl(`${baseUrl}/api/stylist/voice/preview`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify(body),
        });
        if (response.status === 403 && allowCsrfRetry) {
          const session = await request<SessionResponse>('/api/auth/session');
          remember(session);
          return run(false);
        }
        if (!response.ok) {
          let message = 'Could not play that voice preview.';
          let code = 'voice_preview_failed';
          try {
            const payload = await response.json() as { code?: string; message?: string };
            if (payload.message) message = payload.message;
            if (payload.code) code = payload.code;
          } catch {
            // Binary error bodies are uncommon; keep the default message.
          }
          throw new AccountApiError(code, message, response.status);
        }
        return response.blob();
      };
      return run(true);
    },
    createStylistVoiceSession: (body) => request('/api/stylist/voice/sessions', {
      method: 'POST',
      body,
      csrf: true,
    }),
    closeStylistVoiceSession: (sessionId, body) => request(`/api/stylist/voice/sessions/${encodeURIComponent(sessionId)}/close`, {
      method: 'POST',
      body: body ?? {},
      csrf: true,
    }),
    appendStylistVoiceTranscripts: (conversationId, turns) => request(`/api/stylist/conversations/${encodeURIComponent(conversationId)}/voice-transcripts`, {
      method: 'POST',
      body: { turns },
      csrf: true,
    }),
    createStylistVoiceVisual: (conversationId, prompt, options) => request(`/api/stylist/conversations/${encodeURIComponent(conversationId)}/voice-visual`, {
      method: 'POST',
      body: {
        prompt,
        mode: options?.mode,
        outfit: options?.outfit,
      },
      csrf: true,
      timeoutMs: 90_000,
    }),
    stylistConversations: () => request('/api/stylist/conversations'),
    createStylistConversation: () => request('/api/stylist/conversations', { method: 'POST', csrf: true }),
    stylistConversation: (id) => request(`/api/stylist/conversations/${id}`),
    sendStylistMessage: (id, text, idempotencyKey, mediaIds) => request(`/api/stylist/conversations/${id}/messages`, {
      method: 'POST',
      body: { text, mediaIds: mediaIds?.length ? mediaIds : undefined },
      csrf: true,
      headers: { 'x-idempotency-key': idempotencyKey },
    }),
    deleteStylistConversation: (id) => request(`/api/stylist/conversations/${id}`, { method: 'DELETE', csrf: true }),
    stylistTryOnOpinion: (body) => request('/api/stylist/try-on-opinion', { method: 'POST', body, csrf: true }),
    uploadStylistAttachment: (imageBase64) => request('/api/media', {
      method: 'POST',
      body: { purpose: 'stylist_attachment', imageBase64 },
      csrf: true,
    }),
    wardrobeItems: () => request('/api/wardrobe'),
    wardrobeCapsule: () => request('/api/wardrobe/capsule'),
    createWardrobeItem: (body) => request('/api/wardrobe', { method: 'POST', body, csrf: true }),
    updateWardrobeItem: (id, body) => request(`/api/wardrobe/${id}`, { method: 'PATCH', body, csrf: true }),
    deleteWardrobeItem: (id) => request(`/api/wardrobe/${id}`, { method: 'DELETE', csrf: true }),
    looks: () => request('/api/looks'),
    createLook: (body) => request('/api/looks', { method: 'POST', body, csrf: true }),
    updateLook: (id, body) => request(`/api/looks/${id}`, { method: 'PATCH', body, csrf: true }),
    deleteLook: (id) => request(`/api/looks/${id}`, { method: 'DELETE', csrf: true }),
    outfitPlans: () => request('/api/outfit-plans'),
    createOutfitPlan: (body) => request('/api/outfit-plans', { method: 'POST', body, csrf: true }),
    updateOutfitPlan: (id, body) => request(`/api/outfit-plans/${id}`, { method: 'PATCH', body, csrf: true }),
    deleteOutfitPlan: (id) => request(`/api/outfit-plans/${id}`, { method: 'DELETE', csrf: true }),
    uploadWardrobePhoto: (imageBase64) => request('/api/media', { method: 'POST', body: { purpose: 'wardrobe', imageBase64 }, csrf: true }),
    profilePhotos: () => request('/api/profile/photos'),
    uploadProfilePhotoSlot: (slot, imageBase64) => request(`/api/profile/photos/${slot}`, { method: 'PUT', body: { imageBase64 }, csrf: true }),
    deleteProfilePhotoSlot: (slot) => request(`/api/profile/photos/${slot}`, { method: 'DELETE', csrf: true }),
    bakeStyleAvatar: (hairstyles, makeups) => request('/api/profile/style-avatar', {
      method: 'POST',
      body: { hairstyles, makeups },
      csrf: true,
    }),
    getHairstylePreviews: () => request('/api/profile/hairstyle-previews'),
    generateHairstylePreviews: (force = false) => request('/api/profile/hairstyle-previews', {
      method: 'POST',
      body: { force },
      csrf: true,
      // Eight face-matched image edits can take several minutes.
      timeoutMs: 600_000,
    }),
    getMakeupPreviews: () => request('/api/profile/makeup-previews'),
    generateMakeupPreviews: (force = false) => request('/api/profile/makeup-previews', {
      method: 'POST',
      body: { force },
      csrf: true,
      // Eight face-matched image edits can take several minutes.
      timeoutMs: 600_000,
    }),
    saveAvatarLookPreferences: (body) => request('/api/profile/avatar-look-preferences', {
      method: 'PUT',
      body,
      csrf: true,
    }),
    savedProducts: () => request('/api/saved-products'),
    saveProduct: (body) => request('/api/saved-products', { method: 'POST', body, csrf: true }),
    deleteSavedProduct: (id) => request(`/api/saved-products/${id}`, { method: 'DELETE', csrf: true }),
    familyMembers: () => request('/api/family'),
    createFamilyMember: (body) => request('/api/family', { method: 'POST', body, csrf: true }),
    updateFamilyMember: (id, body) => request(`/api/family/${id}`, { method: 'PATCH', body, csrf: true }),
    deleteFamilyMember: (id) => request(`/api/family/${id}`, { method: 'DELETE', csrf: true }),
    familyLinkInvites: () => request('/api/family/link-invites'),
    createFamilyLinkInvite: (body) => request('/api/family/link-invites', { method: 'POST', body, csrf: true }),
    acceptFamilyLinkInvite: (id) => request(`/api/family/link-invites/${id}/accept`, { method: 'POST', csrf: true }),
    declineFamilyLinkInvite: (id) => request(`/api/family/link-invites/${id}/decline`, { method: 'POST', csrf: true }),
    cancelFamilyLinkInvite: (id) => request(`/api/family/link-invites/${id}`, { method: 'DELETE', csrf: true }),
    familyEvents: () => request('/api/family-events'),
    createFamilyEvent: (body) => request('/api/family-events', { method: 'POST', body, csrf: true }),
    updateFamilyEvent: (id, body) => request(`/api/family-events/${id}`, { method: 'PATCH', body, csrf: true }),
    deleteFamilyEvent: (id) => request(`/api/family-events/${id}`, { method: 'DELETE', csrf: true }),
    beautyPreferences: () => request('/api/beauty-preferences'),
    saveBeautyPreferences: (body) => request('/api/beauty-preferences', { method: 'PUT', body, csrf: true }),
    beautyLooks: (query = '') => request(`/api/beauty-looks${query}`),
    createBeautyLook: (body) => request('/api/beauty-looks', { method: 'POST', body, csrf: true }),
    updateBeautyLook: (id, body) => request(`/api/beauty-looks/${id}`, { method: 'PATCH', body, csrf: true }),
    deleteBeautyLook: (id) => request(`/api/beauty-looks/${id}`, { method: 'DELETE', csrf: true }),
    linkBeautyLook: (id, body) => request(`/api/beauty-looks/${id}/links`, { method: 'POST', body, csrf: true }),
    unlinkBeautyLook: (id, linkId) => request(`/api/beauty-looks/${id}/links/${linkId}`, { method: 'DELETE', csrf: true }),
    membershipPlans: () => request('/api/plans'),
    membershipEntitlement: () => request('/api/entitlements'),
    setMembershipEntitlement: (planCode) => request('/api/entitlements', {
      method: 'POST',
      body: { planCode, status: 'active' },
      csrf: true,
    }),
    membershipCredits: () => request('/api/credits'),
    membershipHistory: () => request('/api/credits/history'),
    membershipUsage: () => request('/api/usage/summary'),
    privacyNotice: () => request('/api/privacy/notice'),
    privacyConsent: () => request('/api/privacy/consent'),
    setPrivacyConsent: (body) => request('/api/privacy/consent', { method: 'POST', body, csrf: true }),
    privacyMedia: () => request('/api/privacy/media'),
    requestPrivacyExport: (password) => request('/api/privacy/export', { method: 'POST', body: { password }, csrf: true }),
    privacyExportStatus: (id) => request(`/api/privacy/export/${id}`),
    downloadPrivacyExport: async (id) => {
      const response = await fetchImpl(`${baseUrl}/api/privacy/export/${id}/download`, { credentials: 'include' });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { code?: string; message?: string };
        throw new AccountApiError(payload.code ?? 'request_failed', payload.message ?? 'The export download was not accepted.', response.status);
      }
      return response.blob();
    },
    privacyDeletionStatus: () => request('/api/privacy/deletion'),
    startPrivacyDeletion: () => request('/api/privacy/deletion/start', { method: 'POST', csrf: true }),
    cancelPrivacyDeletion: () => request('/api/privacy/deletion/cancel', { method: 'POST', csrf: true }),
    confirmPrivacyDeletion: (password) => request('/api/privacy/deletion/confirm', { method: 'POST', body: { password }, csrf: true }),
    privacyRetentionPreview: () => request('/api/privacy/retention/preview'),
    deleteMedia: (id) => request(`/api/media/${id}`, { method: 'DELETE', csrf: true }),
    tryOnAvailability: () => request('/api/tryon/availability'),
    listTryOnGarments: () => request('/api/tryon/garments'),
    prepareTryOnJob: (body) => request('/api/tryon/prepare', { method: 'POST', body, csrf: true }),
    createTryOnJob: (body) => request('/api/tryon/jobs', { method: 'POST', body, csrf: true }),
    getTryOnJob: (id) => request(`/api/tryon/jobs/${id}`),
    listTryOnJobs: () => request('/api/tryon/jobs'),
    listTryOnFittings: () => request('/api/tryon/fittings'),
    cancelTryOnJob: (id) => request(`/api/tryon/jobs/${id}/cancel`, { method: 'POST', csrf: true }),
    deleteTryOnJob: (id) => request(`/api/tryon/jobs/${id}`, { method: 'DELETE', csrf: true }),
    whatsappStatus: () => request('/api/whatsapp/status'),
    createWhatsAppLinkCode: () => request('/api/whatsapp/link-code', { method: 'POST', csrf: true }),
    unlinkWhatsApp: () => request('/api/whatsapp/link', { method: 'DELETE', csrf: true }),
    notifyWhatsAppNewPiece: (body) => request('/api/whatsapp/notify/new-piece', { method: 'POST', body, csrf: true }),
  };
}

export const accountApi = createAccountApi();

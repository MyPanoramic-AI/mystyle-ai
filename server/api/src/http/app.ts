import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ApiError, publicError } from '../errors.js';
import type { ApiConfig } from '../config.js';
import { pingDatabase } from '../config.js';
import type { Sql } from '../db.js';
import { RateLimiter } from '../auth/rateLimit.js';
import { clearSessionCookie, destroySession, findSession, readCookie, requireCsrf, sessionCookie, SESSION_COOKIE, safeEqual, type SessionRecord } from '../auth/sessions.js';
import { loginAccount, registerAccount } from '../domain/accounts.js';
import {
  adminMarkEmailVerified,
  assertEmailVerifiedForSensitive,
  completePasswordReset,
  confirmEmailVerification,
  issueEmailVerification,
  readEmailStatus,
  requestPasswordReset,
} from '../domain/emailSecurity.js';
import { createCaptureMailer, createDisabledMailer, listCapturedEmails, readCapturedAction } from '../email/localCapture.js';
import { createSmtpMailer } from '../email/smtpMailer.js';
import type { Mailer } from '../email/types.js';
import { getPreferences, getProfile, updatePreferences, updateProfile } from '../domain/profiles.js';
import { assertPhotoSlot, deleteProfilePhotoSlot, readProfilePhotoSlots, uploadProfilePhotoSlot } from '../domain/profilePhotos.js';
import { assertSilhouetteId, estimateSilhouetteForUser, listSilhouetteOptions, saveSilhouette } from '../domain/silhouette.js';
import { estimateSilhouetteFromPhotos } from '../ai/silhouetteVision.js';
import { createFamilyEvent, createFamilyMember, deleteFamilyEvent, deleteFamilyMember, getFamilyEvent, getFamilyMember, listFamily, listFamilyEvents, updateFamilyEvent, updateFamilyMember } from '../domain/family.js';
import {
  cancelFamilyLinkInvite,
  createFamilyLinkInvite,
  listFamilyLinkInvites,
  respondFamilyLinkInvite,
} from '../domain/familyLinks.js';
import { createLook, createPlan, createWardrobeItem, deleteLook, deletePlan, deleteSavedProduct, deleteWardrobeItem, getLook, getPlan, getWardrobeItem, listLooks, listPlans, listSavedProducts, listWardrobe, saveProduct, updateLook, updatePlan, updateWardrobeItem } from '../domain/collections.js';
import {
  CAPSULE_PALETTE,
  CAPSULE_RULES,
  buildEverydayCapsule,
  ensureStarterWardrobeBasics,
  resolveCapsuleDepartment,
  resolveEffectiveClothingGender,
  shopAudienceQueryToken,
  type CapsuleDepartment,
  type ClothingGenderId,
} from '../domain/wardrobeBasics.js';
import { departmentFromSearchQuery } from '../shop/productAudience.js';
import type { SilhouetteId } from '../domain/silhouette.js';
import { createBeautyLook, deleteBeautyLook, getBeautyLook, getBeautyPreferences, linkBeautyOutfit, listBeautyLooks, saveBeautyPreferences, unlinkBeautyOutfit, updateBeautyLook } from '../domain/beauty.js';
import { assertPurpose, cleanupExpiredMedia, deleteOwnedMedia, readOwnedMedia, saveMedia } from '../media/store.js';
import { integrationBoundaries } from '../integrations.js';
import {
  adjustCredits,
  allocateCredits,
  assignEntitlement,
  expireCredits,
  listAccountEntitlements,
  listPlans as listPublishedPlans,
  listReservations,
  prepareAuthorizedOperation,
  readCredits,
  readEntitlement,
  readUsage,
  reconcile,
  refundConsumed,
  releaseById,
  reserveCredits,
  runMonthlyAllocations,
  setBillingPolicy,
  settleOperation,
  usageTotals,
} from '../domain/membership.js';
import { hasGrantedConsent, listConsentState, readPrivacyNotice, recordConsent } from '../privacy/consent.js';
import { cancelDeletionRequest, confirmDeletion, deletionStatus, startDeletionRequest } from '../privacy/deletion.js';
import { cleanupExpiredExports, createDataExport, downloadExport, readExportJob } from '../privacy/export.js';
import { listRetentionPolicies, retentionDryRun, runRetentionCleanup } from '../privacy/retention.js';
import { loadAiConfig, type AiConfig } from '../ai/aiConfig.js';
import { createConversation, deleteConversation, listConversations, readConversation, recommendationsFor, sendMessage, stylistAvailability, usageFor } from '../ai/service.js';
import { loadVoiceConfig, type VoiceConfig } from '../ai/voiceConfig.js';
import {
  appendVoiceTranscripts,
  closeVoiceSession,
  createVoiceSession,
  voiceAvailability,
} from '../ai/voiceSessions.js';
import { createVoicePreview } from '../ai/voicePreview.js';
import { createVoiceLookVisual } from '../ai/voiceVisual.js';
import { bakeStyleAvatar } from '../ai/styleAvatar.js';
import { generateHairstylePreviews, getHairstylePreviews } from '../ai/hairstylePreviews.js';
import { generateMakeupPreviews, getMakeupPreviews } from '../ai/makeupPreviews.js';
import { saveAvatarLookPreferences } from '../domain/avatarLookPreferences.js';
import { tryOnOpinionForUser } from '../ai/tryOnOpinion.js';
import { loadWhatsAppConfig } from '../whatsapp/whatsappConfig.js';
import {
  createWhatsAppLinkCode,
  getWhatsAppLinkForUser,
  handleTwilioWhatsAppWebhook,
  notifyNewPieceYoullLike,
  unlinkWhatsApp,
  whatsappStatus,
} from '../whatsapp/service.js';
import { loadTryOnConfig, type TryOnConfig } from '../tryon/tryonConfig.js';
import {
  cancelTryOnJob,
  createTryOnJob,
  deleteTryOnJob,
  getTryOnJob,
  listTryOnFittings,
  listTryOnGarments,
  listTryOnJobs,
  prepareTryOnJob,
  tryOnAvailability,
} from '../tryon/service.js';
import { loadPushConfig, type PushConfig } from '../push/pushConfig.js';
import {
  deletePushSubscriptionForUser,
  isInAppPushEndpoint,
  listPushSubscriptionsForUser,
  upsertPushSubscription,
} from '../push/subscriptions.js';
import { acknowledgePendingPush, listPendingPushForUser } from '../push/pending.js';
import { dispatchScheduledPushTips, sendTestPushToUser } from '../push/dispatch.js';
import { createShopOrchestrator, favouriteRetailerIdsFromProfile } from '../shop/orchestrator.js';
import { hydrateCapsuleFromSelectedStores } from '../shop/capsuleHydrate.js';
import { mapSourceToUiProduct, mergeOffersByTitle } from '../shop/mapProduct.js';
import { SA_RETAILER_REGISTRY } from '../shop/retailers.js';

export interface AppDeps {
  db: Sql;
  config: ApiConfig;
  now: () => number;
  pushConfig?: PushConfig;
  rateLimiter: RateLimiter;
  aiConfig?: AiConfig;
  aiFetch?: typeof fetch;
  voiceConfig?: VoiceConfig;
  tryOnConfig?: TryOnConfig;
  tryOnFetch?: typeof fetch;
  mailer?: Mailer;
  shopFetch?: typeof fetch;
}

function securityHeaders(res: Response, page: boolean): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    page
      // Profile photo cutouts use @imgly/background-removal (WASM + workers + CDN model files).
      ? [
        "default-src 'self'",
        // blob: + wasm-unsafe-eval: @imgly/background-removal / onnxruntime-web workers.
        // unsafe-eval: required by some onnxruntime-web WASM bootstrap paths.
        "script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval' blob:",
        "worker-src 'self' blob:",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        // Voice preview Listen buttons play blob:/data: audio samples in the browser.
        "media-src 'self' blob: data:",
        "connect-src 'self' blob: data: https://staticimgly.com",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "object-src 'none'",
      ].join('; ')
      : "default-src 'none'; frame-ancestors 'none'",
  );
  // HTML must not stick on an old hashed bundle after deploys; API stays uncached.
  res.setHeader('Cache-Control', page ? 'no-cache' : 'no-store');
}

export function createApp(deps: AppDeps): express.Express {
  const shop = createShopOrchestrator(deps.db, deps.shopFetch ?? deps.aiFetch ?? fetch);
  const app = express();
  app.disable('x-powered-by');
  if (deps.config.trustProxy) app.set('trust proxy', 1);
  const pushConfig = deps.pushConfig ?? loadPushConfig();
  const mailer = deps.mailer
    ?? (deps.config.emailCaptureEnabled
      ? createCaptureMailer(deps.db, deps.now)
      : deps.config.smtp
        ? createSmtpMailer(deps.config.smtp)
        : createDisabledMailer());
  const emailSecurity = {
    appPublicUrl: deps.config.appPublicUrl,
    verificationTokenMs: deps.config.verificationTokenMs,
    resetTokenMs: deps.config.resetTokenMs,
    requireVerifiedForSensitive: deps.config.requireVerifiedForSensitive,
  };
  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: false }));
  app.use((req, res, next) => {
    securityHeaders(res, !req.path.startsWith('/api'));
    const origin = req.header('origin');
    if (origin && deps.config.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token, X-Idempotency-Key');
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD' && origin && !deps.config.allowedOrigins.includes(origin)) {
      next(new ApiError('forbidden_origin', 'That browser origin is not allowed.', 403));
      return;
    }
    next();
  });

  function current(req: Request): SessionRecord | null {
    return findSession(deps.db, readCookie(req.header('cookie'), SESSION_COOKIE), deps.now());
  }

  function requireUser(req: Request): SessionRecord {
    const session = current(req);
    if (!session) throw new ApiError('unauthorised', 'Sign in is required.', 401);
    if (req.method !== 'GET' && req.method !== 'HEAD') requireCsrf(req.header('x-csrf-token'), session);
    return session;
  }

  function limitAuth(req: Request): void {
    const client = req.ip || req.socket.remoteAddress || 'local';
    const key = `${client}:${req.path}`;
    if (!deps.rateLimiter.consume(key)) throw new ApiError('rate_limited', 'Too many attempts. Wait and try again.', 429);
  }

  function issue(res: Response, token: string): void {
    res.setHeader('Set-Cookie', sessionCookie(token, Math.floor(deps.config.sessionMs / 1000), deps.config.secureCookie));
  }

  function requireAdmin(req: Request): void {
    if (!deps.config.adminToken) throw new ApiError('admin_unavailable', 'The operator route is disabled.', 503);
    const presented = (req.header('authorization') ?? '').replace(/^Bearer /, '');
    if (!presented || !safeEqual(presented, deps.config.adminToken)) throw new ApiError('unauthorised', 'The operator route was not accepted.', 401);
  }

  function requireCron(req: Request): void {
    if (!pushConfig.cronSecret) throw new ApiError('admin_unavailable', 'Push cron is not configured.', 503);
    const presented = (req.header('authorization') ?? '').replace(/^Bearer /, '');
    if (!presented || !safeEqual(presented, pushConfig.cronSecret)) {
      throw new ApiError('unauthorised', 'The cron route was not accepted.', 401);
    }
  }

  function text(value: unknown): string {
    if (typeof value !== 'string' || value.trim().length === 0 || value.length > 120) {
      throw new ApiError('invalid_body', 'The request was not accepted.', 400);
    }
    return value.trim();
  }

  const route = (handler: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = handler(req, res);
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        (result as Promise<unknown>).catch(next);
      }
    } catch (error) {
      next(error);
    }
  };

  // Liveness: process is up. Does not prove database or storage readiness.
  app.get('/api/health', route((_req, res) => {
    res.json({ ok: true, status: 'live' });
  }));

  // Readiness: database must answer a trivial query. No paths, counts, or secrets.
  app.get('/api/ready', route((_req, res) => {
    try {
      pingDatabase(deps.db);
      res.json({
        ok: true,
        status: 'ready',
        database: 'up',
        persistence: deps.config.dataPersistence,
      });
    } catch {
      res.status(503).json({ ok: false, status: 'not_ready', database: 'unavailable' });
    }
  }));

  app.post('/api/auth/register', route(async (req, res) => {
    limitAuth(req);
    const created = registerAccount(deps.db, req.body?.email, req.body?.password, deps.now(), deps.config.sessionMs);
    issue(res, created.token);
    try {
      await issueEmailVerification({
        db: deps.db,
        mailer,
        userId: created.userId,
        config: emailSecurity,
        now: deps.now(),
        reason: 'register',
      });
    } catch {
      // Registration succeeds even if the verification message cannot be queued locally.
    }
    res.status(201).json({ userId: created.userId, csrfToken: created.csrfToken, emailVerified: false });
  }));

  app.post('/api/auth/login', route((req, res) => {
    limitAuth(req);
    const session = loginAccount(deps.db, req.body?.email, req.body?.password, deps.now(), deps.config.sessionMs);
    issue(res, session.token);
    const status = readEmailStatus(deps.db, session.userId);
    res.json({ userId: session.userId, csrfToken: session.csrfToken, emailVerified: status.emailVerified });
  }));

  app.post('/api/auth/logout', route((req, res) => {
    const session = requireUser(req);
    destroySession(deps.db, session.id);
    res.setHeader('Set-Cookie', clearSessionCookie(deps.config.secureCookie));
    res.json({ ok: true });
  }));

  app.get('/api/auth/session', route((req, res) => {
    const session = current(req);
    if (!session) throw new ApiError('unauthorised', 'Sign in is required.', 401);
    res.json({
      userId: session.userId,
      email: session.email,
      emailVerified: session.emailVerified,
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt,
    });
  }));

  app.get('/api/auth/email-status', route((req, res) => {
    const session = requireUser(req);
    res.json(readEmailStatus(deps.db, session.userId));
  }));

  app.post('/api/auth/verify-email/request', route(async (req, res) => {
    limitAuth(req);
    const session = requireUser(req);
    const result = await issueEmailVerification({
      db: deps.db,
      mailer,
      userId: session.userId,
      config: emailSecurity,
      now: deps.now(),
      reason: 'resend',
    });
    res.json({
      ok: true,
      sent: result.sent,
      message: result.sent
        ? 'If verification is still needed, a message was prepared for your email address.'
        : 'This email address is already verified.',
    });
  }));

  app.post('/api/auth/verify-email/confirm', route((req, res) => {
    limitAuth(req);
    const result = confirmEmailVerification(deps.db, req.body?.token, deps.now());
    res.json({ ok: true, emailVerified: result.emailVerified });
  }));

  app.post('/api/auth/password-reset/request', route(async (req, res) => {
    limitAuth(req);
    await requestPasswordReset({
      db: deps.db,
      mailer,
      emailRaw: req.body?.email,
      config: emailSecurity,
      now: deps.now(),
    });
    res.json({
      ok: true,
      message: 'If an account exists for that email, password reset instructions have been prepared.',
    });
  }));

  app.post('/api/auth/password-reset/confirm', route(async (req, res) => {
    limitAuth(req);
    await completePasswordReset({
      db: deps.db,
      mailer,
      tokenRaw: req.body?.token,
      passwordRaw: req.body?.password,
      config: emailSecurity,
      now: deps.now(),
    });
    res.setHeader('Set-Cookie', clearSessionCookie(deps.config.secureCookie));
    res.json({
      ok: true,
      message: 'Your password was changed. Sign in with your new password.',
    });
  }));

  if (deps.config.emailCaptureEnabled && (deps.config.appEnv === 'development' || deps.config.appEnv === 'test')) {
    function requireLoopback(req: Request): void {
      const address = req.socket.remoteAddress ?? '';
      if (address !== '127.0.0.1' && address !== '::1' && address !== '::ffff:127.0.0.1') {
        throw new ApiError('forbidden', 'The local mailbox is only available on this machine.', 403);
      }
    }

    app.get('/api/dev/mailbox', route((req, res) => {
      requireLoopback(req);
      res.json({
        messages: listCapturedEmails(deps.db).map((item) => ({
          id: item.id,
          kind: item.kind,
          recipient: item.recipient,
          subject: item.subject,
          createdAt: item.createdAt,
        })),
      });
    }));

    app.get('/api/dev/mailbox/:id/action', route((req, res) => {
      requireLoopback(req);
      const action = readCapturedAction(deps.db, String(req.params.id));
      if (!action) throw new ApiError('not_found', 'That captured message was not found.', 404);
      res.json({ id: action.id, kind: action.kind, path: action.actionPath });
    }));
  }

  app.get('/api/profile', route((req, res) => {
    res.json(getProfile(deps.db, requireUser(req).userId));
  }));
  app.put('/api/profile', route((req, res) => {
    res.json(updateProfile(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()));
  }));
  app.get('/api/profile/silhouette/options', route((_req, res) => {
    res.json({ options: listSilhouetteOptions() });
  }));
  app.post('/api/profile/silhouette/estimate', route(async (req, res) => {
    const session = requireUser(req);
    const photoScan = req.body?.photoScan;
    const fromPhotos = req.body?.fromPhotos === true;
    let estimated;
    let source: 'measurements' | 'photo_scan' = 'measurements';
    if (fromPhotos) {
      const aiConfig = deps.aiConfig ?? loadAiConfig();
      estimated = await estimateSilhouetteFromPhotos({
        db: deps.db,
        userId: session.userId,
        config: aiConfig,
        mediaDir: deps.config.mediaDir,
        fetchImpl: deps.aiFetch,
        now: deps.now,
      });
      source = 'photo_scan';
    } else if (photoScan && typeof photoScan === 'object') {
      const id = assertSilhouetteId(photoScan.id);
      const match = listSilhouetteOptions().find((item) => item.id === id)!;
      const confidence = photoScan.confidence === 'high' || photoScan.confidence === 'low' || photoScan.confidence === 'medium'
        ? photoScan.confidence
        : 'medium';
      estimated = {
        id,
        label: match.label,
        note: match.note,
        source: 'photo_scan' as const,
        confidence,
        photosReady: true,
        usedPhotoAi: false,
        disclaimer: 'Styling silhouette estimated by scanning your full-body photograph on this device — not a medical assessment. Photographs were not sent to an external AI.',
      };
      source = 'photo_scan';
    } else {
      estimated = estimateSilhouetteForUser(deps.db, session.userId);
      source = estimated.source === 'photo_scan' ? 'photo_scan' : 'measurements';
    }
    const persist = req.body?.save === true;
    const saved = persist
      ? saveSilhouette(deps.db, session.userId, estimated.id, source, deps.now())
      : null;
    res.json({
      estimate: estimated,
      saved,
      profile: persist ? getProfile(deps.db, session.userId) : undefined,
    });
  }));
  app.get('/api/profile/photos', route((req, res) => {
    res.json({
      photos: readProfilePhotoSlots(deps.db, requireUser(req).userId),
      storageConsentRequired: 'private_photo_storage',
      externalAiConsent: 'external_photo_ai',
      note: 'Private storage consent does not authorise external AI photograph processing. Photographs are not sent to FASHN, OpenAI, or Gemini.',
    });
  }));
  app.put('/api/profile/photos/:slot', route((req, res) => {
    const session = requireUser(req);
    const encoded = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    if (!/^[A-Za-z0-9+/=\r\n]+$/.test(encoded)) throw new ApiError('invalid_image', 'The image payload was not accepted.', 400);
    const result = uploadProfilePhotoSlot({
      db: deps.db,
      mediaDir: deps.config.mediaDir,
      userId: session.userId,
      slot: assertPhotoSlot(req.params.slot),
      bytes: Buffer.from(encoded, 'base64'),
      now: deps.now(),
      maxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
    });
    res.status(201).json(result);
  }));
  app.delete('/api/profile/photos/:slot', route((req, res) => {
    res.json(deleteProfilePhotoSlot({
      db: deps.db,
      mediaDir: deps.config.mediaDir,
      userId: requireUser(req).userId,
      slot: assertPhotoSlot(req.params.slot),
      now: deps.now(),
    }));
  }));
  app.get('/api/preferences', route((req, res) => {
    res.json(getPreferences(deps.db, requireUser(req).userId));
  }));
  app.put('/api/preferences', route((req, res) => {
    res.json(updatePreferences(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()));
  }));

  // Browser Web Push
  app.get('/api/push/status', route((req, res) => {
    const user = requireUser(req);
    const subs = listPushSubscriptionsForUser(deps.db, user.userId);
    const channels = Array.from(new Set(subs.map((sub) => (isInAppPushEndpoint(sub.endpoint) ? 'in_app' : 'web_push'))));
    res.json({
      enabled: pushConfig.enabled,
      publicKey: pushConfig.publicKey,
      subscribed: subs.length > 0,
      subscriptionCount: subs.length,
      channels,
    });
  }));
  app.get('/api/push/vapid-public-key', route((_req, res) => {
    if (!pushConfig.enabled || !pushConfig.publicKey) {
      throw new ApiError('push_disabled', 'Browser push is not configured on this server.', 503);
    }
    res.json({ publicKey: pushConfig.publicKey });
  }));
  app.post('/api/push/subscribe', route((req, res) => {
    const user = requireUser(req);
    if (!pushConfig.enabled) throw new ApiError('push_disabled', 'Browser push is not configured on this server.', 503);
    const saved = upsertPushSubscription(
      deps.db,
      user.userId,
      req.body ?? {},
      deps.now(),
      req.header('user-agent'),
    );
    res.status(201).json({
      ok: true,
      id: saved.id,
      endpoint: saved.endpoint,
      channel: isInAppPushEndpoint(saved.endpoint) ? 'in_app' : 'web_push',
    });
  }));
  app.delete('/api/push/subscribe', route((req, res) => {
    const user = requireUser(req);
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (!endpoint) throw new ApiError('bad_request', 'An endpoint is required to unsubscribe.', 400);
    res.json(deletePushSubscriptionForUser(deps.db, user.userId, endpoint));
  }));
  app.get('/api/push/pending', route((req, res) => {
    const user = requireUser(req);
    res.json({ alerts: listPendingPushForUser(deps.db, user.userId) });
  }));
  app.post('/api/push/pending/ack', route((req, res) => {
    const user = requireUser(req);
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    res.json(acknowledgePendingPush(deps.db, user.userId, ids, deps.now()));
  }));
  app.post('/api/push/test', route(async (req, res) => {
    const user = requireUser(req);
    const result = await sendTestPushToUser({
      db: deps.db,
      config: pushConfig,
      userId: user.userId,
      now: deps.now(),
    });
    res.json(result);
  }));
  app.post('/api/cron/push-tips', route(async (req, res) => {
    requireCron(req);
    if (!pushConfig.enabled) throw new ApiError('push_disabled', 'Browser push is not configured on this server.', 503);
    const result = await dispatchScheduledPushTips({
      db: deps.db,
      config: pushConfig,
      now: deps.now(),
    });
    res.json({ ok: true, ...result });
  }));
  app.post('/api/admin/push/dispatch', route(async (req, res) => {
    requireAdmin(req);
    if (!pushConfig.enabled) throw new ApiError('push_disabled', 'Browser push is not configured on this server.', 503);
    const result = await dispatchScheduledPushTips({
      db: deps.db,
      config: pushConfig,
      now: deps.now(),
    });
    res.json({ ok: true, ...result });
  }));

  app.get('/api/family', route((req, res) => res.json({ members: listFamily(deps.db, requireUser(req).userId) })));
  app.post('/api/family', route((req, res) => {
    res.status(201).json(createFamilyMember(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()));
  }));
  app.get('/api/family/link-invites', route((req, res) => {
    res.json(listFamilyLinkInvites(deps.db, requireUser(req).userId, deps.now()));
  }));
  app.post('/api/family/link-invites', route(async (req, res) => {
    res.status(201).json(await createFamilyLinkInvite(
      deps.db,
      requireUser(req).userId,
      req.body ?? {},
      deps.now(),
      mailer,
      deps.config.appPublicUrl,
    ));
  }));
  app.post('/api/family/link-invites/:id/accept', route((req, res) => {
    res.json(respondFamilyLinkInvite(deps.db, requireUser(req).userId, String(req.params.id), 'accepted', deps.now()));
  }));
  app.post('/api/family/link-invites/:id/decline', route((req, res) => {
    res.json(respondFamilyLinkInvite(deps.db, requireUser(req).userId, String(req.params.id), 'declined', deps.now()));
  }));
  app.delete('/api/family/link-invites/:id', route((req, res) => {
    res.json(cancelFamilyLinkInvite(deps.db, requireUser(req).userId, String(req.params.id), deps.now()));
  }));
  app.get('/api/family/:id', route((req, res) => res.json(getFamilyMember(deps.db, requireUser(req).userId, String(req.params.id)))));
  app.patch('/api/family/:id', route((req, res) => {
    res.json(updateFamilyMember(deps.db, requireUser(req).userId, String(req.params.id), req.body ?? {}, deps.now()));
  }));
  app.delete('/api/family/:id', route((req, res) => {
    deleteFamilyMember(deps.db, requireUser(req).userId, String(req.params.id));
    res.json({ ok: true });
  }));

  app.get('/api/family-events', route((req, res) => res.json({ events: listFamilyEvents(deps.db, requireUser(req).userId) })));
  app.post('/api/family-events', route((req, res) => res.status(201).json(createFamilyEvent(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()))));
  app.get('/api/family-events/:id', route((req, res) => res.json(getFamilyEvent(deps.db, requireUser(req).userId, String(req.params.id)))));
  app.patch('/api/family-events/:id', route((req, res) => res.json(updateFamilyEvent(deps.db, requireUser(req).userId, String(req.params.id), req.body ?? {}, deps.now()))));
  app.delete('/api/family-events/:id', route((req, res) => {
    deleteFamilyEvent(deps.db, requireUser(req).userId, String(req.params.id));
    res.json({ ok: true });
  }));

  app.get('/api/beauty-preferences', route((req, res) => res.json(getBeautyPreferences(deps.db, requireUser(req).userId))));
  app.put('/api/beauty-preferences', route((req, res) => res.json(saveBeautyPreferences(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()))));
  app.get('/api/beauty-looks', route((req, res) => res.json({ looks: listBeautyLooks(deps.db, requireUser(req).userId, req.query) })));
  app.post('/api/beauty-looks', route((req, res) => res.status(201).json(createBeautyLook(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()))));
  app.post('/api/beauty-looks/:id/links', route((req, res) => res.status(201).json(linkBeautyOutfit(deps.db, requireUser(req).userId, String(req.params.id), req.body ?? {}))));
  app.delete('/api/beauty-looks/:id/links/:linkId', route((req, res) => res.json(unlinkBeautyOutfit(deps.db, requireUser(req).userId, String(req.params.id), String(req.params.linkId)))));
  app.get('/api/beauty-looks/:id', route((req, res) => res.json(getBeautyLook(deps.db, requireUser(req).userId, String(req.params.id)))));
  app.patch('/api/beauty-looks/:id', route((req, res) => res.json(updateBeautyLook(deps.db, requireUser(req).userId, String(req.params.id), req.body ?? {}, deps.now()))));
  app.delete('/api/beauty-looks/:id', route((req, res) => {
    deleteBeautyLook(deps.db, requireUser(req).userId, String(req.params.id));
    res.json({ ok: true });
  }));

  app.get('/api/wardrobe', route((req, res) => {
    const user = requireUser(req);
    const profile = getProfile(deps.db, user.userId);
    ensureStarterWardrobeBasics(deps.db, user.userId, profile, deps.now());
    res.json({ items: listWardrobe(deps.db, user.userId) });
  }));
  app.get('/api/wardrobe/capsule', route(async (req, res) => {
    const user = requireUser(req);
    let sizes: { tops?: unknown; bottoms?: unknown; dress?: unknown; shoe?: unknown } = {};
    let profile: Record<string, unknown> | null = null;
    try {
      profile = getProfile(deps.db, user.userId) as Record<string, unknown>;
      if (profile.sizes && typeof profile.sizes === 'object') {
        sizes = profile.sizes as { tops?: unknown; bottoms?: unknown; dress?: unknown; shoe?: unknown };
      }
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'not_found')) throw error;
    }
    const storedClothingGender = typeof profile?.clothingGender === 'string'
      ? profile.clothingGender as ClothingGenderId
      : null;
    const dressPreference = typeof profile?.dressPreference === 'string' ? profile.dressPreference : null;
    const preferredShoeStyles = Array.isArray(profile?.preferredShoeStyles)
      ? profile.preferredShoeStyles.filter((item): item is string => typeof item === 'string')
      : [];
    const clothingGender = resolveEffectiveClothingGender({
      clothingGender: storedClothingGender,
      dressPreference,
      preferredShoeStyles,
    });
    const bodyShape = typeof profile?.bodyShape === 'string'
      ? profile.bodyShape as SilhouetteId
      : null;
    const bodyShapeLabel = typeof profile?.bodyShapeLabel === 'string' ? profile.bodyShapeLabel : null;
    const capsule = buildEverydayCapsule({
      sizes: {
        tops: typeof sizes.tops === 'string' ? sizes.tops : null,
        bottoms: typeof sizes.bottoms === 'string' ? sizes.bottoms : null,
        dress: typeof sizes.dress === 'string' ? sizes.dress : null,
        shoe: typeof sizes.shoe === 'string' ? sizes.shoe : null,
      },
      clothingGender,
      bodyShape,
      bodyShapeLabel,
      dressPreference,
    });
    const ownedByName = new Map(
      (listWardrobe(deps.db, user.userId) as { id?: string; name?: string }[])
        .filter((item) => item.id && item.name)
        .map((item) => [item.name as string, item.id as string]),
    );
    const retailers = favouriteRetailerIdsFromProfile(profile);
    const hydrated = await hydrateCapsuleFromSelectedStores(
      shop,
      capsule.pieces,
      retailers,
      ownedByName,
      {
        audienceToken: shopAudienceQueryToken(clothingGender),
        department: capsule.department,
      },
    );
    res.json({
      style: null,
      title: capsule.title,
      department: capsule.department,
      clothingGender,
      bodyShape,
      bodyShapeLabel,
      silhouetteGuidance: capsule.silhouetteGuidance,
      bodyShapeNote: typeof profile?.bodyShapeNote === 'string' ? profile.bodyShapeNote : null,
      rules: CAPSULE_RULES,
      palette: CAPSULE_PALETTE,
      retailersQueried: hydrated.retailersQueried,
      shopNote: hydrated.shopNote,
      pieces: hydrated.pieces,
    });
  }));
  app.post('/api/wardrobe', route((req, res) => {
    res.status(201).json(createWardrobeItem(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()));
  }));
  app.get('/api/wardrobe/:id', route((req, res) => res.json(getWardrobeItem(deps.db, requireUser(req).userId, String(req.params.id)))));
  app.patch('/api/wardrobe/:id', route((req, res) => {
    res.json(updateWardrobeItem(deps.db, requireUser(req).userId, String(req.params.id), req.body ?? {}, deps.now()));
  }));
  app.delete('/api/wardrobe/:id', route((req, res) => {
    deleteWardrobeItem(deps.db, requireUser(req).userId, String(req.params.id));
    res.json({ ok: true });
  }));

  app.get('/api/looks', route((req, res) => res.json({ looks: listLooks(deps.db, requireUser(req).userId) })));
  app.post('/api/looks', route((req, res) => {
    const created = createLook(deps.db, requireUser(req).userId, req.body ?? {}, deps.now());
    res.status(created.duplicate ? 200 : 201).json(created);
  }));
  app.get('/api/looks/:id', route((req, res) => res.json(getLook(deps.db, requireUser(req).userId, String(req.params.id)))));
  app.patch('/api/looks/:id', route((req, res) => res.json(updateLook(deps.db, requireUser(req).userId, String(req.params.id), req.body ?? {}, deps.now()))));
  app.delete('/api/looks/:id', route((req, res) => {
    deleteLook(deps.db, requireUser(req).userId, String(req.params.id));
    res.json({ ok: true });
  }));

  app.get('/api/outfit-plans', route((req, res) => res.json({ plans: listPlans(deps.db, requireUser(req).userId) })));
  app.get('/api/outfit-plans/:id', route((req, res) => res.json(getPlan(deps.db, requireUser(req).userId, String(req.params.id)))));
  app.post('/api/outfit-plans', route((req, res) => res.status(201).json(createPlan(deps.db, requireUser(req).userId, req.body ?? {}, deps.now()))));
  app.patch('/api/outfit-plans/:id', route((req, res) => res.json(updatePlan(deps.db, requireUser(req).userId, String(req.params.id), req.body ?? {}, deps.now()))));
  app.delete('/api/outfit-plans/:id', route((req, res) => {
    deletePlan(deps.db, requireUser(req).userId, String(req.params.id));
    res.json({ ok: true });
  }));

  app.get('/api/saved-products', route((req, res) => res.json({ products: listSavedProducts(deps.db, requireUser(req).userId) })));
  app.post('/api/saved-products', route((req, res) => {
    const saved = saveProduct(deps.db, requireUser(req).userId, req.body ?? {}, deps.now());
    res.status(saved.duplicate ? 200 : 201).json(saved);
  }));
  app.delete('/api/saved-products/:id', route((req, res) => {
    deleteSavedProduct(deps.db, requireUser(req).userId, String(req.params.id));
    res.json({ ok: true });
  }));

  app.get('/api/shop/retailers', route((_req, res) => {
    res.json({
      retailers: SA_RETAILER_REGISTRY.map((row) => ({
        id: row.id,
        name: row.name,
        storefrontUrl: row.storefrontUrl,
        family: row.family,
      })),
    });
  }));

  app.get('/api/shop/connectors', route((_req, res) => {
    res.json({
      connectors: shop.connectors(),
      shoppingAvailability: shop.anyLiveHealthy() ? 'ready' : 'degraded',
    });
  }));

  app.get('/api/shop/search', route(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' && req.query.category !== 'All'
      ? req.query.category
      : null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(48, Math.max(1, Number(req.query.pageSize) || 24));
    let retailers: string[] = [];
    let department: CapsuleDepartment | null = null;
    if (typeof req.query.retailers === 'string' && req.query.retailers.trim()) {
      retailers = req.query.retailers.split(',').map((part) => part.trim()).filter(Boolean);
    }
    const session = current(req);
    if (session) {
      try {
        const profile = getProfile(deps.db, session.userId) as Record<string, unknown>;
        if (!retailers.length) {
          retailers = favouriteRetailerIdsFromProfile(profile);
        }
        const storedClothingGender = typeof profile.clothingGender === 'string'
          ? profile.clothingGender as ClothingGenderId
          : null;
        const dressPreference = typeof profile.dressPreference === 'string' ? profile.dressPreference : null;
        const preferredShoeStyles = Array.isArray(profile.preferredShoeStyles)
          ? profile.preferredShoeStyles.filter((item): item is string => typeof item === 'string')
          : [];
        const clothingGender = resolveEffectiveClothingGender({
          clothingGender: storedClothingGender,
          dressPreference,
          preferredShoeStyles,
        });
        const fromProfile = resolveCapsuleDepartment(clothingGender);
        department = fromProfile === 'unisex' ? null : fromProfile;
      } catch {
        // Anonymous / missing profile — fall through to query-based department.
      }
    }
    // Discover/Shop queries that already say "women" must never return menswear,
    // even when clothingGender is still prefer-not-to-say.
    const fromQuery = departmentFromSearchQuery(q);
    if (fromQuery) department = fromQuery;
    if (!q) {
      res.json({
        products: [],
        fromCache: false,
        retailersQueried: retailers,
        retailersSucceeded: [],
        retailersFailed: [],
        usedDemoFallback: false,
        query: q,
        department,
      });
      return;
    }
    const result = await shop.search({ q, retailers, category, page, pageSize, department });
    const mapped = mergeOffersByTitle(result.products.map(mapSourceToUiProduct));
    res.json({
      ...result,
      products: mapped,
      query: q,
      page,
      pageSize,
      department,
    });
  }));

  app.get('/api/shop/products/:retailer/:externalId', route(async (req, res) => {
    const retailer = String(req.params.retailer);
    const externalId = decodeURIComponent(String(req.params.externalId));
    const product = await shop.getProduct(retailer, externalId);
    if (!product) throw new ApiError('not_found', 'That shop listing was not found.', 404);
    res.json({ product: mapSourceToUiProduct(product) });
  }));

  app.post('/api/media', route((req, res) => {
    const session = requireUser(req);
    if (!hasGrantedConsent(deps.db, session.userId, 'private_photo_storage')) {
      throw new ApiError(
        'private_photo_consent_required',
        'Grant private photograph storage consent before uploading private media. This does not authorise external AI processing.',
        403,
      );
    }
    const encoded = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    if (!/^[A-Za-z0-9+/=\r\n]+$/.test(encoded)) throw new ApiError('invalid_image', 'The image payload was not accepted.', 400);
    const saved = saveMedia({
      db: deps.db,
      mediaDir: deps.config.mediaDir,
      userId: session.userId,
      bytes: Buffer.from(encoded, 'base64'),
      purpose: assertPurpose(req.body?.purpose),
      now: deps.now(),
      maxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
    });
    res.status(201).json(saved);
  }));
  app.get('/api/media/:id', route((req, res) => {
    const file = readOwnedMedia(deps.db, deps.config.mediaDir, requireUser(req).userId, String(req.params.id));
    res.setHeader('Content-Type', file.contentType);
    res.send(file.bytes);
  }));
  app.delete('/api/media/:id', route((req, res) => {
    deleteOwnedMedia(deps.db, deps.config.mediaDir, requireUser(req).userId, String(req.params.id), deps.now());
    res.json({ ok: true });
  }));
  app.post('/api/media/cleanup', route((req, res) => {
    const session = requireUser(req);
    res.json({ removed: cleanupExpiredMedia(deps.db, deps.config.mediaDir, deps.now(), session.userId) });
  }));

  app.get('/api/plans', route((req, res) => {
    requireUser(req);
    res.json({ plans: listPublishedPlans(deps.db), paymentsEnabled: false });
  }));
  app.get('/api/entitlements', route((req, res) => {
    const userId = requireUser(req).userId;
    const current = readEntitlement(deps.db, userId, deps.now());
    const rows = deps.db.prepare(
      'SELECT id, plan_code AS planCode, status, effective_from AS effectiveFrom, effective_to AS effectiveTo, source FROM subscription_entitlements WHERE user_id = ?',
    ).all(userId);
    res.json({ entitlements: rows, current: current.entitlement, paid: false });
  }));
  app.post('/api/entitlements', route((req, res) => {
    const session = requireUser(req);
    // Live card billing is not connected. Customers may only keep or return to Free.
    // Personal / Family must not be self-assigned until a payment provider grants them.
    const planCode = text(req.body?.planCode);
    if (planCode !== 'FREE') {
      res.status(403).json({
        code: 'paid_plan_forbidden',
        message: 'Paid plans cannot be activated until live payments are connected. Your Free entitlement is unchanged.',
      });
      return;
    }
    const assigned = assignEntitlement(deps.db, {
      userId: session.userId,
      planCode: 'FREE',
      status: typeof req.body?.status === 'string' ? req.body.status : 'active',
      effectiveTo: typeof req.body?.effectiveTo === 'string' ? req.body.effectiveTo : null,
      actor: 'customer_provisional',
    }, deps.now());
    const current = readEntitlement(deps.db, session.userId, deps.now());
    res.json({ ...assigned, current: current.entitlement, paid: false, paymentsEnabled: false });
  }));
  app.get('/api/credits', route((req, res) => {
    res.json(readCredits(deps.db, requireUser(req).userId));
  }));
  app.get('/api/credits/history', route((req, res) => {
    const credits = readCredits(deps.db, requireUser(req).userId);
    res.json({ entries: credits.entries, balance: credits.balance, unit: credits.unit });
  }));
  app.post('/api/credits/allocate', route((req, res) => {
    requireUser(req);
    res.status(403).json({ code: 'credit_grant_forbidden', message: 'A customer cannot grant credits.' });
  }));
  app.get('/api/usage/summary', route((req, res) => {
    res.json(readUsage(deps.db, requireUser(req).userId));
  }));

  app.get('/api/privacy/notice', route((req, res) => {
    requireUser(req);
    res.json(readPrivacyNotice(deps.db));
  }));
  app.get('/api/privacy/consent', route((req, res) => {
    res.json(listConsentState(deps.db, requireUser(req).userId));
  }));
  app.post('/api/privacy/consent', route((req, res) => {
    const session = requireUser(req);
    res.json(recordConsent(deps.db, {
      userId: session.userId,
      purpose: text(req.body?.purpose),
      granted: req.body?.granted === true,
      captureMethod: text(req.body?.captureMethod ?? 'settings_toggle'),
      evidence: typeof req.body?.evidence === 'object' && req.body?.evidence && !Array.isArray(req.body.evidence)
        ? req.body.evidence as Record<string, unknown>
        : undefined,
    }, deps.now()));
  }));
  app.get('/api/privacy/media', route((req, res) => {
    const userId = requireUser(req).userId;
    const items = deps.db.prepare(
      `SELECT id, purpose, content_type AS contentType, byte_size AS byteSize, created_at AS createdAt, retain_until AS retainUntil
       FROM media_assets WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC`,
    ).all(userId);
    res.json({
      items,
      externalPhotoAiActive: false,
      note: 'Private photographs stay on this account service. External AI image processing is not active.',
    });
  }));
  app.post('/api/privacy/export', route((req, res) => {
    const session = requireUser(req);
    assertEmailVerifiedForSensitive(deps.db, session.userId, deps.config.requireVerifiedForSensitive);
    res.status(201).json(createDataExport(deps.db, {
      userId: session.userId,
      password: req.body?.password,
      mediaDir: deps.config.mediaDir,
      exportsDir: deps.config.exportsDir,
    }, deps.now()));
  }));
  app.get('/api/privacy/export/:id', route((req, res) => {
    res.json(readExportJob(deps.db, requireUser(req).userId, String(req.params.id), deps.now()));
  }));
  app.get('/api/privacy/export/:id/download', route((req, res) => {
    const session = requireUser(req);
    const file = downloadExport(deps.db, {
      userId: session.userId,
      exportId: String(req.params.id),
      exportsDir: deps.config.exportsDir,
    }, deps.now());
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.send(file.bytes);
  }));
  app.get('/api/privacy/deletion', route((req, res) => {
    res.json(deletionStatus(deps.db, requireUser(req).userId));
  }));
  app.post('/api/privacy/deletion/start', route((req, res) => {
    const session = requireUser(req);
    assertEmailVerifiedForSensitive(deps.db, session.userId, deps.config.requireVerifiedForSensitive);
    const started = startDeletionRequest(deps.db, session.userId, deps.now());
    res.status((started as { duplicate?: boolean }).duplicate ? 200 : 201).json(started);
  }));
  app.post('/api/privacy/deletion/cancel', route((req, res) => {
    res.json(cancelDeletionRequest(deps.db, requireUser(req).userId, deps.now()));
  }));
  app.post('/api/privacy/deletion/confirm', route((req, res) => {
    const session = requireUser(req);
    assertEmailVerifiedForSensitive(deps.db, session.userId, deps.config.requireVerifiedForSensitive);
    const result = confirmDeletion(deps.db, {
      userId: session.userId,
      password: req.body?.password,
      mediaDir: deps.config.mediaDir,
      exportsDir: deps.config.exportsDir,
    }, deps.now());
    res.setHeader('Set-Cookie', clearSessionCookie(deps.config.secureCookie));
    res.json(result);
  }));
  app.get('/api/privacy/retention/preview', route((req, res) => {
    const session = requireUser(req);
    res.json(retentionDryRun(deps.db, {
      mediaDir: deps.config.mediaDir,
      exportsDir: deps.config.exportsDir,
      now: deps.now(),
      userId: session.userId,
    }));
  }));
  app.post('/api/admin/retention/dry-run', route((req, res) => {
    requireAdmin(req);
    res.json(retentionDryRun(deps.db, {
      mediaDir: deps.config.mediaDir,
      exportsDir: deps.config.exportsDir,
      now: deps.now(),
    }));
  }));
  app.post('/api/admin/retention/cleanup', route((req, res) => {
    requireAdmin(req);
    res.json(runRetentionCleanup(deps.db, {
      mediaDir: deps.config.mediaDir,
      exportsDir: deps.config.exportsDir,
      now: deps.now(),
      enabled: deps.config.retentionCleanupEnabled,
      allowDestructive: req.body?.confirmDestructive === true,
    }));
  }));
  app.post('/api/admin/exports/expire', route((req, res) => {
    requireAdmin(req);
    res.json({ expired: cleanupExpiredExports(deps.db, deps.config.exportsDir, deps.now()) });
  }));
  app.get('/api/admin/retention/policies', route((req, res) => {
    requireAdmin(req);
    res.json({ policies: listRetentionPolicies(deps.db), cleanupEnabled: deps.config.retentionCleanupEnabled });
  }));

  app.get('/api/integrations', route((req, res) => {
    requireUser(req);
    res.json(integrationBoundaries);
  }));

  const tryOnConfig = deps.tryOnConfig ?? loadTryOnConfig();
  app.get('/api/tryon/availability', route((req, res) => {
    res.json(tryOnAvailability(deps.db, requireUser(req).userId, tryOnConfig));
  }));
  app.get('/api/tryon/garments', route((req, res) => {
    res.json(listTryOnGarments(deps.db, requireUser(req).userId));
  }));
  app.post('/api/tryon/prepare', route(async (req, res) => {
    const session = requireUser(req);
    res.json(await prepareTryOnJob({
      db: deps.db,
      mediaDir: deps.config.mediaDir,
      staticDir: deps.config.staticDir,
      appPublicUrl: deps.config.appPublicUrl,
      userId: session.userId,
      body: req.body ?? {},
      now: deps.now(),
      maxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
      config: tryOnConfig,
      fetchImpl: deps.tryOnFetch,
    }));
  }));
  app.get('/api/tryon/jobs', route((req, res) => {
    res.json({ jobs: listTryOnJobs(deps.db, requireUser(req).userId) });
  }));
  app.get('/api/tryon/fittings', route((req, res) => {
    res.json({ fittings: listTryOnFittings(deps.db, requireUser(req).userId) });
  }));
  app.post('/api/tryon/jobs', route(async (req, res) => {
    const session = requireUser(req);
    const created = await createTryOnJob({
      db: deps.db,
      mediaDir: deps.config.mediaDir,
      staticDir: deps.config.staticDir,
      appPublicUrl: deps.config.appPublicUrl,
      userId: session.userId,
      body: req.body ?? {},
      now: deps.now(),
      maxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
      config: tryOnConfig,
      fetchImpl: deps.tryOnFetch,
    });
    res.status(created.duplicate ? 200 : 201).json(created);
  }));
  app.get('/api/tryon/jobs/:id', route((req, res) => {
    res.json(getTryOnJob(deps.db, requireUser(req).userId, String(req.params.id)));
  }));
  app.post('/api/tryon/jobs/:id/cancel', route((req, res) => {
    res.json(cancelTryOnJob(deps.db, requireUser(req).userId, String(req.params.id), deps.now()));
  }));
  app.delete('/api/tryon/jobs/:id', route((req, res) => {
    const session = requireUser(req);
    res.json(deleteTryOnJob({
      db: deps.db,
      mediaDir: deps.config.mediaDir,
      userId: session.userId,
      id: String(req.params.id),
      now: deps.now(),
    }));
  }));

  const aiConfig = deps.aiConfig ?? loadAiConfig();
  const voiceConfig = deps.voiceConfig ?? loadVoiceConfig();
  app.post('/api/profile/style-avatar', route(async (req, res) => {
    const session = requireUser(req);
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const result = await bakeStyleAvatar({
      db: deps.db,
      userId: session.userId,
      config: aiConfig,
      mediaDir: deps.config.mediaDir,
      mediaMaxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
      fetchImpl: deps.aiFetch,
      now: deps.now,
      hairstyles: body.hairstyles,
      makeups: body.makeups,
    });
    res.status(201).json(result);
  }));
  app.get('/api/profile/hairstyle-previews', route((req, res) => {
    const session = requireUser(req);
    const cache = getHairstylePreviews(deps.db, session.userId);
    res.json({ previews: cache });
  }));
  app.post('/api/profile/hairstyle-previews', route(async (req, res) => {
    const session = requireUser(req);
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const result = await generateHairstylePreviews({
      db: deps.db,
      userId: session.userId,
      config: aiConfig,
      mediaDir: deps.config.mediaDir,
      mediaMaxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
      fetchImpl: deps.aiFetch,
      now: deps.now,
      force: body.force === true,
    });
    res.status(201).json({ previews: result });
  }));
  app.get('/api/profile/makeup-previews', route((req, res) => {
    const session = requireUser(req);
    const cache = getMakeupPreviews(deps.db, session.userId);
    res.json({ previews: cache });
  }));
  app.post('/api/profile/makeup-previews', route(async (req, res) => {
    const session = requireUser(req);
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const result = await generateMakeupPreviews({
      db: deps.db,
      userId: session.userId,
      config: aiConfig,
      mediaDir: deps.config.mediaDir,
      mediaMaxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
      fetchImpl: deps.aiFetch,
      now: deps.now,
      force: body.force === true,
    });
    res.status(201).json({ previews: result });
  }));
  app.put('/api/profile/avatar-look-preferences', route((req, res) => {
    const session = requireUser(req);
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const result = saveAvatarLookPreferences({
      db: deps.db,
      userId: session.userId,
      hairstyles: body.hairstyles,
      makeups: body.makeups,
      now: deps.now(),
    });
    res.json(result);
  }));
  const aiLimiter = new RateLimiter(aiConfig.messageRateLimit, aiConfig.messageRateWindowMs, deps.now);
  const stylist = {
    db: deps.db,
    config: aiConfig,
    now: deps.now,
    limiter: aiLimiter,
    fetchImpl: deps.aiFetch,
    mediaDir: deps.config.mediaDir,
    mediaMaxBytes: deps.config.mediaMaxBytes,
    retentionMs: deps.config.retentionMs,
  };

  app.get('/api/stylist/availability', route((req, res) => {
    requireUser(req);
    res.json({
      ...stylistAvailability(aiConfig),
      voice: voiceAvailability(voiceConfig),
    });
  }));
  app.get('/api/stylist/voice/availability', route((req, res) => {
    requireUser(req);
    res.json(voiceAvailability(voiceConfig));
  }));
  app.post('/api/stylist/voice/preview', route(async (req, res) => {
    // requireUser already enforces CSRF for POST.
    const userId = requireUser(req).userId;
    const voice = typeof req.body?.voice === 'string' ? req.body.voice : '';
    const stylistName = typeof req.body?.stylistName === 'string'
      ? req.body.stylistName
      : (getProfile(deps.db, userId).stylistName as string | undefined);
    const preview = await createVoicePreview({
      voice,
      stylistName,
      fetchImpl: deps.aiFetch,
      apiKey: voiceConfig.apiKey,
    });
    res.setHeader('Content-Type', preview.contentType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Voice-Preview', preview.voice);
    res.setHeader('X-Voice-Preview-Cached', preview.cached ? '1' : '0');
    res.setHeader('Content-Length', String(preview.bytes.length));
    res.end(preview.bytes);
  }));
  app.post('/api/stylist/voice/sessions', route(async (req, res) => {
    const userId = requireUser(req).userId;
    const sdp = typeof req.body?.sdp === 'string' ? req.body.sdp : '';
    if (!sdp.trim() || sdp.length > 64 * 1024) {
      throw new ApiError('bad_request', 'An SDP offer is required.', 400);
    }
    const conversationId = typeof req.body?.conversationId === 'string' ? req.body.conversationId : null;
    const audioVoice = typeof req.body?.audioVoice === 'string' ? req.body.audioVoice : null;
    const result = await createVoiceSession({
      db: deps.db,
      userId,
      sdp,
      conversationId,
      audioVoice,
      config: voiceConfig,
      fetchImpl: deps.aiFetch,
      now: deps.now,
    });
    res.status(201).json(result);
  }));
  app.post('/api/stylist/voice/sessions/:id/close', route((req, res) => {
    const userId = requireUser(req).userId;
    const durationSeconds = typeof req.body?.durationSeconds === 'number' ? req.body.durationSeconds : null;
    const providerUsageSeconds = typeof req.body?.providerUsageSeconds === 'number' ? req.body.providerUsageSeconds : null;
    const result = closeVoiceSession({
      db: deps.db,
      userId,
      sessionId: String(req.params.id),
      durationSeconds,
      providerUsageSeconds,
      config: voiceConfig,
      now: deps.now,
    });
    res.json(result);
  }));
  app.post('/api/stylist/conversations/:id/voice-transcripts', route((req, res) => {
    const userId = requireUser(req).userId;
    const turnsRaw = Array.isArray(req.body?.turns) ? req.body.turns as unknown[] : [];
    const turns = turnsRaw.map((item) => {
      const row = item && typeof item === 'object' ? item as Record<string, unknown> : {};
      return {
        role: row.role === 'assistant' ? 'assistant' as const : 'user' as const,
        content: typeof row.content === 'string' ? row.content : '',
        idempotencyKey: typeof row.idempotencyKey === 'string' ? row.idempotencyKey : null,
      };
    });
    res.status(201).json(appendVoiceTranscripts({
      db: deps.db,
      userId,
      conversationId: String(req.params.id),
      turns,
      now: deps.now,
    }));
  }));
  app.post('/api/stylist/conversations/:id/voice-visual', route(async (req, res) => {
    const userId = requireUser(req).userId;
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
    const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim().toLowerCase() : '';
    const mode = modeRaw === 'new' || modeRaw === 'edit' ? modeRaw : null;
    const outfit = req.body?.outfit && typeof req.body.outfit === 'object' ? req.body.outfit : null;
    const result = await createVoiceLookVisual({
      db: deps.db,
      userId,
      conversationId: String(req.params.id),
      prompt,
      mode,
      outfit,
      config: aiConfig,
      mediaDir: deps.config.mediaDir,
      mediaMaxBytes: deps.config.mediaMaxBytes,
      retentionMs: deps.config.retentionMs,
      fetchImpl: deps.aiFetch,
      now: deps.now,
    });
    res.status(201).json(result);
  }));
  app.get('/api/stylist/usage', route((req, res) => {
    res.json(usageFor(deps.db, requireUser(req).userId));
  }));
  app.get('/api/stylist/conversations', route((req, res) => {
    res.json({ conversations: listConversations(deps.db, requireUser(req).userId) });
  }));
  app.post('/api/stylist/conversations', route((req, res) => {
    res.status(201).json(createConversation(deps.db, requireUser(req).userId, deps.now()));
  }));
  app.get('/api/stylist/conversations/:id', route((req, res) => {
    res.json(readConversation(deps.db, requireUser(req).userId, String(req.params.id)));
  }));
  app.get('/api/stylist/conversations/:id/recommendations', route((req, res) => {
    res.json({ recommendations: recommendationsFor(deps.db, requireUser(req).userId, String(req.params.id)) });
  }));
  app.delete('/api/stylist/conversations/:id', route((req, res) => {
    deleteConversation(deps.db, requireUser(req).userId, String(req.params.id));
    res.status(204).end();
  }));
  app.post('/api/stylist/conversations/:id/messages', route((req, res) => {
    const userId = requireUser(req).userId;
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    const mediaIds = Array.isArray(req.body?.mediaIds)
      ? (req.body.mediaIds as unknown[]).filter((id): id is string => typeof id === 'string').slice(0, 2)
      : [];
    return sendMessage(
      stylist,
      userId,
      String(req.params.id),
      text,
      req.header('x-idempotency-key') ?? null,
      mediaIds,
    ).then((message) => {
      res.status(201).json({ message });
    });
  }));
  app.post('/api/stylist/try-on-opinion', route(async (req, res) => {
    const userId = requireUser(req).userId;
    const opinion = await tryOnOpinionForUser(stylist, userId, (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {});
    res.json(opinion);
  }));

  const whatsappConfig = loadWhatsAppConfig();
  app.get('/api/whatsapp/status', route((req, res) => {
    const userId = requireUser(req).userId;
    res.json({
      ...whatsappStatus(whatsappConfig),
      link: getWhatsAppLinkForUser(deps.db, userId),
    });
  }));
  app.post('/api/whatsapp/link-code', route((req, res) => {
    const userId = requireUser(req).userId;
    res.status(201).json(createWhatsAppLinkCode(deps.db, userId, deps.now()));
  }));
  app.delete('/api/whatsapp/link', route((req, res) => {
    unlinkWhatsApp(deps.db, requireUser(req).userId);
    res.status(204).end();
  }));
  /** Stylist-initiated alert (e.g. new piece you'll like) to the signed-in user's linked WhatsApp. */
  app.post('/api/whatsapp/notify/new-piece', route(async (req, res) => {
    const userId = requireUser(req).userId;
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const result = await notifyNewPieceYoullLike({
      db: deps.db,
      userId,
      now: deps.now(),
      config: whatsappConfig,
      fetchImpl: deps.aiFetch,
      piece: {
        pieceName: typeof body.pieceName === 'string' ? body.pieceName : '',
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        colour: typeof body.colour === 'string' ? body.colour : undefined,
        category: typeof body.category === 'string' ? body.category : undefined,
        retailerHint: typeof body.retailerHint === 'string' ? body.retailerHint : undefined,
      },
    });
    res.status(201).json(result);
  }));
  app.post('/api/admin/whatsapp/notify/new-piece', route(async (req, res) => {
    requireAdmin(req);
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const userId = text(body.userId);
    const result = await notifyNewPieceYoullLike({
      db: deps.db,
      userId,
      now: deps.now(),
      config: whatsappConfig,
      fetchImpl: deps.aiFetch,
      piece: {
        pieceName: typeof body.pieceName === 'string' ? body.pieceName : '',
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        colour: typeof body.colour === 'string' ? body.colour : undefined,
        category: typeof body.category === 'string' ? body.category : undefined,
        retailerHint: typeof body.retailerHint === 'string' ? body.retailerHint : undefined,
      },
    });
    res.status(201).json(result);
  }));
  app.post('/api/whatsapp/webhook', route(async (req, res) => {
    const params: Record<string, string> = {};
    if (req.body && typeof req.body === 'object') {
      for (const [key, value] of Object.entries(req.body as Record<string, unknown>)) {
        if (typeof value === 'string') params[key] = value;
      }
    }
    const configuredUrl = whatsappConfig.webhookPublicUrl;
    const webhookUrl = configuredUrl
      || `${deps.config.appPublicUrl.replace(/\/$/, '')}/api/whatsapp/webhook`;
    const result = await handleTwilioWhatsAppWebhook({
      db: deps.db,
      stylist,
      config: whatsappConfig,
      now: deps.now(),
      signature: req.header('x-twilio-signature') ?? undefined,
      webhookUrl,
      params,
      fetchImpl: deps.aiFetch,
    });
    res.type('text/xml').send(result.twiml);
  }));

  app.get('/api/admin/accounts', route((req, res) => {
    requireAdmin(req);
    res.json({ accounts: listAccountEntitlements(deps.db) });
  }));
  app.post('/api/admin/accounts/verify-email', route((req, res) => {
    requireAdmin(req);
    res.json(adminMarkEmailVerified(deps.db, req.body?.email, deps.now()));
  }));
  app.post('/api/admin/entitlements', route((req, res) => {
    requireAdmin(req);
    res.json(assignEntitlement(deps.db, {
      userId: text(req.body?.userId),
      planCode: text(req.body?.planCode),
      status: text(req.body?.status),
      effectiveTo: typeof req.body?.effectiveTo === 'string' ? req.body.effectiveTo : null,
      actor: 'admin',
    }, deps.now()));
  }));
  app.post('/api/admin/credits/allocate', route((req, res) => {
    requireAdmin(req);
    res.json(allocateCredits(deps.db, {
      userId: text(req.body?.userId),
      amount: req.body?.amount,
      periodKey: text(req.body?.periodKey),
      idempotencyKey: text(req.body?.idempotencyKey),
      reason: text(req.body?.reason ?? 'Test allocation'),
    }, deps.now()));
  }));
  app.post('/api/admin/credits/reserve', route((req, res) => {
    requireAdmin(req);
    res.json(reserveCredits(deps.db, {
      userId: text(req.body?.userId),
      amount: req.body?.amount,
      idempotencyKey: text(req.body?.idempotencyKey),
      operationType: text(req.body?.operationType ?? 'text'),
      featureKey: text(req.body?.featureKey ?? 'account.basic'),
      provider: 'mock',
      reason: text(req.body?.reason ?? 'Test reservation'),
    }, deps.now()));
  }));
  app.post('/api/admin/credits/settle', route((req, res) => {
    requireAdmin(req);
    res.json(settleOperation(deps.db, {
      userId: text(req.body?.userId),
      operationId: text(req.body?.operationId),
      outcome: text(req.body?.outcome),
    }, deps.now()));
  }));
  app.post('/api/admin/credits/release', route((req, res) => {
    requireAdmin(req);
    res.json(releaseById(deps.db, text(req.body?.userId), text(req.body?.operationId), req.body?.confirmNotBillable === true, deps.now()));
  }));
  app.post('/api/admin/credits/adjust', route((req, res) => {
    requireAdmin(req);
    res.json(adjustCredits(deps.db, {
      userId: text(req.body?.userId),
      amount: req.body?.amount,
      idempotencyKey: text(req.body?.idempotencyKey),
      reason: text(req.body?.reason ?? 'Test adjustment'),
    }, deps.now()));
  }));
  app.post('/api/admin/credits/refund', route((req, res) => {
    requireAdmin(req);
    res.json(refundConsumed(deps.db, {
      userId: text(req.body?.userId),
      operationId: text(req.body?.operationId),
      idempotencyKey: text(req.body?.idempotencyKey),
      reason: text(req.body?.reason ?? 'Test refund'),
    }, deps.now()));
  }));
  app.post('/api/admin/credits/expire', route((req, res) => {
    requireAdmin(req);
    res.json(expireCredits(deps.db, deps.now()));
  }));
  app.get('/api/admin/credits/reservations', route((req, res) => {
    requireAdmin(req);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    res.json({ reservations: listReservations(deps.db, status) });
  }));
  app.get('/api/admin/credits/reconcile', route((req, res) => {
    requireAdmin(req);
    res.json(reconcile(deps.db, text(req.query.userId)));
  }));
  app.get('/api/admin/usage', route((req, res) => {
    requireAdmin(req);
    res.json({ totals: usageTotals(deps.db) });
  }));
  app.post('/api/admin/billing/run', route((req, res) => {
    requireAdmin(req);
    res.json(runMonthlyAllocations(deps.db, deps.now()));
  }));
  app.post('/api/admin/billing/policy', route((req, res) => {
    requireAdmin(req);
    res.json(setBillingPolicy(deps.db, {
      rolloverPolicy: typeof req.body?.rolloverPolicy === 'string' ? req.body.rolloverPolicy : undefined,
      expiryPolicy: typeof req.body?.expiryPolicy === 'string' ? req.body.expiryPolicy : undefined,
      paidAllocationEnabled: typeof req.body?.paidAllocationEnabled === 'boolean' ? req.body.paidAllocationEnabled : undefined,
    }));
  }));
  app.post('/api/admin/credits/mock', route((req, res) => {
    requireAdmin(req);
    const userId = text(req.body?.userId);
    const idempotencyKey = text(req.body?.idempotencyKey);
    const reserved = prepareAuthorizedOperation(deps.db, {
      userId,
      featureKey: text(req.body?.featureKey ?? 'account.basic'),
      credits: req.body?.credits,
      operationType: req.body?.operationType === 'image' ? 'image' : 'text',
      provider: 'mock',
      idempotencyKey,
    }, deps.now());
    if (reserved.duplicate || !reserved.operationId) {
      res.json({ reserved, settled: null });
      return;
    }
    const settled = settleOperation(deps.db, { userId, operationId: reserved.operationId, outcome: text(req.body?.outcome) }, deps.now());
    res.json({ reserved, settled });
  }));

  app.get('/api/admin/audit', route((req, res) => {
    requireAdmin(req);
    const events = deps.db.prepare(
      'SELECT id, event_type AS eventType, actor_user_id AS actorUserId, resource_type AS resourceType, resource_id AS resourceId, created_at AS createdAt FROM audit_events ORDER BY created_at DESC LIMIT 50',
    ).all();
    res.json({ events });
  }));

  if (deps.config.staticDir && existsSync(path.join(deps.config.staticDir, 'index.html'))) {
    const directory = deps.config.staticDir;
    app.use(express.static(directory));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(directory, 'index.html'));
    });
  }

  app.use('/api', (_req, res) => {
    res.status(404).json({ code: 'not_found', message: 'That account service route was not found.' });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const body = publicError(error);
    if (body.status >= 500) {
      const detail = error instanceof Error ? error.stack || error.message : String(error);
      console.error(`[api] ${body.code}: ${detail}`);
    }
    res.status(body.status).json({ code: body.code, message: body.message });
  });

  return app;
}

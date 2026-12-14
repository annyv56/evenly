import { Inject, Injectable } from '@nestjs/common';
import { normalizeIndianMobile } from '@evenly/core';
import { createRemoteJWKSet, errors as joseErrors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';

/** Google's public keys for Firebase ID tokens. */
export const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
export const FIREBASE_KEYS = Symbol('FIREBASE_KEYS');
export const remoteFirebaseKeys = (): JWTVerifyGetKey => createRemoteJWKSet(new URL(FIREBASE_JWKS_URL), { timeoutDuration: 10_000, cooldownDuration: 60_000 });

/** A sign-in proof older than this is refused, so an old token can't be replayed later. */
const MAX_AUTH_AGE_SECONDS = 10 * 60;

/**
 * Checks a Firebase ID token the way Firebase documents it: RS256 signed by Google, issued for
 * this project, not expired, and signed in with a phone number moments ago. Needs no service
 * account or secret. Returns the verified number in our +91XXXXXXXXXX form.
 */
@Injectable()
export class FirebaseTokenVerifier {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(FIREBASE_KEYS) private readonly keys: JWTVerifyGetKey,
    private readonly clock: Clock,
  ) {}

  async verifiedMobile(idToken: string): Promise<string> {
    const projectId = this.config.FIREBASE_PROJECT_ID!;
    const now = this.clock.now();
    let payload;
    try {
      ({ payload } = await jwtVerify(idToken, this.keys, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        algorithms: ['RS256'],
        currentDate: now,
        clockTolerance: 60,
        requiredClaims: ['sub', 'iat', 'exp', 'auth_time'],
      }));
    } catch (e) {
      if (e instanceof joseErrors.JOSEError && !(e instanceof joseErrors.JWKSTimeout)) {
        throw Errors.badRequest('OTP_INVALID', "We couldn't confirm your number. Please request a new code.");
      }
      throw e; // key download failed: a server problem, not the user's
    }
    const authTime = Number(payload.auth_time);
    const firebase = payload.firebase as { sign_in_provider?: string } | undefined;
    if (!payload.sub || firebase?.sign_in_provider !== 'phone' || typeof payload.phone_number !== 'string') {
      throw Errors.badRequest('OTP_INVALID', "We couldn't confirm your number. Please request a new code.");
    }
    if (!Number.isFinite(authTime) || now.getTime() / 1000 - authTime > MAX_AUTH_AGE_SECONDS) {
      throw Errors.badRequest('OTP_EXPIRED', 'That sign-in took too long. Please request a new code.');
    }
    const mobile = normalizeIndianMobile(payload.phone_number);
    if (!mobile) throw Errors.badRequest('OTP_INVALID', 'Only Indian (+91) mobile numbers are supported.');
    return mobile;
  }
}

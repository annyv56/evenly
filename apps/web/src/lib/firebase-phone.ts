'use client';
import type { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';

/**
 * Firebase Phone Auth in the browser: Firebase texts the code and checks it. We only pass its
 * signed proof (ID token) to our API, then sign out of Firebase straight away; our own session
 * cookie is what keeps the person signed in. Loaded on demand so other pages stay light.
 */
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId?: string;
}

let verifier: RecaptchaVerifier | null = null;

async function load(config: FirebaseWebConfig) {
  const [{ initializeApp, getApps }, authMod] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  const app = getApps().find((a) => a.name === 'evenly') ?? initializeApp(config, 'evenly');
  const auth = authMod.getAuth(app);
  auth.languageCode = 'en';
  return { auth, authMod };
}

/** Texts the code. `containerId` is an empty element for Firebase's invisible bot check. */
export async function sendFirebaseCode(config: FirebaseWebConfig, mobileE164: string, containerId: string): Promise<ConfirmationResult> {
  const { auth, authMod } = await load(config);
  clearFirebaseCheck();
  // A fresh element each time: Firebase refuses to render its check twice in the same element (resends).
  const host = document.getElementById(containerId);
  if (!host) throw new Error('Sign-in check could not start. Please reload the page.');
  host.replaceChildren();
  const slot = document.createElement('div');
  host.appendChild(slot);
  verifier = new authMod.RecaptchaVerifier(auth, slot, { size: 'invisible' });
  try {
    return await authMod.signInWithPhoneNumber(auth, mobileE164, verifier);
  } catch (e) {
    clearFirebaseCheck();
    console.error('Firebase could not send the code', e);
    throw new Error(friendlyFirebaseError(e), { cause: e });
  }
}

/** Checks the typed code with Firebase and returns its proof for our API. */
export async function confirmFirebaseCode(config: FirebaseWebConfig, confirmation: ConfirmationResult, code: string): Promise<string> {
  try {
    const cred = await confirmation.confirm(code);
    const token = await cred.user.getIdToken();
    const { auth, authMod } = await load(config);
    await authMod.signOut(auth).catch(() => undefined);
    return token;
  } catch (e) {
    console.error('Firebase could not check the code', e);
    throw new Error(friendlyFirebaseError(e), { cause: e });
  }
}

export function clearFirebaseCheck() {
  try {
    verifier?.clear();
  } catch {
    // already gone
  }
  verifier = null;
}

/** Plain-language message, ending with Firebase's error code so problems can be diagnosed from a screenshot. */
function friendlyFirebaseError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const msg = describe(code);
  return code ? `${msg} (${code.replace(/^auth\//, '')})` : msg;
}

function describe(code: string): string {
  switch (code) {
    case 'auth/invalid-verification-code':
      return "That code isn't right. Please check and try again.";
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'That code has expired. Tap "Resend code" for a new one.';
    case 'auth/too-many-requests':
      return 'Too many attempts from this phone. Please wait a while and try again.';
    case 'auth/quota-exceeded':
      return "Today's sign-in texts have run out. Please try again tomorrow.";
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Enter a valid 10-digit Indian mobile number.';
    case 'auth/network-request-failed':
      return 'You seem to be offline. Check your connection and try again.';
    case 'auth/billing-not-enabled':
      return "Sign-in by text needs the Firebase project's billing (Blaze plan) turned on. Please tell the person who runs this site.";
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
    case 'auth/missing-app-credential':
      return "The bot check failed. If this keeps happening, this site's address may be missing from Firebase's authorized domains.";
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
    case 'auth/unauthorized-domain':
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return "Sign-in by text isn't set up correctly on this site yet. Please tell the person who runs it.";
    default:
      return "We couldn't send or check the code. Please try again.";
  }
}

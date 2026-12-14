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
  verifier?.clear();
  verifier = new authMod.RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  try {
    return await authMod.signInWithPhoneNumber(auth, mobileE164, verifier);
  } catch (e) {
    verifier.clear();
    verifier = null;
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
    throw new Error(friendlyFirebaseError(e), { cause: e });
  }
}

export function clearFirebaseCheck() {
  verifier?.clear();
  verifier = null;
}

function friendlyFirebaseError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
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
    case 'auth/operation-not-allowed':
    case 'auth/unauthorized-domain':
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return "Sign-in by text isn't set up correctly on this site yet. Please tell the person who runs it.";
    default:
      return "We couldn't send or check the code. Please try again.";
  }
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5288';

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
  }
  return false;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    window.matchMedia?.('(display-mode: standalone)').matches === true
  );
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

function detectDeviceLabel(): string {
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone PWA';
  if (/iPad/i.test(ua)) return 'iPad PWA';
  if (/Android/i.test(ua)) return 'Android Phone';
  return 'Mobile Phone';
}

export async function getExistingPhonePushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function subscribePhonePush(
  daysBeforeDue: number,
): Promise<{ ok: boolean; message: string }> {
  if (!isMobileDevice()) {
    return {
      ok: false,
      message: 'Push notifications are configured for phone only, not desktop web.',
    };
  }

  if (!isWebPushSupported()) {
    if (isIosDevice() && !isStandalonePwa()) {
      return {
        ok: false,
        message: 'On iPhone, tap Share → Add to Home Screen first, then open the installed app to enable notifications.',
      };
    }
    return { ok: false, message: 'Push notifications are not supported in this mobile browser.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, message: 'Notification permission was denied.' };
  }

  const keyRes = await fetch(`${API_BASE}/api/push/vapid-public-key`);
  if (!keyRes.ok) {
    return { ok: false, message: 'Could not reach server to fetch push configuration.' };
  }
  const { publicKey } = (await keyRes.json()) as { publicKey: string };

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
    });
  }

  const p256dh = arrayBufferToBase64(sub.getKey('p256dh'));
  const auth = arrayBufferToBase64(sub.getKey('auth'));

  const res = await fetch(`${API_BASE}/api/push/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpoint: sub.endpoint,
      p256dh,
      auth,
      deviceLabel: detectDeviceLabel(),
      isMobile: true,
      daysBeforeDue,
    }),
  });

  if (!res.ok) {
    return { ok: false, message: 'Failed to register phone subscription on server.' };
  }

  return {
    ok: true,
    message: 'Phone bill due-date notifications enabled!',
  };
}

export async function unsubscribePhonePush(): Promise<{ ok: boolean; message: string }> {
  const sub = await getExistingPhonePushSubscription();
  if (sub) {
    await fetch(`${API_BASE}/api/push/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return { ok: true, message: 'Phone notifications disabled.' };
}

export async function sendTestPhonePush(): Promise<{ ok: boolean; message: string }> {
  const sub = await getExistingPhonePushSubscription();
  if (!sub) {
    return { ok: false, message: 'Enable phone notifications first.' };
  }

  const res = await fetch(`${API_BASE}/api/push/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  });

  if (!res.ok) {
    return { ok: false, message: 'Could not send test notification.' };
  }

  return { ok: true, message: 'Test notification sent to this phone!' };
}

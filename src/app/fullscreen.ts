export async function enterImmersiveMode(): Promise<void> {
  try {
    const element = document.documentElement;
    if (!document.fullscreenElement && element.requestFullscreen) {
      await element.requestFullscreen();
    }
  } catch {
    // fullscreen requires a user gesture on some browsers
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (value: string) => Promise<void>;
    };
    await orientation?.lock?.('landscape');
  } catch {
    // orientation lock is optional
  }
}

export type WakeLock = {
  release: () => void;
};

type WakeLockSentinelLike = {
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
};

type WakeLockApi = {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
};

export function acquireScreenWakeLock(): WakeLock {
  const api = (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock;
  let sentinel: WakeLockSentinelLike | null = null;
  let released = false;

  const request = async () => {
    if (!api || released || document.visibilityState !== 'visible' || sentinel) return;
    try {
      sentinel = await api.request('screen');
      sentinel.addEventListener?.('release', () => {
        sentinel = null;
        if (!released) void request();
      });
    } catch {
      sentinel = null;
    }
  };

  const onVisibility = () => {
    if (document.visibilityState === 'visible') void request();
  };
  document.addEventListener('visibilitychange', onVisibility);
  void request();

  return {
    release() {
      released = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinel?.release().catch(() => undefined);
      sentinel = null;
    },
  };
}

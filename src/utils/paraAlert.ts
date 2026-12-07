import { Platform, Vibration } from 'react-native';

/**
 * Triggers iOS Safari 17.4+/18+ native Taptic Engine haptic buzz via HTML5 <input type="checkbox" switch>.
 * Works inside user-gesture handlers on iPhone Safari & Add-to-Home-Screen PWAs where navigator.vibrate is blocked.
 */
function triggerIosSafariHaptic(): void {
  if (typeof document === 'undefined') return;
  try {
    const label = document.createElement('label');
    label.style.position = 'fixed';
    label.style.opacity = '0';
    label.style.pointerEvents = 'none';
    label.style.left = '-9999px';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.body.appendChild(label);
    label.click();
    setTimeout(() => {
      try {
        document.body.removeChild(label);
      } catch {
        // Ignore
      }
    }, 80);
  } catch {
    // Ignore
  }
}

/**
 * Cross-platform Para! wake-up alert:
 * - Native iOS: 3 sequential Vibration.vibrate() pulses (iOS ignores pattern arrays on a single call)
 * - Native Android: full multi-pulse Vibration pattern
 * - Android Chrome Web: navigator.vibrate([300, 140, 300, 140, 420])
 * - iPhone Safari / PWA Web: native HTML5 switch Taptic Engine haptic + 3-pulse Web Audio chime
 */
export function triggerParaAlert(): void {
  // 1. Physical Vibration / Haptics
  if (Platform.OS === 'ios') {
    try {
      Vibration.vibrate();
      setTimeout(() => Vibration.vibrate(), 480);
      setTimeout(() => Vibration.vibrate(), 960);
    } catch {
      // Ignore
    }
  } else if (Platform.OS === 'android') {
    try {
      Vibration.vibrate([0, 400, 180, 400, 180, 450]);
    } catch {
      // Ignore
    }
  } else if (Platform.OS === 'web') {
    let vibrated = false;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        vibrated = Boolean(navigator.vibrate([300, 140, 300, 140, 420]));
      } catch {
        vibrated = false;
      }
    }
    if (!vibrated) {
      // iPhone Safari / PWA Taptic Engine haptic fallback
      triggerIosSafariHaptic();
    }
  }

  // 2. Web Audio API 3-pulse transit chime (works on iOS Safari, Android Chrome, and Desktop!)
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const notes = [
        { freq: 880, start: 0, dur: 0.16 },
        { freq: 1174.66, start: 0.2, dur: 0.16 },
        { freq: 1318.5, start: 0.4, dur: 0.28 },
      ];
      const now = ctx.currentTime;
      notes.forEach(({ freq, start, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(0.28, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      });
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 1000);
    } catch {
      // Ignore if audio blocked
    }
  }
}

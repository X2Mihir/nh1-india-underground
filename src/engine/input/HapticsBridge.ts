import { Haptics, ImpactStyle } from '@capacitor/haptics';

export async function hapticTap(enabled: boolean, heavy = false): Promise<void> {
  if (!enabled) return;
  try {
    await Haptics.impact({ style: heavy ? ImpactStyle.Heavy : ImpactStyle.Light });
  } catch {
    // Gracefully ignored in desktop browsers
  }
}

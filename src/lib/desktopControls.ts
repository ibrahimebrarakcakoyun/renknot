export interface DesktopPreferences {
  autoStart: boolean;
  widgetEnabled: boolean;
}

export interface DesktopWidgetActionPayload {
  action: 'open-main' | 'new-note' | 'quick-voice' | 'open-note';
  noteId?: string;
}

interface RenkNotDesktopBridge {
  isDesktop?: boolean;
  platform?: string;
  getDesktopPrefs?: () => Promise<DesktopPreferences>;
  setDesktopAutoStart?: (enabled: boolean) => Promise<DesktopPreferences>;
  setDesktopWidgetEnabled?: (enabled: boolean) => Promise<DesktopPreferences>;
  sendWidgetAction?: (payload: DesktopWidgetActionPayload) => Promise<boolean>;
  notifyNotesUpdated?: () => Promise<boolean>;
  onDesktopPrefsChanged?: (cb: (prefs: DesktopPreferences) => void) => () => void;
  onWidgetAction?: (cb: (payload: DesktopWidgetActionPayload) => void) => () => void;
  onNotesUpdated?: (cb: () => void) => () => void;
}

function getBridge(): RenkNotDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { renknotDesktop?: RenkNotDesktopBridge };
  return win.renknotDesktop?.isDesktop ? win.renknotDesktop : null;
}

export function isDesktopApp(): boolean {
  return Boolean(getBridge());
}

export function isDesktopWidgetMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('desktopWidget') === '1';
  } catch {
    return false;
  }
}

export async function getDesktopPreferences(): Promise<DesktopPreferences | null> {
  const bridge = getBridge();
  if (!bridge?.getDesktopPrefs) return null;
  try {
    return await bridge.getDesktopPrefs();
  } catch {
    return null;
  }
}

export async function setDesktopAutoStart(
  enabled: boolean
): Promise<DesktopPreferences | null> {
  const bridge = getBridge();
  if (!bridge?.setDesktopAutoStart) return null;
  try {
    return await bridge.setDesktopAutoStart(enabled);
  } catch {
    return null;
  }
}

export async function setDesktopWidgetEnabled(
  enabled: boolean
): Promise<DesktopPreferences | null> {
  const bridge = getBridge();
  if (!bridge?.setDesktopWidgetEnabled) return null;
  try {
    return await bridge.setDesktopWidgetEnabled(enabled);
  } catch {
    return null;
  }
}

export async function sendDesktopWidgetAction(
  payload: DesktopWidgetActionPayload
): Promise<void> {
  const bridge = getBridge();
  if (!bridge?.sendWidgetAction) return;
  try {
    await bridge.sendWidgetAction(payload);
  } catch {
    // ignore IPC error
  }
}

export function notifyDesktopNotesUpdated(): void {
  const bridge = getBridge();
  if (!bridge?.notifyNotesUpdated) return;
  void bridge.notifyNotesUpdated().catch(() => {});
}

export function subscribeDesktopPrefsChanged(
  cb: (prefs: DesktopPreferences) => void
): () => void {
  const bridge = getBridge();
  if (!bridge?.onDesktopPrefsChanged) return () => {};
  return bridge.onDesktopPrefsChanged(cb);
}

export function subscribeDesktopWidgetAction(
  cb: (payload: DesktopWidgetActionPayload) => void
): () => void {
  const bridge = getBridge();
  if (!bridge?.onWidgetAction) return () => {};
  return bridge.onWidgetAction(cb);
}

export function subscribeDesktopNotesUpdated(cb: () => void): () => void {
  const bridge = getBridge();
  if (!bridge?.onNotesUpdated) return () => {};
  return bridge.onNotesUpdated(cb);
}

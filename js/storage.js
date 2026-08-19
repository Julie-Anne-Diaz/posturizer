const SETTINGS_KEY = "postureCoach.settings.v1";
const LAST_SESSION_KEY = "postureCoach.lastSession.v1";

export const DEFAULT_SETTINGS = Object.freeze({
  sensitivity: 50,
  warningDelaySeconds: 2.5,
  soundEnabled: true,
  showSkeleton: true
});

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return {
      ...DEFAULT_SETTINGS,
      ...saved
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // The app still works if storage is blocked.
  }
}

export function loadLastSession() {
  try {
    return JSON.parse(localStorage.getItem(LAST_SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function saveLastSession(session) {
  try {
    localStorage.setItem(LAST_SESSION_KEY, JSON.stringify(session));
  } catch {
    // The session summary can still be shown without persistence.
  }
}

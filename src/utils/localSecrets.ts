export interface PendingAiRequest {
  id: string;
  createdAt: number;
  prompt: string;
  recipeId?: string;
  recipeLabel?: string;
}

export interface LocalIntegrationConfig {
  /** GitHub Personal Access Token (scope: gist). Stored ONLY locally on this device. */
  githubToken: string;
  /** Private Gist ID used for syncing FitPlan data across phone & PC. */
  gistId: string;
  /** Automatically sync on startup, Wi-Fi reconnect, and after local edits. */
  autoSyncEnabled: boolean;
  /** Epoch ms of last successful sync. */
  lastSyncedAt?: number;
  /** Google AI Studio (Gemini) API key. Stored ONLY locally on this device. */
  geminiApiKey: string;
  /** Gemini model name (default: gemini-pro-latest). */
  geminiModel: string;
  /** One-time migration flag so existing users auto-upgrade default Flash -> Pro without overriding future manual picks. */
  geminiModelMigratedToPro?: boolean;
}

const SECRETS_KEY = 'fitplan_local_integrations_v1';
const AI_QUEUE_KEY = 'fitplan_ai_offline_queue_v1';

export const DEFAULT_GEMINI_MODEL = 'gemini-pro-latest';

export const DEFAULT_LOCAL_CONFIG: LocalIntegrationConfig = {
  githubToken: '',
  gistId: '',
  autoSyncEnabled: true,
  lastSyncedAt: undefined,
  geminiApiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  geminiModelMigratedToPro: true
};

export function loadLocalConfig(): LocalIntegrationConfig {
  try {
    const raw = localStorage.getItem(SECRETS_KEY);
    if (!raw) return { ...DEFAULT_LOCAL_CONFIG };
    const parsed = JSON.parse(raw) as Partial<LocalIntegrationConfig>;
    const rawModel = parsed.geminiModel?.trim() || DEFAULT_GEMINI_MODEL;
    let upgradedModel =
      rawModel === 'gemini-2.0-flash'
        ? 'gemini-flash-latest'
        : rawModel;
    const needsProMigration =
      !parsed.geminiModelMigratedToPro &&
      (upgradedModel === 'gemini-flash-latest' || upgradedModel === 'gemini-2.5-flash');
    if (needsProMigration) {
      upgradedModel = DEFAULT_GEMINI_MODEL;
    }
    const result: LocalIntegrationConfig = {
      ...DEFAULT_LOCAL_CONFIG,
      ...parsed,
      geminiModel: upgradedModel,
      geminiModelMigratedToPro: true
    };
    if (needsProMigration) {
      saveLocalConfig(result);
    }
    return result;
  } catch {
    return { ...DEFAULT_LOCAL_CONFIG };
  }
}

export function saveLocalConfig(next: LocalIntegrationConfig): void {
  try {
    localStorage.setItem(SECRETS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPendingAiQueue(): PendingAiRequest[] {
  try {
    const raw = localStorage.getItem(AI_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingAiRequest[]) : [];
  } catch {
    return [];
  }
}

export function savePendingAiQueue(queue: PendingAiRequest[]): void {
  try {
    localStorage.setItem(AI_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

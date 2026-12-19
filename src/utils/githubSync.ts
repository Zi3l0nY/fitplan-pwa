import { mergeDatabasesForSync, validateBackupPayload } from '../db/storage';
import { AppDatabase } from '../types';

const GIST_FILENAME = 'fitplan-sync.json';
const GIST_DESCRIPTION = 'FitPlan PWA — prywatna synchronizacja bazy (nie udostępniaj)';
const GITHUB_API = 'https://api.github.com';

export interface SyncResult {
  mergedDb: AppDatabase;
  gistId: string;
  localUpdated: boolean;
  remoteUpdated: boolean;
  syncedAt: number;
  message: string;
}

interface GitHubGistFile {
  filename?: string;
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

interface GitHubGistResponse {
  id: string;
  description?: string;
  files?: Record<string, GitHubGistFile>;
}

function authHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };
}

function parseGithubError(status: number): string {
  if (status === 401) return 'Nieprawidłowy token GitHub (401). Sprawdź, czy token nie wygasł.';
  if (status === 403)
    return 'Brak uprawnień (403). Upewnij się, że token ma uprawnienie „gist”.';
  if (status === 404)
    return 'Nie znaleziono Gista (404). Wyczyść pole ID Gista, aby utworzyć lub odszukać nowy.';
  if (status === 422) return 'GitHub odrzucił dane (422).';
  return `Błąd połączenia z GitHub (HTTP ${status}).`;
}

async function readGistFileContent(file: GitHubGistFile): Promise<string> {
  if (!file.truncated && typeof file.content === 'string') {
    return file.content;
  }
  if (file.raw_url) {
    const rawRes = await fetch(file.raw_url);
    if (rawRes.ok) {
      return await rawRes.text();
    }
  }
  return file.content ?? '';
}

/**
 * Tries to locate an existing private FitPlan sync Gist in the user's GitHub account
 * so pairing a second device (PC <-> phone) only requires pasting the token.
 */
export async function findExistingFitPlanGist(token: string): Promise<string | null> {
  const res = await fetch(`${GITHUB_API}/gists?per_page=50`, {
    headers: authHeaders(token)
  });
  if (!res.ok) {
    throw new Error(parseGithubError(res.status));
  }
  const list = (await res.json()) as GitHubGistResponse[];
  const match = list.find((g) => Boolean(g.files && g.files[GIST_FILENAME]));
  return match ? match.id : null;
}

async function createFitPlanGist(token: string, db: AppDatabase): Promise<string> {
  const res = await fetch(`${GITHUB_API}/gists`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      description: GIST_DESCRIPTION,
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(db)
        }
      }
    })
  });
  if (!res.ok) {
    throw new Error(parseGithubError(res.status));
  }
  const created = (await res.json()) as GitHubGistResponse;
  return created.id;
}

async function updateFitPlanGist(token: string, gistId: string, db: AppDatabase): Promise<void> {
  const res = await fetch(`${GITHUB_API}/gists/${encodeURIComponent(gistId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(db)
        }
      }
    })
  });
  if (!res.ok) {
    throw new Error(parseGithubError(res.status));
  }
}

/**
 * Performs a full conflict-safe bidirectional sync with a private GitHub Gist:
 * 1. Finds or creates the private `fitplan-sync.json` Gist.
 * 2. Downloads the remote database and merges per-record by `updatedAt` + `deletedIds`.
 * 3. Uploads the merged database if local had newer changes.
 */
export async function syncWithGithubGist(
  localDb: AppDatabase,
  token: string,
  existingGistId?: string
): Promise<SyncResult> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new Error('Brak tokenu GitHub. Wpisz token w Ustawieniach.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Brak połączenia z internetem. Synchronizacja ruszy po powrocie Wi-Fi.');
  }

  let gistId = existingGistId?.trim() || '';

  if (!gistId) {
    const discovered = await findExistingFitPlanGist(cleanToken);
    if (discovered) {
      gistId = discovered;
    } else {
      const createdId = await createFitPlanGist(cleanToken, localDb);
      const now = Date.now();
      return {
        mergedDb: localDb,
        gistId: createdId,
        localUpdated: false,
        remoteUpdated: true,
        syncedAt: now,
        message: 'Utworzono prywatny Gist i wysłano lokalną bazę.'
      };
    }
  }

  // Fetch remote Gist
  const getRes = await fetch(`${GITHUB_API}/gists/${encodeURIComponent(gistId)}`, {
    headers: authHeaders(cleanToken),
    cache: 'no-store'
  });

  if (getRes.status === 404 && !existingGistId) {
    const createdId = await createFitPlanGist(cleanToken, localDb);
    return {
      mergedDb: localDb,
      gistId: createdId,
      localUpdated: false,
      remoteUpdated: true,
      syncedAt: Date.now(),
      message: 'Utworzono nowy prywatny Gist i wysłano dane.'
    };
  }

  if (!getRes.ok) {
    throw new Error(parseGithubError(getRes.status));
  }

  const gist = (await getRes.json()) as GitHubGistResponse;
  const file = gist.files?.[GIST_FILENAME];

  if (!file) {
    await updateFitPlanGist(cleanToken, gistId, localDb);
    return {
      mergedDb: localDb,
      gistId,
      localUpdated: false,
      remoteUpdated: true,
      syncedAt: Date.now(),
      message: 'Wysłano lokalną bazę do prywatnego Gista.'
    };
  }

  const rawText = await readGistFileContent(file);
  let remoteDb: AppDatabase | null = null;
  try {
    const parsed = JSON.parse(rawText);
    if (validateBackupPayload(parsed) && parsed.settings) {
      remoteDb = parsed as AppDatabase;
    }
  } catch {
    remoteDb = null;
  }

  if (!remoteDb) {
    await updateFitPlanGist(cleanToken, gistId, localDb);
    return {
      mergedDb: localDb,
      gistId,
      localUpdated: false,
      remoteUpdated: true,
      syncedAt: Date.now(),
      message: 'Zainicjalizowano plik synchronizacji w Gist.'
    };
  }

  const { merged, localChanged, remoteNeedsPush } = mergeDatabasesForSync(localDb, remoteDb);

  if (remoteNeedsPush) {
    await updateFitPlanGist(cleanToken, gistId, merged);
  }

  const syncedAt = Date.now();
  let message = 'Wszystko jest aktualne.';
  if (localChanged && remoteNeedsPush) {
    message = 'Scalono zmiany z obu urządzeń i zaktualizowano chmurę.';
  } else if (localChanged) {
    message = 'Pobrano nowsze zmiany z drugiego urządzenia.';
  } else if (remoteNeedsPush) {
    message = 'Wysłano Twoje nowe zmiany do chmury (Gist).';
  }

  return {
    mergedDb: merged,
    gistId,
    localUpdated: localChanged,
    remoteUpdated: remoteNeedsPush,
    syncedAt,
    message
  };
}

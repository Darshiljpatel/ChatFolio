import type { SourceConnection } from './session'

const storeName = 'sessions'
const sessionLifetime = 60 * 60 * 1000

type SessionRecord = { id: string; expiresAt: number; source: SourceConnection; workspaceTabId?: number; downloads?: Record<string, number | null> }

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ai2pdf-routing', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(storeName, { keyPath: 'id' })
      store.createIndex('expiresAt', 'expiresAt')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function runTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode)
      const request = operation(transaction.objectStore(storeName))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

export async function saveSession(id: string, source: SourceConnection, workspaceTabId?: number): Promise<void> {
  const now = Date.now()
  await runTransaction('readwrite', (store) => {
    const expired = store.index('expiresAt').openKeyCursor(IDBKeyRange.upperBound(now))
    expired.onsuccess = () => {
      const cursor = expired.result
      if (cursor) {
        store.delete(cursor.primaryKey)
        cursor.continue()
      }
    }
    return store.put({ id, expiresAt: now + sessionLifetime, source, workspaceTabId } satisfies SessionRecord)
  })
}

export async function readSession(id: string, workspaceTabId: number, claim = false): Promise<SourceConnection | undefined> {
  let source: SourceConnection | undefined
  await runTransaction(claim ? 'readwrite' : 'readonly', (store) => {
    const request: IDBRequest<SessionRecord | undefined> = store.get(id)
    request.onsuccess = () => {
      const record = request.result
      if (!record || record.expiresAt <= Date.now()) return
      if (record.workspaceTabId === workspaceTabId) source = record.source
      if (record.workspaceTabId === undefined && claim) {
        store.put({ ...record, workspaceTabId })
        source = record.source
      }
    }
    return request
  })
  return source
}

export async function forgetSession(id: string, workspaceTabId: number): Promise<SourceConnection | undefined> {
  let source: SourceConnection | undefined
  await runTransaction('readwrite', (store) => {
    const request: IDBRequest<SessionRecord | undefined> = store.get(id)
    request.onsuccess = () => {
      if (request.result?.workspaceTabId === workspaceTabId) {
        source = request.result.source
        store.delete(id)
      }
    }
    return request
  })
  return source
}

export async function forgetWorkspace(workspaceTabId: number): Promise<{ id: string; source: SourceConnection }[]> {
  const sessions: { id: string; source: SourceConnection }[] = []
  await runTransaction('readwrite', (store) => {
    const request = store.openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      const record = cursor.value as SessionRecord
      if (record.workspaceTabId === workspaceTabId) {
        sessions.push({ id: record.id, source: record.source })
        cursor.delete()
      }
      cursor.continue()
    }
    return request
  })
  return sessions
}

export async function sessionDownload(id: string, workspaceTabId: number, key: string,
  change?: { expected: number | null | undefined; value: number | null | undefined },
): Promise<{ previous: number | null | undefined; updated: boolean }> {
  let previous: number | null | undefined
  let updated = false
  await runTransaction(change ? 'readwrite' : 'readonly', (store) => {
    const request: IDBRequest<SessionRecord | undefined> = store.get(id)
    request.onsuccess = () => {
      const record = request.result
      if (!record || record.workspaceTabId !== workspaceTabId || record.expiresAt <= Date.now()) return
      previous = record.downloads?.[key]
      if (!change || previous !== change.expected) return
      const downloads = { ...record.downloads }
      if (change.value === undefined) delete downloads[key]
      else downloads[key] = change.value
      store.put({ ...record, downloads })
      updated = true
    }
    return request
  })
  return { previous, updated }
}

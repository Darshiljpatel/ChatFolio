import type { SourceConnection } from './session'

const storeName = 'sessions'
const sessionLifetime = 60 * 60 * 1000

type SessionRecord = { id: string; expiresAt: number; source: SourceConnection }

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

export async function saveSession(id: string, source: SourceConnection): Promise<void> {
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
    return store.put({ id, expiresAt: now + sessionLifetime, source } satisfies SessionRecord)
  })
}

export async function readSession(id: string): Promise<SourceConnection | undefined> {
  const record: SessionRecord | undefined = await runTransaction('readonly', (store) => store.get(id))
  if (record && record.expiresAt > Date.now()) return record.source
}

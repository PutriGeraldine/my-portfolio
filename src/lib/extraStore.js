const DB_NAME = "portfolio-extra"

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore("lists")
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function loadExtraList(key) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction("lists", "readonly").objectStore("lists").get(key)
    request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : [])
    request.onerror = () => reject(request.error)
  })
}

export async function saveExtraList(key, items) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction("lists", "readwrite").objectStore("lists").put(items, key)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

export async function loadMergedList(fileUrl, storageKey) {
  const [fileItems, localItems] = await Promise.all([
    fetch(fileUrl).then((res) => (res.ok ? res.json() : [])).catch(() => []),
    loadExtraList(storageKey).catch(() => []),
  ])
  const fromFile = Array.isArray(fileItems) ? fileItems : []
  const ids = new Set(fromFile.map((item) => item.id))
  const localOnly = localItems.filter((item) => item?.id && !ids.has(item.id))
  return [...fromFile, ...localOnly]
}

import { syncService } from 'src/services/sync.service'

export async function loadSyncStatus() {
  return syncService.status()
}

export async function downloadProductionSnapshot() {
  return syncService.download()
}

export async function importProductionSnapshot(dir) {
  if (!dir) throw new Error('Snapshot non valido.')
  return syncService.importSnapshot(dir)
}

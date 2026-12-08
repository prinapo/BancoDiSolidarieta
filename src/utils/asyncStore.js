import { apiErrorMessage } from 'src/utils/staff'

/**
 * Helper condivisi per gli store: centralizzano loading, errori e reload
 * delle mutazioni senza duplicare try/catch nei singoli store.
 */
export async function runLoad(store, loadingKey, errorKey, fallback, task) {
  store[loadingKey] = true
  store[errorKey] = null
  try {
    return await task()
  } catch (error) {
    store[errorKey] = apiErrorMessage(error, fallback)
    return null
  } finally {
    store[loadingKey] = false
  }
}

export async function runMutation(store, { savingKey, errorKey, fallback, task, reload }) {
  store[savingKey] = true
  store[errorKey] = null
  try {
    const result = await task()
    if (reload) await reload()
    return result === undefined ? true : result
  } catch (error) {
    store[errorKey] = apiErrorMessage(error, fallback)
    return false
  } finally {
    store[savingKey] = false
  }
}

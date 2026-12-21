import { computed, ref } from 'vue'
import { useAuthStore } from 'src/stores/auth'
import { MENU_GROUP_LABELS, menuItemsFor } from 'src/utils/roles'

/**
 * Raggruppa le voci di menu mantenendo l'ordine delle voci e accorpando
 * quelle consecutive dello stesso gruppo.
 */
export function groupMenuItems(items) {
  const groups = []
  for (const item of items) {
    const key = item.group || 'altro'
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.items.push(item)
    } else {
      groups.push({ key, label: MENU_GROUP_LABELS[key] || '', items: [item] })
    }
  }
  return groups
}

/**
 * Stato condiviso del menu staff: voci, gruppi e drawer.
 *
 * Usato da `MainLayout.vue` e dalla pagina pubblica `/prenota`: il menu
 * compare solo per un utente autenticato con voci previste dal proprio
 * livello (quindi mai per i volontari o per chi non ha fatto accesso).
 */
export function useAppMenu() {
  const auth = useAuthStore()
  const drawer = ref(false)
  const menu = computed(() => menuItemsFor(auth.level))
  const menuGroups = computed(() => groupMenuItems(menu.value))
  const showMenu = computed(() => auth.isAuthenticated && menu.value.length > 0)

  function toggleDrawer() {
    drawer.value = !drawer.value
  }

  return { drawer, menu, menuGroups, showMenu, toggleDrawer }
}

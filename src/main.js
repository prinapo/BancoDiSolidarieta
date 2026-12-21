import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { Quasar, Notify, Dialog } from 'quasar'
import quasarLangIt from 'quasar/lang/it'
import '@quasar/extras/material-icons/material-icons.css'
import 'quasar/src/css/index.sass'
import './css/app.scss'
import App from './App.vue'
import router from './router'
import { registerSW } from 'virtual:pwa-register'
import { useThemeStore } from 'src/stores/theme'

registerSW({ immediate: true })

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
app.use(Quasar, {
  lang: quasarLangIt,
  plugins: { Notify, Dialog },
  config: {
    notify: { position: 'top', timeout: 3500 }
  }
})

// Tema applicato prima del mount: nessun lampo del tema sbagliato.
useThemeStore(pinia).init()

app.mount('#app')

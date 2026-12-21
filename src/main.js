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

registerSW({ immediate: true })

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(Quasar, {
  lang: quasarLangIt,
  plugins: { Notify, Dialog },
  config: {
    notify: { position: 'top', timeout: 3500 }
  }
})
app.mount('#app')

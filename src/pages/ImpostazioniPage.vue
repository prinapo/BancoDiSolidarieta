<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader
        title="Impostazioni"
        subtitle="Impostazioni generali, contenuti delle email e invito calendario."
      >
        <template #actions>
          <q-btn
            outline
            no-caps
            color="primary"
            icon="refresh"
            label="Aggiorna"
            :loading="store.loading"
            @click="reload"
          />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="save"
            label="Salva impostazioni"
            :loading="store.saving"
            :disable="!store.loaded"
            @click="save"
          />
        </template>
      </PageHeader>

      <q-banner v-if="store.error" class="banco-error-banner q-mb-md" rounded role="alert">
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.error }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="reload"
          />
        </div>
      </q-banner>

      <q-banner v-if="store.saveError" class="banco-error-banner q-mb-md" rounded role="alert">
        {{ store.saveError }}
      </q-banner>
      <q-banner v-if="store.savedMessage" class="bg-positive-soft text-positive-strong q-mb-md" rounded>
        {{ store.savedMessage }}
      </q-banner>

      <q-card class="banco-card q-pa-md q-mb-md">
        <div class="text-subtitle1 text-weight-bold text-primary">Aspetto</div>
        <p id="theme-label" class="text-body2 text-ink q-mt-xs q-mb-sm">
          Tema dell’app
        </p>
        <div role="group" aria-labelledby="theme-label">
          <q-btn-toggle
            :model-value="theme.mode"
            :options="themeOptions"
            no-caps
            unelevated
            rounded
            color="surface-alt"
            text-color="ink"
            toggle-color="primary"
            toggle-text-color="on-primary"
            @update:model-value="theme.setMode"
          />
        </div>
        <p class="text-caption text-muted q-mt-sm q-mb-none">
          Sistema segue l’impostazione del dispositivo. La scelta resta memorizzata solo
          su questo dispositivo.
        </p>
      </q-card>

      <div v-if="!store.loaded && store.loading" class="column q-gutter-md">
        <q-card v-for="index in 2" :key="index" class="banco-card q-pa-md">
          <q-skeleton type="text" width="35%" />
          <q-skeleton type="rect" height="48px" class="q-mt-md" />
          <q-skeleton type="rect" height="48px" class="q-mt-sm" />
        </q-card>
      </div>

      <template v-else-if="store.loaded">
        <q-card class="banco-card q-pa-md q-mb-md">
          <div class="text-subtitle1 text-weight-bold text-primary q-mb-md">Generali</div>
          <div class="row q-col-gutter-md">
            <div
              v-for="field in generalFields"
              :key="field.key"
              class="col-12 col-md-6"
            >
              <q-input
                v-model="form.settings[field.key]"
                :type="field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'"
                :label="field.label"
                :hint="field.hint"
                :maxlength="field.type === 'number' ? undefined : field.max"
                :min="field.min"
                :max="field.max"
                outlined
                dense
              />
            </div>
          </div>
        </q-card>

        <q-card class="banco-card q-pa-md q-mb-md">
          <div class="text-subtitle1 text-weight-bold text-primary">Email</div>
          <p class="text-caption text-muted q-mt-xs q-mb-md">
            Ogni notifica usa il proprio oggetto e corpo. I segnaposto tra doppie parentesi
            vengono sostituiti con i dati reali al momento dell’invio.
          </p>

          <q-card
            v-for="template in store.schema.templates"
            :key="template.key"
            flat
            bordered
            class="q-mb-sm template-card"
          >
            <q-expansion-item dense-toggle>
              <template #header>
                <q-item-section>
                  <q-item-label class="text-weight-medium">{{ template.label }}</q-item-label>
                  <q-item-label caption>{{ template.recipient }}</q-item-label>
                </q-item-section>
              </template>

              <q-card-section v-if="form.templates[template.key]" class="q-pt-none">
                <q-input
                  v-model="form.templates[template.key].subject"
                  label="Oggetto"
                  outlined
                  dense
                  maxlength="200"
                />
                <q-input
                  v-if="!template.subjectOnly"
                  v-model="form.templates[template.key].body"
                  label="Corpo"
                  type="textarea"
                  autogrow
                  outlined
                  class="q-mt-md"
                  maxlength="5000"
                />
                <div class="text-caption text-muted q-mt-sm">
                  Segnaposto disponibili:
                  <span
                    v-for="placeholder in template.placeholders"
                    :key="placeholder"
                    class="placeholder-chip q-ml-xs"
                    v-text="placeholderToken(placeholder)"
                  />
                </div>
                <div class="row justify-end q-mt-sm">
                  <q-btn
                    flat
                    dense
                    no-caps
                    color="primary"
                    icon="restart_alt"
                    label="Ripristina predefinito"
                    @click="resetTemplate(template)"
                  />
                </div>
              </q-card-section>
            </q-expansion-item>
          </q-card>
        </q-card>

        <q-card class="banco-card q-pa-md q-mb-md">
          <div class="text-subtitle1 text-weight-bold text-primary">Invito calendario</div>
          <p class="text-caption text-muted q-mt-xs q-mb-md">
            L’invito .ics viene allegato alle email di conferma e di annullamento.
            La consegna dura sempre 10 minuti; gli eventi usano la durata completa dell’evento.
          </p>
          <div class="row q-col-gutter-md">
            <div
              v-for="field in icalFields"
              :key="field.key"
              class="col-12"
            >
              <q-input
                v-model="form.settings[field.key]"
                :type="field.type === 'textarea' ? 'textarea' : 'text'"
                :autogrow="field.type === 'textarea'"
                :label="field.label"
                :hint="field.hint"
                :maxlength="field.max"
                outlined
                dense
              />
            </div>
          </div>
          <div class="text-caption text-muted q-mt-sm">
            Segnaposto disponibili:
            <span
              v-for="placeholder in icalPlaceholders"
              :key="placeholder"
              class="placeholder-chip q-ml-xs"
              v-text="placeholderToken(placeholder)"
            />
          </div>
        </q-card>

        <q-card class="banco-card q-pa-md">
          <div class="text-subtitle1 text-weight-bold text-primary q-mb-sm">Email di prova</div>
          <div class="row q-col-gutter-md items-end">
            <div class="col-12 col-md-7">
              <q-input
                v-model="testForm.to"
                type="email"
                label="Destinatario"
                outlined
                dense
              />
            </div>
            <div class="col-12 col-md-5">
              <q-checkbox
                v-model="testForm.includeIcal"
                label="Allega invito .ics di prova"
                color="primary"
              />
            </div>
            <div class="col-12">
              <q-btn
                unelevated
                no-caps
                color="primary"
                icon="send"
                label="Invia email di prova"
                :loading="store.testSending"
                @click="sendTest"
              />
            </div>
          </div>
          <q-banner
            v-if="store.testError"
            class="banco-error-banner q-mt-md"
            rounded
            role="alert"
          >
            {{ store.testError }}
          </q-banner>
          <q-banner
            v-if="store.testResult"
            class="bg-primary-soft text-primary q-mt-md"
            rounded
            role="status"
          >
            {{ store.testResult.message }}
          </q-banner>
        </q-card>
      </template>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import { useSettingsStore } from 'src/stores/settings'
import { useThemeStore } from 'src/stores/theme'

const store = useSettingsStore()
const theme = useThemeStore()

const form = ref({ settings: {}, templates: {} })
const testForm = ref({ to: '', includeIcal: true })

const generalFields = computed(() =>
  (store.schema.fields || []).filter((field) => field.group !== 'ical')
)

const themeOptions = [
  { label: 'Sistema', value: 'system' },
  { label: 'Chiaro', value: 'light' },
  { label: 'Scuro', value: 'dark' }
]
const icalFields = computed(() =>
  (store.schema.fields || []).filter((field) => field.group === 'ical')
)
const icalPlaceholders = computed(() => icalFields.value[0]?.placeholders || [])

function syncForm() {
  const settings = {}
  for (const field of store.schema.fields || []) {
    settings[field.key] = store.settings?.[field.key] ?? field.default ?? ''
  }
  const templates = {}
  for (const template of store.schema.templates || []) {
    const stored = store.templates?.[template.key] || {}
    templates[template.key] = {
      subject: stored.subject || template.defaultSubject,
      body: template.subjectOnly ? '' : stored.body || template.defaultBody
    }
  }
  form.value = { settings, templates }
  if (!testForm.value.to) testForm.value.to = settings.admin_email || ''
}

async function reload() {
  store.clearMessages()
  const data = await store.load()
  if (data) syncForm()
}

async function save() {
  const ok = await store.save({
    settings: { ...form.value.settings },
    templates: { ...form.value.templates }
  })
  if (ok) syncForm()
}

function placeholderToken(placeholder) {
  return `{{${placeholder}}}`
}

function resetTemplate(template) {
  form.value.templates[template.key] = {
    subject: template.defaultSubject,
    body: template.subjectOnly ? '' : template.defaultBody
  }
}

async function sendTest() {
  await store.sendTestEmail({
    to: testForm.value.to,
    includeIcal: testForm.value.includeIcal
  })
}

onMounted(async () => {
  await reload()
})
</script>

<style scoped>
.template-card {
  border-radius: 14px;
}

.placeholder-chip {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 8px;
  background: var(--banco-primary-soft);
  color: var(--banco-primary-strong);
  font-family: monospace;
  font-size: 0.78rem;
}
</style>

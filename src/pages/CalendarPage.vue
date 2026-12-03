<template>
  <q-page padding>
    <div class="page-wrap">
      <PageHeader
        title="Calendario"
        subtitle="Aperture ricorrenti, eccezioni e link pubblico per le prenotazioni."
      >
        <template #actions>
          <q-btn
            outline
            no-caps
            color="teal-9"
            icon="content_copy"
            label="Copia link pubblico"
            @click="copyLink"
          />
          <q-btn
            v-if="whatsappUrl"
            unelevated
            no-caps
            color="green-7"
            icon="chat"
            label="Apri WhatsApp"
            @click="openWhatsApp"
          />
        </template>
      </PageHeader>

      <q-banner v-if="store.calendarError" class="bg-red-1 text-red-9 q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.calendarError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="red-9"
            icon="refresh"
            label="Riprova"
            @click="store.loadCalendar()"
          />
        </div>
      </q-banner>

      <div class="row q-col-gutter-md">
        <div class="col-12 col-lg-8">
          <q-card class="banco-card q-pa-md q-mb-md">
            <div class="row items-center justify-between q-mb-sm">
              <h2 class="text-subtitle1 text-teal-9 text-weight-bold q-my-none">
                Aperture ricorrenti
              </h2>
              <q-btn
                flat
                dense
                round
                icon="refresh"
                aria-label="Aggiorna calendario"
                :loading="store.calendarLoading"
                @click="store.loadCalendar()"
              />
            </div>

            <div v-if="store.calendarLoading" class="q-gutter-sm">
              <q-skeleton v-for="index in 3" :key="index" type="rect" height="92px" />
            </div>

            <EmptyState
              v-else-if="!store.calendar.aperture.length"
              title="Nessuna apertura configurata"
              description="Crea una regola per indicare giorni e orari di apertura."
              icon="event_available"
            />

            <div v-else class="q-gutter-sm">
              <div
                v-for="apertura in store.calendar.aperture"
                :key="apertura.id"
                class="apertura-row"
              >
                <div class="row items-start justify-between q-gutter-sm no-wrap">
                  <div style="min-width: 0">
                    <div class="text-subtitle2 text-weight-medium text-grey-9">
                      {{ apertura.nome }}
                    </div>
                    <div class="text-caption text-grey-7 q-mt-xs">
                      {{ formatWeekdays(apertura.days) }} · {{ intervalLabel(apertura.interval) }}
                    </div>
                    <div class="text-body2 text-grey-8 q-mt-xs">
                      {{ formatTime(apertura.oraInizio) || '—' }}–{{
                        formatTime(apertura.oraFine) || '—'
                      }}
                      <span v-if="apertura.slot"> · slot {{ apertura.slot }} min</span>
                      <span v-if="apertura.maxPerSlot">
                        · max {{ apertura.maxPerSlot }} per slot
                      </span>
                    </div>
                    <div class="text-caption text-grey-6 q-mt-xs">
                      {{ validityLabel(apertura) }}
                    </div>
                  </div>
                  <q-badge
                    rounded
                    :class="
                      apertura.attivo ? 'bg-green-1 text-green-9' : 'bg-grey-3 text-grey-9'
                    "
                    :label="apertura.attivo ? 'Attiva' : 'Sospesa'"
                  />
                </div>
              </div>
            </div>
          </q-card>

          <q-card class="banco-card q-pa-md">
            <div class="row items-center justify-between q-mb-sm">
              <h2 class="text-subtitle1 text-teal-9 text-weight-bold q-my-none">Eccezioni</h2>
              <q-badge rounded class="bg-grey-2 text-grey-8">
                {{ store.calendar.eccezioni.length }}
              </q-badge>
            </div>

            <div v-if="store.calendarLoading" class="q-gutter-sm">
              <q-skeleton v-for="index in 2" :key="index" type="rect" height="76px" />
            </div>

            <EmptyState
              v-else-if="!sortedEccezioni.length"
              title="Nessuna eccezione"
              description="Cancellazioni, spostamenti e aperture straordinarie compariranno qui."
              icon="event_busy"
            />

            <div v-else class="q-gutter-sm">
              <div v-for="eccezione in sortedEccezioni" :key="eccezione.id" class="eccezione-row">
                <div class="row items-center q-gutter-sm">
                  <q-badge rounded :class="typeInfo(eccezione.tipo).classes">
                    <q-icon :name="typeInfo(eccezione.tipo).icon" size="12px" class="q-mr-xs" />
                    {{ typeInfo(eccezione.tipo).label }}
                  </q-badge>
                  <span class="text-body2 text-weight-medium text-grey-9">
                    {{ formatDate(eccezione.occurrenceDate) }}
                  </span>
                </div>
                <div v-if="eccezione.calendarioNome" class="text-caption text-grey-7 q-mt-xs">
                  {{ eccezione.calendarioNome }}
                </div>
                <div
                  v-if="eccezione.newStart || eccezione.newEnd"
                  class="text-body2 text-grey-8 q-mt-xs"
                >
                  Nuovo orario: {{ formatTime(eccezione.newStart) || '—' }}–{{
                    formatTime(eccezione.newEnd) || '—'
                  }}
                </div>
                <div v-if="eccezione.note" class="text-caption text-grey-7 q-mt-xs">
                  {{ eccezione.note }}
                </div>
              </div>
            </div>
          </q-card>
        </div>

        <div class="col-12 col-lg-4">
          <q-card class="banco-card q-pa-md">
            <h2 class="text-subtitle1 text-teal-9 text-weight-bold q-mt-none q-mb-sm">
              Link pubblico
            </h2>
            <p class="text-body2 text-grey-7 q-mb-md">
              Il link è unico per il banco. Copialo o invialo su WhatsApp: mostra solo gli
              appuntamenti disponibili.
            </p>

            <q-input :model-value="publicLink" readonly outlined dense label="Link prenotazioni">
              <template #append>
                <q-btn
                  flat
                  dense
                  round
                  icon="content_copy"
                  aria-label="Copia link pubblico"
                  @click="copyLink"
                />
              </template>
            </q-input>

            <q-btn
              unelevated
              no-caps
              color="teal-9"
              icon="content_copy"
              label="Copia link pubblico"
              class="full-width q-mt-sm"
              @click="copyLink"
            />

            <q-separator class="q-my-md" />

            <q-input
              v-model="whatsappNumber"
              outlined
              dense
              label="Numero WhatsApp (opzionale)"
              hint="Con prefisso internazionale, es. 393331234567"
            />

            <q-btn
              unelevated
              no-caps
              color="green-7"
              icon="chat"
              label="Apri WhatsApp"
              class="full-width q-mt-sm"
              :disable="!whatsappUrl"
              @click="openWhatsApp"
            />
            <div v-if="!whatsappUrl" class="text-caption text-grey-6 q-mt-sm">
              Inserisci un numero per aprire WhatsApp con il messaggio precompilato. Il link
              resta comunque copiabile.
            </div>
          </q-card>
        </div>
      </div>

      <q-card class="banco-card q-pa-md q-mt-lg">
        <h2 class="text-subtitle1 text-teal-9 text-weight-bold q-mt-none q-mb-sm">
          Configura il calendario
        </h2>

        <q-tabs v-model="formTab" dense no-caps align="left" class="text-teal-9 q-mb-md">
          <q-tab name="regola" icon="add" label="Nuova regola" />
          <q-tab name="eccezione" icon="event_busy" label="Nuova eccezione" />
        </q-tabs>

        <q-tab-panels v-model="formTab" animated class="bg-transparent">
          <q-tab-panel name="regola" class="q-pa-none">
            <q-form @submit.prevent="submitApertura">
              <div class="row q-col-gutter-md">
                <div class="col-12">
                  <q-input
                    v-model="aperturaForm.nome"
                    outlined
                    dense
                    label="Nome regola"
                    hint="Es. Apertura quindicinale"
                  />
                </div>

                <div class="col-12">
                  <div
                    class="text-caption text-grey-7 q-mb-xs"
                    id="giorni-apertura-label"
                  >
                    Giorni della settimana
                  </div>
                  <div
                    class="row q-gutter-x-md q-gutter-y-xs"
                    role="group"
                    aria-labelledby="giorni-apertura-label"
                  >
                    <q-checkbox
                      v-for="day in weekdays"
                      :key="day.value"
                      v-model="aperturaForm.days"
                      :val="day.value"
                      :label="day.label"
                      dense
                    />
                  </div>
                </div>

                <div class="col-6 col-sm-3">
                  <q-input
                    v-model="aperturaForm.interval"
                    type="number"
                    min="1"
                    outlined
                    dense
                    label="Ogni (settimane)"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model="aperturaForm.validFrom"
                    type="date"
                    outlined
                    dense
                    label="Data inizio"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model="aperturaForm.validTo"
                    type="date"
                    outlined
                    dense
                    label="Data fine"
                    hint="Vuoto = senza fine"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model="aperturaForm.slot"
                    type="number"
                    min="1"
                    outlined
                    dense
                    label="Slot (minuti)"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model="aperturaForm.oraInizio"
                    type="time"
                    outlined
                    dense
                    label="Ora inizio"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model="aperturaForm.oraFine"
                    type="time"
                    outlined
                    dense
                    label="Ora fine"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model="aperturaForm.maxPerSlot"
                    type="number"
                    min="1"
                    outlined
                    dense
                    label="Max per slot"
                  />
                </div>
              </div>

              <q-banner v-if="store.aperturaError" class="bg-red-1 text-red-9 q-mt-md" rounded>
                {{ store.aperturaError }}
              </q-banner>

              <div class="row justify-end q-mt-md">
                <q-btn
                  type="submit"
                  unelevated
                  no-caps
                  color="teal-9"
                  icon="save"
                  label="Crea regola"
                  :loading="store.savingApertura"
                />
              </div>
            </q-form>
          </q-tab-panel>

          <q-tab-panel name="eccezione" class="q-pa-none">
            <q-form @submit.prevent="submitEccezione">
              <div class="row q-col-gutter-md">
                <div class="col-12 col-sm-6">
                  <q-select
                    v-model="eccezioneForm.aperturaId"
                    :options="apertureOptions"
                    outlined
                    dense
                    emit-value
                    map-options
                    label="Regola di apertura"
                    :disable="!apertureOptions.length"
                  />
                  <div v-if="!apertureOptions.length" class="text-caption text-grey-6 q-mt-xs">
                    Crea prima una regola di apertura.
                  </div>
                </div>
                <div class="col-12 col-sm-3">
                  <q-input
                    v-model="eccezioneForm.date"
                    type="date"
                    outlined
                    dense
                    label="Data occorrenza"
                  />
                </div>
                <div class="col-12 col-sm-3">
                  <q-select
                    v-model="eccezioneForm.tipo"
                    :options="tipoOptions"
                    outlined
                    dense
                    emit-value
                    map-options
                    label="Tipo"
                  />
                </div>

                <template v-if="eccezioneForm.tipo !== 'cancellata'">
                  <div class="col-12 col-sm-3">
                    <q-input
                      v-model="eccezioneForm.newStart"
                      type="time"
                      outlined
                      dense
                      label="Nuovo inizio"
                    />
                  </div>
                  <div class="col-12 col-sm-3">
                    <q-input
                      v-model="eccezioneForm.newEnd"
                      type="time"
                      outlined
                      dense
                      label="Nuova fine"
                    />
                  </div>
                </template>

                <div class="col-12">
                  <q-input
                    v-model="eccezioneForm.note"
                    type="textarea"
                    autogrow
                    outlined
                    dense
                    maxlength="300"
                    label="Note (opzionale)"
                  />
                </div>
              </div>

              <q-banner v-if="store.eccezioneError" class="bg-red-1 text-red-9 q-mt-md" rounded>
                {{ store.eccezioneError }}
              </q-banner>

              <div class="row justify-end q-mt-md">
                <q-btn
                  type="submit"
                  unelevated
                  no-caps
                  color="teal-9"
                  icon="save"
                  label="Aggiungi eccezione"
                  :loading="store.savingEccezione"
                />
              </div>
            </q-form>
          </q-tab-panel>
        </q-tab-panels>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Notify, copyToClipboard } from 'quasar'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import { useStaffStore } from 'src/stores/staff'
import {
  formatDate,
  formatTime,
  formatWeekdays,
  todayISO,
  weekdayCodes,
  weekdayLabel,
  whatsappHref
} from 'src/utils/format'

const STORAGE_KEY = 'banco_whatsapp_number'

const store = useStaffStore()
const formTab = ref('regola')
const whatsappNumber = ref(localStorage.getItem(STORAGE_KEY) || '')

const weekdays = weekdayCodes().map((code) => ({
  value: code,
  label: weekdayLabel(code, true)
}))

const tipoOptions = [
  { label: 'Cancellata', value: 'cancellata' },
  { label: 'Spostata', value: 'spostata' },
  { label: 'Straordinaria', value: 'straordinaria' }
]

const aperturaForm = ref(defaultAperturaForm())
const eccezioneForm = ref(defaultEccezioneForm())

const publicLink = computed(() => `${window.location.origin}/prenota`)
const whatsappMessage = computed(
  () => `Ciao! Ecco il link per prenotare il ritiro del pacco: ${publicLink.value}`
)
const whatsappUrl = computed(() => whatsappHref(whatsappNumber.value, whatsappMessage.value))

const apertureOptions = computed(() =>
  store.calendar.aperture.map((apertura) => ({
    label: `${apertura.nome} · ${formatWeekdays(apertura.days)}`,
    value: apertura.id
  }))
)

const sortedEccezioni = computed(() =>
  [...store.calendar.eccezioni].sort((first, second) =>
    String(second.occurrenceDate || '').localeCompare(String(first.occurrenceDate || ''))
  )
)

function defaultAperturaForm() {
  return {
    nome: 'Apertura',
    days: [],
    interval: 1,
    validFrom: todayISO(),
    validTo: '',
    oraInizio: '09:00',
    oraFine: '12:30',
    slot: 5,
    maxPerSlot: 3
  }
}

function defaultEccezioneForm() {
  return {
    aperturaId: '',
    date: todayISO(),
    tipo: 'cancellata',
    newStart: '',
    newEnd: '',
    note: ''
  }
}

function intervalLabel(interval) {
  const value = Number(interval) || 1
  return value === 1 ? 'ogni settimana' : `ogni ${value} settimane`
}

function validityLabel(apertura) {
  if (apertura.validFrom && apertura.validTo) {
    return `Dal ${formatDate(apertura.validFrom)} al ${formatDate(apertura.validTo)}`
  }
  if (apertura.validFrom) return `Dal ${formatDate(apertura.validFrom)}`
  if (apertura.validTo) return `Fino al ${formatDate(apertura.validTo)}`
  return 'Nessun limite di validità'
}

function typeInfo(tipo) {
  const map = {
    cancellata: {
      label: 'Cancellata',
      classes: 'bg-red-1 text-red-9',
      icon: 'event_busy'
    },
    spostata: {
      label: 'Spostata',
      classes: 'bg-amber-1 text-amber-10',
      icon: 'schedule'
    },
    straordinaria: {
      label: 'Straordinaria',
      classes: 'bg-teal-1 text-teal-9',
      icon: 'add_event'
    }
  }
  return (
    map[tipo] || {
      label: tipo || 'Eccezione',
      classes: 'bg-grey-3 text-grey-9',
      icon: 'event'
    }
  )
}

async function copyLink() {
  try {
    await copyToClipboard(publicLink.value)
    Notify.create({ type: 'positive', message: 'Link pubblico copiato.' })
  } catch {
    Notify.create({
      type: 'negative',
      message: 'Copia non riuscita. Seleziona e copia il link manualmente.'
    })
  }
}

function openWhatsApp() {
  if (!whatsappUrl.value) return
  window.open(whatsappUrl.value, '_blank', 'noopener,noreferrer')
}

async function submitApertura() {
  const success = await store.createApertura(aperturaForm.value)
  if (!success) return
  Notify.create({ type: 'positive', message: 'Regola di apertura creata.' })
  aperturaForm.value = defaultAperturaForm()
}

async function submitEccezione() {
  const success = await store.createEccezione(eccezioneForm.value)
  if (!success) return
  Notify.create({ type: 'positive', message: 'Eccezione aggiunta.' })
  eccezioneForm.value = {
    ...defaultEccezioneForm(),
    aperturaId: store.calendar.aperture[0]?.id || ''
  }
}

watch(whatsappNumber, (value) => {
  if (value) localStorage.setItem(STORAGE_KEY, value)
  else localStorage.removeItem(STORAGE_KEY)
})

watch(
  () => store.calendar.whatsapp,
  (value) => {
    if (value && !whatsappNumber.value) whatsappNumber.value = value
  }
)

watch(
  () => store.calendar.aperture,
  (aperture) => {
    if (!eccezioneForm.value.aperturaId && aperture.length) {
      eccezioneForm.value.aperturaId = aperture[0].id
    }
  },
  { immediate: true }
)

onMounted(() => {
  store.loadCalendar()
})
</script>

<style scoped>
.apertura-row,
.eccezione-row {
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  padding: 12px 14px;
  background: #fff;
}

:deep(.q-tab-panels) {
  background: transparent;
}
</style>

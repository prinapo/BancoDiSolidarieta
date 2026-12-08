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
            color="primary"
            icon="content_copy"
            label="Copia link pubblico"
            @click="copyLink"
          />
          <q-btn
            v-if="whatsappUrl"
            unelevated
            no-caps
            color="positive"
            icon="chat"
            label="Apri WhatsApp"
            @click="openWhatsApp"
          />
        </template>
      </PageHeader>

      <q-banner v-if="store.calendarError" class="banco-error-banner q-mb-md" rounded>
        <div class="row items-center justify-between no-wrap q-gutter-sm">
          <span>{{ store.calendarError }}</span>
          <q-btn
            flat
            dense
            no-caps
            color="negative"
            icon="refresh"
            label="Riprova"
            @click="store.loadCalendar()"
          />
        </div>
      </q-banner>

      <MonthCalendar
        v-model="monthCursor"
        :apertures="store.calendar.aperture"
        :events="store.events"
        :exceptions="store.calendar.eccezioni"
        :selected-date="selectedDay"
        @select="selectedDay = $event"
        @edit="openDayEditor"
      />

      <CalendarEventList
        :events="store.events"
        :loading="store.eventsLoading"
        @edit="openDayEditor"
        @refresh="store.loadEvents()"
      />

      <div class="row q-col-gutter-md">
        <div class="col-12 col-lg-8">
          <CalendarRulesList
            :apertures="store.calendar.aperture"
            :loading="store.calendarLoading"
            @refresh="store.loadCalendar()"
            @close="openCloseDialog"
          />

          <CalendarExceptionsList
            :exceptions="store.calendar.eccezioni"
            :loading="store.calendarLoading"
          />
        </div>

        <div class="col-12 col-lg-4">
          <q-card class="banco-card q-pa-md">
            <h2 class="text-subtitle1 text-primary text-weight-bold q-mt-none q-mb-sm">
              Link pubblico
            </h2>
            <p class="text-body2 text-muted q-mb-md">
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
              color="primary"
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
              color="positive"
              icon="chat"
              label="Apri WhatsApp"
              class="full-width q-mt-sm"
              :disable="!whatsappUrl"
              @click="openWhatsApp"
            />
            <div v-if="!whatsappUrl" class="text-caption text-muted q-mt-sm">
              Inserisci un numero per aprire WhatsApp con il messaggio precompilato. Il link
              resta comunque copiabile.
            </div>
          </q-card>
        </div>
      </div>

      <q-card id="nuova-regola" class="banco-card q-pa-md q-mt-lg">
        <h2 class="text-subtitle1 text-primary text-weight-bold q-mt-none q-mb-sm">
          Configura il calendario
        </h2>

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
                    class="text-caption text-muted q-mb-xs"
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

              <q-banner v-if="store.aperturaError" class="banco-error-banner q-mt-md" rounded>
                {{ store.aperturaError }}
              </q-banner>

              <div class="row justify-end q-mt-md">
                <q-btn
                  type="submit"
                  unelevated
                  no-caps
                  color="primary"
                  icon="save"
                  label="Crea regola"
                  :loading="store.savingApertura"
                />
              </div>
            </q-form>
      </q-card>
    </div>

    <q-dialog v-model="closeDialogOpen">
      <q-card style="width: min(460px, 92vw); border-radius: 18px">
        <q-card-section>
          <div class="text-h6 text-primary">Interrompi regola</div>
          <div class="text-body2 text-muted q-mt-xs">
            {{ closeTarget?.nome || 'Regola di apertura' }}
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-input
            v-model="closeDate"
            type="date"
            outlined
            dense
            label="Interrompi da"
          />
          <div class="text-caption text-muted q-mt-xs">
            La regola sarà valida fino al {{ formatDate(previousCloseDate) }}.
          </div>
          <q-checkbox
            v-model="createAfterClose"
            label="Crea una nuova regola da questa data"
            class="q-mt-sm"
          />
          <q-banner v-if="closeError || store.aperturaError" class="banco-error-banner q-mt-sm" rounded>
            {{ closeError || store.aperturaError }}
          </q-banner>
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="Annulla" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Interrompi"
            :loading="store.savingApertura"
            @click="confirmCloseApertura"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <DayEditorDialog v-model="dayEditorOpen" :date="dayEditorDate" />
  </q-page>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { Notify, copyToClipboard } from 'quasar'
import MonthCalendar from 'src/components/Calendar/MonthCalendar.vue'
import DayEditorDialog from 'src/components/Calendar/DayEditorDialog.vue'
import CalendarEventList from 'src/components/Calendar/CalendarEventList.vue'
import CalendarRulesList from 'src/components/Calendar/CalendarRulesList.vue'
import CalendarExceptionsList from 'src/components/Calendar/CalendarExceptionsList.vue'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import { useStaffStore } from 'src/stores/staff'
import {
  addDaysISO,
  formatDate,
  todayISO,
  weekdayCodes,
  weekdayLabel,
  whatsappHref
} from 'src/utils/format'

const STORAGE_KEY = 'banco_whatsapp_number'

const store = useStaffStore()
const monthCursor = ref(todayISO().slice(0, 7))
const selectedDay = ref(todayISO())
const dayEditorOpen = ref(false)
const dayEditorDate = ref(todayISO())
const whatsappNumber = ref(localStorage.getItem(STORAGE_KEY) || '')
const closeDialogOpen = ref(false)
const closeTarget = ref(null)
const closeDate = ref(todayISO())
const createAfterClose = ref(true)
const closeError = ref('')

const weekdays = weekdayCodes().map((code) => ({
  value: code,
  label: weekdayLabel(code, true)
}))


const aperturaForm = ref(defaultAperturaForm())

const publicLink = computed(() => `${window.location.origin}/prenota`)
const whatsappMessage = computed(
  () => `Ciao! Ecco il link per prenotare il ritiro del pacco: ${publicLink.value}`
)
const whatsappUrl = computed(() => whatsappHref(whatsappNumber.value, whatsappMessage.value))


const previousCloseDate = computed(() => addDaysISO(closeDate.value, -1))

function defaultAperturaForm() {
  return {
    nome: 'Apertura',
    days: [],
    interval: 1,
    validFrom: todayISO(),
    validTo: '',
    oraInizio: '09:00',
    oraFine: '12:30',
    slot: 3,
    maxPerSlot: 3
  }
}

function openDayEditor(date) {
  dayEditorDate.value = date
  selectedDay.value = date
  dayEditorOpen.value = true
}

function openCloseDialog(apertura) {
  closeTarget.value = apertura
  closeDate.value = todayISO()
  createAfterClose.value = true
  closeError.value = ''
  store.clearAperturaError()
  closeDialogOpen.value = true
}

async function confirmCloseApertura() {
  const target = closeTarget.value
  if (!target) return
  if (!closeDate.value || (target.validFrom && closeDate.value <= target.validFrom)) {
    closeError.value = 'La data di interruzione deve essere successiva all’inizio della regola.'
    return
  }
  if (target.validTo && closeDate.value > target.validTo) {
    closeError.value = 'La regola è già impostata per finire prima di questa data.'
    return
  }
  const endDate = await store.closeApertura(target.id, closeDate.value)
  if (!endDate) return
  closeDialogOpen.value = false
  Notify.create({
    type: 'positive',
    message: `Regola interrotta al ${formatDate(endDate)}.`
  })

  if (!createAfterClose.value) return
  aperturaForm.value = {
    nome: target.nome,
    days: [...(target.days || [])],
    interval: target.interval || 1,
    validFrom: closeDate.value,
    validTo: '',
    oraInizio: target.oraInizio || '09:00',
    oraFine: target.oraFine || '12:30',
    slot: target.slot || 3,
    maxPerSlot: target.maxPerSlot || 3
  }
  await nextTick()
  document.getElementById('nuova-regola')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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


onMounted(() => {
  store.loadCalendar()
  store.loadEvents()
})
</script>

<style scoped>
.apertura-row,
.eccezione-row,
.event-row {
  border: 1px solid var(--banco-border);
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--banco-surface);
}

.event-row {
  border-left: 5px solid var(--banco-primary);
}

.event-row--clickable {
  cursor: pointer;
}

.event-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}
</style>

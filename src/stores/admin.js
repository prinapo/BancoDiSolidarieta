import { defineStore } from 'pinia'
import {
  addAssignment as addAssignmentUseCase,
  changeUserLevel as changeUserLevelUseCase,
  createUser as createUserUseCase,
  loadAssignments as loadAssignmentsUseCase,
  loadUsers as loadUsersUseCase,
  loadVolunteers as loadVolunteersUseCase,
  removeAssignment as removeAssignmentUseCase,
  resetUserPassword as resetUserPasswordUseCase,
  saveVolunteer as saveVolunteerUseCase,
  deleteVolunteer as deleteVolunteerUseCase,
  unlinkVolunteerAccount as unlinkVolunteerAccountUseCase
} from 'src/usecases/admin'
import { runLoad, runMutation } from 'src/utils/asyncStore'
import { apiErrorMessage } from 'src/utils/staff'

export const useAdminStore = defineStore('admin', {
  state: () => ({
    volunteers: [],
    volunteersLoading: false,
    volunteersError: null,
    savingVolunteer: false,
    volunteerError: null,

    assignments: [],
    assignmentsLoading: false,
    assignmentsError: null,
    savingAssignment: false,
    assignmentError: null,

    users: [],
    usersLoading: false,
    usersError: null,
    savingUser: false,
    userError: null,
    resettingPasswordId: null,
    passwordError: null,
    levelSavingId: null,
    levelError: null
  }),

  actions: {
    async loadVolunteers(search = '') {
      const data = await runLoad(
        this,
        'volunteersLoading',
        'volunteersError',
        'Impossibile caricare i volontari.',
        () => loadVolunteersUseCase(search)
      )
      if (data) this.volunteers = data
      return data
    },

    async saveVolunteer(id, form) {
      return runMutation(this, {
        savingKey: 'savingVolunteer',
        errorKey: 'volunteerError',
        fallback: 'Impossibile salvare il volontario.',
        task: () => saveVolunteerUseCase(id, form),
        reload: () => this.loadVolunteers()
      })
    },

    clearVolunteerError() {
      this.volunteerError = null
    },

    async unlinkVolunteerAccount(id) {
      return runMutation(this, {
        savingKey: 'savingVolunteer',
        errorKey: 'volunteerError',
        fallback: 'Impossibile scollegare l’account.',
        task: () => unlinkVolunteerAccountUseCase(id),
        reload: () => this.loadVolunteers()
      })
    },

    async deleteVolunteer(id) {
      return runMutation(this, {
        savingKey: 'savingVolunteer',
        errorKey: 'volunteerError',
        fallback: 'Impossibile eliminare il volontario.',
        task: () => deleteVolunteerUseCase(id),
        reload: () => this.loadVolunteers()
      })
    },

    async loadAssignments(search = '') {
      const data = await runLoad(
        this,
        'assignmentsLoading',
        'assignmentsError',
        'Impossibile caricare le assegnazioni.',
        () => loadAssignmentsUseCase(search)
      )
      if (data) this.assignments = data
      return data
    },

    async addAssignment(form) {
      return runMutation(this, {
        savingKey: 'savingAssignment',
        errorKey: 'assignmentError',
        fallback: 'Impossibile creare l’assegnazione.',
        task: () => addAssignmentUseCase(form),
        reload: () => this.loadAssignments()
      })
    },

    async removeAssignment(id) {
      return runMutation(this, {
        savingKey: 'savingAssignment',
        errorKey: 'assignmentError',
        fallback: 'Impossibile rimuovere l’assegnazione.',
        task: () => removeAssignmentUseCase(id),
        reload: () => this.loadAssignments()
      })
    },

    clearAssignmentError() {
      this.assignmentError = null
    },

    async loadUsers(search = '') {
      const data = await runLoad(
        this,
        'usersLoading',
        'usersError',
        'Impossibile caricare gli utenti.',
        () => loadUsersUseCase(search)
      )
      if (data) this.users = data
      return data
    },

    async createUser(form) {
      return runMutation(this, {
        savingKey: 'savingUser',
        errorKey: 'userError',
        fallback: 'Impossibile creare l’account.',
        task: () => createUserUseCase(form),
        reload: async () => {
          await Promise.all([this.loadUsers(), this.loadVolunteers()])
        }
      })
    },

    async resetPassword(id, password) {
      this.resettingPasswordId = id
      this.passwordError = null
      try {
        await resetUserPasswordUseCase(id, password)
        await this.loadUsers()
        return true
      } catch (error) {
        this.passwordError = apiErrorMessage(error, 'Impossibile reimpostare la password.')
        return false
      } finally {
        this.resettingPasswordId = null
      }
    },

    clearPasswordError() {
      this.passwordError = null
    },

    clearUserError() {
      this.userError = null
    },

    async changeUserLevel(id, level) {
      this.levelSavingId = id
      this.levelError = null
      try {
        await changeUserLevelUseCase(id, level)
        await this.loadUsers()
        return true
      } catch (error) {
        this.levelError = apiErrorMessage(
          error,
          'Impossibile aggiornare il livello dell’utente.'
        )
        return false
      } finally {
        this.levelSavingId = null
      }
    },

    clearLevelError() {
      this.levelError = null
    }
  }
})

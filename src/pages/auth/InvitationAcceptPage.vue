<template>
  <div class="invite-page">
    <div class="invite-card">
      <p class="eyebrow">{{ $t('invitationAccept.eyebrow') }}</p>

      <p v-if="loading" class="subtitle">{{ $t('common.loading') }}</p>

      <!-- invitation_invalid / email_in_use replace the form: nothing to retry here. -->
      <template v-else-if="dead">
        <h1 class="title">{{ $t(`invitationAccept.${dead}Title`) }}</h1>
        <p class="subtitle">{{ deadMessage }}</p>
        <router-link :to="{ name: 'login' }" class="secondary-link">{{ $t('invitationAccept.goToLogin') }}</router-link>
      </template>

      <template v-else-if="preview">
        <h1 class="title">{{ $t('invitationAccept.title', { company: preview.company_name }) }}</h1>
        <p class="subtitle">{{ $t('invitationAccept.subtitle', { role: roleLabel }) }}</p>

        <form class="form" @submit.prevent="accept">
          <label class="field">
            <span class="field__label">{{ $t('common.email') }}</span>
            <div class="field__control field__control--readonly">
              <input id="email" type="email" :value="preview.email" readonly autocomplete="username">
            </div>
          </label>

          <label class="field">
            <span class="field__label">{{ $t('common.name') }}</span>
            <div class="field__control">
              <input id="name" type="text" v-model="name" :placeholder="$t('common.yourName')" autocomplete="name">
            </div>
          </label>

          <label class="field">
            <span class="field__label">{{ $t('common.password') }}</span>
            <div class="field__control">
              <input id="password" type="password" v-model="password" :placeholder="$t('register.passwordPlaceholder')" autocomplete="new-password">
            </div>
          </label>

          <label class="field">
            <span class="field__label">{{ $t('common.confirmPassword') }}</span>
            <div class="field__control">
              <input id="confirm" type="password" v-model="confirmPassword" :placeholder="$t('register.confirmPasswordPlaceholder')" autocomplete="new-password">
            </div>
          </label>

          <p class="form-error" v-if="error" :key="error">{{ error }}</p>

          <button type="submit" class="submit-btn" :disabled="submitting">{{ submitting ? $t('common.saving') : $t('invitationAccept.submit') }}</button>
        </form>
      </template>

      <template v-else>
        <p class="form-error">{{ error }}</p>
        <button type="button" class="submit-btn" @click="load">{{ $t('invitationAccept.retry') }}</button>
      </template>
    </div>
  </div>
</template>

<script>
import { InvitationsService } from '@/services/auth/invitations.service'
import { useToastStore } from '@/store/toast'

// The link in an invitation email: /invite/accept?token=… (public). Shows
// which company and role the invitation is for, then creates the account
// and sends the invitee to log in with their email filled in.
export default {
  name: 'InvitationAcceptPage',

  data () {
    return {
      loading: true,
      preview: null,
      // 'invalid' (unknown/expired/revoked/used link) or 'emailInUse'
      dead: null,
      name: '',
      password: '',
      confirmPassword: '',
      submitting: false,
      error: ''
    }
  },

  computed: {
    token () {
      const token = this.$route.query.token
      return typeof token === 'string' ? token : ''
    },
    roleLabel () {
      return this.preview ? this.$t(`companyRoles.${this.preview.company_role}`) : ''
    },
    deadMessage () {
      return this.$t(this.dead === 'invalid' ? 'errors.invitation_invalid' : 'errors.email_in_use')
    }
  },

  created () {
    this.load()
  },

  methods: {
    async load () {
      this.loading = true
      this.error = ''
      if (!this.token) {
        this.dead = 'invalid'
        this.loading = false
        return
      }
      try {
        const response = await InvitationsService.preview(this.token)
        this.preview = response.data
      } catch (error) {
        if (error.code === 'invitation_invalid') this.dead = 'invalid'
        else this.error = error.message
      } finally {
        this.loading = false
      }
    },
    async accept () {
      if (!this.name.trim()) {
        this.error = this.$t('register.errorName')
        return
      }
      if (this.password.length < 6) {
        this.error = this.$t('register.errorPasswordLength')
        return
      }
      if (this.password !== this.confirmPassword) {
        this.error = this.$t('register.errorPasswordMatch')
        return
      }
      this.error = ''
      this.submitting = true
      try {
        await InvitationsService.accept({ token: this.token, name: this.name.trim(), password: this.password })
        useToastStore().add({ type: 'success', message: this.$t('invitationAccept.successMessage', { company: this.preview.company_name }) })
        await this.$router.push({ name: 'login', query: { email: this.preview.email } })
      } catch (error) {
        if (error.code === 'invitation_invalid') this.dead = 'invalid'
        else if (error.code === 'email_in_use') this.dead = 'emailInUse'
        else this.error = error.message
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.invite-page {
  flex: 1;
  min-height: 520px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 60px 16px;
}

.invite-card {
  width: 100%;
  max-width: 440px;
  background: $color-white;
  border-radius: 28px;
  padding: 40px 36px 36px;
  box-shadow: 0 30px 60px -24px rgba($color-brand, .3), 0 10px 24px -10px rgba($color-ink, .15);
}

.eyebrow {
  font-family: $font-content;
  font-weight: 700;
  font-size: 12px;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: $color-gray-400;
}

.title {
  margin-top: 6px;
  font-family: $font-title;
  font-weight: 900;
  font-size: 28px;
  line-height: 1.25;
  color: $color-brand;
}

.subtitle {
  margin-top: 10px;
  font-family: $font-content;
  font-size: 14px;
  line-height: 1.6;
  color: $color-font-main;
}

.form {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field__label {
  font-family: $font-content;
  font-weight: 700;
  font-size: 12px;
  color: $color-gray-500;
}

.field__control {
  display: flex;
  align-items: center;
  border: 1.5px solid $color-line;
  border-radius: 999px;
  padding: 12px 18px;
  transition: border-color .15s ease, box-shadow .15s ease;

  &:focus-within {
    border-color: $color-brand;
    box-shadow: 0 0 0 4px $color-brand-tint;
  }
}

.field__control--readonly {
  background: $color-gray-50;
}

.field__control input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-family: $font-content;
  font-size: 14px;
  color: $color-ink;

  &::placeholder {
    color: $color-gray-300;
  }
}

.form-error {
  margin-top: 14px;
  background: #fdeaf1;
  color: $color-error;
  border-radius: 12px;
  padding: 10px 14px;
  font-family: $font-content;
  font-size: 13px;
  font-weight: 700;
}

.submit-btn {
  margin-top: 8px;
  border: none;
  border-radius: 999px;
  padding: 14px 24px;
  background: $color-brand;
  color: $color-white;
  font-family: $font-content;
  font-weight: 900;
  font-size: 15px;
  cursor: pointer;
  transition: background .12s ease;

  &:hover {
    background: $color-brand-deep;
  }

  &:disabled {
    opacity: .6;
    cursor: default;
  }
}

.secondary-link {
  display: inline-block;
  margin-top: 20px;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  color: $color-brand;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>

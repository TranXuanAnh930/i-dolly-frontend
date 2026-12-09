<template>
  <!-- Admins only: staff always work on their own company. -->
  <label v-if="$currentUser.role === 'admin'" class="company-picker">
    <span>{{ $t('common.company') }}</span>
    <select :value="consoleStore.pickedCompanyId" @change="consoleStore.pickCompany($event.target.value)">
      <option value="">{{ $t('common.selectCompanyPlaceholder') }}</option>
      <option v-for="company in companiesStore.companies" :key="company.id" :value="company.id">{{ company.name }}</option>
    </select>
  </label>
</template>

<script>
import { useCompaniesStore } from '@/store/members/companies'
import { useConsoleStore } from '@/store/console'

// The admin's working company for every console page (useConsoleStore).
export default {
  name: 'ConsoleCompanyPicker',

  computed: {
    consoleStore () {
      return useConsoleStore()
    },
    companiesStore () {
      return useCompaniesStore()
    }
  },

  created () {
    if (this.$currentUser.role === 'admin') this.companiesStore.fetchAll()
  }
}
</script>

<style lang="scss" scoped>
.company-picker {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 280px;

  @include media_mobile {
    max-width: none;
  }

  span {
    font-family: $font-content;
    font-weight: 700;
    font-size: 12px;
    color: $color-gray-500;
  }

  select {
    border: 1.5px solid $color-line;
    border-radius: 10px;
    padding: 10px 12px;
    font-family: $font-content;
    font-size: 14px;
    color: $color-ink;
    background: $color-white;
  }
}
</style>

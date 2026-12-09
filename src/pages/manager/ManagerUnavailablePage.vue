<template>
  <div class="unavailable-page">
    <div class="wrapper content">
      <p class="content__eyebrow">{{ $t('consoleUnavailable.eyebrow') }}</p>
      <h1 class="content__title">{{ $t(`consoleUnavailable.${reason}Title`) }}</h1>
      <p class="content__sub">{{ $t(`consoleUnavailable.${reason}Sub`) }}</p>
      <router-link :to="{ name: 'store' }" class="content__link">{{ $t('consoleUnavailable.goToStore') }} &rarr;</router-link>
    </div>
  </div>
</template>

<script>
// Where staffHomeFor() sends a manager who may not use the console: their
// account has no company (403 no_company) or their company is deactivated
// (403 company_inactive), so /profile/me lists no permissions.
export default {
  name: 'ManagerUnavailablePage',

  computed: {
    reason () {
      const company = this.$currentUser.company
      if (!this.$currentUser.company_id) return 'noCompany'
      if (company && company.is_active === false) return 'inactive'
      return 'noAccess'
    }
  }
}
</script>

<style lang="scss" scoped>
.unavailable-page {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 60px 20px 100px;
}

.content__eyebrow {
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  letter-spacing: .1em;
  text-transform: uppercase;
  color: $color-brand;
}

.content__title {
  margin-top: 6px;
  font-family: $font-title;
  font-weight: 900;
  font-size: clamp(26px, 5vw, 40px);
  line-height: 1.2;
  color: $color-ink;
}

.content__sub {
  margin-top: 12px;
  max-width: 46ch;
  font-family: $font-content;
  font-size: 15px;
  line-height: 1.6;
  color: $color-font-main;
}

.content__link {
  margin-top: 24px;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  color: $color-gray-500;
  text-decoration: none;

  &:hover {
    color: $color-brand;
  }
}
</style>

<template>
  <div class="wrapper crud-page">
    <div class="page-head">
      <h2 class="page-head__title">{{ $t('managerProducts.title') }}</h2>
    </div>

    <div class="toolbar">
      <div class="search-field">
        <svg class="search-field__icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="2"/>
          <line x1="13.5" y1="13.5" x2="18" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <input type="text" class="search-field__input" v-model="search" :placeholder="$t('managerProducts.searchPlaceholder')">
      </div>
      <router-link v-if="$can('product.manage')" :to="{ name: 'console-products-new' }" class="add-btn">{{ $t('managerProducts.addProduct') }}</router-link>
    </div>

    <ConsoleCompanyPicker />

    <div class="table-card" v-if="filteredProducts.length">
      <table class="table">
        <thead>
          <tr>
            <th></th>
            <th>{{ $t('common.name') }}</th>
            <th>{{ $t('managerProducts.category') }}</th>
            <th>{{ $t('managerProducts.price') }}</th>
            <th>{{ $t('managerProducts.quantity') }}</th>
            <th>{{ $t('common.status') }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="product in filteredProducts" :key="product.id" :class="{ 'is-inactive': !product.is_active }">
            <td class="thumb-cell">
              <img v-if="resolveMediaUrl(product.image_url) && !brokenImageIds.has(product.id)" :src="resolveMediaUrl(product.image_url)" :alt="product.name" class="thumb" @error="onImageError(product.id)">
              <span v-else class="thumb thumb--empty" aria-hidden="true"></span>
            </td>
            <td :data-label="$t('common.name')">{{ product.name }}</td>
            <td :data-label="$t('managerProducts.category')">{{ product.category }}</td>
            <td :data-label="$t('managerProducts.price')">&yen;{{ product.price.toLocaleString('en-US') }}</td>
            <td :data-label="$t('managerProducts.quantity')">{{ product.quantity }}</td>
            <td :data-label="$t('common.status')">
              <span class="status-badge" :class="{ 'status-badge--inactive': !product.is_active }">
                {{ product.is_active ? $t('common.statusActive') : $t('common.statusInactive') }}
              </span>
            </td>
            <td class="actions">
              <UiRowActions>
                <router-link v-if="$can('product.manage')" :to="{ name: 'console-products-edit', params: { id: product.id } }">{{ $t('common.edit') }}</router-link>
                <router-link :to="{ name: 'console-products-sales', params: { id: product.id }, query: { name: product.name } }">{{ $t('managerProducts.viewSales') }}</router-link>
                <button v-if="product.is_active && $can('product.manage')" type="button" class="danger" @click="deactivate(product)">{{ $t('common.deactivate') }}</button>
                <button v-else-if="$can('product.manage')" type="button" @click="reactivate(product)">{{ $t('common.reactivate') }}</button>
              </UiRowActions>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="empty-state" v-else>
      <p class="empty-note">{{ products.length ? $t('managerProducts.noSearchResults') : $t('managerProducts.noResults') }}</p>
      <button v-if="products.length && search" type="button" class="clear-search-btn" @click="search = ''">{{ $t('common.clearSearch') }}</button>
    </div>

    <p class="form-error" v-if="error">{{ error }}</p>
  </div>
</template>

<script>
import ConsoleCompanyPicker from '@/components/ConsoleCompanyPicker.vue'
import UiRowActions from '@/components/UiRowActions.vue'
import consoleCompany from '@/mixins/consoleCompany'
import { ProductsService } from '@/services/store/products.service'
import { resolveMediaUrl } from '@/utils/media'

export default {
  name: 'ConsoleProductsPage',

  components: { ConsoleCompanyPicker, UiRowActions },

  mixins: [consoleCompany],

  data () {
    return {
      products: [],
      search: '',
      // Product ids whose image_url 404s/fails to load — falls back to the
      // same empty-thumb treatment as a product with no image at all,
      // rather than leaving the browser's own broken-image box in the
      // table (which renders at an inconsistent size and throws row
      // heights off).
      brokenImageIds: new Set(),
      error: ''
    }
  },

  computed: {
    filteredProducts () {
      const query = this.search.trim().toLowerCase()
      if (!query) return this.products
      return this.products.filter(product => `${product.name} ${product.category}`.toLowerCase().includes(query))
    }
  },

  watch: {
    companyId () {
      this.fetchPage()
    }
  },

  created () {
    this.fetchPage()
  },

  methods: {
    resolveMediaUrl,
    async fetchPage () {
      try {
        // Products carry no company_id of their own: the server resolves it
        // from the album/merch details and scopes the list. Staff get their
        // own company's; an admin gets every product, or the picked
        // company's plus the platform's own (ownerless) products.
        const response = await ProductsService.getManagerProductsPage(this.picksCompany ? this.companyId : '')
        this.products = response.data.products
      } catch (error) {
        if (!error.redirected) this.error = error.message
      }
    },
    onImageError (productId) {
      this.brokenImageIds.add(productId)
    },
    // "Delete" is a soft delete server-side (is_active=false) — the product
    // leaves the store and fans' carts, but its row and order history stay,
    // so it's offered as deactivate with reactivate as its undo (same as
    // ConsoleGroupsPage).
    async deactivate (product) {
      if (!window.confirm(this.$t('managerProducts.confirmDeactivate', { name: product.name }))) return
      try {
        await ProductsService.deactivate(product.id)
        await this.fetchPage()
      } catch (error) {
        if (!error.redirected) this.error = error.message
      }
    },
    async reactivate (product) {
      try {
        await ProductsService.reactivate(product.id)
        await this.fetchPage()
      } catch (error) {
        if (!error.redirected) this.error = error.message
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.crud-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px 0 80px;

  // .wrapper's own side padding is overridden by the shorthand above; fine
  // on desktop where the wrapper is centered with room either side, but
  // on a phone it leaves the cards flush against the screen edges.
  @include media_mobile {
    padding: 20px 16px 80px;
  }
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.page-head__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 22px;
  color: $color-ink;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.add-btn {
  flex: none;
  border: none;
  border-radius: 999px;
  padding: 10px 20px;
  background: $color-brand;
  color: $color-white;
  text-decoration: none;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;

  &:hover {
    background: $color-brand-deep;
  }
}

.search-field {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 200px;
  max-width: 320px;
}

.search-field__icon {
  position: absolute;
  left: 14px;
  width: 16px;
  height: 16px;
  color: $color-gray-400;
  pointer-events: none;
}

.search-field__input {
  width: 100%;
  border: 1.5px solid $color-line;
  border-radius: 999px;
  padding: 10px 14px 10px 38px;
  font-family: $font-content;
  font-size: 14px;
  color: $color-ink;
  outline: none;
  background: $color-white;
  transition: border-color .15s ease;

  &::placeholder {
    color: $color-gray-300;
  }

  &:focus {
    border-color: $color-brand;
  }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 20px 0;
}

.empty-note {
  font-family: $font-content;
  font-size: 14px;
  color: $color-gray-500;
}

.clear-search-btn {
  border: none;
  background: none;
  padding: 0;
  cursor: pointer;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  color: $color-brand;

  &:hover {
    text-decoration: underline;
  }
}

.table-card {
  background: $color-white;
  border-radius: 16px;
  box-shadow: 0 2px 4px 0 rgba($color-gray-500, .12), 0 0 1px 1px rgba($color-gray-500, .05);
  overflow-x: auto;

  @include media_mobile {
    overflow-x: visible;
  }
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-family: $font-content;
  font-size: 13.5px;

  th, td {
    padding: 12px 16px;
    text-align: left;
    white-space: nowrap;
    vertical-align: middle;
  }

  th {
    font-weight: 700;
    color: $color-gray-500;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: .03em;
    border-bottom: 1px solid $color-line;
  }

  // Fixed row height regardless of content — otherwise a broken/missing
  // thumbnail, a wrapped alt-text fallback, or just one cell rendering a
  // touch taller than its neighbors leaves rows visibly uneven.
  tbody tr {
    height: 64px;
    border-bottom: 1px solid $color-line;

    &:last-child {
      border-bottom: none;
    }

    // Dims the row's data but not its actions cell — otherwise the phone
    // dropdown menu opened from an inactive row renders see-through too.
    &.is-inactive td:not(.actions) {
      opacity: .55;
    }
  }

  // A 7-column table has no honest way to fit an iPhone's width — rather
  // than leave it as a horizontally-scrolling strip (easy to miss there's
  // more off to the right), each row becomes its own card: image filling
  // the left half, the remaining columns stacked label-over-value in the
  // right half (label re-shown via data-label, kept in sync with the real
  // <th> text/i18n above, not hardcoded here, so it never drifts), and the
  // row actions collapsed into a dropdown at the bottom of that right half.
  @include media_mobile {
    display: block;

    thead {
      display: none;
    }

    tbody {
      display: block;

      // Same specificity as the fixed-height rule above (also "tbody tr")
      // so this actually wins instead of losing to it under the cascade —
      // a plain "tr { height: auto }" here would be one selector lighter
      // and get overridden right back to 64px.
      //
      // 5 data rows sized to content, then a flexible last row for the
      // actions — whatever height the image has beyond the text goes there,
      // pinning the actions toggle to the image's bottom edge.
      tr {
        display: grid;
        grid-template-columns: 1fr 1fr;
        grid-template-rows: repeat(5, auto) 1fr;
        column-gap: 14px;
        row-gap: 8px;
        height: auto;
        padding: 16px;
      }
    }

    td {
      grid-column: 2;
      display: block;
      min-width: 0;
      padding: 0;
      white-space: normal;
      overflow-wrap: anywhere;

      &[data-label]::before {
        content: attr(data-label);
        display: block;
        margin-bottom: 2px;
        font-weight: 700;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: .03em;
        color: $color-gray-500;
      }
    }
  }
}

// td.thumb-cell (not just .thumb-cell) so the grid placement below matches
// ".table td"'s own specificity and wins, instead of getting pushed into
// column 2 with every other cell.
td.thumb-cell {
  width: 40px;

  @include media_mobile {
    grid-column: 1;
    grid-row: 1 / -1;
    width: auto;
  }
}

.thumb {
  display: block;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  object-fit: cover;

  @include media_mobile {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    border-radius: 12px;
  }
}

.thumb--empty {
  background: $color-gray-100;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 10px;
  font-family: $font-content;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .02em;
  background: #e6f7ef;
  color: #147a52;

  &--inactive {
    background: $color-gray-100;
    color: $color-gray-500;
  }
}

.actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  @include media_mobile {
    align-self: end;
  }

  a, button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    border: 1.5px solid $color-line;
    background: $color-white;
    border-radius: 8px;
    padding: 6px 12px;
    font-family: $font-content;
    font-weight: 700;
    font-size: 12px;
    // Pinned so a <router-link> (inherits the page's line-height) and a
    // <button> (UA default) render the same height side by side.
    line-height: 1.4;
    // One shared width so a row's Edit / Deactivate / Sales buttons read as
    // a matched set instead of each hugging its own label; wide enough for
    // the longest common label ("Deactivate"), longer ones just grow past it.
    min-width: 92px;
    cursor: pointer;
    color: $color-ink;
    text-decoration: none;

    &:hover {
      border-color: $color-brand;
      color: $color-brand;
    }

    &.danger:hover {
      border-color: $color-error;
      color: $color-error;
    }
  }
}

.form-error {
  background: #fdeaf1;
  color: $color-error;
  border-radius: 12px;
  padding: 10px 14px;
  font-family: $font-content;
  font-size: 13px;
  font-weight: 700;
}
</style>

import type { RouteMeta, RouteRecordRaw } from 'vue-router'

import { P } from '@/utils/permissions'
import consoleIdolsPage from '../pages/console/ConsoleIdolsPage.vue'
import consoleIdolFormPage from '../pages/console/ConsoleIdolFormPage.vue'
import consoleGroupsPage from '../pages/console/ConsoleGroupsPage.vue'
import consoleGroupFormPage from '../pages/console/ConsoleGroupFormPage.vue'
import consoleEventsPage from '../pages/console/ConsoleEventsPage.vue'
import consoleEventFormPage from '../pages/console/ConsoleEventFormPage.vue'
import consoleProductsPage from '../pages/console/ConsoleProductsPage.vue'
import consoleProductFormPage from '../pages/console/ConsoleProductFormPage.vue'
import consoleEventSalesPage from '../pages/console/ConsoleEventSalesPage.vue'
import consoleEventAnalyticsPage from '../pages/console/ConsoleEventAnalyticsPage.vue'
import consoleProductSalesPage from '../pages/console/ConsoleProductSalesPage.vue'
import consoleLotteryResultsPage from '../pages/console/ConsoleLotteryResultsPage.vue'
import consoleOrdersPage from '../pages/console/ConsoleOrdersPage.vue'
import consoleTeamPage from '../pages/console/ConsoleTeamPage.vue'
import consoleActivityPage from '../pages/console/ConsoleActivityPage.vue'
import consoleUnavailablePage from '../pages/console/ConsoleUnavailablePage.vue'
import consoleCompaniesPage from '../pages/console/ConsoleCompaniesPage.vue'
import consoleCompanyFormPage from '../pages/console/ConsoleCompanyFormPage.vue'
import consoleCompanyInvitationsPage from '../pages/console/ConsoleCompanyInvitationsPage.vue'
import consoleUsersPage from '../pages/console/ConsoleUsersPage.vue'
import consoleAuditPage from '../pages/console/ConsoleAuditPage.vue'
import eventsPage from '../pages/events/EventsPage.vue'
import eventDetailPage from '../pages/events/EventDetailPage.vue'
import ticketPurchasePage from '../pages/events/TicketPurchasePage.vue'
import lotteryEntryPage from '../pages/events/LotteryEntryPage.vue'
import membersPage from '../pages/members/MembersPage.vue'
import idolDetailPage from '../pages/members/IdolDetailPage.vue'
import groupsPage from '../pages/members/GroupsPage.vue'
import groupDetailPage from '../pages/members/GroupDetailPage.vue'
import storePage from '../pages/store/StorePage.vue'
import productDetailPage from '../pages/store/ProductDetailPage.vue'
import cartPage from '../pages/store/CartPage.vue'
import checkoutPage from '../pages/store/CheckoutPage.vue'
import paypalReturnPage from '../pages/payment/PaypalReturnPage.vue'
import paypalCancelPage from '../pages/payment/PaypalCancelPage.vue'
import historyPage from '../pages/account/HistoryPage.vue'
import notificationsPage from '../pages/account/NotificationsPage.vue'
import orderDetailsPage from '../pages/account/OrderDetailsPage.vue'
import ticketDetailsPage from '../pages/account/TicketDetailsPage.vue'
import lotteryResultDetailsPage from '../pages/account/LotteryResultDetailsPage.vue'
import lotteryPaymentPage from '../pages/account/LotteryPaymentPage.vue'
import accountSettingsPage from '../pages/account/AccountSettingsPage.vue'
import guidelinesPage from '../pages/static/GuidelinesPage.vue'
import aboutPage from '../pages/static/AboutPage.vue'
import contactPage from '../pages/static/ContactPage.vue'
import loginPage from '../pages/auth/Login.vue'
import registerPage from '../pages/auth/RegisterPage.vue'
import forgotPasswordPage from '../pages/auth/ForgotPasswordPage.vue'
import resetPasswordPage from '../pages/auth/ResetPasswordPage.vue'
import notFoundPage from '../pages/static/NotFound.vue'

import invitationAcceptPage from '../pages/auth/InvitationAcceptPage.vue'


const STAFF: RouteMeta['roles'] = ['manager', 'admin']

export const routes: RouteRecordRaw[] = [
  {
    path: '/events',
    alias: '/',
    name: 'events',
    component: eventsPage,
    meta: { titleKey: 'pageTitle.events' }
  },
  {
    path: '/events/:id',
    name: 'event-detail',
    component: eventDetailPage,
    props: true,
    meta: { titleKey: 'pageTitle.event' }
  },
  {
    path: '/events/:id/seats',
    name: 'event-tickets',
    component: ticketPurchasePage,
    props: true,
    meta: { isAuth: true, titleKey: 'pageTitle.tickets' }
  },
  {
    path: '/events/:id/lottery',
    name: 'event-lottery-entry',
    component: lotteryEntryPage,
    props: true,
    meta: { isAuth: true, titleKey: 'pageTitle.lotteryEntry' }
  },
  {
    path: '/members',
    name: 'members',
    component: membersPage,
    meta: { titleKey: 'pageTitle.members' }
  },
  {
    path: '/members/:id',
    name: 'member-detail',
    component: idolDetailPage,
    props: true,
    meta: { titleKey: 'pageTitle.member' }
  },
  {
    path: '/groups',
    name: 'groups',
    component: groupsPage,
    meta: { titleKey: 'pageTitle.groups' }
  },
  {
    path: '/groups/:id',
    name: 'group-detail',
    component: groupDetailPage,
    props: true,
    meta: { titleKey: 'pageTitle.group' }
  },
  {
    path: '/store',
    name: 'store',
    component: storePage,
    meta: { titleKey: 'pageTitle.store' }
  },
  {
    path: '/products/:id',
    name: 'product-detail',
    component: productDetailPage,
    props: true,
    meta: { titleKey: 'pageTitle.product' }
  },
  {
    path: '/cart',
    name: 'cart',
    component: cartPage,
    meta: { titleKey: 'pageTitle.cart' }
  },
  {
    path: '/checkout',
    name: 'checkout',
    component: checkoutPage,
    meta: { isAuth: true, titleKey: 'pageTitle.checkout' }
  },
  {
    // PayPal's return_url (app/utils/paypal_client.py::create_order) —
    // shared by both order and direct-sale ticket checkouts, see
    // PaypalReturnPage.vue. isAuth so initCurrentUserStateMiddleware
    // restores the session that this full-page redirect wiped before
    // PaymentService.capturePaypal (auth: true) fires.
    path: '/payment/paypal/return',
    name: 'paypal-return',
    component: paypalReturnPage,
    meta: { isAuth: true, titleKey: 'pageTitle.payment' }
  },
  {
    // PayPal's cancel_url — cancels the abandoned checkout (see
    // PaypalCancelPage.vue). isAuth for the same reason as paypal-return.
    path: '/payment/paypal/cancel',
    name: 'paypal-cancel',
    component: paypalCancelPage,
    meta: { isAuth: true, titleKey: 'pageTitle.paymentCancelled' }
  },
  {
    path: '/history',
    name: 'history',
    component: historyPage,
    meta: { isAuth: true, excludeRoles: ['manager', 'admin'], titleKey: 'pageTitle.history' }
  },
  {
    path: '/notifications',
    name: 'notifications',
    component: notificationsPage,
    meta: { isAuth: true, titleKey: 'pageTitle.notifications' }
  },
  {
    path: '/history/orders/:orderNumber',
    name: 'order-details',
    component: orderDetailsPage,
    props: true,
    meta: { isAuth: true, titleKey: 'pageTitle.orderDetails' }
  },
  {
    path: '/history/tickets/:orderNumber',
    name: 'ticket-details',
    component: ticketDetailsPage,
    props: true,
    meta: { titleKey: 'pageTitle.ticketDetails' }
  },
  {
    path: '/history/lottery/:id',
    name: 'lottery-details',
    component: lotteryResultDetailsPage,
    props: true,
    meta: { isAuth: true, titleKey: 'pageTitle.lotteryDetails' }
  },
  {
    path: '/history/lottery/:id/pay',
    name: 'lottery-payment',
    component: lotteryPaymentPage,
    props: true,
    meta: { isAuth: true, titleKey: 'pageTitle.lotteryPayment' }
  },
  {
    path: '/account',
    name: 'account',
    component: accountSettingsPage,
    meta: { isAuth: true, titleKey: 'pageTitle.accountSettings' }
  },
  {
    path: '/guidelines',
    name: 'guidelines',
    component: guidelinesPage,
    meta: { titleKey: 'pageTitle.guidelines' }
  },
  {
    path: '/about',
    name: 'about',
    component: aboutPage,
    meta: { excludeRoles: ['manager', 'admin'], titleKey: 'pageTitle.about' }
  },
  {
    path: '/contact',
    name: 'contact',
    component: contactPage,
    meta: { excludeRoles: ['manager', 'admin'], titleKey: 'pageTitle.contact' }
  },
  {
    path: '/login',
    name: 'login',
    component: loginPage,
    meta: { titleKey: 'pageTitle.login' }
  },
  {
    path: '/register',
    name: 'register',
    component: registerPage,
    meta: { titleKey: 'pageTitle.register' }
  },
  {
    // The link in an invitation email (?token=…); public, the token is the credential.
    path: '/invite/accept',
    name: 'invite-accept',
    component: invitationAcceptPage,
    meta: { titleKey: 'pageTitle.acceptInvitation' }
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: forgotPasswordPage,
    meta: { titleKey: 'pageTitle.forgotPassword' }
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: resetPasswordPage,
    meta: { titleKey: 'pageTitle.resetPassword' }
  },
  {
    // Old shared entry point — role-routed to the right area by
    // redirectSettingsRootMiddleware (needs currentUser.role, which isn't
    // reliably loaded yet at plain `redirect:` resolution time).
    path: '/settings',
    name: 'settings-root',
    children: [],
    meta: { isAuth: true }
  },

  // --- the console: one for staff and admins. roles = account type (staff
  // only); permission = what the page needs; a staff account works on its
  // own company, an admin on the one picked (mixins/consoleCompany.ts). ---
  {
    path: '/console/idols',
    name: 'console-idols',
    component: consoleIdolsPage,
    meta: { isAuth: true, roles: STAFF, permission: P.consoleRead, titleKey: 'pageTitle.idols' }
  },
  {
    path: '/console/idols/new',
    name: 'console-idols-new',
    component: consoleIdolFormPage,
    meta: { isAuth: true, roles: STAFF, permission: P.talentManage, titleKey: 'pageTitle.addIdol' }
  },
  {
    path: '/console/idols/:id/edit',
    name: 'console-idols-edit',
    component: consoleIdolFormPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.talentManage, titleKey: 'pageTitle.editIdol' }
  },
  {
    path: '/console/groups',
    name: 'console-groups',
    component: consoleGroupsPage,
    meta: { isAuth: true, roles: STAFF, permission: P.consoleRead, titleKey: 'pageTitle.groups' }
  },
  {
    path: '/console/groups/new',
    name: 'console-groups-new',
    component: consoleGroupFormPage,
    meta: { isAuth: true, roles: STAFF, permission: P.talentManage, titleKey: 'pageTitle.addGroup' }
  },
  {
    path: '/console/groups/:id/edit',
    name: 'console-groups-edit',
    component: consoleGroupFormPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.talentManage, titleKey: 'pageTitle.editGroup' }
  },
  {
    path: '/console/events',
    name: 'console-events',
    component: consoleEventsPage,
    meta: { isAuth: true, roles: STAFF, permission: P.consoleRead, titleKey: 'pageTitle.events' }
  },
  {
    path: '/console/events/new',
    name: 'console-events-new',
    component: consoleEventFormPage,
    meta: { isAuth: true, roles: STAFF, permission: P.eventManage, titleKey: 'pageTitle.addEvent' }
  },
  {
    path: '/console/events/:id/edit',
    name: 'console-events-edit',
    component: consoleEventFormPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.eventManage, titleKey: 'pageTitle.editEvent' }
  },
  {
    path: '/console/events/:id/sales',
    name: 'console-events-sales',
    component: consoleEventSalesPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.consoleRead, titleKey: 'pageTitle.eventSales' }
  },
  {
    path: '/console/events/:id/analytics',
    name: 'console-events-analytics',
    component: consoleEventAnalyticsPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.consoleRead, titleKey: 'pageTitle.eventAnalytics' }
  },
  {
    path: '/console/events/:id/lottery-results',
    name: 'console-events-lottery-results',
    component: consoleLotteryResultsPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.buyerRead, titleKey: 'pageTitle.lotteryResults' }
  },
  {
    path: '/console/products',
    name: 'console-products',
    component: consoleProductsPage,
    meta: { isAuth: true, roles: STAFF, permission: P.consoleRead, titleKey: 'pageTitle.products' }
  },
  {
    path: '/console/products/new',
    name: 'console-products-new',
    component: consoleProductFormPage,
    meta: { isAuth: true, roles: STAFF, permission: P.productManage, titleKey: 'pageTitle.addProduct' }
  },
  {
    path: '/console/products/:id/edit',
    name: 'console-products-edit',
    component: consoleProductFormPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.productManage, titleKey: 'pageTitle.editProduct' }
  },
  {
    path: '/console/products/:id/sales',
    name: 'console-products-sales',
    component: consoleProductSalesPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.consoleRead, titleKey: 'pageTitle.productSales' }
  },
  {
    path: '/console/orders',
    name: 'console-orders',
    component: consoleOrdersPage,
    meta: { isAuth: true, roles: STAFF, permission: P.buyerRead, titleKey: 'pageTitle.orders' }
  },
  {
    path: '/console/companies',
    name: 'console-companies',
    component: consoleCompaniesPage,
    meta: { isAuth: true, roles: STAFF, permission: P.platformCompanies, titleKey: 'pageTitle.companies' }
  },
  {
    path: '/console/companies/new',
    name: 'console-companies-new',
    component: consoleCompanyFormPage,
    meta: { isAuth: true, roles: STAFF, permission: P.platformCompanies, titleKey: 'pageTitle.addCompany' }
  },
  {
    path: '/console/companies/:id/edit',
    name: 'console-companies-edit',
    component: consoleCompanyFormPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.platformCompanies, titleKey: 'pageTitle.editCompany' }
  },
  {
    path: '/console/companies/:id/invitations',
    name: 'console-company-invitations',
    component: consoleCompanyInvitationsPage,
    props: true,
    meta: { isAuth: true, roles: STAFF, permission: P.platformUsers, titleKey: 'pageTitle.companyInvitations' }
  },
  {
    path: '/console/users',
    name: 'console-users',
    component: consoleUsersPage,
    meta: { isAuth: true, roles: STAFF, permission: P.platformUsers, titleKey: 'pageTitle.users' }
  },
  {
    path: '/console/audit',
    name: 'console-audit',
    component: consoleAuditPage,
    meta: { isAuth: true, roles: STAFF, permission: P.platformUsers, titleKey: 'pageTitle.auditLog' }
  },
  {
    path: '/console/team',
    name: 'console-team',
    component: consoleTeamPage,
    meta: { isAuth: true, roles: STAFF, permission: P.membersManage, ownCompany: true, titleKey: 'pageTitle.team' }
  },
  {
    path: '/console/activity',
    name: 'console-activity',
    component: consoleActivityPage,
    meta: { isAuth: true, roles: STAFF, permission: P.auditRead, ownCompany: true, titleKey: 'pageTitle.activity' }
  },
  {
    // A manager who may not use the console (no company, or a deactivated
    // one): staffHomeFor() sends them here rather than to an empty console.
    path: '/console/unavailable',
    name: 'console-unavailable',
    component: consoleUnavailablePage,
    meta: { isAuth: true, roles: ['manager'], titleKey: 'pageTitle.consoleUnavailable' }
  },
  // The two consoles' old URLs (bookmarks, links in old emails); the router
  // carries the query and hash over.
  { path: '/manager/:rest(.*)', redirect: to => `/console/${to.params.rest}` },
  { path: '/admin/:rest(.*)', redirect: to => `/console/${to.params.rest}` },
  {
    path: '/:pathMatch(.*)*',
    component: notFoundPage,
    meta: { titleKey: 'pageTitle.notFound' }
  }
]

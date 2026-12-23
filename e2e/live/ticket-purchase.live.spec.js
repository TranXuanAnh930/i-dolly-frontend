// Live: the ticket pages a fan pays through, in the browser: a direct purchase, a declined one, and
// a lottery entry that is drawn and then paid.
import { test, expect } from '@playwright/test'
import { addEvent, api, apiLogin, ok, registerFan, resetRateLimits, seeded, sql, uiLogin } from './support/backend'

const title = `E2E Tickets ${Date.now()}`
let event = null

test.beforeAll(async () => {
  resetRateLimits()
  event = await addEvent(title, { directPrice: 5000, lotteryPrice: 7000 })
  await sql(`update concerts set status = 'on_sale' where id = '${event.id}'`)
})
test.beforeEach(() => resetRateLimits())

async function fillCard (page) {
  await page.getByPlaceholder('4242 4242 4242 4242').fill('4242 4242 4242 4242')
  await page.getByPlaceholder('MM / YY').fill('12 / 30')
  await page.getByPlaceholder('123', { exact: true }).fill('123')
}

async function buyDirect (page, { approve }) {
  const fan = await registerFan('ticket-buyer')
  await uiLogin(page, fan.email, fan.password)
  await page.goto(`/events/${event.id}/seats`)
  await page.locator('.option-row', { hasText: '¥5,500' }).click()
  await page.getByRole('button', { name: 'Continue to payment →' }).click()
  await fillCard(page)
  await page.locator('.mock-option input').nth(approve ? 0 : 1).check()
  await page.locator('form button[type="submit"]').click()
  await page.locator('.place-order-btn').click()
  await expect(page.locator('.confirmation')).toBeVisible()
}

test('a direct purchase is confirmed, listed in History, and opens', async ({ page }) => {
  await buyDirect(page, { approve: true })
  await expect(page.locator('.confirmation--declined')).toHaveCount(0)
  await page.locator('.confirmation__btn').click()
  await page.locator('.item', { hasText: 'Ticket confirmed' }).click()
  await expect(page.locator('.info-table')).toContainText(title)
  await expect(page.locator('.info-table')).toContainText('¥5,500')
  await expect(page.locator('.info-table')).toContainText('Paid')
})

test('a declined purchase says so, on the page and in History', async ({ page }) => {
  await buyDirect(page, { approve: false })
  await expect(page.locator('.confirmation--declined')).toBeVisible()
  await page.goto('/history')
  await expect(page.getByText('Ticket purchase declined')).toBeVisible()
})

test('a lottery entry is made, won and paid', async ({ page }) => {
  test.setTimeout(120000)
  const fan = await registerFan('ticket-winner')
  await uiLogin(page, fan.email, fan.password)
  await page.goto(`/events/${event.id}/lottery`)
  await page.getByRole('button', { name: /→$/ }).click()
  await page.locator('select').first().selectOption(event.lotteryTier)
  await page.getByRole('button', { name: /→$/ }).click()
  await expect(page.locator('.choice-row')).toContainText('¥7,700')
  await page.locator('.continue-btn').click()
  await expect(page.locator('.confirmation')).toBeVisible()

  // Close the entry window (the draw refuses an open one), then draw.
  await sql(`update lottery_campaigns set entry_end_at = now() - interval '1 minute' where id = '${event.lotteryCampaign}'`)
  await ok(api('PUT', `concerts/lottery-draw/${event.id}`, { token: await apiLogin(seeded.managerNova) }), 'draw')
  await expect(async () => {
    await page.goto('/history')
    await expect(page.getByText('You won the lottery!')).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 60000 })

  // The same win with its ticket expired: nothing to pay. Then put the ticket back.
  const setTicket = status => sql(`update tickets set status = '${status}' where ticket_type_id = '${event.lotteryTier}'`)
  await setTicket('expired')
  await page.goto('/history')
  await page.locator('.item', { hasText: 'You won the lottery!' }).click()
  await expect(page.locator('.won-note')).toHaveText('The payment deadline has passed, so this win has expired.')
  await expect(page.locator('.cta-btn--pay')).toHaveCount(0)
  await setTicket('pending_payment')
  await page.goto('/history')
  await page.locator('.item', { hasText: 'You won the lottery!' }).click()
  await page.locator('.cta-btn--pay').click()
  await expect(page.locator('.summary')).toContainText('¥7,700')
  await fillCard(page)
  await page.locator('form button[type="submit"]').click()
  await page.locator('.place-order-btn').click()
  await expect(page.locator('.confirmation')).toBeVisible()
  await expect(page.locator('.confirmation--declined')).toHaveCount(0)
  await page.locator('.confirmation__btn').click()
  await expect(page.locator('.item', { hasText: 'Ticket confirmed' })).toContainText('¥7,700')
  await expect(page.locator('.item', { hasText: 'You won the lottery!' })).toContainText('paid and confirmed')
})

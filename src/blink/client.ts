import { createClient } from '@blinkdotnew/sdk'

export const blink = createClient({
  projectId: import.meta.env.VITE_BLINK_PROJECT_ID || 'al-muwaffir-g6jqcw5d',
  publishableKey: import.meta.env.VITE_BLINK_PUBLISHABLE_KEY || 'blnk_pk_vLNh_ItkvdtLtr1F21sHiL2pcoZcVay8',
  authRequired: false,
  auth: { mode: 'managed' },
})

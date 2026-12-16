import { createClient } from '@supabase/supabase-js'

let client
export function configureSupabase(url, key) {
  if (!url || !key) return
  try { client = createClient(url, key) }
  catch (error) { console.error('Invalid Supabase configuration', error) }
}

export function getSupabase({ optional = false } = {}) {
  if (!client && !optional) throw new Error('Supabase is not configured. Set the project URL and publishable key before building.')
  return client
}

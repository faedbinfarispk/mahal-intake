import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://ivzpadontddelxulgvtm.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml2enBhZG9udGRkZWx4dWxndnRtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk3NjEwNjIsImV4cCI6MjA3NTMzNzA2Mn0.6rL9rD6wWO5c1iq8bwZ6eYVmBUIQsCdQBT-afoYVgVI'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { 
    persistSession: false,
    autoRefreshToken: false
  },
  global: {
    headers: {
      'apikey': supabaseAnonKey
    }
  }
})



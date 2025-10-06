import { supabase } from '../supabaseClient.js'

export async function sendSubmission(item) {
  const photoPath = await uploadPhoto(item)
  const { data, error } = await supabase.from('submissions').insert({
    phone_number: item.phone,
    name: item.name,
    address: item.address,
    photo_url: photoPath,
    device_id: item.deviceId,
    created_at: item.createdAt
  }).select().single()
  if (error) throw error
  return data
}

async function uploadPhoto(item) {
  // Reconstruct File from base64
  const file = base64ToFile(item.photoBase64, item.photoName, item.photoType)
  const ext = (file.type === 'image/png') ? 'png' : 'jpg'
  const key = `${item.deviceId}/${item.createdAt.replace(/[:.]/g, '-')}.${ext}`
  const { error } = await supabase.storage.from('photos').upload(key, file, { upsert: true, contentType: file.type })
  if (error) {
    console.error('Photo upload error:', error)
    throw error
  }
  const { data } = supabase.storage.from('photos').getPublicUrl(key)
  return data.publicUrl
}

function base64ToFile(base64, name, type) {
  const arr = base64.split(',')
  const mime = arr[0].match(/:(.*?);/)[1]
  const bstr = atob(arr[1])
  let n = bstr.length
  const u8arr = new Uint8Array(n)
  while (n--) u8arr[n] = bstr.charCodeAt(n)
  return new File([u8arr], name, { type: type || mime })
}



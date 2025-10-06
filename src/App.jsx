import React, { useEffect, useMemo, useRef, useState } from 'react'
import './styles.css'
import { supabase } from './supabaseClient'

const STORAGE_KEYS = {
  draft: 'mahal_draft_v1',
  submitted: 'mahal_submitted_v1'
}

const Steps = {
  Phone: 'phone',
  HeadName: 'head_name',
  Address: 'address',
  Location: 'location',
  Photo: 'photo',
  Review: 'review',
  Done: 'done'
}

export default function App() {
  const [step, setStep] = useState(Steps.Phone)
  const [messages, setMessages] = useState([])
  const [phone, setPhone] = useState('')
  const [headName, setHeadName] = useState('')
  const [address, setAddress] = useState('')
  const [coords, setCoords] = useState(null)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const chatRef = useRef(null)

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEYS.submitted)) {
      setStep(Steps.Done)
      setMessages([
        { role: 'bot', text: 'ഇതിനകം സമര്‍പ്പിച്ചു. നന്ദി.' }
      ])
      return
    }

    const saved = localStorage.getItem(STORAGE_KEYS.draft)
    if (saved) {
      try {
        const d = JSON.parse(saved)
        setPhone(d.phone || '')
        setHeadName(d.headName || '')
        setAddress(d.address || '')
        setCoords(d.coords || null)
        setPhotoPreview(d.photoPreview || '')
      } catch {}
    }

    setMessages([
      { role: 'bot', text: 'നിങ്ങളുടെ മൊബൈല്‍ നമ്പര്‍ നല്‍കൂ (10 അക്കം).' }
    ])
  }, [])

  useEffect(() => {
    const draft = { phone, headName, address, coords, photoPreview }
    localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(draft))
  }, [phone, headName, address, coords, photoPreview])

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  function pushBot(text) {
    setMessages(m => [...m, { role: 'bot', text }])
  }
  function pushMe(text) {
    setMessages(m => [...m, { role: 'me', text }])
  }

  function onlyDigits10(v) {
    return (v || '').replace(/\D/g, '').slice(0, 10)
  }

  async function handleNext(inputValue) {
    setError('')
    if (step === Steps.Phone) {
      const d = onlyDigits10(inputValue)
      setPhone(d)
      if (d.length !== 10) {
        setError('ദയവായി 10 അക്കമുള്ള നമ്പര്‍ നല്‍കുക')
        return
      }
      pushMe(d)
      pushBot('വീട്ടുമേധാവിയുടെ പേര് (Head of Household)')
      setStep(Steps.HeadName)
      return
    }

    if (step === Steps.HeadName) {
      const v = (inputValue || '').trim()
      if (!v) { setError('പേര് ആവശ്യമാണ്'); return }
      setHeadName(v)
      pushMe(v)
      pushBot('വിലാസം')
      setStep(Steps.Address)
      return
    }

    if (step === Steps.Address) {
      const v = (inputValue || '').trim()
      if (!v) { setError('വിലാസം ആവശ്യമാണ്'); return }
      setAddress(v)
      pushMe(v)
      pushBot('ലൊക്കേഷന്‍ ഷെയര്‍ ചെയ്യാമോ? (ഓപ്ഷണല്‍)')
      setStep(Steps.Location)
      return
    }
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      pushBot('ലൊക്കേഷന്‍ ലഭ്യമല്ല. അടുത്തിടത്തെ ഘട്ടത്തിലേക്ക് പോകാം.')
      setStep(Steps.Photo)
      pushBot('ദയവായി ഫോട്ടോ അപ്ലോഡ് ചെയ്യുക അല്ലെങ്കിൽ ക്യാമറ ഉപയോഗിക്കുക (അനിവാര്യമാണ്).')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        setCoords({ latitude, longitude })
        pushMe(`Location OK`)
        setStep(Steps.Photo)
        pushBot('ദയവായി ഫോട്ടോ അപ്ലോഡ് ചെയ്യുക അല്ലെങ്കിൽ ക്യാമറ ഉപയോഗിക്കുക (അനിവാര്യമാണ്).')
      },
      () => {
        pushBot('ലൊക്കേഷന്‍ അനുവദിച്ചില്ല. തുടര്‍ന്നു പോകാം.')
        setStep(Steps.Photo)
        pushBot('ദയവായി ഫോട്ടോ അപ്ലോഡ് ചെയ്യുക അല്ലെങ്കിൽ ക്യാമറ ഉപയോഗിക്കുക (അനിവാര്യമാണ്).')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  function onPhotoSelected(file) {
    if (!file) return
    if (!/^image\//.test(file.type)) { setError('ഫോട്ടോ മാത്രം അനുവദനീയം'); return }
    setError('')
    compressImage(file, 1280, 0.8).then(({ file: compressed, preview }) => {
      setPhotoFile(compressed)
      setPhotoPreview(preview)
      pushMe('📷 Photo attached')
      pushBot('സമര്‍പ്പിക്കുന്നതിന് മുമ്പ് പരിശോധിക്കുക')
      setStep(Steps.Review)
    }).catch(() => setError('ഫോട്ടോ പ്രോസസ്സ് ചെയ്യുമ്പോള്‍ പിഴവ് സംഭവിച്ചു'))
  }

  async function compressImage(file, maxDim, quality) {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, w, h)
    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', quality))
    const preview = URL.createObjectURL(blob)
    return { file: new File([blob], 'photo.jpg', { type: 'image/jpeg' }), preview }
  }

  async function handleSubmit() {
    setError('')
    if (!photoFile) { setError('ഫോട്ടോ ആവശ്യമാണ്'); return }
    setLoading(true)
    try {
      // 1) Upload photo
      const fileName = `${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`
      const { data: up, error: upErr } = await supabase.storage.from('photos').upload(fileName, photoFile, { contentType: 'image/jpeg', upsert: false })
      if (upErr) throw upErr

      const photoUrl = supabase.storage.from('photos').getPublicUrl(up.path).data.publicUrl

      // 2) Insert row
      const { error: insErr } = await supabase.from('submissions').insert({
        phone,
        head_of_household_name: headName,
        address,
        latitude: coords?.latitude ?? null,
        longitude: coords?.longitude ?? null,
        photo_url: photoUrl
      })
      if (insErr) {
        if (String(insErr.message || '').toLowerCase().includes('duplicate')) {
          setStep(Steps.Done)
          setMessages([{ role: 'bot', text: 'ഇതിനകം സമര്‍പ്പിച്ചു. നന്ദി.' }])
          localStorage.setItem(STORAGE_KEYS.submitted, '1')
          return
        }
        throw insErr
      }

      localStorage.setItem(STORAGE_KEYS.submitted, '1')
      setStep(Steps.Done)
      setMessages([{ role: 'bot', text: 'സമര്‍പ്പിച്ചു. നന്ദി.' }])
    } catch (e) {
      setError('സമര്‍പ്പിക്കല്‍ പരാജയപ്പെട്ടു. പിന്നീട് ശ്രമിക്കുക.')
    } finally {
      setLoading(false)
    }
  }

  function edit(field) {
    if (field === 'phone') setStep(Steps.Phone)
    if (field === 'head') setStep(Steps.HeadName)
    if (field === 'address') setStep(Steps.Address)
    if (field === 'photo') setStep(Steps.Photo)
  }

  return (
    <div className="app">
      <div className="header">Mahal Intake</div>
      <div className="chat" ref={chatRef}>
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role === 'bot' ? 'bot' : 'me'}`}>{m.text}</div>
        ))}

        {step === Steps.Phone && (
          <div className="inputBar">
            <input inputMode="numeric" placeholder="10 അക്കം" value={phone} onChange={(e) => setPhone(onlyDigits10(e.target.value))} />
            <button onClick={() => handleNext(phone)}>Next</button>
            {error && <div className="error">{error}</div>}
          </div>
        )}

        {step === Steps.HeadName && (
          <div className="inputBar">
            <input placeholder="വീട്ടുമേധാവിയുടെ പേര് (Head of Household)" value={headName} onChange={(e) => setHeadName(e.target.value)} />
            <button onClick={() => handleNext(headName)}>Next</button>
            {error && <div className="error">{error}</div>}
          </div>
        )}

        {step === Steps.Address && (
          <div className="inputBar" style={{ gridTemplateColumns: '1fr' }}>
            <textarea rows={3} placeholder="വിലാസം" value={address} onChange={(e) => setAddress(e.target.value)} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => handleNext(address)}>Next</button>
            </div>
            {error && <div className="error">{error}</div>}
          </div>
        )}

        {step === Steps.Location && (
          <div className="inputBar" style={{ gridTemplateColumns: '1fr auto' }}>
            <div className="hint">ലൊക്കേഷന്‍ അനുവദിക്കാമോ? (ഓപ്ഷണല്‍)</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={requestLocation}>Allow</button>
              <button onClick={() => { pushBot('സ്കിപ്പ് ചെയ്തു'); setStep(Steps.Photo); pushBot('ദയവായി ഫോട്ടോ അപ്ലോഡ് ചെയ്യുക അല്ലെങ്കിൽ ക്യാമറ ഉപയോഗിക്കുക (അനിവാര്യമാണ്).') }}>Skip</button>
            </div>
          </div>
        )}

        {step === Steps.Photo && (
          <div className="inputBar" style={{ gridTemplateColumns: '1fr' }}>
            <input type="file" accept="image/*" capture="environment" onChange={(e) => onPhotoSelected(e.target.files?.[0])} />
            {photoPreview && <img className="photoPreview" src={photoPreview} alt="preview" />}
            <div className="hint">ഫോട്ടോ ആവശ്യമാണ്</div>
            {photoFile && <button onClick={() => { pushBot('സമര്‍പ്പിക്കുന്നതിന് മുമ്പ് പരിശോധിക്കുക'); setStep(Steps.Review) }}>Continue</button>}
            {error && <div className="error">{error}</div>}
          </div>
        )}

        {step === Steps.Review && (
          <div className="review">
            <div className="reviewRow"><div>ഫോണ്‍: {phone}</div><button onClick={() => edit('phone')}>Edit</button></div>
            <div className="reviewRow"><div>വീട്ടുമേധാവിയുടെ പേര്: {headName}</div><button onClick={() => edit('head')}>Edit</button></div>
            <div className="reviewRow"><div>വിലാസം: {address}</div><button onClick={() => edit('address')}>Edit</button></div>
            <div className="reviewRow"><div>ലൊക്കേഷന്‍: {coords ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : 'സ്കിപ്പ്'}</div></div>
            <div className="reviewRow"><div>ഫോട്ടോ:</div>{photoPreview && <img className="photoPreview" src={photoPreview} alt="preview" />}{!photoPreview && <span>Missing</span>}<button onClick={() => edit('photo')}>Edit</button></div>
            <button disabled={loading} onClick={handleSubmit}>{loading ? 'Submitting…' : 'Submit'}</button>
            {error && <div className="error">{error}</div>}
          </div>
        )}

        {step === Steps.Done && (
          <div className="bubble bot">നന്ദി. നിങ്ങളുടെ വിവരങ്ങള്‍ സ്വീകരിച്ചു.</div>
        )}
      </div>
    </div>
  )
}



import React, { useEffect, useMemo, useState } from 'react'
import IosGuide from './components/IosGuide.jsx'
import { compressImage } from './utils/image.js'
import { enqueue, hasItems, peek, dequeue } from './utils/queue.js'
import { isIos, isInStandaloneMode } from './utils/platform.js'
import { sendSubmission } from './utils/sender.js'

const steps = [
  'phone',
  'name',
  'address',
  'photo',
  'review'
]

export default function App() {
  const [currentStep, setCurrentStep] = useState('phone')
  const [messages, setMessages] = useState([
    { role: 'system', text: 'ദയവായി നിങ്ങളുടെ മൊബൈൽ നമ്പർ നൽകുക (10 അക്കങ്ങൾ).' }
  ])
  const [form, setForm] = useState(() => {
    const saved = safeRead('mahal_form')
    return saved || { phone: '', name: '', address: '', photo: null }
  })
  const [submitted, setSubmitted] = useState(() => !!safeRead('mahal_submitted'))
  const [deviceId] = useState(() => ensureDeviceId())
  const [showIosGuide, setShowIosGuide] = useState(false)
  const [installHint, setInstallHint] = useState(false)
  const [syncing, setSyncing] = useState(false)

  const canProceed = useMemo(() => {
    switch (currentStep) {
      case 'phone':
        return /^\d{10}$/.test(form.phone)
      case 'name':
        return form.name.trim().length >= 2
      case 'address':
        return form.address.trim().length >= 5
      case 'photo':
        return !!form.photo
      case 'review':
        return true
      default:
        return false
    }
  }, [currentStep, form])

  useEffect(() => {
    safeWrite('mahal_form', form)
  }, [form])

  useEffect(() => {
    if (submitted) return
    // If a complete form exists, move to review automatically on reload
    if (/^\d{10}$/.test(form.phone) && form.name && form.address && form.photo) {
      setCurrentStep('review')
    }
  }, [form, submitted])

  useEffect(() => {
    if (isIos() && !isInStandaloneMode()) {
      setInstallHint(true)
    }
  }, [])

  useEffect(() => {
    const onOnline = () => {
      if (hasItems()) processQueue()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  function handleNext() {
    const idx = steps.indexOf(currentStep)
    if (idx < steps.length - 1) {
      const next = steps[idx + 1]
      setCurrentStep(next)
      const prompt = prompts[next]
      if (prompt) setMessages(prev => [...prev, { role: 'system', text: prompt }])
    }
  }

  function handleEdit(step) {
    setCurrentStep(step)
  }

  async function handleSubmit() {
    if (submitted) return
    // Convert photo File to base64 for storage
    const photoBase64 = form.photo ? await fileToBase64(form.photo) : null
    const payload = {
      phone: form.phone,
      name: form.name,
      address: form.address,
      photoBase64,
      photoName: form.photo?.name,
      photoType: form.photo?.type,
      deviceId,
      createdAt: new Date().toISOString()
    }
    enqueue(payload)
    processQueue()
  }

  async function processQueue() {
    if (syncing) return
    if (!navigator.onLine) {
      setMessages(prev => [...prev, { role: 'system', text: 'ഓഫ്‌ലൈൻ ആണ്. ഓൺലൈൻ ആയാൽ സമർപ്പിക്കും.' }])
      return
    }
    const item = peek()
    if (!item) return
    try {
      setSyncing(true)
      await sendSubmission(item)
      dequeue()
      safeWrite('mahal_submission', item)
      safeWrite('mahal_submitted', true)
      setSubmitted(true)
      setMessages(prev => [...prev, { role: 'system', text: 'സമർപ്പിച്ചു. നന്ദി!' }])
    } catch {
      setMessages(prev => [...prev, { role: 'system', text: 'സമർപ്പണം പരാജയപ്പെട്ടു. പിന്നീട് വീണ്ടും ശ്രമിക്കും.' }])
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="app">
      <header className="app-header">Mahal Collector {installHint && !submitted ? <button className="secondary" onClick={() => setShowIosGuide(true)}>iOS Install</button> : null}</header>
      <main className="chat">
        <div className="messages">
          {submitted && (
            <div className="bubble system">ഈ ഉപകരണത്തിൽ സമർപ്പണം പൂർത്തിയായി.</div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`bubble ${m.role}`}>{m.text}</div>
          ))}
          <CurrentInput
            step={currentStep}
            form={form}
            setForm={setForm}
            setMessages={setMessages}
          />
        </div>
      </main>
      <footer className="footer">
        {currentStep !== 'review' && !submitted && (
          <button className="primary" disabled={!canProceed} onClick={handleNext}>
            മുന്നോട്ട്
          </button>
        )}
        {currentStep === 'review' && !submitted && (
          <div className="review-actions">
            <button className="secondary" onClick={() => handleEdit('phone')}>Mobile</button>
            <button className="secondary" onClick={() => handleEdit('name')}>Name</button>
            <button className="secondary" onClick={() => handleEdit('address')}>Address</button>
            <button className="secondary" onClick={() => handleEdit('photo')}>Photo</button>
            <button className="primary" onClick={handleSubmit}>Submit</button>
          </div>
        )}
      </footer>
      <IosGuide open={showIosGuide} onClose={() => setShowIosGuide(false)} />
    </div>
  )
}

const prompts = {
  name: 'പേര് നൽകുക (മലയാളം/English).',
  address: 'വിലാസം നൽകുക.',
  photo: 'ഫോട്ടോ അപ്ലോഡ് ചെയ്യുക അല്ലെങ്കിൽ ക്യാമറയിൽ നിന്ന് എടുക്കുക.',
  review: 'സമർപ്പിക്കുന്നതിന് മുൻപ് വിശദാംശങ്ങൾ പരിശോധിക്കുക.'
}

function CurrentInput({ step, form, setForm, setMessages }) {
  if (step === 'phone') {
    return (
      <div className="input-row">
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="10 അക്ക മൊബൈൽ നമ്പർ"
          value={form.phone}
          onChange={e => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
            setForm(f => ({ ...f, phone: digits }))
            if (/^\d{10}$/.test(digits)) setMessages(prev => [...prev, { role: 'user', text: digits }])
          }}
        />
      </div>
    )
  }
  if (step === 'name') {
    return (
      <div className="input-row">
        <input
          placeholder="പേര് / Name"
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
      </div>
    )
  }
  if (step === 'address') {
    return (
      <div className="input-row">
        <textarea
          placeholder="വിലാസം / Address"
          rows={3}
          value={form.address}
          onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
        />
      </div>
    )
  }
  if (step === 'photo') {
    return (
      <div className="input-row">
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={async e => {
            const file = e.target.files?.[0]
            if (file) {
              if (file.size > 5 * 1024 * 1024) {
                const compressed = await compressImage(file, { maxWidth: 1280, maxHeight: 1280, quality: 0.8 })
                setForm(f => ({ ...f, photo: compressed }))
              } else {
                setForm(f => ({ ...f, photo: file }))
              }
            }
          }}
        />
        {form.photo && <div className="hint">{form.photo.name}</div>}
      </div>
    )
  }
  if (step === 'review') {
    return (
      <div className="review">
        <div className="review-item"><strong>Mobile:</strong> {form.phone}</div>
        <div className="review-item"><strong>Name:</strong> {form.name}</div>
        <div className="review-item"><strong>Address:</strong> {form.address}</div>
        {form.photo && (
          <div className="review-item"><strong>Photo:</strong> {form.photo.name}</div>
        )}
      </div>
    )
  }
  return null
}

// Persistence and device helpers
function ensureDeviceId() {
  const existing = safeRead('mahal_device_id')
  if (existing) return existing
  const id = cryptoRandomId()
  safeWrite('mahal_device_id', id)
  return id
}

function cryptoRandomId() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID()
  const arr = new Uint8Array(16)
  if (crypto && crypto.getRandomValues) crypto.getRandomValues(arr)
  return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('')
}

function safeRead(key) {
  try {
    const v = localStorage.getItem(key)
    return v ? JSON.parse(v) : null
  } catch {
    return null
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore quota errors
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}



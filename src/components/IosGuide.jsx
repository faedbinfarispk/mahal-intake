import React from 'react'

export default function IosGuide({ open, onClose }) {
  if (!open) return null
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-title">iPhone-ൽ ഇൻസ്റ്റാൾ ചെയ്യുന്നതിനായി</div>
        <div className="modal-body">
          Safari ഉപയോഗിച്ച് തുറക്കുക → Share ബട്ടൺ → "Add to Home Screen" തൊടുക.
        </div>
        <div className="modal-actions">
          <button className="primary" onClick={onClose}>ശരി</button>
        </div>
      </div>
    </div>
  )
}



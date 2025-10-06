import React from 'react'

export default function PermissionModal({ open, title, message, onApprove, onCancel }) {
  if (!open) return null
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-title">{title}</div>
        <div className="modal-body">{message}</div>
        <div className="modal-actions">
          <button className="secondary" onClick={onCancel}>റദ്ദാക്കുക</button>
          <button className="primary" onClick={onApprove}>അനുമതി നൽകുക</button>
        </div>
      </div>
    </div>
  )
}



import { AlertTriangle } from 'lucide-react'

export default function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state">
      <AlertTriangle size={20} />
      <div><strong>Could not load this data</strong><p>{message}</p></div>
      {onRetry && <button className="button-secondary" onClick={onRetry}>Retry</button>}
    </div>
  )
}

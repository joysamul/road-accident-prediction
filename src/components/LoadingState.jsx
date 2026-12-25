import { LoaderCircle } from 'lucide-react'

export default function LoadingState({ label = 'Loading data…' }) {
  return <div className="loading-state"><LoaderCircle className="spin" size={20} />{label}</div>
}

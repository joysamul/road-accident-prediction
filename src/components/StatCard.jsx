import { motion } from 'motion/react'

export default function StatCard({ label, value, detail, icon: Icon, tone = 'blue', delay = 0 }) {
  return (
    <motion.article
      className="stat-card"
      initial={{ opacity: 0, y: 9 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay }}
    >
      <span className={`stat-icon ${tone}`}><Icon size={18} strokeWidth={1.8} /></span>
      <div className="stat-copy"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
    </motion.article>
  )
}

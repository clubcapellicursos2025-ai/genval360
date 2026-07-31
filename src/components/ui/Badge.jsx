import { cls } from '../../lib/format.js'

const TONES = {
  green: 'bg-success-100 text-success-700 dark:bg-success-900/40 dark:text-success-300',
  amber: 'bg-warning-100 text-warning-700 dark:bg-warning-900/40 dark:text-warning-300',
  red: 'bg-danger-100 text-danger-700 dark:bg-danger-900/40 dark:text-danger-300',
  indigo: 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300',
  slate: 'bg-border-light text-mut-light dark:bg-border-dark dark:text-mut-dark',
}

export function Badge({ children, tone = 'slate', className = '' }) {
  return (
    <span className={cls('chip', TONES[tone] || TONES.slate, className)}>{children}</span>
  )
}

export function RiskBadge({ risk }) {
  const map = {
    al_dia: ['green', 'Al día'],
    moroso_ocasional: ['amber', 'Moroso ocasional'],
    incobrable: ['red', 'Incobrable crónico'],
    acreedor: ['indigo', 'Cuenta acreedora'],
  }
  const [tone, label] = map[risk] || ['slate', risk]
  return <Badge tone={tone}>{label}</Badge>
}

export function PriorityBadge({ priority }) {
  const map = {
    crítica: 'red',
    alta: 'amber',
    media: 'indigo',
    baja: 'slate',
  }
  return <Badge tone={map[priority] || 'slate'}>{priority}</Badge>
}

// "Are you sure?" prompts that any component can ask for:
//   if (await confirm({ title: 'Remove bookmark?', confirmLabel: 'Remove' })) ...

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { ActionSheet } from '../components/ActionSheet'

type ConfirmOptions = {
  title: string
  message?: ReactNode
  confirmLabel: string
  /** Red confirm button, for removing things. Default true. */
  danger?: boolean
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void }

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  )

  const finish = (ok: boolean) => {
    pending?.resolve(ok)
    setPending(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <ActionSheet
          onTop
          title={pending.title}
          message={pending.message}
          actions={[{ label: pending.confirmLabel, danger: pending.danger ?? true, onSelect: () => finish(true) }]}
          onClose={() => finish(false)}
        />
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm must be used inside ConfirmProvider')
  return confirm
}

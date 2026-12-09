import { type LucideIcon, PiggyBank, Plane, Shield, Star, Target, Wallet } from 'lucide-react'

export const VAULT_ICON_OPTIONS = [
  { value: 'piggy-bank', label: 'Piggy bank', Icon: PiggyBank },
  { value: 'star', label: 'Star', Icon: Star },
  { value: 'shield', label: 'Shield', Icon: Shield },
  { value: 'plane', label: 'Plane', Icon: Plane },
  { value: 'target', label: 'Target', Icon: Target },
  { value: 'wallet', label: 'Wallet', Icon: Wallet },
] as const

export type VaultIconName = (typeof VAULT_ICON_OPTIONS)[number]['value']

export function getVaultIcon(name: string | null | undefined): LucideIcon {
  const match = VAULT_ICON_OPTIONS.find((option) => option.value === name)
  return match?.Icon ?? PiggyBank
}

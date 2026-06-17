import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EXPENSE_SHEET_TABS, type SheetTab } from '@/lib/constants'

interface SheetSelectorProps {
  value: Exclude<SheetTab, 'Summary'>
  onChange: (value: Exclude<SheetTab, 'Summary'>) => void
}

export function SheetSelector({ value, onChange }: SheetSelectorProps) {
  return (
    <Select value={value} onValueChange={(next) => onChange(next as Exclude<SheetTab, 'Summary'>)}>
      <SelectTrigger className="h-10 w-full font-medium md:w-[220px]">
        <SelectValue placeholder="Pilih bulan" />
      </SelectTrigger>
      <SelectContent>
        {EXPENSE_SHEET_TABS.map((tab) => (
          <SelectItem key={tab} value={tab}>
            {tab}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

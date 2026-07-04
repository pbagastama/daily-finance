import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface SheetSelectorProps {
  tabs: string[]
  value: string
  onChange: (value: string) => void
}

export function SheetSelector({ tabs, value, onChange }: SheetSelectorProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-10 w-full font-medium md:w-[220px]">
        <SelectValue placeholder="Pilih bulan" />
      </SelectTrigger>
      <SelectContent>
        {tabs.map((tab) => (
          <SelectItem key={tab} value={tab}>
            {tab}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

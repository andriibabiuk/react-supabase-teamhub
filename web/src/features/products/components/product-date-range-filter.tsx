import { FormField } from '@/components/form/form-field'

const DATE_RANGE_ERROR = 'From date must be on or before To date'

type ProductDateRangeFilterProps = {
  createdFrom: string | undefined
  createdTo: string | undefined
  isRangeInvalid: boolean
  onDateRangeChange: (dateRange: { createdFrom?: string; createdTo?: string }) => void
}

export function ProductDateRangeFilter({
  createdFrom,
  createdTo,
  isRangeInvalid,
  onDateRangeChange,
}: ProductDateRangeFilterProps) {
  return (
    <fieldset className="grid w-full grid-cols-2 gap-3 sm:w-auto">
      <legend className="sr-only">Created date range</legend>
      <FormField
        id="product-created-from"
        label="From"
        type="date"
        value={createdFrom ?? ''}
        onChange={(event) => onDateRangeChange({ createdFrom: event.target.value || undefined })}
        className="sm:w-40"
      />
      <FormField
        id="product-created-to"
        label="To"
        type="date"
        value={createdTo ?? ''}
        error={isRangeInvalid ? DATE_RANGE_ERROR : undefined}
        onChange={(event) => onDateRangeChange({ createdTo: event.target.value || undefined })}
        className="sm:w-40"
      />
    </fieldset>
  )
}

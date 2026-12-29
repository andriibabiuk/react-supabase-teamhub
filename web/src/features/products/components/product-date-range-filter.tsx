import { useState } from 'react'
import { FormField } from '@/components/form/form-field'
import { MAX_CREATED_DATE, MIN_CREATED_DATE } from '@/features/products/use-product-list-search-params'

const DATE_RANGE_ERROR = 'From date must be on or before To date'

type DateFieldProps = {
  id: string
  label: string
  date: string | undefined
  error?: string
  onDateChange: (date: string | undefined) => void
}

function DateField({ id, label, date, error, onDateChange }: DateFieldProps) {
  const [draft, setDraft] = useState(date ?? '')
  const [appliedDate, setAppliedDate] = useState(date)

  if (date !== appliedDate) {
    setAppliedDate(date)
    setDraft(date ?? '')
  }

  const applyIfValid = (input: HTMLInputElement) => {
    const nextDate = input.value || undefined
    if (input.validity.valid && nextDate !== date) onDateChange(nextDate)
  }

  const finishEditing = (input: HTMLInputElement) => {
    if (!input.validity.valid) {
      input.value = date ?? ''
      setDraft(date ?? '')
    }
    applyIfValid(input)
  }

  return (
    <FormField
      id={id}
      label={label}
      type="date"
      min={MIN_CREATED_DATE}
      max={MAX_CREATED_DATE}
      value={draft}
      error={error}
      onChange={(event) => {
        setDraft(event.target.value)
        applyIfValid(event.target)
      }}
      onBlur={(event) => finishEditing(event.currentTarget)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finishEditing(event.currentTarget)
      }}
      onKeyUp={(event) => applyIfValid(event.currentTarget)}
      className="sm:w-40"
    />
  )
}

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
      <DateField
        id="product-created-from"
        label="From"
        date={createdFrom}
        onDateChange={(date) => onDateRangeChange({ createdFrom: date })}
      />
      <DateField
        id="product-created-to"
        label="To"
        date={createdTo}
        error={isRangeInvalid ? DATE_RANGE_ERROR : undefined}
        onDateChange={(date) => onDateRangeChange({ createdTo: date })}
      />
    </fieldset>
  )
}

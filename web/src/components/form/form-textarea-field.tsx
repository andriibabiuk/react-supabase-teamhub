import type { ComponentProps } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type FormTextareaFieldProps = Omit<ComponentProps<'textarea'>, 'id'> & {
  id: string
  label: string
  error?: string
}

export function FormTextareaField({ id, label, error, ...textareaProps }: FormTextareaFieldProps) {
  const errorId = `${id}-error`

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...textareaProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { MAX_ORIGINAL_IMAGE_SIZE_MEGABYTES, PRODUCT_IMAGE_ACCEPT } from '@/features/products/product-schemas'

const INPUT_ID = 'product-image'
const HINT_ID = `${INPUT_ID}-hint`
const ERROR_ID = `${INPUT_ID}-error`

type FilePreview = {
  file: File
  url: string
}

type ProductImageFieldProps = {
  imageFile: File | null
  currentImageUrl: string | null
  hasCurrentImage: boolean
  error?: string
  isPreparing: boolean
  disabled?: boolean
  onSelect: (file: File) => void
  onRemove: () => void
}

function useFilePreview() {
  const [preview, setPreview] = useState<FilePreview | null>(null)
  const createdUrlsRef = useRef(new Set<string>())

  useEffect(() => {
    const createdUrls = createdUrlsRef.current
    return () => {
      for (const url of createdUrls) URL.revokeObjectURL(url)
      createdUrls.clear()
    }
  }, [])

  const replacePreview = (file: File | null) => {
    if (preview) {
      URL.revokeObjectURL(preview.url)
      createdUrlsRef.current.delete(preview.url)
    }
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    createdUrlsRef.current.add(url)
    setPreview({ file, url })
  }

  return { preview, replacePreview }
}

export function ProductImageField({
  imageFile,
  currentImageUrl,
  hasCurrentImage,
  error,
  isPreparing,
  disabled = false,
  onSelect,
  onRemove,
}: ProductImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { preview, replacePreview } = useFilePreview()
  const hasImage = Boolean(imageFile) || hasCurrentImage
  const isPreviewReady = preview?.file === imageFile && !isPreparing && !error
  const selectedPreviewUrl = preview && isPreviewReady ? preview.url : null
  const previewUrl = imageFile ? selectedPreviewUrl : hasCurrentImage ? currentImageUrl : null

  const handleFileChange = (file: File | undefined) => {
    if (!file) return
    replacePreview(file)
    onSelect(file)
  }

  const handleRemove = () => {
    replacePreview(null)
    onRemove()
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={INPUT_ID}>
        Image <span className="font-normal text-muted-foreground">(optional)</span>
      </Label>
      {previewUrl && (
        <img
          src={previewUrl}
          alt={imageFile ? 'Preview of the selected image' : 'Current product image'}
          className="h-40 w-full rounded-lg border bg-muted object-contain"
        />
      )}
      {imageFile && <p className="truncate text-sm text-muted-foreground">{imageFile.name}</p>}
      {isPreparing && (
        <p role="status" className="text-sm text-muted-foreground">
          Preparing image...
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => inputRef.current?.click()}>
          <ImagePlus aria-hidden="true" />
          {hasImage ? 'Replace image' : 'Choose image'}
        </Button>
        {hasImage && (
          <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={handleRemove}>
            <Trash2 aria-hidden="true" />
            Remove image
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        id={INPUT_ID}
        type="file"
        accept={PRODUCT_IMAGE_ACCEPT}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${HINT_ID} ${ERROR_ID}` : HINT_ID}
        className="sr-only"
        onChange={(event) => {
          handleFileChange(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <p id={HINT_ID} className="text-xs text-muted-foreground">
        JPG, PNG or WebP, up to {MAX_ORIGINAL_IMAGE_SIZE_MEGABYTES} MB. Large images are compressed before upload.
      </p>
      {error && (
        <p id={ERROR_ID} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

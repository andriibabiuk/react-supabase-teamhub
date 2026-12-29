import { useState } from 'react'
import { ImageIcon } from 'lucide-react'

export function ProductThumbnail({ imageUrl }: { imageUrl: string | null }) {
  const [hasFailed, setHasFailed] = useState(false)

  if (!imageUrl || hasFailed) {
    return (
      <div className="flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <ImageIcon className="size-4" aria-hidden="true" />
      </div>
    )
  }

  return (
    <img
      src={imageUrl}
      alt=""
      width={40}
      height={40}
      loading="lazy"
      decoding="async"
      className="size-10 rounded-md object-cover"
      onError={() => setHasFailed(true)}
    />
  )
}

import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'

export function InviteCodeCopy({ inviteCode }: { inviteCode: string }) {
  const { copy, copyStatus } = useCopyToClipboard()
  const isCopied = copyStatus === 'copied'

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">Invite code</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 rounded-md bg-muted px-2 py-1.5 font-mono text-sm tracking-widest select-all">
          {inviteCode}
        </code>
        <Button variant="outline" size="sm" onClick={() => void copy(inviteCode)} aria-label="Copy invite code">
          {isCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {isCopied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {copyStatus === 'failed' && 'Could not copy automatically. Select the code and copy it manually.'}
      </p>
    </div>
  )
}

import { cn } from '@/lib/utils'

export function MarcaGoRam({ className }: { className?: string }) {
  return (
    <span className={cn('inline-block size-8 shrink-0 overflow-hidden rounded-[26%] bg-[#06242b]', className)} aria-hidden="true">
      <img src="/goram-isotipo.jpg" alt="" className="size-full scale-[1.42] object-cover" />
    </span>
  )
}

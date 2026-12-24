import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control px-6 text-[15px] font-semibold transition-colors duration-150 ease-out disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-lane text-onlane shadow-sm hover:bg-laneh',
        secondary: 'border border-ln bg-s1 text-ink hover:bg-s2',
        ghost: 'bg-transparent text-mut hover:bg-s2 hover:text-ink',
        danger: 'bg-[var(--ko)] text-white shadow-sm hover:opacity-90',
      },
      size: {
        default: 'min-h-11 px-6',
        sm: 'min-h-10 px-4 text-[13px]',
        icon: 'size-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

// eslint-disable-next-line react-refresh/only-export-components -- convention shadcn/ui : variants exportés à côté du composant
export { buttonVariants }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
)
Button.displayName = 'Button'

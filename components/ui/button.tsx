import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-semibold ring-offset-background transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 font-display",
  {
    variants: {
      variant: {
        default: "bg-neon-cyan text-game-dark hover:bg-neon-cyan/90 hover:shadow-neon-cyan",
        destructive: "bg-neon-red text-white hover:bg-neon-red/90 hover:shadow-neon-red",
        outline: "border-2 border-neon-cyan text-neon-cyan bg-transparent hover:bg-neon-cyan/10",
        secondary: "bg-white/10 text-white hover:bg-white/20",
        ghost: "text-white/70 hover:text-white hover:bg-white/10",
        link: "text-neon-cyan underline-offset-4 hover:underline",
        neonCyan: "border-2 border-neon-cyan text-neon-cyan hover:bg-neon-cyan hover:text-game-dark shadow-[0_0_10px_rgba(0,245,255,0.3)] hover:shadow-neon-cyan",
        neonMagenta: "border-2 border-neon-magenta text-neon-magenta hover:bg-neon-magenta hover:text-white shadow-[0_0_10px_rgba(255,0,170,0.3)] hover:shadow-neon-magenta",
        neonGold: "border-2 border-neon-gold text-neon-gold hover:bg-neon-gold hover:text-game-dark shadow-[0_0_10px_rgba(255,215,0,0.3)] hover:shadow-neon-gold",
        neonGreen: "border-2 border-neon-green text-neon-green hover:bg-neon-green hover:text-game-dark shadow-[0_0_10px_rgba(0,255,136,0.3)] hover:shadow-neon-green",
      },
      size: {
        default: "h-11 px-6 py-2",
        sm: "h-9 px-4",
        lg: "h-12 px-8 text-base",
        xl: "h-14 px-10 text-lg",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }

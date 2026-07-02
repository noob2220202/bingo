import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold transition-colors font-display",
  {
    variants: {
      variant: {
        default: "bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30",
        secondary: "bg-white/10 text-white/80 border border-white/20",
        destructive: "bg-neon-red/20 text-neon-red border border-neon-red/30",
        success: "bg-neon-green/20 text-neon-green border border-neon-green/30",
        warning: "bg-neon-gold/20 text-neon-gold border border-neon-gold/30",
        outline: "border border-white/30 text-white/80",
        cyan: "bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30 shadow-[0_0_10px_rgba(0,245,255,0.2)]",
        magenta: "bg-neon-magenta/20 text-neon-magenta border border-neon-magenta/30 shadow-[0_0_10px_rgba(255,0,170,0.2)]",
        gold: "bg-neon-gold/20 text-neon-gold border border-neon-gold/30 shadow-[0_0_10px_rgba(255,215,0,0.2)]",
        green: "bg-neon-green/20 text-neon-green border border-neon-green/30 shadow-[0_0_10px_rgba(0,255,136,0.2)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }

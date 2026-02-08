/**
 * Shadcn/ui Skeleton component. Renders an animated pulse placeholder
 * used as a loading state indicator for content that is being fetched.
 */
import { cn } from "@/lib/utils";

/** Animated placeholder block for loading states with pulse animation. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("animate-pulse rounded-md bg-primary/10", className)} {...props} />;
}

export { Skeleton };

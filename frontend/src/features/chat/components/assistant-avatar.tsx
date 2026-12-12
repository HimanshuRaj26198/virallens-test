import { SparklesIcon } from "@/components/ui/icons";
import { cn } from "@/utils/cn";

type AssistantAvatarProps = { size?: "sm" | "lg"; className?: string };

const SIZES = {
  sm: { box: "size-8 rounded-xl", icon: "size-4" },
  lg: { box: "size-16 rounded-2xl shadow-xl shadow-brand-500/30", icon: "size-8" },
};

export function AssistantAvatar({ size = "sm", className }: AssistantAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center bg-gradient-to-br from-brand-500 to-accent-500 text-white",
        SIZES[size].box,
        className,
      )}
    >
      <SparklesIcon className={SIZES[size].icon} />
    </span>
  );
}

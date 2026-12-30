import { cn } from "@/lib/utils";

export function StatusMessage({
  message,
  type,
}: {
  message?: string;
  type?: string;
}) {
  if (!message) {
    return null;
  }

  return (
    <p
      role={type === "success" ? "status" : "alert"}
      className={cn(
        "animate-academic-enter rounded-2xl border px-4 py-3 text-sm leading-6",
        type === "success"
          ? "border-[#BBDAC7] bg-[#EBF7F0] text-[#123D24]"
          : "border-[#EFC6BF] bg-[#FDF1EF] text-[#B44335]",
      )}
    >
      {message}
    </p>
  );
}

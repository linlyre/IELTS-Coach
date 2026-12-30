import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

function Select({ className, style, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative block w-full">
      <select
        className={cn(
          "block h-11 w-full appearance-none rounded-[12px] border border-[#E2E4DC] bg-white py-0 pl-4 pr-10 text-sm text-[#132018] outline-none transition focus:border-[#245B3A] focus:ring-2 focus:ring-[#245B3A]/15",
          className,
        )}
        style={{
          MozAppearance: "none",
          WebkitAppearance: "none",
          appearance: "none",
          lineHeight: "42px",
          ...style,
        }}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#5A665E]"
        size={16}
      />
    </div>
  );
}

export { Select };

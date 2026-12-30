export type PageSkeletonVariant =
  | "dashboard"
  | "essays"
  | "report"
  | "preview"
  | "notebook"
  | "write"
  | "settings";

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-[#E9EEE8] ${className ?? ""}`}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            className="rounded-2xl border border-[#E9EEE8] bg-white p-5"
            key={i}
          >
            <SkeletonBlock className="h-4 w-24 rounded-lg" />
            <SkeletonBlock className="mt-4 h-10 w-20 rounded-xl" />
            <SkeletonBlock className="mt-3 h-3 w-36 rounded-lg bg-[#F3F8F2]" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="rounded-2xl border border-[#E9EEE8] bg-white p-6">
          <SkeletonBlock className="h-5 w-28 rounded-lg" />
          <SkeletonBlock className="mt-4 h-64 w-full bg-[#F3F8F2]" />
        </div>
        <div className="rounded-2xl border border-[#E9EEE8] bg-white p-6">
          <SkeletonBlock className="h-5 w-32 rounded-lg" />
          <SkeletonBlock className="mt-4 h-64 w-full bg-[#F3F8F2]" />
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <SkeletonBlock className="h-48 w-full bg-white" />
        <SkeletonBlock className="h-48 w-full bg-white" />
      </div>
    </div>
  );
}

function EssaysSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="space-y-5">
        <SkeletonBlock className="h-44 w-full border border-[#E9EEE8] bg-white" />
        <SkeletonBlock className="h-52 w-full border border-[#E9EEE8] bg-white" />
        <SkeletonBlock className="h-48 w-full border border-[#E9EEE8] bg-white" />
      </aside>
      <div className="rounded-2xl border border-[#E9EEE8] bg-white p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-2">
            <SkeletonBlock className="h-7 w-16 rounded-full" />
            <SkeletonBlock className="h-7 w-20 rounded-full" />
            <SkeletonBlock className="h-7 w-20 rounded-full" />
            <SkeletonBlock className="h-7 w-20 rounded-full" />
          </div>
          <SkeletonBlock className="h-10 w-64 rounded-xl bg-[#F3F8F2]" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonBlock className="h-14 w-full rounded-xl bg-[#F3F8F2]" key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-5">
      <SkeletonBlock className="h-12 w-full border border-[#E9EEE8] bg-white" />
      <div className="overflow-hidden rounded-2xl border border-[#DDE5DC] bg-white lg:grid lg:grid-cols-[0.9fr_1.1fr]">
        <div className="bg-[#1F4E30]/90 p-6">
          <SkeletonBlock className="h-4 w-24 rounded-lg bg-white/20" />
          <SkeletonBlock className="mt-3 h-12 w-32 rounded-xl bg-white/25" />
          <SkeletonBlock className="mt-5 h-16 w-full rounded-xl bg-white/15" />
        </div>
        <div className="space-y-4 p-6">
          <SkeletonBlock className="h-7 w-40 rounded-lg" />
          <SkeletonBlock className="h-14 w-full rounded-xl bg-[#F3F8F2]" />
          <div className="flex gap-3">
            <SkeletonBlock className="h-10 w-36 rounded-full" />
            <SkeletonBlock className="h-10 w-32 rounded-full bg-[#F3F8F2]" />
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <SkeletonBlock className="h-9 w-24 rounded-full" />
        <SkeletonBlock className="h-9 w-32 rounded-full bg-[#F3F8F2]" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBlock
            className="h-40 w-full border border-[#E9EEE8] bg-white"
            key={i}
          />
        ))}
      </div>
    </div>
  );
}

function PreviewSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
      <div className="space-y-4 rounded-2xl border border-[#E9EEE8] bg-white p-6">
        <SkeletonBlock className="h-6 w-40 rounded-lg" />
        <SkeletonBlock className="h-24 w-full rounded-xl bg-[#F3F8F2]" />
        <SkeletonBlock className="h-32 w-full rounded-xl bg-[#F3F8F2]" />
        <SkeletonBlock className="h-28 w-full rounded-xl bg-[#F3F8F2]" />
      </div>
      <div className="space-y-4 rounded-2xl border border-[#E9EEE8] bg-white p-6">
        <SkeletonBlock className="h-6 w-32 rounded-lg" />
        <SkeletonBlock className="h-52 w-full rounded-xl bg-[#F3F8F2]" />
      </div>
    </div>
  );
}

function NotebookSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBlock
            className="h-24 w-full border border-[#E9EEE8] bg-white"
            key={i}
          />
        ))}
      </div>
      <div className="flex gap-2">
        <SkeletonBlock className="h-9 w-24 rounded-full" />
        <SkeletonBlock className="h-9 w-24 rounded-full bg-[#F3F8F2]" />
        <SkeletonBlock className="h-9 w-24 rounded-full bg-[#F3F8F2]" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBlock
            className="h-44 w-full border border-[#E9EEE8] bg-white"
            key={i}
          />
        ))}
      </div>
    </div>
  );
}

function WriteSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_340px]">
      <div className="space-y-4 rounded-2xl border border-[#E9EEE8] bg-white p-6">
        <SkeletonBlock className="h-8 w-52 rounded-lg" />
        <SkeletonBlock className="h-24 w-full rounded-xl bg-[#F3F8F2]" />
        <SkeletonBlock className="h-72 w-full rounded-xl bg-[#F3F8F2]" />
        <div className="flex justify-end">
          <SkeletonBlock className="h-11 w-36 rounded-full" />
        </div>
      </div>
      <aside className="space-y-4">
        <SkeletonBlock className="h-56 w-full border border-[#E9EEE8] bg-white" />
        <SkeletonBlock className="h-40 w-full border border-[#E9EEE8] bg-white" />
      </aside>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="rounded-2xl border border-[#E9EEE8] bg-white p-6">
        <SkeletonBlock className="h-6 w-32 rounded-lg" />
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <SkeletonBlock className="h-12 w-full rounded-xl bg-[#F3F8F2]" />
          <SkeletonBlock className="h-12 w-full rounded-xl bg-[#F3F8F2]" />
          <SkeletonBlock className="h-12 w-full rounded-xl bg-[#F3F8F2]" />
          <SkeletonBlock className="h-12 w-full rounded-xl bg-[#F3F8F2]" />
        </div>
        <SkeletonBlock className="mt-6 h-10 w-28 rounded-full" />
      </div>
      <SkeletonBlock className="h-56 w-full border border-[#E9EEE8] bg-white" />
    </div>
  );
}

export function PageSkeleton({ variant }: { variant: PageSkeletonVariant }) {
  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1440px] overflow-x-clip rounded-[32px] border border-[#E2E4DC]/80 bg-[#FAF9F5]/95 shadow-[0_24px_70px_rgba(18,61,36,0.09)] backdrop-blur">
        <div className="relative flex flex-col gap-5 border-b border-[#E9EEE8] px-6 py-5 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14">
          <div className="absolute inset-x-0 top-0 h-0.5 animate-pulse bg-[#2F6B45]/80" />
          <div className="flex items-center gap-3">
            <SkeletonBlock className="h-12 w-12 rounded-2xl bg-[#E8F1E7]" />
            <div className="space-y-1.5">
              <SkeletonBlock className="h-3.5 w-28 rounded-md" />
              <SkeletonBlock className="h-2.5 w-32 rounded-md bg-[#F3F8F2]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SkeletonBlock className="h-8 w-20 rounded-full bg-[#F3F8F2]" />
            <SkeletonBlock className="h-8 w-20 rounded-full bg-[#F3F8F2]" />
            <SkeletonBlock className="h-8 w-24 rounded-full bg-[#F3F8F2]" />
            <SkeletonBlock className="h-8 w-20 rounded-full bg-[#F3F8F2]" />
          </div>
          <div className="flex items-center gap-3">
            <SkeletonBlock className="h-9 w-16 rounded-full bg-[#F3F8F2]" />
            <SkeletonBlock className="h-9 w-24 rounded-full bg-[#E8F1E7]" />
          </div>
        </div>

        <main className="px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
          <div className="mb-8 space-y-2.5">
            <SkeletonBlock className="h-9 w-48 rounded-xl" />
            <SkeletonBlock className="h-4 w-80 max-w-full rounded-lg bg-[#F3F8F2]" />
          </div>

          {variant === "dashboard" ? <DashboardSkeleton /> : null}
          {variant === "essays" ? <EssaysSkeleton /> : null}
          {variant === "report" ? <ReportSkeleton /> : null}
          {variant === "preview" ? <PreviewSkeleton /> : null}
          {variant === "notebook" ? <NotebookSkeleton /> : null}
          {variant === "write" ? <WriteSkeleton /> : null}
          {variant === "settings" ? <SettingsSkeleton /> : null}
        </main>
      </div>
    </div>
  );
}

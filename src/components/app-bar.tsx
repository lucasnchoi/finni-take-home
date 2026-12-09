import Link from "next/link";

export function AppBar() {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center px-4 sm:px-6">
        <Link
          href="/patients"
          className="-mx-2 flex h-11 items-center rounded-md px-2 text-sm font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Patient Directory
        </Link>
      </div>
    </header>
  );
}

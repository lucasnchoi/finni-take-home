"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { resolveSearchText } from "@/lib/list-params";

const DEBOUNCE_MS = 300;

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

export function PatientSearch({
  value,
  onChange,
}: {
  /** The search currently applied to the list. */
  value: string;
  onChange: (value: string | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value);
  const [appliedValue, setAppliedValue] = useState(value);
  const [lastSent, setLastSent] = useState<string | null>(null);

  // The applied search can change from outside (for example "Clear filters").
  // Follow it, unless it is just our own debounced text coming back.
  if (value !== appliedValue) {
    setAppliedValue(value);
    setText(resolveSearchText({ applied: value, text, lastSent }));
  }

  useEffect(() => {
    const next = text.trim();
    if (next === value) return;
    const timer = setTimeout(() => {
      setLastSent(next);
      onChange(next || undefined);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  useEffect(() => {
    function focusOnSlash(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    document.addEventListener("keydown", focusOnSlash);
    return () => document.removeEventListener("keydown", focusOnSlash);
  }, []);

  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        ref={inputRef}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search by name"
        aria-label="Search patients by name"
        aria-keyshortcuts="/"
        className="bg-background pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd
        className="pointer-events-none absolute top-1/2 right-3 flex size-5 -translate-y-1/2 items-center justify-center rounded border bg-muted text-xs text-muted-foreground"
        aria-hidden
      >
        /
      </kbd>
    </div>
  );
}

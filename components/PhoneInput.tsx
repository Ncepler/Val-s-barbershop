"use client";

// Takes digits only and writes them as 516-555-0142 while you type. It turns
// red on leaving the box with a number that isn't finished, and stays red
// until it is.

import * as React from "react";
import { cleanPhone, formatPhone } from "@/lib/booking/schedule";

/** Digits only, without the country code an autofill may add in front. */
function toDigits(text: string) {
  const digits = text.replace(/\D/g, "");
  return (digits.length > 10 && digits.startsWith("1") ? digits.slice(1) : digits).slice(0, 10);
}

export function PhoneInput({
  value,
  onChange,
  showBad = false,
  required = false,
  autoComplete,
}: {
  value: string;
  onChange: (value: string) => void;
  showBad?: boolean; // the form was submitted
  required?: boolean;
  autoComplete?: string;
}) {
  const [left, setLeft] = React.useState(false);
  const box = React.useRef<HTMLInputElement>(null);
  const caret = React.useRef<number | null>(null);
  const count = toDigits(value).length;
  const done = cleanPhone(value) !== null;
  const bad = !done && (left || showBad) && (required || count > 0);

  // Reformatting would otherwise throw the cursor to the end.
  React.useLayoutEffect(() => {
    if (caret.current === null) return;
    box.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  return (
    <>
      <input
        ref={box}
        name="phone"
        type="tel"
        inputMode="numeric"
        autoComplete={autoComplete}
        placeholder="516-555-0142"
        required={required}
        aria-invalid={bad}
        value={value}
        onChange={(e) => {
          const { value: typed, selectionStart } = e.target;
          let digits = toDigits(typed);
          let before = typed.slice(0, selectionStart ?? typed.length).replace(/\D/g, "").length;
          // Deleting a dash should delete the number beside it, not do nothing.
          const how = (e.nativeEvent as InputEvent).inputType;
          if (typed.length === value.length - 1 && digits === toDigits(value)) {
            if (how === "deleteContentBackward" && before > 0) before--;
            else if (how !== "deleteContentForward") before = -1;
            if (before >= 0) digits = digits.slice(0, before) + digits.slice(before + 1);
            else before = digits.length;
          }
          const next = formatPhone(digits);
          let at = 0;
          for (let seen = 0; at < next.length && seen < before; at++) if (/\d/.test(next[at])) seen++;
          caret.current = at;
          // A rejected key leaves the value the same, so React won't redraw it.
          e.target.value = next;
          e.target.setSelectionRange(at, at);
          if (cleanPhone(next)) setLeft(false);
          onChange(next);
        }}
        onBlur={() => {
          if (count > 0 && !done) setLeft(true);
        }}
      />
      {bad && <span className="field-bad">Enter a 10-digit number.</span>}
    </>
  );
}

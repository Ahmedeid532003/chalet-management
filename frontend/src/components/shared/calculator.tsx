"use client";

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const buttons = [
  "C", "⌫", "%", "÷",
  "7", "8", "9", "×",
  "4", "5", "6", "-",
  "1", "2", "3", "+",
  "0", ".", "=",
];

const operators = ["+", "-", "×", "÷", "%"];

function calculate(expression: string) {
  const sanitized = expression
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/[^0-9+\-*/%.]/g, "");

  if (!sanitized) return "0";

  const result = Function(`"use strict"; return (${sanitized})`)();
  if (!Number.isFinite(result)) return "0";

  return String(Math.round((result + Number.EPSILON) * 100000000) / 100000000);
}

export function Calculator() {
  const [display, setDisplay] = useState("0");
  const calculatorRef = useRef<HTMLDivElement>(null);

  const autoResult = useMemo(() => {
    try {
      const last = display[display.length - 1];
      if (operators.includes(last) || display === "0") return "";
      const result = calculate(display);
      return result !== display ? result : "";
    } catch {
      return "";
    }
  }, [display]);

  const handleClick = (value: string) => {
    if (value === "C") {
      setDisplay("0");
      return;
    }

    if (value === "⌫") {
      setDisplay((current) => current.length > 1 ? current.slice(0, -1) : "0");
      return;
    }

    if (value === "=") {
      setDisplay(autoResult || display);
      return;
    }

    setDisplay((current) => {
      const last = current[current.length - 1];
      if (operators.includes(value) && operators.includes(last)) {
        return current.slice(0, -1) + value;
      }
      if (current === "0" && !operators.includes(value) && value !== ".") {
        return value;
      }
      return current + value;
    });
  };

  useEffect(() => {
    calculatorRef.current?.focus();
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keyMap: Record<string, string> = {
      "*": "×",
      "/": "÷",
      Enter: "=",
      "=": "=",
      Backspace: "⌫",
      Escape: "C",
    };
    const value = keyMap[event.key] || event.key;

    if (/^[0-9.]$/.test(value) || operators.includes(value) || ["=", "⌫", "C"].includes(value)) {
      event.preventDefault();
      handleClick(value);
    }
  };

  return (
    <div ref={calculatorRef} tabIndex={0} onKeyDown={handleKeyDown} className="space-y-4 outline-none">
      <div className="min-h-24 overflow-x-auto rounded-xl border bg-muted p-4 text-left" dir="ltr">
        <p className="text-3xl font-bold">{display}</p>
        <p className="mt-2 min-h-6 text-lg font-semibold text-primary">
          {autoResult ? `= ${autoResult}` : ""}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        يمكنك الكتابة من الكيبورد مباشرة، والنتيجة تظهر تلقائيًا.
      </p>

      <div className="grid grid-cols-4 gap-2">
        {buttons.map((button) => (
          <Button
            key={button}
            type="button"
            variant={operators.includes(button) || button === "=" ? "default" : button === "C" || button === "⌫" ? "destructive" : "outline"}
            className={button === "0" ? "col-span-2" : ""}
            onClick={() => handleClick(button)}
          >
            {button}
          </Button>
        ))}
      </div>
    </div>
  );
}

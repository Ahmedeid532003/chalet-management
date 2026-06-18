"use client";

import { useState } from "react";
import { Calculator as CalculatorIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calculator } from "@/components/shared/calculator";

export function FloatingCalculator() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && (
        <Card data-floating-calculator className="fixed bottom-20 left-4 z-[100] w-[calc(100vw-2rem)] max-w-sm shadow-2xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base">آلة حاسبة</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <Calculator />
          </CardContent>
        </Card>
      )}

      <Button
        data-floating-calculator
        type="button"
        size="icon"
        className="fixed bottom-4 left-4 z-[100] h-14 w-14 rounded-full shadow-2xl"
        onClick={() => setOpen((current) => !current)}
        aria-label="فتح الآلة الحاسبة"
      >
        <CalculatorIcon className="h-6 w-6" />
      </Button>
    </>
  );
}

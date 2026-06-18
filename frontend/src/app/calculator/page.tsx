import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calculator } from "@/components/shared/calculator";

export default function CalculatorPage() {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="text-2xl font-bold">آلة حاسبة</h1>
        <p className="text-muted-foreground">حاسبة بسيطة للعمليات الأساسية</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>الحاسبة</CardTitle>
        </CardHeader>
        <CardContent>
          <Calculator />
        </CardContent>
      </Card>
    </div>
  );
}

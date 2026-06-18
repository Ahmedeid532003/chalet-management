import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actionLabel, onAction, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="text-muted-foreground mt-1">{description}</p>}
      </div>
      {(actions || (actionLabel && onAction)) && (
        <div className="flex flex-wrap gap-2">
          {actions}
          {actionLabel && onAction && (
            <Button onClick={onAction}>
              <Plus className="h-4 w-4 ml-2" />
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

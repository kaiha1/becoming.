import type { ReactNode } from "react";
import type { Utensils } from "lucide-react";
export function Heading({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Utensils;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="panelhead">
      <h2>
        <Icon size={17} />
        {title}
      </h2>
      {children}
    </div>
  );
}

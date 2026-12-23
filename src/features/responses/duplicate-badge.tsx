import { Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function DuplicateBadge() {
  return (
    <Badge tone="warning" icon={Copy}>
      Posible duplicado
    </Badge>
  );
}

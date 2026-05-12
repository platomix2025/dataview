import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";

export default function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background text-foreground">
      <p className="text-6xl font-bold text-primary mb-4">404</p>
      <p className="text-muted-foreground mb-6">页面不存在</p>
      <Button onClick={() => setLocation("/dashboard")} className="gap-2">
        <Home className="h-4 w-4" />返回首页
      </Button>
    </div>
  );
}

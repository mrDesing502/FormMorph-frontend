import { SunMoon } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';

export function ThemeButton({ className }: { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" aria-label="Cambiar tema" className={className}>
          <SunMoon aria-hidden="true" className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent title="Apariencia">
        <ThemeToggle />
      </DialogContent>
    </Dialog>
  );
}

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@shared/components/ui/dialog";
import { Button } from "@shared/components/ui/button";

type ApiErrorDialogProps = {
  message: string;
  onClose: () => void;
  title?: string;
  actionLabel?: string;
  restoreFocus?: () => void;
};

export function ApiErrorDialog({
  message, onClose, title = "Unable to complete registration", actionLabel = "OK", restoreFocus,
}: ApiErrorDialogProps) {
  return (
    <Dialog open={Boolean(message)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-md sm:p-6"
        onCloseAutoFocus={restoreFocus && ((event) => {
          event.preventDefault();
          restoreFocus();
        })}
      >
        <DialogHeader className="sm:text-center">
          <DialogTitle className="px-5 leading-snug">{title}</DialogTitle>
          <DialogDescription className="break-words">{message}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <Button type="button" className="min-h-11 w-full sm:w-auto" onClick={onClose}>{actionLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

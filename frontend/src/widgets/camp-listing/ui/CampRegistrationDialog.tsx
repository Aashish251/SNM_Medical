import { mailDraft } from "@shared/utils/mailDraft";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@shared/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@shared/components/ui/dialog";
import { Input } from "@shared/components/ui/input";
import { Label } from "@shared/components/ui/label";
import type { Camp, CampListingLabels } from "../model/types";

type CampRegistrationDialogProps = {
  open: boolean;
  camp: Camp | null;
  labels: CampListingLabels;
  onOpenChange: (open: boolean) => void;
};

const EMPTY_REGISTRATION = {
  name: "",
  email: "",
  phone: "",
  preferredTime: "",
};

export function CampRegistrationDialog({
  open,
  camp,
  labels,
  onOpenChange,
}: CampRegistrationDialogProps) {
  const [form, setForm] = useState(EMPTY_REGISTRATION);

  useEffect(() => {
    if (!open) {
      setForm(EMPTY_REGISTRATION);
    }
  }, [open]);

  const canSubmit = useMemo(
    () =>
      Boolean(
        form.name.trim() &&
        form.email.trim() &&
        form.phone.trim() &&
        form.preferredTime.trim()
      ),
    [form]
  );

  const actionLabel =
    camp?.entryType === "walk-in" ? labels.walkInAction : labels.appointmentAction;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{camp ? actionLabel : labels.registrationDialogTitle}</DialogTitle>
          <div className="text-sm leading-relaxed text-muted-foreground">
            {camp
              ? "Contact the organizer to confirm availability for " + camp.title + "."
              : "Select a camp to continue your registration."}
          </div>
        </DialogHeader>

        {camp ? (
          <form onSubmit={(event) => {
            event.preventDefault();
            if (!camp.email) return;
            window.location.href = mailDraft(camp.email, actionLabel + " - " + camp.title, [
              camp.title, "Preferred time: " + form.preferredTime, form.name, form.email, form.phone,
            ]);
          }} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="donation-name">Full name</Label>
                  <Input
                    id="donation-name"
                    placeholder="Enter your full name"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="donation-email">Email address</Label>
                  <Input
                    id="donation-email"
                    type="email"
                    placeholder="name@example.com"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="donation-phone">Phone number</Label>
                  <Input
                    id="donation-phone"
                    type="tel"
                    placeholder="Enter phone number"
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="donation-time">Preferred time</Label>
                  <Input
                    id="donation-time"
                    placeholder="e.g. 10:00 AM"
                    value={form.preferredTime}
                    onChange={(event) => setForm({ ...form, preferredTime: event.target.value })}
                  />
                </div>
              </div>

              <div className="rounded-3xl border border-border bg-card p-5">
                <p className="text-sm font-semibold text-foreground">Camp details</p>
                <p className="mt-2 text-sm text-muted-foreground">{camp.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{camp.fullAddress}</p>
                <p className="mt-1 text-sm text-muted-foreground">{camp.driveDate} · {camp.startTime} – {camp.endTime}</p>
              </div>

              <p className="text-sm">Online booking is unavailable. {camp.email ? "Open an email draft and send your request to " + camp.email + ". The organizer must confirm it." : "Contact the organizer directly."} {camp.phone && "Phone: " + camp.phone}</p>
              <DialogFooter>
                <Button variant="secondary" type="button" onClick={() => setForm(EMPTY_REGISTRATION)}>
                  Reset
                </Button>
                <Button type="submit" disabled={!canSubmit || !camp.email}>
                  Open email request
                </Button>
              </DialogFooter>
            </form>
        ) : (
          <div className="rounded-3xl border border-border bg-card p-6 text-center">
            <p className="text-sm text-muted-foreground">No camp selected.</p>
            <p className="mt-3 text-sm text-foreground">Choose a camp card to see the registration form.</p>
            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

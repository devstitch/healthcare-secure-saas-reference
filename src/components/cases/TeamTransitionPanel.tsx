"use client";

import { useState, type FormEvent } from "react";
import {
  teamTransitionsFromAllowed,
  type TeamTransitionKind,
} from "@/components/cases/team-transitions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type TeamTransitionPanelProps = {
  allowedActions: string[];
  submitting?: boolean;
  onTransition: (input: { to: TeamTransitionKind; reason: string }) => Promise<void>;
};

export function TeamTransitionPanel({
  allowedActions,
  submitting,
  onTransition,
}: TeamTransitionPanelProps) {
  const actions = teamTransitionsFromAllowed(allowedActions);
  const [active, setActive] = useState<TeamTransitionKind | null>(null);
  const [reason, setReason] = useState("");
  const [hint, setHint] = useState<string | null>(null);

  if (actions.length === 0) return null;

  const current = actions.find((a) => a.to === active) ?? null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!current) return;
    setHint(null);
    const trimmed = reason.trim();
    if (trimmed.length < current.reasonMin) {
      setHint(`${current.reasonLabel} must be at least ${current.reasonMin} characters`);
      return;
    }
    await onTransition({ to: current.to, reason: trimmed });
    setReason("");
    setActive(null);
  }

  return (
    <section
      aria-labelledby="team-actions-heading"
      className="space-y-3"
      data-testid="team-transition-panel"
    >
      <h2 id="team-actions-heading" className="text-lg font-semibold">
        Status actions
      </h2>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.to}
            type="button"
            size="sm"
            variant={active === action.to ? "default" : "outline"}
            onClick={() => {
              setActive(action.to);
              setHint(null);
              setReason("");
            }}
          >
            {action.label}
          </Button>
        ))}
      </div>

      {current ? (
        <form onSubmit={onSubmit} className="space-y-2 rounded-md border border-border p-3" noValidate>
          {hint ? <Alert variant="destructive">{hint}</Alert> : null}
          <Label htmlFor="transition-reason">{current.reasonLabel}</Label>
          <textarea
            id="transition-reason"
            name="reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Saving…" : `Confirm ${current.label.toLowerCase()}`}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setActive(null);
                setReason("");
                setHint(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

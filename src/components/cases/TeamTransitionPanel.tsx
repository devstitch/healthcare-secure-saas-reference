"use client";

import { useState, type FormEvent } from "react";
import {
  sfOutlineBtn,
  sfPrimaryBtn,
  sfTextarea,
} from "@/components/cases/case-form-styles";
import {
  teamTransitionsFromAllowed,
  type TeamTransitionKind,
} from "@/components/cases/team-transitions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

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
      className="space-y-4 rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6"
      data-testid="team-transition-panel"
    >
      <h2
        id="team-actions-heading"
        className="text-lg font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]"
      >
        Status actions
      </h2>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.to}
            type="button"
            size="sm"
            className={cn(
              active === action.to
                ? sfPrimaryBtn
                : "rounded-[4px] border border-[var(--sf-border)] bg-white text-[var(--sf-ink)] hover:bg-[var(--sf-surface)]",
            )}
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
        <form
          onSubmit={onSubmit}
          className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)]/50 p-4"
          noValidate
        >
          {hint ? <Alert variant="destructive">{hint}</Alert> : null}
          <Label htmlFor="transition-reason" className="text-sm font-normal text-[var(--sf-ink)]">
            {current.reasonLabel}
          </Label>
          <textarea
            id="transition-reason"
            name="reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={sfTextarea}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" className={sfPrimaryBtn} disabled={submitting}>
              {submitting ? "Saving…" : `Confirm ${current.label.toLowerCase()}`}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={sfOutlineBtn}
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

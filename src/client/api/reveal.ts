import type { RevealInput } from "@/shared/schemas";
import type { UseMutationOptions } from "@tanstack/react-query";
import { revealCase, type RevealResponse } from "./endpoints";

type RevealVars = { caseId: string; input: RevealInput };

/**
 * Reveal must never be cached (docs DF-5 / H3-T6).
 * Use with useMutation(revealMutationOptions()).
 */
export function revealMutationOptions(): UseMutationOptions<
  RevealResponse,
  Error,
  RevealVars
> {
  return {
    mutationKey: ["cases", "reveal"],
    mutationFn: ({ caseId, input }) => revealCase(caseId, input),
    gcTime: 0,
  };
}

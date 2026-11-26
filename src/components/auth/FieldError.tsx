import { authErrorTextClassName } from "@/components/auth/auth-styles";

type FieldErrorProps = {
  id: string;
  message?: string;
};

/** Inline Tailwind validation message for auth fields. */
export function FieldError({ id, message }: FieldErrorProps) {
  if (!message) return null;
  return (
    <p id={id} className={authErrorTextClassName()} role="alert">
      {message}
    </p>
  );
}

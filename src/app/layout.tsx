import type { ReactNode } from "react";

export const metadata = {
  title: "SecureFlow",
  description: "Secure client onboarding and document intake portal",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GSM API Gateway",
  description: "Virtual GSM SMS & OTP Portal",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className="dark">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";

const company = process.env.NEXT_PUBLIC_COMPANY_NAME || "CreatPix Infotech";

export const metadata: Metadata = {
  title: `${company} | Client Feedback`,
  description: "Share feedback with the CreatPix team, publicly or privately.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}

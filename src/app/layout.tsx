import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CBH Flyer Tool",
  description: "Coldwell Banker Hancocks of Dodge City — flyer automation",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

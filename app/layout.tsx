import type { Metadata, Viewport } from "next";
import { Alexandria } from "next/font/google";
import "./globals.css";

const alexandria = Alexandria({
  variable: "--font-alexandria",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "معك — رفيقك الغذائي اليومي",
    template: "%s | معك",
  },
  description:
    "تطبيق عربي مساند لمعرفة الأكل الشامي المناسب ومتابعة السكر والضغط لمرضى السكري والضغط والكلى.",
  icons: {
    icon: [{ url: "/logo.svg", type: "image/svg+xml" }],
    shortcut: ["/logo.svg"],
    apple: [{ url: "/logo.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#1D5B8C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${alexandria.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-border-subtle bg-surface px-4 py-3 text-center text-sm text-ink-muted print:border-t-0">
          تطبيق «معك» أداة مساعدة لتنظيم الأكل والمتابعة اليومية، ولا يغني عن
          الطبيب ولا يحدد أو يعدّل جرعات الإنسولين أو الأدوية.
        </footer>
      </body>
    </html>
  );
}

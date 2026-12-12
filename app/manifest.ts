import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "معك — رفيقك الغذائي اليومي",
    short_name: "معك",
    description:
      "تطبيق عربي مساند لتنظيم الأكل الشامي ومتابعة السكر والضغط لمرضى السكري والضغط والكلى.",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "ar",
    background_color: "#FAF8F3",
    theme_color: "#1D5B8C",
    icons: [
      {
        src: "/logo.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/logo.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}

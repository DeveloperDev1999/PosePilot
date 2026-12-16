import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono, Instrument_Serif } from "next/font/google";
import MagneticButtons from "@/components/ui/MagneticButtons";
import { NavigationLoaderProvider } from "@/components/ui/navigation-loader";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "PosePilot — Home exercise, measured",
    template: "%s · PosePilot",
  },
  description:
    "Do your physio exercises at home with a camera coach that counts reps, measures range of motion and checks form. Video never leaves your device.",
  openGraph: {
    title: "PosePilot — Home exercise, measured",
    description: "Reps, range of motion and form — measured with any camera. Video never leaves your device.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#eeeae1" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${plexMono.variable} ${serif.variable}`} suppressHydrationWarning>
      {/* ponytail: extensions inject attrs on html/body; this only silences those two tags, not children */}
      <body suppressHydrationWarning>
        <NavigationLoaderProvider>{children}</NavigationLoaderProvider>
        <MagneticButtons />
      </body>
    </html>
  );
}

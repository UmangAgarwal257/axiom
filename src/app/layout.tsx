import type { Metadata } from "next";
import { IBM_Plex_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-mono",
});

export const metadata: Metadata = {
  title: {
    default: "Axiom — Cognitive Study Studio",
    template: "%s | Axiom",
  },
  description:
    "AI-powered study workbench combining Socratic tutoring with persistent memory, page-cited PDF RAG, SuperMemo SM-2 spaced repetition, and learning telemetry.",
  keywords: [
    "AI study assistant",
    "spaced repetition",
    "SM-2",
    "PDF RAG",
    "knowledge graph",
    "study planner",
  ],
  openGraph: {
    title: "Axiom — Cognitive Study Studio",
    description:
      "Memory-aware AI tutor, page-cited PDF research studio, SM-2 spaced repetition, and weekly exam plans.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${jakarta.variable} ${ibmMono.variable} h-full`}
    >
      <body className="min-h-full bg-canvas text-body font-sans selection:bg-accent selection:text-accent-foreground">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

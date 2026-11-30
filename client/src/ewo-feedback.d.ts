// <ewo-feedback> comes from Dashboard's /_f.js at run time (server/src/feedback.ts), not from
// Folio's vendored elements, so its JSX type lives here.
import type { DetailedHTMLProps, HTMLAttributes } from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "ewo-feedback": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & { variant?: "button" };
    }
  }
}

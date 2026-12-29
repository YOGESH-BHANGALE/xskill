import "server-only";
import QRCode from "qrcode";

/** Drawn on the server, so the link is never sent to an outside QR service. */
export const qrDataUrl = (text: string) => QRCode.toDataURL(text, { margin: 1, width: 320, errorCorrectionLevel: "M", color: { dark: "#0d1b2a", light: "#ffffff" } });

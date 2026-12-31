import { jsPDF } from 'jspdf';

export type ExportIconType =
  | 'mail'
  | 'phone'
  | 'location'
  | 'linkedin'
  | 'github'
  | 'leetcode'
  | 'portfolio'
  | 'other';

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || '#334155').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [51, 65, 85];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Draws a crisp inline vector contact/social icon directly inside jsPDF.
 * Coordinates (x, y) specify the top-left corner of the icon square in mm.
 */
export function drawPdfIcon(
  doc: jsPDF,
  type: ExportIconType,
  x: number,
  y: number,
  size: number,
  color: [number, number, number]
): void {
  const [r, g, b] = color;
  doc.setDrawColor(r, g, b);
  doc.setFillColor(r, g, b);
  doc.setLineWidth(Math.max(0.18, size * 0.085));

  const s = size;

  switch (type) {
    case 'mail': {
      // Envelope outline + V flap
      doc.roundedRect(x + s * 0.06, y + s * 0.18, s * 0.88, s * 0.64, s * 0.09, s * 0.09, 'S');
      doc.line(x + s * 0.08, y + s * 0.24, x + s * 0.5, y + s * 0.54);
      doc.line(x + s * 0.92, y + s * 0.24, x + s * 0.5, y + s * 0.54);
      break;
    }
    case 'phone': {
      // Minimal handset arc using clean connected segments
      doc.line(x + s * 0.22, y + s * 0.18, x + s * 0.36, y + s * 0.22);
      doc.line(x + s * 0.36, y + s * 0.22, x + s * 0.33, y + s * 0.38);
      doc.line(x + s * 0.33, y + s * 0.38, x + s * 0.25, y + s * 0.44);
      doc.line(x + s * 0.25, y + s * 0.44, x + s * 0.56, y + s * 0.75);
      doc.line(x + s * 0.56, y + s * 0.75, x + s * 0.62, y + s * 0.67);
      doc.line(x + s * 0.62, y + s * 0.67, x + s * 0.78, y + s * 0.64);
      doc.line(x + s * 0.78, y + s * 0.64, x + s * 0.82, y + s * 0.78);
      doc.line(x + s * 0.82, y + s * 0.78, x + s * 0.7, y + s * 0.88);
      doc.line(x + s * 0.7, y + s * 0.88, x + s * 0.46, y + s * 0.79);
      doc.line(x + s * 0.46, y + s * 0.79, x + s * 0.21, y + s * 0.54);
      doc.line(x + s * 0.21, y + s * 0.54, x + s * 0.12, y + s * 0.3);
      doc.line(x + s * 0.12, y + s * 0.3, x + s * 0.22, y + s * 0.18);
      break;
    }
    case 'location': {
      // Pin head circle + tapered tip
      doc.circle(x + s * 0.5, y + s * 0.38, s * 0.27, 'S');
      doc.circle(x + s * 0.5, y + s * 0.38, s * 0.08, 'F');
      doc.line(x + s * 0.28, y + s * 0.54, x + s * 0.5, y + s * 0.9);
      doc.line(x + s * 0.72, y + s * 0.54, x + s * 0.5, y + s * 0.9);
      break;
    }
    case 'linkedin': {
      // Crisp bordered badge with tiny vector "in"
      doc.roundedRect(x + s * 0.08, y + s * 0.08, s * 0.84, s * 0.84, s * 0.14, s * 0.14, 'S');
      doc.circle(x + s * 0.31, y + s * 0.31, s * 0.055, 'F');
      doc.line(x + s * 0.31, y + s * 0.44, x + s * 0.31, y + s * 0.74);
      doc.line(x + s * 0.49, y + s * 0.44, x + s * 0.49, y + s * 0.74);
      doc.line(x + s * 0.49, y + s * 0.5, x + s * 0.62, y + s * 0.44);
      doc.line(x + s * 0.62, y + s * 0.44, x + s * 0.72, y + s * 0.52);
      doc.line(x + s * 0.72, y + s * 0.52, x + s * 0.72, y + s * 0.74);
      break;
    }
    case 'github': {
      // Minimal recognizable code/octo circle silhouette
      doc.circle(x + s * 0.5, y + s * 0.52, s * 0.41, 'S');
      // Subtle ears
      doc.line(x + s * 0.3, y + s * 0.46, x + s * 0.28, y + s * 0.3);
      doc.line(x + s * 0.28, y + s * 0.3, x + s * 0.4, y + s * 0.37);
      doc.line(x + s * 0.7, y + s * 0.46, x + s * 0.72, y + s * 0.3);
      doc.line(x + s * 0.72, y + s * 0.3, x + s * 0.6, y + s * 0.37);
      // Face + torso curve
      doc.roundedRect(x + s * 0.28, y + s * 0.37, s * 0.44, s * 0.32, s * 0.14, s * 0.14, 'S');
      doc.line(x + s * 0.43, y + s * 0.69, x + s * 0.43, y + s * 0.9);
      doc.line(x + s * 0.57, y + s * 0.69, x + s * 0.57, y + s * 0.9);
      break;
    }
    case 'leetcode': {
      // Angle brackets < />
      doc.line(x + s * 0.3, y + s * 0.28, x + s * 0.1, y + s * 0.5);
      doc.line(x + s * 0.1, y + s * 0.5, x + s * 0.3, y + s * 0.72);
      doc.line(x + s * 0.7, y + s * 0.28, x + s * 0.9, y + s * 0.5);
      doc.line(x + s * 0.9, y + s * 0.5, x + s * 0.7, y + s * 0.72);
      doc.line(x + s * 0.58, y + s * 0.22, x + s * 0.42, y + s * 0.78);
      break;
    }
    default: {
      // Globe (Portfolio / Website)
      doc.circle(x + s * 0.5, y + s * 0.5, s * 0.42, 'S');
      doc.ellipse(x + s * 0.5, y + s * 0.5, s * 0.19, s * 0.42, 'S');
      doc.line(x + s * 0.1, y + s * 0.5, x + s * 0.9, y + s * 0.5);
      doc.line(x + s * 0.18, y + s * 0.28, x + s * 0.82, y + s * 0.28);
      doc.line(x + s * 0.18, y + s * 0.72, x + s * 0.82, y + s * 0.72);
      break;
    }
  }
}

/**
 * Generates a crisp 48x48 transparent PNG icon in Uint8Array form for inline embedding in DOCX.
 */
export function createIconPngBytes(
  type: ExportIconType,
  hexColor: string,
  sizePx = 48
): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = sizePx;
    canvas.height = sizePx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const [r, g, b] = parseHexRgb(hexColor);
    const strokeColor = `rgb(${r}, ${g}, ${b})`;
    const u = sizePx / 24;

    ctx.clearRect(0, 0, sizePx, sizePx);
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = strokeColor;
    ctx.lineWidth = 2.05 * u;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (type) {
      case 'mail': {
        ctx.beginPath();
        ctx.roundRect(2 * u, 4 * u, 20 * u, 16 * u, 2.5 * u);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(2.5 * u, 6.5 * u);
        ctx.lineTo(12 * u, 13 * u);
        ctx.lineTo(21.5 * u, 6.5 * u);
        ctx.stroke();
        break;
      }
      case 'phone': {
        ctx.beginPath();
        ctx.moveTo(5.5 * u, 3.5 * u);
        ctx.lineTo(9 * u, 4.5 * u);
        ctx.lineTo(9.8 * u, 8.6 * u);
        ctx.lineTo(7.4 * u, 10.6 * u);
        ctx.quadraticCurveTo(9.4 * u, 14.6 * u, 13.4 * u, 16.6 * u);
        ctx.lineTo(15.4 * u, 14.2 * u);
        ctx.lineTo(19.5 * u, 15 * u);
        ctx.lineTo(20.5 * u, 18.5 * u);
        ctx.quadraticCurveTo(19.2 * u, 21.2 * u, 16.2 * u, 20.6 * u);
        ctx.quadraticCurveTo(6.8 * u, 18.6 * u, 3.4 * u, 7.8 * u);
        ctx.quadraticCurveTo(2.8 * u, 4.8 * u, 5.5 * u, 3.5 * u);
        ctx.stroke();
        break;
      }
      case 'location': {
        ctx.beginPath();
        ctx.moveTo(12 * u, 21.5 * u);
        ctx.bezierCurveTo(12 * u, 21.5 * u, 19.5 * u, 14.6 * u, 19.5 * u, 9.5 * u);
        ctx.arc(12 * u, 9.5 * u, 7.5 * u, 0, Math.PI, true);
        ctx.bezierCurveTo(4.5 * u, 14.6 * u, 12 * u, 21.5 * u, 12 * u, 21.5 * u);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(12 * u, 9.5 * u, 2.5 * u, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'linkedin': {
        ctx.beginPath();
        ctx.roundRect(3 * u, 3 * u, 18 * u, 18 * u, 3 * u);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(7.8 * u, 8.2 * u, 1.3 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(7.8 * u, 11 * u);
        ctx.lineTo(7.8 * u, 17 * u);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(11.8 * u, 17 * u);
        ctx.lineTo(11.8 * u, 11 * u);
        ctx.moveTo(11.8 * u, 13 * u);
        ctx.quadraticCurveTo(12.6 * u, 11 * u, 14.6 * u, 11 * u);
        ctx.quadraticCurveTo(16.8 * u, 11 * u, 16.8 * u, 13.5 * u);
        ctx.lineTo(16.8 * u, 17 * u);
        ctx.stroke();
        break;
      }
      case 'github': {
        ctx.beginPath();
        ctx.arc(12 * u, 12 * u, 9.2 * u, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(9.8 * u, 20.8 * u);
        ctx.lineTo(9.8 * u, 16.4 * u);
        ctx.lineTo(8 * u, 15.8 * u);
        ctx.quadraticCurveTo(6.2 * u, 14.8 * u, 6.6 * u, 11.4 * u);
        ctx.lineTo(6.8 * u, 8.2 * u);
        ctx.lineTo(9.5 * u, 9.6 * u);
        ctx.lineTo(14.5 * u, 9.6 * u);
        ctx.lineTo(17.2 * u, 8.2 * u);
        ctx.lineTo(17.4 * u, 11.4 * u);
        ctx.quadraticCurveTo(17.8 * u, 14.8 * u, 16 * u, 15.8 * u);
        ctx.lineTo(14.2 * u, 16.4 * u);
        ctx.lineTo(14.2 * u, 20.8 * u);
        ctx.stroke();
        break;
      }
      case 'leetcode': {
        ctx.beginPath();
        ctx.moveTo(8 * u, 7 * u);
        ctx.lineTo(3 * u, 12 * u);
        ctx.lineTo(8 * u, 17 * u);
        ctx.moveTo(16 * u, 7 * u);
        ctx.lineTo(21 * u, 12 * u);
        ctx.lineTo(16 * u, 17 * u);
        ctx.moveTo(13.8 * u, 5.5 * u);
        ctx.lineTo(10.2 * u, 18.5 * u);
        ctx.stroke();
        break;
      }
      default: {
        ctx.beginPath();
        ctx.arc(12 * u, 12 * u, 9.2 * u, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(12 * u, 12 * u, 4.1 * u, 9.2 * u, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(3.1 * u, 12 * u);
        ctx.lineTo(20.9 * u, 12 * u);
        ctx.moveTo(4.6 * u, 7.6 * u);
        ctx.lineTo(19.4 * u, 7.6 * u);
        ctx.moveTo(4.6 * u, 16.4 * u);
        ctx.lineTo(19.4 * u, 16.4 * u);
        ctx.stroke();
        break;
      }
    }

    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];
    if (!base64) return null;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function normalizeLinkIconType(raw: string): ExportIconType {
  switch ((raw || '').toLowerCase()) {
    case 'linkedin':
      return 'linkedin';
    case 'github':
      return 'github';
    case 'leetcode':
      return 'leetcode';
    case 'mail':
    case 'email':
      return 'mail';
    case 'phone':
      return 'phone';
    case 'location':
      return 'location';
    default:
      return 'portfolio';
  }
}

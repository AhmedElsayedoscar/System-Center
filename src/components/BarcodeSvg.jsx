import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export default function BarcodeSvg({ value, height = 54, width = 2.3, fontSize = 14, margin = 12 }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (svgRef.current && value) {
      try {
        JsBarcode(svgRef.current, String(value), {
          format: 'CODE128',
          lineColor: '#000000',
          background: '#ffffff',
          width,
          height,
          displayValue: true,
          fontSize,
          margin,
        });
      } catch {
        // Ignore invalid barcode characters temporarily while typing
      }
    }
  }, [value, height, width, fontSize, margin]);

  if (!value) return null;
  return <svg ref={svgRef} />;
}

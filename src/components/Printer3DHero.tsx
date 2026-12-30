import React, { useImperativeHandle, useRef } from 'react';
import './Printer3DHero.css';

export interface Printer3DHandle {
  setProgress: (progress: number) => void;
}

interface Printer3DHeroProps {
  controlRef: React.MutableRefObject<Printer3DHandle | null>;
}

/**
 * Scroll-scrubbed 3D CSS multi-face Printango campus printer.
 * Driven imperatively at 60fps via controlRef.setProgress(0..1) — zero React re-renders on scroll.
 */
export const Printer3DHero: React.FC<Printer3DHeroProps> = ({ controlRef }) => {
  const printerRef = useRef<HTMLDivElement | null>(null);
  const inSheetRef = useRef<HTMLDivElement | null>(null);
  const outSheetRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<HTMLDivElement | null>(null);
  const ledRef = useRef<HTMLSpanElement | null>(null);
  const statusRef = useRef<HTMLSpanElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const stampRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);

  useImperativeHandle(controlRef, () => ({
    setProgress(raw: number) {
      const p = Math.max(0, Math.min(1, raw));
      const pct = Math.round(p * 100);

      if (pctRef.current) pctRef.current.textContent = `${pct}%`;

      if (printerRef.current) {
        const rx = -17 + p * 8;
        const ry = -22 + p * 34;
        printerRef.current.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      }

      if (inSheetRef.current) {
        inSheetRef.current.style.transform = `translateY(${(p * 62).toFixed(1)}px)`;
      }

      if (outSheetRef.current) {
        const outY = -188 + p * 188;
        outSheetRef.current.style.transform = `translateY(${outY.toFixed(1)}px)`;
      }

      if (beamRef.current) {
        const isPrinting = p > 0.02 && p < 0.96;
        const sweep = Math.sin(p * Math.PI * 10) * 80 + 80;
        beamRef.current.style.transform = `translateX(${sweep.toFixed(1)}px)`;
        beamRef.current.style.opacity = isPrinting ? '0.95' : '0';
      }

      if (statusRef.current && ledRef.current && hintRef.current) {
        if (p >= 0.92) {
          statusRef.current.textContent = 'DONE ✓';
          statusRef.current.style.color = '#34d399';
          ledRef.current.style.background = '#10b981';
          ledRef.current.style.boxShadow = '0 0 12px #10b981';
          hintRef.current.textContent = 'Printed! Keep scrolling ↓';
        } else if (p > 0.03) {
          statusRef.current.textContent = 'PRINTING';
          statusRef.current.style.color = '#38bdf8';
          ledRef.current.style.background = '#2cb7f0';
          ledRef.current.style.boxShadow = '0 0 12px #2cb7f0';
          hintRef.current.textContent = `Printing live · ${pct}%`;
        } else {
          statusRef.current.textContent = 'READY';
          statusRef.current.style.color = '#7dd3fc';
          ledRef.current.style.background = '#2cb7f0';
          ledRef.current.style.boxShadow = '0 0 8px #2cb7f0';
          hintRef.current.textContent = '↓ Scroll down to print';
        }
      }

      if (stampRef.current) {
        const st = Math.max(0, Math.min(1, (p - 0.8) / 0.16));
        stampRef.current.style.opacity = st.toFixed(2);
        stampRef.current.style.transform = `rotate(-9deg) scale(${(1.55 - st * 0.55).toFixed(2)})`;
      }
    },
  }));

  return (
    <div className="pt-p3d-wrap">
      <div className="pt-p3d-scene">
        <div ref={printerRef} className="pt-p3d-body">
          <div className="pt-p3d-shadow" aria-hidden="true" />

          {/* Angled 3D Rear Input Paper Tray */}
          <div className="pt-p3d-in-tray">
            <div className="pt-p3d-tray-back" />
            <div ref={inSheetRef} className="pt-p3d-in-sheet">
              <span className="pt-p3d-in-label">PRINT QUEUE</span>
              <span className="pt-p3d-in-line w1" />
              <span className="pt-p3d-in-line w2" />
            </div>
          </div>

          {/* True Multi-Face 3D Extruded Printer Body */}
          <div className="pt-p3d-face pt-p3d-back" />
          <div className="pt-p3d-face pt-p3d-left" />
          <div className="pt-p3d-face pt-p3d-right" />
          <div className="pt-p3d-face pt-p3d-top">
            <div className="pt-p3d-top-slot" />
            <span className="pt-p3d-etch">PRINTANGO</span>
          </div>
          <div className="pt-p3d-face pt-p3d-front">
            <div className="pt-p3d-panel">
              <div className="pt-p3d-lcd">
                <span ref={ledRef} className="pt-p3d-led" />
                <span ref={statusRef}>READY</span>
                <span ref={pctRef} className="pt-p3d-pct">
                  0%
                </span>
              </div>
              <div className="pt-p3d-btns" aria-hidden="true">
                <span className="pt-p3d-dot cyan" />
                <span className="pt-p3d-dot red" />
              </div>
            </div>
            <div className="pt-p3d-slot">
              <div ref={beamRef} className="pt-p3d-beam" />
            </div>
          </div>

          {/* Emerging 3D Angled Printed Sheet */}
          <div className="pt-p3d-out-wrap">
            <div ref={outSheetRef} className="pt-p3d-out-sheet">
              <div className="pt-p3d-s-head">
                <span className="pt-p3d-s-logo">
                  <b>P</b>rintango
                </span>
                <span className="pt-p3d-s-tag">#PT-204</span>
              </div>
              <div className="pt-p3d-cmyk" aria-hidden="true">
                <span style={{ background: '#2cb7f0' }} />
                <span style={{ background: '#d9161b' }} />
                <span style={{ background: '#f59e0b' }} />
                <span style={{ background: '#12263c' }} />
              </div>
              <div className="pt-p3d-s-title">Campus_Notes_Pack.pdf</div>
              <div className="pt-p3d-s-sub">Color · Duplex · A4 Crisp</div>
              <div className="pt-p3d-s-lines" aria-hidden="true">
                <span style={{ width: '92%' }} />
                <span style={{ width: '74%', background: '#bae6fd' }} />
                <span style={{ width: '84%' }} />
              </div>
              <div ref={stampRef} className="pt-p3d-stamp">
                READY ✓
              </div>
              <div className="pt-p3d-s-foot">
                <span>SMVITM Shop</span>
                <span>0 MIN WAIT</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div ref={hintRef} className="pt-p3d-hint">
        ↓ Scroll down to print
      </div>
    </div>
  );
};

export default Printer3DHero;

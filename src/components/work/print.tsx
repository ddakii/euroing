"use client";
export function Print() {
  return (
    <button className="ek-button print:hidden" onClick={() => window.print()}>
      Printo / Ruaj PDF
    </button>
  );
}

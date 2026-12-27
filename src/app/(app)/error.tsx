"use client";
export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section className="ek-panel" role="alert">
      <h2>Nuk mund të ngarkohet faqja.</h2>
      <p className="my-4">Kontrolloni lidhjen dhe provoni përsëri.</p>
      <button className="ek-button" onClick={reset}>
        Riprovo
      </button>
    </section>
  );
}

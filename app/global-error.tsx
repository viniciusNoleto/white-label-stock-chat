'use client';

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0 }}>
        <div style={{ textAlign: 'center' }}>
          <h1>Algo deu errado.</h1>

          <button
            type="button"
            onClick={reset}
          >
            Tentar novamente
          </button>
        </div>
      </body>
    </html>
  );
}

// src/components/QRScanner.tsx
{/*
import React, { useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

interface QRScannerProps {
  onScan: (uuid: string) => void;
  onError?: (error: string) => void;
}

const QRScanner: React.FC<QRScannerProps> = ({ onScan, onError }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    const scanner = new Html5Qrcode("qr-reader");
    scannerRef.current = scanner;

    scanner.start(
      { facingMode: "environment" }, // caméra arrière du téléphone
      {
        fps: 10,
        qrbox: { width: 250, height: 250 },
      },
      (decodedText) => {
        // QR lu avec succès
        onScan(decodedText);
        scanner.stop();
      },
      (errorMessage) => {
        // Erreur lecture — normal tant que pas de QR détecté
        onError?.(errorMessage);
      }
    );

    // Nettoyage quand composant démonté
    return () => {
      scanner.stop().catch(() => {});
    };
  }, [onError, onScan]);

  return (
    <div className="flex flex-col items-center gap-4">
     
      <div
        id="qr-reader"
        className="w-72 h-72 rounded-2xl overflow-hidden border-2 border-indigo-200"
      />
      <p className="text-xs text-slate-400 text-center">
        Pointez la caméra vers le QR code de l'équipement
      </p>
    </div>
  );
};

export default QRScanner;*/}
// src/components/QRScanner.tsx
import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

interface QRScannerProps {
  onScan: (uuid: string) => void;
  onError?: (error: string) => void;
}

const QRScanner: React.FC<QRScannerProps> = ({ onScan, onError }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const scannerId = 'qr-reader';
    let isRunning = false;   // ← tracks whether scanner.start() succeeded

    // Wait for DOM to mount
    const timer = setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode(scannerId);
        scannerRef.current = scanner;

        const cameras = await Html5Qrcode.getCameras();
        if (!cameras || cameras.length === 0) {
          onError?.('Aucune caméra détectée');
          return;
        }

        // Prefer back camera
        const backCamera = cameras.find((c) =>
          c.label.toLowerCase().includes('back') ||
          c.label.toLowerCase().includes('rear') ||
          c.label.toLowerCase().includes('environment')
        );
        const cameraId = backCamera?.id || cameras[cameras.length - 1].id;

        await scanner.start(
          cameraId,
          { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
          (decodedText) => {
            onScan(decodedText);
            if (isRunning) {
              scanner.stop().catch(() => {});
              isRunning = false;
            }
          },
          () => {} // normal read errors — ignored
        );

        isRunning = true;
        setStarted(true);
      } catch (err) {
        console.error('Scanner error:', err);
        onError?.('Impossible de démarrer la caméra');
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      if (scannerRef.current && isRunning) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current.clear();
        isRunning = false;
      }
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        id="qr-reader"
        style={{ width: '100%', maxWidth: '300px', minHeight: '300px' }}
        className="rounded-2xl overflow-hidden border-2 border-indigo-200 bg-black"
      />
      {!started && (
        <p className="text-xs text-slate-400 animate-pulse">
          Démarrage de la caméra...
        </p>
      )}
      {started && (
        <p className="text-xs text-slate-400 text-center">
          Pointez la caméra vers le QR code
        </p>
      )}
    </div>
  );
};

export default QRScanner;
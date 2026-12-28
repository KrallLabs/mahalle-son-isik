import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Lightbulb,
  LightbulbOff,
  Power,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameSnapshot, MoveInput } from '../game/types';

interface GameHudProps {
  snapshot: GameSnapshot;
  onStart: () => void;
  onRestart: () => void;
  onMove: (input: MoveInput) => void;
  onToggleLantern: () => void;
  onLanternFocus: (focused: boolean) => void;
  onActivateGenerator: () => void;
  onToggleMute: () => void;
}

const STICK_RADIUS = 44;

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  onStart,
  onRestart,
  onMove,
  onToggleLantern,
  onLanternFocus,
  onActivateGenerator,
  onToggleMute,
}) => {
  const [controlsOpen, setControlsOpen] = useState(true);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);

  const energyPct =
    snapshot.maxLightEnergy > 0
      ? Math.max(0, Math.min(100, Math.round((snapshot.lightEnergy / snapshot.maxLightEnergy) * 100)))
      : 0;

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_RADIUS) {
      dx = (dx / dist) * STICK_RADIUS;
      dy = (dy / dist) * STICK_RADIUS;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove({
      x: dx / STICK_RADIUS,
      y: -dy / STICK_RADIUS,
    });
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
  };

  if (snapshot.contextLost) {
    return (
      <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#08131d]/95 p-6 text-center">
        <div className="max-w-sm space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#e8eef3]">
            Görüntü bağlamı kesildi
          </h2>
          <p className="text-sm text-[#9cb3c2]">
            Cihaz grafik belleğini yeniden başlatıyor. Gerekirse sayfayı yenileyin.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between overflow-x-hidden">
      <header className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-5">
        <div className="min-w-0 flex-1">
          <div className="font-display text-base font-semibold leading-tight tracking-tight text-[#f3f7fa] sm:text-xl">
            Mahalle: Son Işık
          </div>

          {snapshot.phase !== 'title' && (
            <div className="mt-1.5 flex max-w-[270px] flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#b5cad7] tabular-nums">
                <span className="font-medium text-[#e4eef5]">{snapshot.currentZoneLabel}</span>
                <span aria-hidden="true" className="text-[#567488]">·</span>
                <span className="flex items-center gap-1" aria-label={`Kablo rotası ${snapshot.discoveredCount} / ${snapshot.totalNodes}`}>
                  {snapshot.nodes.map((node, idx) => (
                    <span
                      key={node.id}
                      className={`inline-flex h-5 w-5 items-center justify-center rounded border text-[11px] font-semibold ${
                        node.discovered
                          ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                          : 'border-[#335064] bg-[#0c1b26] text-[#8ea9ba]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  ))}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9ab4c5]">
                <span className={snapshot.lightingZones.street ? 'text-[#fcd34d]' : ''}>
                  Sokak {snapshot.lightingZones.street ? 'açık' : 'kapalı'}
                </span>
                <span aria-hidden="true" className="text-[#456072]">·</span>
                <span className={snapshot.lightingZones.house ? 'text-[#fcd34d]' : ''}>
                  Ev {snapshot.lightingZones.house ? 'açık' : 'kapalı'}
                </span>
                <span aria-hidden="true" className="text-[#456072]">·</span>
                <span className={snapshot.lightingZones.pier ? 'text-[#fcd34d]' : ''}>
                  İskele {snapshot.lightingZones.pier ? 'açık' : 'kapalı'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className="h-2 w-28 overflow-hidden rounded-sm border border-[#2c4658] bg-[#0c1b26]"
                  role="progressbar"
                  aria-label="Fener enerjisi"
                  aria-valuemin={0}
                  aria-valuemax={snapshot.maxLightEnergy}
                  aria-valuenow={snapshot.lightEnergy}
                >
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      !snapshot.lanternOn
                        ? 'bg-[#4f7c94]'
                        : energyPct <= 20
                          ? 'bg-[#ea580c]'
                          : 'bg-[#f59e0b]'
                    }`}
                    style={{ width: `${energyPct}%` }}
                  />
                </div>
                <span className="text-[11px] text-[#c2d4df] tabular-nums">
                  {energyPct}% {snapshot.lanternOn ? '' : '· kapalı'}
                </span>
              </div>

              {snapshot.apiSyncError && (
                <p className="text-[11px] leading-tight text-[#f6b26b]" role="status">
                  Çevrimdışı mod: {snapshot.apiSyncError}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={snapshot.muted ? 'Sesi aç' : 'Sesi kapat'}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
          >
            {snapshot.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          {snapshot.phase !== 'title' && (
            <button
              type="button"
              onClick={onRestart}
              aria-label="Baştan başla"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {snapshot.phase === 'title' && (
        <div className="pointer-events-auto mx-auto mb-10 w-[min(420px,92vw)] rounded-xl border border-[#274052] bg-[#091620]/92 p-5 text-center sm:mb-14 sm:p-6">
          <p className="text-xs font-medium tracking-wide text-[#e0a848]">
            Sahil sokağı prototipi
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold leading-tight text-[#f5f8fa] text-balance sm:text-4xl">
            Mahalle: Son Işık
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#b2c6d4]">
            Anı Feneri ile ıslak taşların altındaki eski kablo izini bulun, yeni duvarın yanından dolaşın ve sokak lambasını yeniden yakın.
          </p>
          <button
            type="button"
            onClick={onStart}
            className="mt-5 min-h-[44px] w-full rounded-lg bg-[#f59e0b] px-5 py-3 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] whitespace-nowrap"
          >
            Oyuna başla
          </button>
        </div>
      )}

      {snapshot.phase === 'completed' && (
        <div className="pointer-events-auto mx-auto mb-6 w-[min(400px,92vw)] rounded-xl border border-[#b47c22]/60 bg-[#0b1a25]/94 p-5 text-center">
          <h2 className="font-display text-2xl font-semibold text-[#fde68a]">
            Mahalle yeniden aydınlandı
          </h2>
          <p className="mt-1.5 text-sm text-[#c4d4df]">
            Sahil sokağı lambaları, kilitli evin ışıkları ve iskele fenerleri enerjiyle buluştu. Üç bölgeyi de dolaşabilirsiniz.
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[44px] rounded-lg bg-[#f59e0b] px-5 py-2.5 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] whitespace-nowrap"
            >
              Tekrar oyna
            </button>
          </div>
        </div>
      )}

      {(snapshot.phase === 'playing' || snapshot.phase === 'powered') && (
        <div className="flex flex-col items-center gap-1.5 px-3 pb-3 sm:px-4 sm:pb-5">
          {snapshot.nearGenerator && !snapshot.generatorStarted && (
            <button
              type="button"
              disabled={!snapshot.canActivateGenerator}
              onClick={onActivateGenerator}
              className={`pointer-events-auto mb-1 flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] ${
                snapshot.canActivateGenerator
                  ? 'bg-[#f59e0b] text-[#111921] hover:bg-[#fbbf24]'
                  : 'cursor-not-allowed border border-[#345063] bg-[#0e202c]/95 text-[#91aebf]'
              }`}
            >
              <Power className="h-4 w-4 shrink-0" />
              <span>
                {snapshot.canActivateGenerator
                  ? 'Jeneratörü çalıştır'
                  : 'Önce kablo noktalarını keşfedin'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setControlsOpen((prev) => !prev)}
            className="pointer-events-auto flex min-h-[32px] items-center gap-1 rounded-t-md border border-b-0 border-[#284050] bg-[#0b1924]/92 px-3 py-1 text-xs text-[#b0c4d1] hover:text-[#fde68a] whitespace-nowrap"
          >
            {controlsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <span>{controlsOpen ? 'Kontrolleri gizle' : 'Kontrolleri göster'}</span>
          </button>

          {controlsOpen && (
            <div className="pointer-events-auto flex w-full max-w-[460px] flex-col gap-2.5 rounded-xl border border-[#284050] bg-[#0b1924]/94 p-3">
              <p className="text-center text-xs leading-snug text-[#c5d6e1]">
                {snapshot.hintText}
              </p>

              <div className="flex items-center justify-between gap-3">
                <div
                  ref={padRef}
                  onPointerDown={handlePadPointerDown}
                  onPointerMove={handlePadPointerMove}
                  onPointerUp={handlePadPointerUp}
                  onPointerCancel={handlePadPointerUp}
                  role="application"
                  aria-label="Yön kontrolü"
                  className="relative flex h-[96px] w-[96px] shrink-0 touch-none items-center justify-center rounded-full border border-[#325166] bg-[#102433]"
                >
                  <div
                    className="h-10 w-10 rounded-full border border-[#f59e0b]/65 bg-[#1e3a4d]"
                    style={{
                      transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                    }}
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col items-stretch gap-2 sm:items-end">
                  <button
                    type="button"
                    onClick={onToggleLantern}
                    disabled={!snapshot.lanternOn && snapshot.lightEnergy <= 0}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                      snapshot.lanternOn
                        ? 'border-[#335064] bg-[#112432] text-[#e7eef3] hover:border-[#f59e0b]/70'
                        : 'border-[#5a7d91] bg-[#163142] text-[#d5e4ed] hover:border-[#fbbf24]'
                    }`}
                  >
                    {snapshot.lanternOn ? (
                      <LightbulbOff className="h-4 w-4 shrink-0" />
                    ) : (
                      <Lightbulb className="h-4 w-4 shrink-0 text-[#fbbf24]" />
                    )}
                    <span>{snapshot.lanternOn ? 'Feneri kapat' : 'Feneri aç'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!snapshot.lanternOn || snapshot.lightEnergy <= 0}
                    onPointerDown={() => onLanternFocus(true)}
                    onPointerUp={() => onLanternFocus(false)}
                    onPointerLeave={() => onLanternFocus(false)}
                    onPointerCancel={() => onLanternFocus(false)}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                      !snapshot.lanternOn || snapshot.lightEnergy <= 0
                        ? 'cursor-not-allowed border-[#243947] bg-[#0e1e29] text-[#6d8798]'
                        : snapshot.lanternFocused
                          ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                          : 'border-[#335064] bg-[#112432] text-[#e7eef3] hover:border-[#f59e0b]/70'
                    }`}
                  >
                    <Flame className="h-4 w-4 shrink-0" />
                    <span>{snapshot.lanternFocused ? 'Fener güçlü' : 'Feneri büyüt'}</span>
                  </button>

                  <span className="text-right text-[10px] text-[#8fa9b8]">
                    WASD · F: Fener · Boşluk: Güçlü · E: Jeneratör
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

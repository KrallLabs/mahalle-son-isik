import React, { useRef, useState } from 'react';
import {
  Flame,
  Lightbulb,
  LightbulbOff,
  Power,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CharacterGender, GameSnapshot, MoveInput } from '../game/types';

interface GameHudProps {
  snapshot: GameSnapshot;
  onStart: () => void;
  onRestart: () => void;
  onSelectGender: (gender: CharacterGender) => void;
  onDismissCompletion: () => void;
  onMove: (input: MoveInput) => void;
  onCameraDrag: (deltaX: number, deltaY: number) => void;
  onCameraSensitivityChange: (value: number) => void;
  onToggleLantern: () => void;
  onLanternFocus: (focused: boolean) => void;
  onActivateGenerator: () => void;
  onToggleMute: () => void;
}

const STICK_RADIUS = 42;

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  onStart,
  onRestart,
  onSelectGender,
  onDismissCompletion,
  onMove,
  onCameraDrag,
  onCameraSensitivityChange,
  onToggleLantern,
  onLanternFocus,
  onActivateGenerator,
  onToggleMute,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  // Independent pointer IDs guarantee left joystick and right camera drag never interfere
  const padRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const cameraPointerIdRef = useRef<number | null>(null);
  const lastCamPosRef = useRef<{ x: number; y: number } | null>(null);

  const isPlayable = snapshot.phase !== 'title';
  const showCompletionBanner = snapshot.phase === 'completed' && !snapshot.completionDismissed;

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
    e.stopPropagation();
    if (joystickPointerIdRef.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joystickPointerIdRef.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const resetStick = (pointerId: number) => {
    if (joystickPointerIdRef.current !== pointerId) return;
    joystickPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
  };

  const handleCamPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cameraPointerIdRef.current !== null) return;
    // Ignore touch starting inside the left joystick pointer
    if (joystickPointerIdRef.current === e.pointerId) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    cameraPointerIdRef.current = e.pointerId;
    lastCamPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleCamPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cameraPointerIdRef.current !== e.pointerId || !lastCamPosRef.current) return;
    const dx = e.clientX - lastCamPosRef.current.x;
    const dy = e.clientY - lastCamPosRef.current.y;
    lastCamPosRef.current = { x: e.clientX, y: e.clientY };
    onCameraDrag(dx, dy);
  };

  const resetCameraDrag = (pointerId: number) => {
    if (cameraPointerIdRef.current !== pointerId) return;
    cameraPointerIdRef.current = null;
    lastCamPosRef.current = null;
  };

  const stopBubble = (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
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
    <>
      {/* Independent right-side camera touch orbit area (behind HUD buttons, separate from joystick) */}
      {isPlayable && (
        <div
          aria-label="Kamera kontrol alanı"
          data-testid="camera-drag-zone"
          onPointerDown={handleCamPointerDown}
          onPointerMove={handleCamPointerMove}
          onPointerUp={(e) => resetCameraDrag(e.pointerId)}
          onPointerCancel={(e) => resetCameraDrag(e.pointerId)}
          onLostPointerCapture={(e) => resetCameraDrag(e.pointerId)}
          className="pointer-events-auto fixed bottom-0 left-[46%] right-0 top-0 z-10 touch-none select-none"
        />
      )}

      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between overflow-x-hidden">
        <header className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-4">
          <div className="min-w-0 flex-1">
            <div className="font-display text-base font-semibold leading-tight tracking-tight text-[#f3f7fa] sm:text-xl">
              Mahalle: Son Işık
            </div>

            {isPlayable && (
              <div className="mt-1.5 flex max-w-[260px] flex-col gap-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#b5cad7] tabular-nums">
                  <span className="font-medium text-[#e4eef5]">{snapshot.currentZoneLabel}</span>
                  <span aria-hidden="true" className="text-[#567488]">·</span>
                  <span
                    className="flex items-center gap-1"
                    aria-label={`Kablo rotası ${snapshot.discoveredCount} / ${snapshot.totalNodes}`}
                  >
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

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#9ab4c5]">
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
                    className="h-2 w-24 overflow-hidden rounded-sm border border-[#2c4658] bg-[#0c1b26]"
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

          <div className="pointer-events-auto relative flex shrink-0 items-center gap-1.5" onPointerDown={stopBubble}>
            {isPlayable && (
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-label="Kamera hassasiyeti"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={snapshot.muted ? 'Sesi aç' : 'Sesi kapat'}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
            >
              {snapshot.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {isPlayable && (
              <button
                type="button"
                onClick={onRestart}
                aria-label="Tekrar oyna"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}

            {settingsOpen && isPlayable && (
              <div
                onPointerDown={stopBubble}
                className="absolute right-0 top-12 z-30 w-52 rounded-lg border border-[#2d495b] bg-[#0b1a25]/96 p-3 text-left"
              >
                <div className="mb-1.5 flex items-center justify-between text-xs text-[#d6e4ed]">
                  <span>Kamera hassasiyeti</span>
                  <span className="tabular-nums text-[#fbbf24]">
                    {snapshot.cameraSensitivity.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={snapshot.cameraSensitivity}
                  onChange={(e) => onCameraSensitivityChange(parseFloat(e.target.value))}
                  aria-label="Kamera hassasiyeti ayarı"
                  className="h-2 w-full cursor-pointer accent-[#f59e0b]"
                />
                <div className="mt-3 border-t border-[#243d4d] pt-2.5">
                  <div className="mb-1.5 text-xs text-[#d6e4ed]">Karakter</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['male', 'female'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onSelectGender(g)}
                        className={`min-h-[36px] rounded-md border px-2 text-xs font-medium transition-colors ${
                          snapshot.characterGender === g
                            ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                            : 'border-[#335064] bg-[#112432] text-[#dce6ed] hover:border-[#f59e0b]/60'
                        }`}
                      >
                        {g === 'male' ? 'Erkek' : 'Kadın'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Non-blocking completion banner: player keeps full movement & camera control even while open */}
        {showCompletionBanner && (
          <div
            onPointerDown={stopBubble}
            role="status"
            className="pointer-events-auto mx-auto mt-2 w-[min(360px,92vw)] rounded-xl border border-[#b47c22]/75 bg-[#0b1a25]/92 px-4 py-3 text-center"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-display flex-1 text-left text-base font-semibold text-[#fde68a] sm:text-lg">
                Bu sokakta ışık yeniden yandı.
              </h2>
              <button
                type="button"
                onClick={onDismissCompletion}
                aria-label="Mesajı kapat"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9db6c6] hover:bg-[#163042] hover:text-[#fde68a]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={onDismissCompletion}
                className="min-h-[44px] flex-1 rounded-lg bg-[#f59e0b] px-3 py-2 text-xs font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] whitespace-nowrap sm:text-sm"
              >
                Keşfe devam et
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[44px] flex-1 rounded-lg border border-[#3a596c] bg-[#112432] px-3 py-2 text-xs font-medium text-[#e6eff5] transition-colors hover:border-[#fbbf24] whitespace-nowrap sm:text-sm"
              >
                Tekrar oyna
              </button>
            </div>
          </div>
        )}

        {snapshot.phase === 'title' && (
          <div className="pointer-events-auto mx-auto mb-10 w-[min(420px,92vw)] rounded-xl border border-[#274052] bg-[#091620]/92 p-5 text-center sm:mb-14 sm:p-6">
            <p className="text-xs font-medium tracking-wide text-[#e0a848]">
              Sahil sokağı prototipi
            </p>
            <h1 className="font-display mt-1.5 text-3xl font-semibold leading-tight text-[#f5f8fa] text-balance sm:text-4xl">
              Mahalle: Son Işık
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#b2c6d4]">
              Anı Feneri ile sahil sokağını, kilitli evin çevresini ve iskeleyi keşfedin; jeneratörü çalıştırıp ışığı geri getirin.
            </p>
            <div className="mt-4">
              <div className="mb-1.5 text-xs text-[#a5bccb]">Karakter seçimi</div>
              <div className="grid grid-cols-2 gap-2">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onSelectGender(g)}
                    className={`min-h-[44px] rounded-lg border px-3 text-sm font-medium transition-colors ${
                      snapshot.characterGender === g
                        ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                        : 'border-[#335064] bg-[#112432] text-[#e4eef5] hover:border-[#f59e0b]/60'
                    }`}
                  >
                    {g === 'male' ? 'Erkek' : 'Kadın'}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={onStart}
              className="mt-4 min-h-[44px] w-full rounded-lg bg-[#f59e0b] px-5 py-3 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] whitespace-nowrap"
            >
              Oyuna başla
            </button>
          </div>
        )}

        {isPlayable && (
          <div className="mt-auto flex flex-col gap-2 px-3 pb-3 sm:px-5 sm:pb-5">
            {snapshot.nearGenerator && !snapshot.generatorStarted && (
              <div className="flex justify-center" onPointerDown={stopBubble}>
                <button
                  type="button"
                  disabled={!snapshot.canActivateGenerator}
                  onClick={onActivateGenerator}
                  className={`pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] ${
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
              </div>
            )}

            <p className="pointer-events-none mx-auto max-w-[360px] text-center text-[11px] leading-snug text-[#c5d6e1]">
              {snapshot.hintText}
            </p>

            {/* Bottom ergonomic dual-thumb row: Left Joystick | Right Action Buttons */}
            <div className="flex items-end justify-between gap-3">
              {/* Direct, always-ready bottom-left virtual joystick */}
              <div
                ref={padRef}
                data-testid="movement-joystick"
                onPointerDown={handlePadPointerDown}
                onPointerMove={handlePadPointerMove}
                onPointerUp={(e) => resetStick(e.pointerId)}
                onPointerCancel={(e) => resetStick(e.pointerId)}
                onLostPointerCapture={(e) => resetStick(e.pointerId)}
                role="application"
                aria-label="Yön kontrolü"
                className="pointer-events-auto relative flex h-[104px] w-[104px] shrink-0 touch-none select-none items-center justify-center rounded-full border border-[#3a5c73] bg-[#0d202d]/78 sm:h-[112px] sm:w-[112px]"
              >
                <div
                  className="h-11 w-11 rounded-full border border-[#f59e0b]/75 bg-[#204056]"
                  style={{
                    transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                  }}
                />
              </div>

              {/* Right-side compact controls (stop propagation so tapping never spins camera) */}
              <div className="pointer-events-auto flex flex-col items-end gap-2" onPointerDown={stopBubble}>
                <span className="pointer-events-none text-[10px] text-[#9bb4c5]">
                  Sağ alanı sürükle: kamera
                </span>
                <button
                  type="button"
                  onClick={onToggleLantern}
                  disabled={!snapshot.lanternOn && snapshot.lightEnergy <= 0}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                    snapshot.lanternOn
                      ? 'border-[#335064] bg-[#0e202c]/90 text-[#e7eef3] hover:border-[#f59e0b]/70'
                      : 'border-[#5a7d91] bg-[#163142]/92 text-[#d5e4ed] hover:border-[#fbbf24]'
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
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onLanternFocus(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onLanternFocus(false);
                  }}
                  onPointerLeave={() => onLanternFocus(false)}
                  onPointerCancel={() => onLanternFocus(false)}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                    !snapshot.lanternOn || snapshot.lightEnergy <= 0
                      ? 'cursor-not-allowed border-[#243947] bg-[#0e1e29]/85 text-[#6d8798]'
                      : snapshot.lanternFocused
                        ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                        : 'border-[#335064] bg-[#0e202c]/90 text-[#e7eef3] hover:border-[#f59e0b]/70'
                  }`}
                >
                  <Flame className="h-4 w-4 shrink-0" />
                  <span>{snapshot.lanternFocused ? 'Fener güçlü' : 'Feneri büyüt'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

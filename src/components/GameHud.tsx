import React, { useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Backpack,
  BookOpen,
  Box,
  DoorClosed,
  DoorOpen,
  Flame,
  Hand,
  Lightbulb,
  LightbulbOff,
  MessageSquare,
  Power,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sofa,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  MAINTENANCE_LEGEND,
  OLD_CABLE_COLOR_LABEL,
  PUZZLE_CLUE_DEFS,
  TERMINAL_PORT_DEFS,
  TerminalPortId,
  TerminalShapeId,
} from '../game/generatorPuzzle';
import {
  InventoryItemId,
  InventorySection,
} from '../game/inventory';
import { classifyLanternButtonGesture } from '../game/memoryLantern';
import {
  HOUSE_LOAD_SWITCHES,
  PierTileKind,
  RouteNodeId,
} from '../game/nodePuzzles';
import { CharacterGender, GameSnapshot, MoveInput } from '../game/types';

function ConduitPipeGlyph({
  kind,
  energized,
}: {
  kind: PierTileKind;
  energized: boolean;
}) {
  const stroke = energized ? '#f7b945' : '#536f82';
  const rim = energized ? '#fde68a' : '#2f4554';
  return (
    <svg width={52} height={52} viewBox="0 0 60 60" aria-hidden="true">
      {kind === 'straight' ? (
        <>
          <rect x={22} y={0} width={16} height={60} fill={rim} rx={2} />
          <rect x={25} y={0} width={10} height={60} fill={stroke} />
          <line x1={30} y1={4} x2={30} y2={56} stroke={energized ? '#fff5cc' : '#3d5667'} strokeWidth={1.6} strokeDasharray="5 5" />
        </>
      ) : (
        <>
          <path d="M22,0 L38,0 L38,22 L60,22 L60,38 L22,38 Z" fill={rim} />
          <path d="M25,0 L35,0 L35,25 L60,25 L60,35 L25,35 Z" fill={stroke} />
          <path
            d="M30,4 L30,26 Q30,30 34,30 L56,30"
            fill="none"
            stroke={energized ? '#fff5cc' : '#3d5667'}
            strokeWidth={1.6}
            strokeDasharray="5 5"
          />
        </>
      )}
      <circle cx={30} cy={30} r={4.5} fill={energized ? '#fef08a' : '#283d4c'} stroke={rim} strokeWidth={1.4} />
    </svg>
  );
}

function ShapeGlyph({
  shape,
  fill = 'currentColor',
  stroke = 'none',
  size = 16,
}: {
  shape: TerminalShapeId;
  fill?: string;
  stroke?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="shrink-0"
    >
      {shape === 'triangle' && (
        <polygon points="10,3 17,16 3,16" fill={fill} stroke={stroke} strokeWidth={1.6} />
      )}
      {shape === 'circle' && (
        <circle cx={10} cy={10} r={6.5} fill={fill} stroke={stroke} strokeWidth={1.6} />
      )}
      {shape === 'square' && (
        <rect x={4} y={4} width={12} height={12} rx={1} fill={fill} stroke={stroke} strokeWidth={1.6} />
      )}
    </svg>
  );
}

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
  onToggleTerminalPanel: (open?: boolean) => void;
  onTryStartGenerator: () => void;
  onSelectTerminalPort: (portId: TerminalPortId) => void;
  onActivateGenerator: () => void;
  onToggleMute: () => void;
  onOpenNodePuzzle: (nodeId?: RouteNodeId) => void;
  onCloseNodePuzzle: () => void;
  onRotatePierTile: (index: number) => void;
  onWipeHouseSalt: (index: number) => void;
  onToggleHouseSwitch: (index: number) => void;
  onToggleRoadsideRelay: (index: number) => void;
  onResetRoadsideRelay: () => void;
  onInspectTrace: () => void;
  onDismissNotebookNotice: () => void;
  onTriggerSpatialEcho: () => void;
  onOpenHumanDialogue: () => void;
  onCloseHumanDialogue: () => void;
  onAskHumanAboutEvidence: () => void;
  onCycleLanternContext: (direction: 1 | -1) => void;
  onSkipOpeningIntro: () => void;
  onPickUpOpeningLantern: () => void;
  onFinishOpeningChapter: () => void;
  onToggleMelahatDoor: () => void;
  onToggleMelahatRest: () => void;
  onOpenMelahatDialogue: () => void;
  onAdvanceMelahatDialogue: () => void;
  onCloseMelahatDialogue: () => void;
  onSetInventoryOpen: (open: boolean) => void;
  onHoldInventoryItem: (itemId: InventoryItemId) => void;
  onReleaseHeldItem: () => void;
  onMoveInventoryItem: (itemId: InventoryItemId, targetSection: InventorySection) => void;
  onClearInventoryNotice: () => void;
  onToggleColliderDebug?: () => void;
}

const STICK_RADIUS = 42;
const DEBUG_TOOLS_ENABLED = import.meta.env.VITE_DEBUG_TOOLS === 'true';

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
  onToggleTerminalPanel,
  onTryStartGenerator,
  onSelectTerminalPort,
  onActivateGenerator,
  onToggleMute,
  onOpenNodePuzzle,
  onCloseNodePuzzle,
  onRotatePierTile,
  onWipeHouseSalt,
  onToggleHouseSwitch,
  onToggleRoadsideRelay,
  onResetRoadsideRelay,
  onInspectTrace,
  onDismissNotebookNotice,
  onTriggerSpatialEcho,
  onOpenHumanDialogue,
  onCloseHumanDialogue,
  onAskHumanAboutEvidence,
  onCycleLanternContext: _onCycleLanternContext,
  onSkipOpeningIntro,
  onPickUpOpeningLantern,
  onFinishOpeningChapter,
  onToggleMelahatDoor,
  onToggleMelahatRest,
  onOpenMelahatDialogue,
  onAdvanceMelahatDialogue,
  onCloseMelahatDialogue,
  onSetInventoryOpen,
  onHoldInventoryItem,
  onReleaseHeldItem,
  onMoveInventoryItem,
  onClearInventoryNotice,
  onToggleColliderDebug,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [inventoryTab, setInventoryTab] = useState<InventorySection>('cep');
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  // Independent pointer IDs guarantee left joystick, right camera drag, and lantern button never interfere
  const padRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const cameraPointerIdRef = useRef<number | null>(null);
  const lastCamPosRef = useRef<{ x: number; y: number } | null>(null);
  const lanternGestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startMs: number;
  } | null>(null);
  const suppressNextLanternClickRef = useRef(false);

  const isPlayable = snapshot.phase !== 'title';
  const opening = snapshot.opening;
  const isOpeningActive = isPlayable && opening.active;
  const openingHasControl = !isOpeningActive || opening.playerHasControl;
  const inventoryOpen = isPlayable && snapshot.inventory.open;
  const showLanternControls = !isOpeningActive || opening.lanternFound;
  const showCompletionBanner = snapshot.phase === 'completed' && !snapshot.completionDismissed;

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
      {/* Opening atmospheric overlays (pure CSS, zero backdrop-filter over WebGL) */}
      {isOpeningActive && opening.screenVeilOpacity > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-15"
          style={{
            backgroundColor: `rgba(4, 10, 16, ${Math.min(1, opening.screenVeilOpacity).toFixed(3)})`,
          }}
        />
      )}
      {isOpeningActive && opening.focusHazeIntensity > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-15"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(15, 29, 39, 0.14) 18%, rgba(5, 13, 20, 0.68) 68%, rgba(3, 8, 13, 0.94) 100%)',
            opacity: Math.min(1, opening.focusHazeIntensity),
          }}
        />
      )}
      {isOpeningActive && opening.eyelidOpen < 0.995 && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-15 overflow-hidden">
          <div
            className="absolute left-[-12%] right-[-12%] top-0 h-[56%]"
            style={{
              background:
                'linear-gradient(180deg, rgba(2, 6, 10, 1) 76%, rgba(3, 8, 13, 0.92) 89%, rgba(3, 8, 13, 0) 100%)',
              borderRadius: '0 0 50% 50% / 0 0 22% 22%',
              transform: `translateY(${(-Math.max(0, Math.min(1, opening.eyelidOpen)) * 100).toFixed(2)}%)`,
              willChange: 'transform',
            }}
          />
          <div
            className="absolute bottom-0 left-[-12%] right-[-12%] h-[56%]"
            style={{
              background:
                'linear-gradient(0deg, rgba(2, 6, 10, 1) 76%, rgba(3, 8, 13, 0.92) 89%, rgba(3, 8, 13, 0) 100%)',
              borderRadius: '50% 50% 0 0 / 22% 22% 0 0',
              transform: `translateY(${(Math.max(0, Math.min(1, opening.eyelidOpen)) * 100).toFixed(2)}%)`,
              willChange: 'transform',
            }}
          />
        </div>
      )}
      {isOpeningActive && opening.lightningFlash > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-15"
          style={{
            backgroundColor: `rgba(205, 226, 245, ${(Math.min(1, opening.lightningFlash) * 0.32).toFixed(3)})`,
          }}
        />
      )}
      {isOpeningActive && opening.memoryHazeIntensity > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-15"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(8, 19, 29, 0) 34%, rgba(6, 14, 22, 0.78) 100%)',
            opacity: Math.min(1, opening.memoryHazeIntensity),
          }}
        />
      )}

      {/* Independent right-side camera touch orbit area (disabled while Envanter is open) */}
      {isPlayable && openingHasControl && !inventoryOpen && (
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
        <header className="safe-header flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <div className="font-display min-w-0 truncate text-[15px] font-semibold leading-tight tracking-tight text-[#f3f7fa] sm:text-xl">
              Mahalle: Son Işık
            </div>

            <div className="pointer-events-auto relative flex shrink-0 items-center gap-1 sm:gap-1.5" onPointerDown={stopBubble}>
            {isPlayable && (
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  setNotebookOpen(false);
                  onSetInventoryOpen(!inventoryOpen);
                }}
                aria-label="Envanter"
                aria-expanded={inventoryOpen}
                data-testid="inventory-button"
                className={`relative flex h-12 w-12 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                  inventoryOpen
                    ? 'border-[#fbbf24] bg-[#193345]/95 text-[#fde68a]'
                    : 'border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] hover:border-[#f59e0b]/60 hover:text-[#fde68a]'
                }`}
              >
                <Backpack className="h-5 w-5" />
                {snapshot.inventory.heldItemId && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#fbbf24]"
                  />
                )}
              </button>
            )}
            {isPlayable && (
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onSetInventoryOpen(false);
                  setNotebookOpen((prev) => !prev);
                }}
                aria-label="Gözlem defteri"
                aria-expanded={notebookOpen}
                className={`relative flex h-12 w-12 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                  notebookOpen
                    ? 'border-[#fbbf24] bg-[#193345]/95 text-[#fde68a]'
                    : 'border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] hover:border-[#f59e0b]/60 hover:text-[#fde68a]'
                }`}
              >
                <BookOpen className="h-5 w-5" />
                {snapshot.notebook.loggedCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#f59e0b]"
                  />
                )}
              </button>
            )}
            {isPlayable && (
              <button
                type="button"
                onClick={() => {
                  setNotebookOpen(false);
                  onSetInventoryOpen(false);
                  setSettingsOpen((prev) => !prev);
                }}
                aria-label="Kamera hassasiyeti"
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
              >
                <SlidersHorizontal className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={snapshot.muted ? 'Sesi aç' : 'Sesi kapat'}
              className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
            >
              {snapshot.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
            {isPlayable && (
              <button
                type="button"
                onClick={onRestart}
                aria-label="Tekrar oyna"
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/92 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
              >
                <RotateCcw className="h-5 w-5" />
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

            {notebookOpen && isPlayable && (
              <div
                onPointerDown={stopBubble}
                role="dialog"
                aria-label="Gözlem defteri"
                className="absolute right-0 top-12 z-30 flex max-h-[58vh] w-[min(300px,84vw)] flex-col rounded-xl border border-[#3a576a] bg-[#0b1a25]/96 p-3.5 text-left"
              >
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#243d4d] pb-2">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#fde68a]">
                      Gözlem Defteri
                    </h2>
                    <p className="text-[11px] text-[#9cb7c8] tabular-nums">
                      {snapshot.notebook.loggedCount} / {snapshot.notebook.totalTraceCount} fiziksel iz kaydedildi
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotebookOpen(false)}
                    aria-label="Defteri kapat"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-[#9db6c6] hover:bg-[#163042] hover:text-[#fde68a]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="overflow-y-auto pr-1">
                  {snapshot.notebook.entries.length === 0 ? (
                    <p className="py-3 text-xs leading-relaxed text-[#a8c0cf]">
                      Henüz kaydedilmiş fiziksel gözlem yok. Anı Feneri ile çevredeki izlere yaklaşıp inceleyebilirsiniz.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {snapshot.notebook.entries.map((entry) => (
                        <li
                          key={entry.traceId}
                          className="rounded-lg border border-[#243d4d] bg-[#102433]/90 p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#f0dca8]">
                              {entry.title}
                            </span>
                            <span className="text-[10px] text-[#8ba8bb] whitespace-nowrap">
                              {entry.zoneLabel}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#c6d7e2]">
                            {entry.observation}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
            </div>
          </div>

          {isPlayable && isOpeningActive && (
            <div className="min-w-0 text-[12px] font-medium leading-snug text-[#cddce6]">
              {opening.stageTitle}
            </div>
          )}

          {isPlayable && !isOpeningActive && (
            <div className="flex flex-col gap-0.5">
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

              {snapshot.apiSyncError && (
                <p className="text-[11px] leading-tight text-[#f6b26b]" role="status">
                  Çevrimdışı mod: {snapshot.apiSyncError}
                </p>
              )}
            </div>
          )}
          {DEBUG_TOOLS_ENABLED && isPlayable && onToggleColliderDebug && (
            <div className="pointer-events-auto mt-1 flex items-center" onPointerDown={stopBubble}>
              <button
                type="button"
                data-testid="debug-colliders-button"
                onClick={onToggleColliderDebug}
                aria-label="Collider görünümü"
                aria-pressed={Boolean(snapshot.debugCollidersVisible)}
                className={`flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
                  snapshot.debugCollidersVisible
                    ? 'border-[#22d3ee] bg-[#0e2a38]/95 text-[#67e8f9]'
                    : 'border-[#2a4354] bg-[#0c1b26]/90 text-[#9cb7c8]'
                }`}
              >
                <Box className="h-4 w-4 shrink-0" />
                <span>Çarpışma</span>
              </button>
            </div>
          )}
        </header>

        {/* Non-blocking completion banner: player keeps full movement & camera control even while open */}
        {showCompletionBanner && (
          <div
            onPointerDown={stopBubble}
            role="status"
            className="pointer-events-auto mx-auto mt-2 w-[min(360px,92vw)] rounded-xl border border-[#b47c22]/75 bg-[#0b1a25]/92 px-4 py-3 text-center"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 text-left">
                <h2 className="font-display text-base font-semibold text-[#fde68a] sm:text-lg">
                  {snapshot.lightingZones.house
                    ? 'Sokak ve evler yeniden aydınlandı.'
                    : 'Sahil sokağında ilk ışık yandı.'}
                </h2>
                <p className="mt-1 text-xs leading-snug text-[#b5cad7]">
                  {snapshot.lightingZones.house
                    ? 'Pencerelerde sıcak ışıklar yanıyor; iskele hâlâ karanlıkta.'
                    : 'Elektrik evlere ulaşıyor; iskele hâlâ karanlıkta.'}
                </p>
              </div>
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
          <div className="safe-bottom mt-auto flex flex-col gap-2">
            {/* Compact grounded terminal distribution panel (non-blocking: movement & camera remain usable) */}
            {snapshot.nearGenerator &&
              !snapshot.generatorStarted &&
              snapshot.generatorPuzzle.panelOpen && (
                <div
                  data-testid="generator-panel"
                  onPointerDown={stopBubble}
                  className="pointer-events-auto mx-auto w-[min(360px,94vw)] rounded-xl border border-[#8f7140]/80 bg-[#0b1822]/96 p-3.5 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#ecd5a3]">
                        Jeneratör Bağlantı Kutusu
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#9eb7c7]">
                        İpuçları: {snapshot.generatorPuzzle.cluesFoundCount} /{' '}
                        {snapshot.generatorPuzzle.totalClues}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleTerminalPanel(false)}
                      aria-label="Bağlantı panelini kapat"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#9eb7c7] hover:bg-[#173041] hover:text-[#fde68a]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Discovered physical clue notes */}
                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-[#223948] pt-2 text-[11px]">
                    {PUZZLE_CLUE_DEFS.map((clue) => {
                      const found = snapshot.generatorPuzzle.cluesFound[clue.id];
                      return (
                        <div
                          key={clue.id}
                          className="flex items-center justify-between gap-2 rounded border border-[#223a49] bg-[#10212e] px-2.5 py-1.5"
                        >
                          <span className={found ? 'text-[#e5d09e]' : 'text-[#6c8697]'}>
                            {found ? clue.label : 'İpucu keşfedilmedi'}
                          </span>
                          <span
                            className={`text-right ${found ? 'text-[#b7cdda]' : 'text-[#557082]'}`}
                          >
                            {found ? clue.shortNote : '?'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Two-clue summary: shown ONLY as each clue is actually discovered */}
                  {(snapshot.generatorPuzzle.tracesRevealed ||
                    snapshot.generatorPuzzle.cluesFound.house_wall_label) && (
                    <div className="mt-2 flex flex-col gap-1.5 rounded-lg border border-[#294456] bg-[#0e1e29] p-2 text-[11px]">
                      {snapshot.generatorPuzzle.tracesRevealed && (
                        <div className="flex items-center justify-between gap-2 text-[#d6e4ed]">
                          <span className="text-[#9cb7c8]">Eski kablo izi:</span>
                          <span className="font-semibold text-[#e6b355]">
                            {OLD_CABLE_COLOR_LABEL}
                          </span>
                        </div>
                      )}
                      {snapshot.generatorPuzzle.cluesFound.house_wall_label && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1e3545] pt-1.5">
                          {MAINTENANCE_LEGEND.map((entry) => (
                            <span
                              key={entry.shape}
                              className="inline-flex items-center gap-1 text-[#d1e0e9]"
                            >
                              <ShapeGlyph
                                shape={entry.shape}
                                fill={entry.swatchHex}
                                stroke="#dce6ed"
                                size={13}
                              />
                              <span>{entry.colorName}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3 neutral shape-stamped terminal ports (no color spoiler on buttons) */}
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    {TERMINAL_PORT_DEFS.map((port) => {
                      const isConnected = snapshot.generatorPuzzle.repairedPort === port.id;
                      const locked =
                        !snapshot.generatorPuzzle.canRepair &&
                        snapshot.generatorPuzzle.repairedPort !== 'B';
                      return (
                        <button
                          key={port.id}
                          type="button"
                          onClick={() => onSelectTerminalPort(port.id)}
                          className={`flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            isConnected
                              ? 'border-[#fbbf24] bg-[#c98a22] text-[#111921]'
                              : locked
                                ? 'border-[#273f4f] bg-[#0f202c] text-[#7f9cae]'
                                : 'border-[#3b586b] bg-[#132938] text-[#e4eef5] hover:border-[#d6a34a]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <ShapeGlyph
                              shape={port.shape}
                              fill={isConnected ? '#111921' : '#9ab4c5'}
                              size={15}
                            />
                            <span>{port.label}</span>
                          </span>
                          <span
                            className={`text-[11px] ${isConnected ? 'text-[#111921]' : 'text-[#9ab4c5]'}`}
                          >
                            {isConnected ? 'Bağlandı' : port.tag}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {snapshot.generatorPuzzle.lastFeedback && (
                    <p
                      className={`mt-2 text-[11px] leading-snug ${
                        snapshot.generatorPuzzle.lastAttemptError
                          ? 'text-[#f0a56b]'
                          : 'text-[#e3cf9d]'
                      }`}
                    >
                      {snapshot.generatorPuzzle.lastFeedback}
                    </p>
                  )}
                </div>
              )}

            {/* Interactive Node Mini-Puzzle Panel (Pier Bridge / House Wall / Roadside Relays) */}
            {snapshot.nodePuzzle.openNodeId && !snapshot.generatorStarted && (
              <div
                data-testid="node-puzzle-panel"
                onPointerDown={stopBubble}
                className="pointer-events-auto mx-auto max-h-[58vh] w-[min(368px,94vw)] overflow-y-auto rounded-xl border border-[#8f7140]/85 bg-[#0a1822]/96 p-3.5 text-left"
              >
                {snapshot.nodePuzzle.openNodeId === 'node_1_start' && (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#ecd5a3]">
                          <span>Tuzlu Kablo Köprüsü</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                              snapshot.nodePuzzle.pierBridge.solved
                                ? 'border-[#d69828] bg-[#2c220f] text-[#fde68a]'
                                : 'border-[#8f522f] bg-[#281812] text-[#f0aa78]'
                            }`}
                          >
                            {snapshot.nodePuzzle.pierBridge.solved ? 'Onarıldı' : 'Hasarlı'}
                          </span>
                        </h3>
                        <p className="mt-0.5 text-[11px] text-[#9eb7c7]">
                          Boru parçalarını döndürüp girişi çıkışa bağlayın.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onCloseNodePuzzle}
                        aria-label="Bulmaca panelini kapat"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9eb7c7] hover:bg-[#173041] hover:text-[#fde68a]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <div className="flex shrink-0 flex-col items-center justify-between self-stretch py-4 text-[10px] font-semibold">
                        <span className="rounded border border-[#fbbf24]/70 bg-[#2b220e] px-1.5 py-0.5 text-[#fde68a]">
                          Giriş
                        </span>
                        <span className="text-[#456072]">·</span>
                      </div>

                      <div className="grid flex-1 grid-cols-3 gap-1.5 rounded-lg border border-[#243d4e] bg-[#0e1f2b] p-2">
                        {snapshot.nodePuzzle.pierBridge.tiles.map((tile, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onRotatePierTile(idx)}
                            disabled={snapshot.nodePuzzle.pierBridge.solved}
                            aria-label={`Boru parçası ${idx + 1} döndür`}
                            className={`flex h-[68px] items-center justify-center overflow-hidden rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                              tile.energized
                                ? 'border-[#d69828] bg-[#211c11]'
                                : 'border-[#2c4759] bg-[#122634] hover:border-[#6a889b]'
                            }`}
                          >
                            <div
                              className="transition-transform duration-200 ease-out"
                              style={{ transform: `rotate(${tile.rotation * 90}deg)` }}
                            >
                              <ConduitPipeGlyph kind={tile.kind} energized={tile.energized} />
                            </div>
                          </button>
                        ))}
                      </div>

                      <div className="flex shrink-0 flex-col items-center justify-between self-stretch py-4 text-[10px] font-semibold">
                        <span className="text-[#456072]">·</span>
                        <span
                          className={`rounded border px-1.5 py-0.5 ${
                            snapshot.nodePuzzle.pierBridge.solved
                              ? 'border-[#fbbf24] bg-[#c98a22] text-[#111921]'
                              : 'border-[#335064] bg-[#10212e] text-[#8ea9ba]'
                          }`}
                        >
                          Çıkış
                        </span>
                      </div>
                    </div>

                    {snapshot.nodePuzzle.pierBridge.solved ? (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#d69828]/80 bg-[#231d0f] px-3 py-2">
                        <span className="text-[11px] font-medium text-[#fde68a]">
                          İskele hattı açıldı! Taşan kehribar kabloları izleyin.
                        </span>
                        <button
                          type="button"
                          onClick={onCloseNodePuzzle}
                          className="min-h-[36px] shrink-0 rounded-md bg-[#f59e0b] px-3 text-xs font-semibold text-[#111921] hover:bg-[#fbbf24]"
                        >
                          Devam
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 text-center text-[11px] text-[#8fa9ba]">
                        Hamle: {snapshot.nodePuzzle.pierBridge.moveCount} · Dokununca 90° döner
                      </p>
                    )}
                  </>
                )}

                {snapshot.nodePuzzle.openNodeId === 'node_2_detour' && (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#ecd5a3]">
                          <span>Tuz Tabakası &amp; Yük Dengesi</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                              snapshot.nodePuzzle.houseWall.solved
                                ? 'border-[#d69828] bg-[#2c220f] text-[#fde68a]'
                                : 'border-[#8f522f] bg-[#281812] text-[#f0aa78]'
                            }`}
                          >
                            {snapshot.nodePuzzle.houseWall.solved ? 'Onarıldı' : 'Hasarlı'}
                          </span>
                        </h3>
                        <p className="mt-0.5 text-[11px] text-[#9eb7c7]">
                          Etiketi temizleyin ve yük göstergesini {snapshot.nodePuzzle.houseWall.targetLoad} yapın.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onCloseNodePuzzle}
                        aria-label="Bulmaca panelini kapat"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9eb7c7] hover:bg-[#173041] hover:text-[#fde68a]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Step A: Maintenance legend covered by tappable salt-crust patches */}
                    <div className="relative mt-2.5 overflow-hidden rounded-lg border border-[#3a5566] bg-[#132836] p-3">
                      <div className="text-center text-[10px] font-semibold tracking-wider text-[#b7cfde]">
                        BAKIM ETİKETİ · RENK ↔ ŞEKİL
                      </div>
                      <div className="mt-2 flex items-center justify-around gap-2 text-xs font-medium text-[#e4eef5]">
                        {MAINTENANCE_LEGEND.map((entry) => (
                          <span key={entry.shape} className="inline-flex items-center gap-1.5">
                            <ShapeGlyph
                              shape={entry.shape}
                              fill={entry.swatchHex}
                              stroke="#dce6ed"
                              size={15}
                            />
                            <span>{entry.colorName}</span>
                          </span>
                        ))}
                      </div>

                      {!snapshot.nodePuzzle.houseWall.allSaltCleared && (
                        <div className="absolute inset-0 grid grid-cols-3 grid-rows-2">
                          {snapshot.nodePuzzle.houseWall.saltCleared.map((cleared, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => onWipeHouseSalt(idx)}
                              disabled={cleared}
                              aria-label={`Tuz lekesi ${idx + 1} temizle`}
                              className={`flex items-center justify-center border border-[#5f7d8f]/35 text-[10px] font-medium transition-opacity duration-200 ${
                                cleared
                                  ? 'pointer-events-none opacity-0'
                                  : 'bg-[#b8cad6]/92 text-[#233a48] hover:bg-[#cfe0ea]'
                              }`}
                            >
                              Sil
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Step B: Analog coastal load gauge targeting 3 */}
                    <div className="mt-2.5 rounded-lg border border-[#243d4e] bg-[#0e1f2b] p-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#9cb7c8]">Hat yükü dengesi</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            snapshot.nodePuzzle.houseWall.loadMatched
                              ? 'text-[#fbbf24]'
                              : 'text-[#dce6ed]'
                          }`}
                        >
                          {snapshot.nodePuzzle.houseWall.currentLoad} / Hedef{' '}
                          {snapshot.nodePuzzle.houseWall.targetLoad}
                        </span>
                      </div>

                      {/* Gauge bar (-2 .. 7) with target tick at 3 */}
                      <div className="relative mt-2 h-3 w-full overflow-hidden rounded border border-[#2e4b5f] bg-[#0a1620]">
                        <div
                          className={`h-full transition-[width] duration-200 ${
                            snapshot.nodePuzzle.houseWall.loadMatched
                              ? 'bg-[#f59e0b]'
                              : 'bg-[#4f7c94]'
                          }`}
                          style={{
                            width: `${Math.max(
                              0,
                              Math.min(100, ((snapshot.nodePuzzle.houseWall.currentLoad + 2) / 9) * 100),
                            )}%`,
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute bottom-0 top-0 w-0.5 bg-[#fde68a]"
                          style={{ left: `${((3 + 2) / 9) * 100}%` }}
                        />
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {HOUSE_LOAD_SWITCHES.map((sw, idx) => {
                          const active = snapshot.nodePuzzle.houseWall.switches[idx];
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              onClick={() => onToggleHouseSwitch(idx)}
                              disabled={snapshot.nodePuzzle.houseWall.solved}
                              className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                                active
                                  ? 'border-[#fbbf24] bg-[#c98a22] text-[#111921]'
                                  : 'border-[#335064] bg-[#132938] text-[#dce6ed] hover:border-[#d6a34a]'
                              }`}
                            >
                              <span>{sw.label}</span>
                              <span
                                className={`text-[11px] tabular-nums ${
                                  active ? 'text-[#111921]' : 'text-[#9ab4c5]'
                                }`}
                              >
                                {sw.delta > 0 ? `+${sw.delta}` : sw.delta}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {snapshot.nodePuzzle.houseWall.solved ? (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#d69828]/80 bg-[#231d0f] px-3 py-2">
                        <span className="text-[11px] font-medium text-[#fde68a]">
                          Ev duvarı dengelendi! Sokak kenarındaki parlayan uçları izleyin.
                        </span>
                        <button
                          type="button"
                          onClick={onCloseNodePuzzle}
                          className="min-h-[36px] shrink-0 rounded-md bg-[#f59e0b] px-3 text-xs font-semibold text-[#111921] hover:bg-[#fbbf24]"
                        >
                          Devam
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center justify-center gap-3 text-[11px]">
                        <span
                          className={
                            snapshot.nodePuzzle.houseWall.allSaltCleared
                              ? 'font-medium text-[#fbbf24]'
                              : 'text-[#8fa9ba]'
                          }
                        >
                          {snapshot.nodePuzzle.houseWall.allSaltCleared
                            ? '✓ Tuz temizlendi'
                            : `Tuz: ${snapshot.nodePuzzle.houseWall.saltClearedCount}/${snapshot.nodePuzzle.houseWall.saltTotal}`}
                        </span>
                        <span aria-hidden="true" className="text-[#456072]">·</span>
                        <span
                          className={
                            snapshot.nodePuzzle.houseWall.loadMatched
                              ? 'font-medium text-[#fbbf24]'
                              : 'text-[#8fa9ba]'
                          }
                        >
                          {snapshot.nodePuzzle.houseWall.loadMatched
                            ? '✓ Yük dengeli (3)'
                            : `Hedef yük: ${snapshot.nodePuzzle.houseWall.targetLoad}`}
                        </span>
                      </div>
                    )}
                  </>
                )}

                {snapshot.nodePuzzle.openNodeId === 'node_3_generator' && (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#ecd5a3]">
                          <span>Bağlı Röleler</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                              snapshot.nodePuzzle.roadsideRelay.solved
                                ? 'border-[#d69828] bg-[#2c220f] text-[#fde68a]'
                                : 'border-[#8f522f] bg-[#281812] text-[#f0aa78]'
                            }`}
                          >
                            {snapshot.nodePuzzle.roadsideRelay.solved ? 'Onarıldı' : 'Hasarlı'}
                          </span>
                        </h3>
                        <p className="mt-0.5 text-[11px] text-[#9eb7c7]">
                          Her şalter yanındaki röleleri de çevirir; dördünü de yakın.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onCloseNodePuzzle}
                        aria-label="Bulmaca panelini kapat"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9eb7c7] hover:bg-[#173041] hover:text-[#fde68a]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 rounded-lg border border-[#243d4e] bg-[#0e1f2b] p-3">
                      <div className="grid grid-cols-4 gap-2">
                        {snapshot.nodePuzzle.roadsideRelay.levers.map((on, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onToggleRoadsideRelay(idx)}
                            disabled={snapshot.nodePuzzle.roadsideRelay.solved}
                            aria-label={`Röle ${idx + 1} değiştir`}
                            className={`flex min-h-[76px] flex-col items-center justify-between rounded-lg border p-2 transition-colors ${
                              on
                                ? 'border-[#fbbf24] bg-[#241e10] text-[#fde68a]'
                                : 'border-[#335064] bg-[#122634] text-[#9cb7c8] hover:border-[#6a889b]'
                            }`}
                          >
                            <span
                              className={`h-3 w-3 rounded-full border ${
                                on
                                  ? 'border-[#fde68a] bg-[#f59e0b]'
                                  : 'border-[#3f5d72] bg-[#0b1822]'
                              }`}
                            />
                            <span className="text-sm font-semibold tabular-nums">
                              {idx + 1}
                            </span>
                            <span className="text-[10px]">{on ? 'Açık' : 'Kapalı'}</span>
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex items-center justify-around px-3 text-[10px] text-[#6d8a9d]">
                        <span>1↔2</span>
                        <span>2↔3</span>
                        <span>3↔4</span>
                      </div>
                    </div>

                    {snapshot.nodePuzzle.roadsideRelay.solved ? (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#d69828]/80 bg-[#231d0f] px-3 py-2">
                        <span className="text-[11px] font-medium text-[#fde68a]">
                          Tüm röleler açık! Son kablo parçaları jeneratöre uzanıyor.
                        </span>
                        <button
                          type="button"
                          onClick={onCloseNodePuzzle}
                          className="min-h-[36px] shrink-0 rounded-md bg-[#f59e0b] px-3 text-xs font-semibold text-[#111921] hover:bg-[#fbbf24]"
                        >
                          Devam
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#8fa9ba] tabular-nums">
                          {snapshot.nodePuzzle.roadsideRelay.litCount}/4 açık · Hamle:{' '}
                          {snapshot.nodePuzzle.roadsideRelay.moveCount}
                        </span>
                        <button
                          type="button"
                          onClick={onResetRoadsideRelay}
                          className="min-h-[36px] rounded-md border border-[#355164] bg-[#112432] px-3 text-xs font-medium text-[#dce6ed] hover:border-[#d6a34a]"
                        >
                          Sıfırla
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Contextual near-node action trigger (suppressed during opening chapter) */}
            {!isOpeningActive &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen &&
              !snapshot.generatorStarted &&
              !snapshot.humanMemory.dialogueOpen &&
              (!snapshot.lanternOn || snapshot.lanternContext.activeLayer === 'electrical') &&
              snapshot.nodePuzzle.nearNodeId &&
              snapshot.nodePuzzle.nearNodeLabel && (
                <div className="flex justify-center" onPointerDown={stopBubble}>
                  {snapshot.nodePuzzle.nearNodeAlreadySolved ? (
                    <span className="pointer-events-none rounded-lg border border-[#5f4d28] bg-[#171d1e]/92 px-3 py-2 text-xs font-medium text-[#d8c498]">
                      {snapshot.nodePuzzle.nearNodeLabel} bağlandı
                    </span>
                  ) : snapshot.nodePuzzle.nearNodeLockedByOrder ? (
                    <span className="pointer-events-none rounded-lg border border-[#324d5f] bg-[#0a1822]/92 px-3 py-2 text-xs text-[#9cb7c8]">
                      Önce {snapshot.nextNodeLabel ?? 'önceki noktayı'} çözün
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenNodePuzzle(snapshot.nodePuzzle.nearNodeId ?? undefined)}
                      className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg bg-[#f59e0b] px-4 py-2.5 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a]"
                    >
                      <Wrench className="h-4 w-4 shrink-0" />
                      <span>Bulmacayı aç: {snapshot.nodePuzzle.nearNodeLabel}</span>
                    </button>
                  )}
                </div>
              )}

            {/* Subtle grounded clue inspection note when near a discovered/nearby prop */}
            {!isOpeningActive &&
              !snapshot.generatorPuzzle.panelOpen &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.nodePuzzle.nearNodeId &&
              !snapshot.nearGenerator &&
              snapshot.generatorPuzzle.nearClueLabel &&
              snapshot.generatorPuzzle.nearClueDetail &&
              !snapshot.generatorStarted && (
                <div className="pointer-events-none mx-auto w-[min(350px,92vw)] rounded-lg border border-[#324d5f] bg-[#0a1822]/90 px-3 py-2 text-center">
                  <div className="text-[11px] font-semibold text-[#e5cf9e]">
                    {snapshot.generatorPuzzle.nearClueLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#bfd2de]">
                    {snapshot.generatorPuzzle.nearClueDetail}
                  </div>
                </div>
              )}

            {/* Neutral observation notice after player explicitly logs a physical trace */}
            {snapshot.notebook.lastLoggedNotice &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen && (
                <div
                  onPointerDown={stopBubble}
                  role="status"
                  className="pointer-events-auto mx-auto flex w-[min(356px,92vw)] items-start gap-2.5 rounded-lg border border-[#b48940]/80 bg-[#0b1b26]/95 px-3 py-2.5 text-left"
                >
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#fbbf24]" />
                  <div className="flex-1">
                    <div className="text-[11px] font-semibold text-[#fde68a]">
                      Deftere eklendi: {snapshot.notebook.lastLoggedNotice.title}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#c6d7e2]">
                      {snapshot.notebook.lastLoggedNotice.observation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissNotebookNotice}
                    aria-label="Notu kapat"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#9db6c6] hover:bg-[#163042] hover:text-[#fde68a]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

            {/* Contextual physical trace inspection trigger (Type C activeLayer === 'physical') */}
            {!snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen &&
              !snapshot.humanMemory.dialogueOpen &&
              showLanternControls &&
              snapshot.lanternOn &&
              snapshot.lanternContext.activeLayer === 'physical' &&
              snapshot.notebook.activeInspectTarget && (
                <div className="flex justify-center" onPointerDown={stopBubble}>
                  {snapshot.notebook.activeInspectTarget.alreadyLogged ? (
                    <span className="pointer-events-none rounded-lg border border-[#3a5566] bg-[#0c1d28]/90 px-3 py-1.5 text-[11px] text-[#b9ccd8]">
                      {snapshot.notebook.activeInspectTarget.title} · defterde kayıtlı
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={onInspectTrace}
                      className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg border border-[#c79338] bg-[#162d3d]/95 px-3.5 py-2 text-xs font-semibold text-[#f7e2a8] transition-colors hover:border-[#fbbf24] hover:bg-[#1e3b4e] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] sm:text-sm"
                    >
                      <Search className="h-4 w-4 shrink-0 text-[#fbbf24]" />
                      <span>İzi incele: {snapshot.notebook.activeInspectTarget.title}</span>
                    </button>
                  )}
                </div>
              )}

            {/* Subtle non-blocking atmospheric caption during a brief Spatial Memory echo */}
            {snapshot.spatialMemory.activeEchoCaption &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen && (
                <div
                  role="status"
                  className="pointer-events-none mx-auto w-[min(356px,92vw)] rounded-lg border border-[#8e7d5a]/75 bg-[#0a1822]/88 px-3.5 py-2 text-center"
                >
                  <div className="text-[11px] font-medium text-[#e4d2a8]">
                    {snapshot.spatialMemory.activeEchoTitle}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#cdd7dd]">
                    {snapshot.spatialMemory.activeEchoCaption}
                  </p>
                </div>
              )}

            {/* Contextual Spatial Memory anchor prompt (Type C activeLayer === 'spatial') */}
            {!isOpeningActive &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen &&
              !snapshot.humanMemory.dialogueOpen &&
              !snapshot.spatialMemory.activeEchoCaption &&
              snapshot.lanternOn &&
              snapshot.lanternContext.activeLayer === 'spatial' &&
              snapshot.spatialMemory.nearbyAnchorId &&
              snapshot.spatialMemory.nearbyAnchorTitle && (
                <div className="flex justify-center" onPointerDown={stopBubble}>
                  <button
                    type="button"
                    onClick={onTriggerSpatialEcho}
                    className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg border border-[#a89468] bg-[#132634]/95 px-3.5 py-2 text-xs font-medium text-[#ede0bf] transition-colors hover:border-[#d8c196] hover:bg-[#1a3345] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e4d2a8] sm:text-sm"
                  >
                    <Flame className="h-4 w-4 shrink-0 text-[#d8c196]" />
                    <span>
                      {snapshot.spatialMemory.nearbyAlreadyExperienced
                        ? `Yankıyı tekrar hisset: ${snapshot.spatialMemory.nearbyAnchorTitle}`
                        : `Yankıyı hisset: ${snapshot.spatialMemory.nearbyAnchorTitle}`}
                    </span>
                  </button>
                </div>
              )}

            {/* Non-blocking Stage 4 Human Memory dialogue card */}
            {snapshot.humanMemory.dialogueOpen &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen && (
                <div
                  onPointerDown={stopBubble}
                  role="dialog"
                  aria-label={snapshot.humanMemory.activeSpeakerName ?? 'Mahalle Sakini'}
                  className="pointer-events-auto mx-auto w-[min(360px,92vw)] rounded-xl border border-[#4a6578] bg-[#0b1a25]/95 p-3.5 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[#f0dca8]">
                      {snapshot.humanMemory.activeSpeakerName}
                    </span>
                    <button
                      type="button"
                      onClick={onCloseHumanDialogue}
                      aria-label="Konuşmayı kapat"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#9db6c6] hover:bg-[#163042] hover:text-[#fde68a]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#d3e0e8]">
                    {snapshot.humanMemory.activeLine}
                  </p>
                  {!snapshot.humanMemory.evidenceAsked && (
                    <div className="mt-2.5 border-t border-[#243d4d] pt-2">
                      {snapshot.humanMemory.evidenceUnlocked &&
                      snapshot.humanMemory.evidencePromptLabel ? (
                        <button
                          type="button"
                          onClick={onAskHumanAboutEvidence}
                          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#c79338] bg-[#162d3d] px-3 py-1.5 text-xs font-semibold text-[#f7e2a8] transition-colors hover:border-[#fbbf24] hover:bg-[#1e3b4e]"
                        >
                          <Search className="h-3.5 w-3.5 shrink-0 text-[#fbbf24]" />
                          <span>{snapshot.humanMemory.evidencePromptLabel}</span>
                        </button>
                      ) : (
                        <p className="text-[11px] text-[#8faaba]">
                          Defterde ilgili bir gözlem varsa burada soru sorulabilir.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

            {/* Contextual prompt to talk to the nearby resident (Type C activeLayer === 'human') */}
            {!isOpeningActive &&
              !snapshot.humanMemory.dialogueOpen &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen &&
              !snapshot.spatialMemory.activeEchoCaption &&
              snapshot.lanternContext.activeLayer === 'human' &&
              snapshot.humanMemory.nearbyResidentId &&
              snapshot.humanMemory.nearbyResidentName && (
                <div className="flex justify-center" onPointerDown={stopBubble}>
                  <button
                    type="button"
                    onClick={onOpenHumanDialogue}
                    className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg border border-[#5a7d91] bg-[#122634]/95 px-3.5 py-2 text-xs font-medium text-[#e4edf2] transition-colors hover:border-[#d8c196] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e4d2a8] sm:text-sm"
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-[#d8c196]" />
                    <span>Konuş: {snapshot.humanMemory.nearbyResidentName}</span>
                  </button>
                </div>
              )}

            {/* Read-only Stage 5 Electrical/Mechanical Trace status readout (no puzzle spoilers) */}
            {!isOpeningActive &&
              snapshot.electricalReading.active &&
              snapshot.electricalReading.detail &&
              snapshot.lanternContext.activeLayer === 'electrical' &&
              !snapshot.nodePuzzle.openNodeId &&
              !snapshot.generatorPuzzle.panelOpen &&
              !snapshot.humanMemory.dialogueOpen && (
                <div className="pointer-events-none mx-auto w-[min(340px,90vw)] rounded-md border border-[#5b533b]/75 bg-[#0b1822]/86 px-3 py-1.5 text-center">
                  <span className="text-[11px] font-medium text-[#e4cfa0]">
                    {snapshot.electricalReading.label}:
                  </span>{' '}
                  <span className="text-[11px] text-[#cbd7df]">
                    {snapshot.electricalReading.detail}
                  </span>
                </div>
              )}

            {!isOpeningActive &&
              snapshot.nearGenerator &&
              !snapshot.generatorStarted &&
              !snapshot.humanMemory.dialogueOpen &&
              (!snapshot.lanternOn || snapshot.lanternContext.activeLayer === 'electrical') && (
              <div className="flex flex-wrap justify-center gap-2" onPointerDown={stopBubble}>
                {snapshot.generatorPuzzle.repairedPort === 'B' ? (
                  <button
                    type="button"
                    onClick={onActivateGenerator}
                    className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg bg-[#f59e0b] px-4 py-2.5 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a]"
                  >
                    <Power className="h-4 w-4 shrink-0" />
                    <span>Jeneratörü çalıştır</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleTerminalPanel()}
                      className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg border border-[#b48940] bg-[#162d3d]/95 px-3.5 py-2 text-xs font-semibold text-[#f0dca8] transition-colors hover:border-[#fbbf24] whitespace-nowrap sm:text-sm"
                    >
                      <Wrench className="h-4 w-4 shrink-0" />
                      <span>
                        {snapshot.generatorPuzzle.panelOpen
                          ? 'Paneli gizle'
                          : 'Bağlantı kutusu'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onTryStartGenerator}
                      className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg border border-[#345063] bg-[#0e202c]/95 px-3.5 py-2 text-xs font-medium text-[#b5cad7] transition-colors hover:border-[#f59e0b]/60 whitespace-nowrap sm:text-sm"
                    >
                      <Power className="h-4 w-4 shrink-0" />
                      <span>Çalıştırmayı dene</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Opening Stage 5: Dormant brass Anı Feneri pickup */}
            {isOpeningActive && opening.canPickUpLantern && (
              <div className="flex justify-center" onPointerDown={stopBubble}>
                <button
                  type="button"
                  data-testid="pickup-lantern-button"
                  onClick={onPickUpOpeningLantern}
                  className="pointer-events-auto flex min-h-[48px] items-center gap-2 rounded-lg border border-[#fde68a]/65 bg-[#f59e0b] px-5 py-2.5 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] active:bg-[#d97706] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a]"
                >
                  <Lightbulb className="h-4 w-4 shrink-0" />
                  <span>Feneri al</span>
                </button>
              </div>
            )}

            {/* Non-blocking pickup / Cep confirmation toast shown outside inventory drawer */}
            {!inventoryOpen && snapshot.inventory.lastNotice && (
              <div
                role="status"
                data-testid="inventory-toast"
                onPointerDown={stopBubble}
                className="pointer-events-auto mx-auto flex w-[min(340px,92vw)] items-start justify-between gap-2 rounded-lg border border-[#b48940]/75 bg-[#091823]/92 px-3 py-2 text-left"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium leading-snug text-[#f3e2b2]">
                    {snapshot.inventory.lastNotice}
                  </p>
                  {isOpeningActive && opening.lanternFound && !snapshot.lanternOn && (
                    <p className="mt-0.5 text-[11px] leading-snug text-[#b5cad7]">
                      Elinize almak için sağ alttaki “Feneri çıkar” düğmesine dokunun.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClearInventoryNotice}
                  aria-label="Bildirimi kapat"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#9cb7c8] hover:text-[#fde68a]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Melahat safe-haven multi-line dialogue card (opening welcome + revisit greetings) */}
            {isPlayable && snapshot.melahatHaven.dialogueOpen && snapshot.melahatHaven.dialogueLine && (
              <div
                onPointerDown={stopBubble}
                role="dialog"
                aria-label="Melahat"
                className="pointer-events-auto mx-auto w-[min(356px,92vw)] rounded-xl border border-[#b48940]/85 bg-[#0b1a25]/96 p-4 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#f3dca0]">Melahat</div>
                  <button
                    type="button"
                    onClick={onCloseMelahatDialogue}
                    aria-label="Diyaloğu kapat"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9bb3c2] transition-colors hover:text-[#f0dca8]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#e1eaf0]">
                  {snapshot.melahatHaven.dialogueLine}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#8fa7b6]">
                    {snapshot.melahatHaven.dialogueStep + 1} / {snapshot.melahatHaven.dialogueTotal}
                  </span>
                  <div className="flex items-center gap-2">
                    {snapshot.melahatHaven.dialogueMode === 'opening' &&
                      snapshot.melahatHaven.dialogueStep + 1 < snapshot.melahatHaven.dialogueTotal && (
                        <button
                          type="button"
                          onClick={onFinishOpeningChapter}
                          className="flex min-h-[48px] items-center justify-center rounded-lg border border-[#3a5566] bg-[#10222f] px-3 text-xs font-medium text-[#cbd9e3] transition-colors hover:border-[#b48940]/70"
                        >
                          Mahalleye dön
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={onAdvanceMelahatDialogue}
                      className="flex min-h-[48px] items-center justify-center rounded-lg bg-[#f59e0b] px-4 py-2 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a]"
                    >
                      {snapshot.melahatHaven.dialogueStep + 1 < snapshot.melahatHaven.dialogueTotal
                        ? 'Devam'
                        : snapshot.melahatHaven.dialogueMode === 'opening'
                          ? 'Mahalleye dön'
                          : 'Kapat'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Narrative caption during opening chapter OR regular bottom hint */}
            {isOpeningActive ? (
              opening.stageCaption && (
                <p className="pointer-events-none mx-auto max-w-[min(328px,88vw)] rounded-md bg-[#07131c]/62 px-3 py-1 text-center text-[12px] leading-snug text-[#e2ecf3]">
                  {opening.stageCaption}
                </p>
              )
            ) : (
              <p className="pointer-events-none mx-auto max-w-[min(352px,90vw)] rounded-md bg-[#07131c]/54 px-2.5 py-1 text-center text-[11px] leading-snug text-[#cbdbe6]">
                {snapshot.hintText}
              </p>
            )}

            {/* Opening Stage 1-2 minimal non-blocking skip affordance */}
            {isOpeningActive && opening.canSkipIntroBeat && (
              <div className="flex justify-end" onPointerDown={stopBubble}>
                <button
                  type="button"
                  onClick={onSkipOpeningIntro}
                  className="pointer-events-auto min-h-[48px] rounded-lg border border-[#3a5566] bg-[#0b1923]/88 px-4 text-xs font-medium text-[#dce6ed] transition-colors hover:border-[#fbbf24]/70 hover:text-[#fde68a]"
                >
                  Geç
                </button>
              </div>
            )}

            {/* Bottom ergonomic dual-thumb row (hidden while Envanter is open to prevent accidental movement) */}
            {openingHasControl && !inventoryOpen && (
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

                {/* Right-side thumb controls: safe-haven door/rest/talk + lantern (zero overlap with left joystick) */}
                {(showLanternControls ||
                  (!snapshot.melahatHaven.dialogueOpen &&
                    !snapshot.humanMemory.dialogueOpen &&
                    (snapshot.melahatHaven.nearDoor ||
                      snapshot.melahatHaven.nearDivan ||
                      snapshot.melahatHaven.resting ||
                      snapshot.melahatHaven.nearMelahat))) && (
                  <div className="pointer-events-auto flex flex-col items-end gap-2" onPointerDown={stopBubble}>
                    {!snapshot.melahatHaven.dialogueOpen &&
                      !snapshot.humanMemory.dialogueOpen &&
                      snapshot.melahatHaven.nearDoor &&
                      !snapshot.melahatHaven.resting && (
                        <button
                          type="button"
                          data-testid="melahat-door-button"
                          onClick={onToggleMelahatDoor}
                          className="flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-lg border border-[#4c697a] bg-[#0f2230]/94 px-3.5 text-sm font-medium text-[#e1eaf0] transition-colors hover:border-[#fbbf24]/80 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
                        >
                          {snapshot.melahatHaven.doorOpen ? (
                            <DoorClosed className="h-4 w-4 shrink-0 text-[#f3dca0]" />
                          ) : (
                            <DoorOpen className="h-4 w-4 shrink-0 text-[#f3dca0]" />
                          )}
                          <span>{snapshot.melahatHaven.doorOpen ? 'Kapıyı kapat' : 'Kapıyı aç'}</span>
                        </button>
                      )}
                    {!snapshot.melahatHaven.dialogueOpen &&
                      !snapshot.humanMemory.dialogueOpen &&
                      (snapshot.melahatHaven.nearDivan || snapshot.melahatHaven.resting) && (
                        <button
                          type="button"
                          onClick={onToggleMelahatRest}
                          className="flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-lg border border-[#b48940]/80 bg-[#152836]/95 px-3.5 text-sm font-medium text-[#f3dca0] transition-colors hover:border-[#fbbf24] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
                        >
                          <Sofa className="h-4 w-4 shrink-0" />
                          <span>{snapshot.melahatHaven.resting ? 'Kalk' : 'Dinlen'}</span>
                        </button>
                      )}
                    {!snapshot.melahatHaven.dialogueOpen &&
                      !snapshot.humanMemory.dialogueOpen &&
                      snapshot.melahatHaven.nearMelahat &&
                      !snapshot.melahatHaven.resting && (
                        <button
                          type="button"
                          onClick={onOpenMelahatDialogue}
                          className="flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-lg border border-[#b48940]/85 bg-[#162d3d]/95 px-3.5 text-sm font-semibold text-[#f3dca0] transition-colors hover:border-[#fbbf24] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
                        >
                          <MessageSquare className="h-4 w-4 shrink-0" />
                          <span>Konuş: Melahat</span>
                        </button>
                      )}
                    {showLanternControls && (
                      <>
                        {snapshot.autoLanternMode.active && snapshot.autoLanternMode.label ? (
                          <span
                            data-testid="auto-lantern-mode-label"
                            className={`pointer-events-none text-[10px] font-medium tracking-wide ${
                              snapshot.autoLanternMode.mode === 'memory'
                                ? 'text-[#ede0c8]'
                                : snapshot.autoLanternMode.mode === 'trace'
                                  ? 'text-[#fbbf24]'
                                  : 'text-[#d9c39b]'
                            }`}
                          >
                            {snapshot.autoLanternMode.label}
                          </span>
                        ) : (
                          <span className="pointer-events-none text-[10px] text-[#9bb4c5]">
                            Sağ alanı sürükle: kamera
                          </span>
                        )}
                        <button
                          type="button"
                          data-testid="lantern-toggle-button"
                          aria-label={snapshot.lanternOn ? 'Anı Fenerini cebe koy' : 'Anı Fenerini cepten çıkar'}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            suppressNextLanternClickRef.current = false;
                            lanternGestureRef.current = {
                              pointerId: e.pointerId,
                              startX: e.clientX,
                              startY: e.clientY,
                              startMs: performance.now(),
                            };
                            e.currentTarget.setPointerCapture(e.pointerId);
                          }}
                          onPointerUp={(e) => {
                            e.stopPropagation();
                            const g = lanternGestureRef.current;
                            if (!g || g.pointerId !== e.pointerId) return;
                            lanternGestureRef.current = null;
                            suppressNextLanternClickRef.current = true;
                            const gesture = classifyLanternButtonGesture({
                              dx: e.clientX - g.startX,
                              dy: e.clientY - g.startY,
                              durationMs: performance.now() - g.startMs,
                            });
                            if (gesture === 'toggle_lantern') {
                              onToggleLantern();
                            }
                          }}
                          onPointerCancel={(e) => {
                            if (lanternGestureRef.current?.pointerId === e.pointerId) {
                              lanternGestureRef.current = null;
                              suppressNextLanternClickRef.current = true;
                            }
                          }}
                          onLostPointerCapture={() => {
                            lanternGestureRef.current = null;
                          }}
                          onClick={() => {
                            if (suppressNextLanternClickRef.current) {
                              suppressNextLanternClickRef.current = false;
                              return;
                            }
                            onToggleLantern();
                          }}
                          className={`flex min-h-[48px] min-w-[48px] touch-none select-none items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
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
                          <span>{snapshot.lanternOn ? 'Cebe koy' : 'Feneri çıkar'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={!snapshot.lanternOn}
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
                          className={`flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] ${
                            !snapshot.lanternOn
                              ? 'cursor-not-allowed border-[#243947] bg-[#0e1e29]/85 text-[#6d8798]'
                              : snapshot.lanternFocused
                                ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                                : 'border-[#335064] bg-[#0e202c]/90 text-[#e7eef3] hover:border-[#f59e0b]/70'
                          }`}
                        >
                          <Flame className="h-4 w-4 shrink-0" />
                          <span>{snapshot.lanternFocused ? 'Fener güçlü' : 'Feneri büyüt'}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Unified Portrait Mobile Inventory Drawer (Cep + Çanta) — locks movement & camera while open */}
      {inventoryOpen && (
        <div
          className="safe-modal pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040c14]/72"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) {
              onSetInventoryOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Envanter"
            data-testid="inventory-panel"
            onPointerDown={stopBubble}
            className="flex max-h-[82vh] w-[min(392px,96vw)] flex-col rounded-xl border border-[#3a576a] bg-[#0b1a25]/97 text-left"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#243d4d] px-4 py-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#fde68a]">Envanter</h2>
                <p className="text-[11px] text-[#9ab4c5]">
                  Kapasite: {snapshot.inventory.capacityPolicyLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSetInventoryOpen(false)}
                aria-label="Envanteri kapat"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2a4354] bg-[#102433] text-[#dce6ed] transition-colors hover:border-[#fbbf24] hover:text-[#fde68a]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Active held-item status strip (strictly separate from Cep/Çanta storage) */}
            <div className="flex items-center justify-between gap-2 border-b border-[#203645] bg-[#0e202c] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <Hand className="h-4 w-4 shrink-0 text-[#fbbf24]" />
                {snapshot.inventory.heldItemName ? (
                  <span className="truncate text-[#f3e2b2]">
                    Elde: <strong className="font-semibold">{snapshot.inventory.heldItemName}</strong>
                  </span>
                ) : (
                  <span className="truncate text-[#9ab4c5]">Eller boş</span>
                )}
              </div>
              {snapshot.inventory.heldItemId && (
                <button
                  type="button"
                  onClick={onReleaseHeldItem}
                  className="flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-[#c79338] bg-[#1b3242] px-3 text-xs font-medium text-[#fde68a] transition-colors hover:border-[#fbbf24] hover:bg-[#244156]"
                >
                  {snapshot.inventory.heldItemSection === 'cep' ? 'Cebe koy' : 'Çantaya koy'}
                </button>
              )}
            </div>

            {/* Section Tabs: Cep / Çanta */}
            <div role="tablist" aria-label="Envanter bölümleri" className="grid grid-cols-2 gap-2 px-4 pt-3">
              {([
                { id: 'cep' as const, label: 'Cep', count: snapshot.inventory.pocketItems.length },
                { id: 'canta' as const, label: 'Çanta', count: snapshot.inventory.bagItems.length },
              ]).map((tab) => {
                const active = inventoryTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`inventory-tab-${tab.id}`}
                    onClick={() => setInventoryTab(tab.id)}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors ${
                      active
                        ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                        : 'border-[#2f4b5e] bg-[#102433] text-[#d5e2ea] hover:border-[#b48940]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                        active ? 'bg-[#111921]/20 text-[#111921]' : 'bg-[#193345] text-[#9ec0d4]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Visible transfer/lock notice */}
            {snapshot.inventory.lastNotice && (
              <div
                role="status"
                className="mx-4 mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-[#3a596c] bg-[#132938] px-3 py-2 text-[11px] text-[#dce8f0]"
              >
                <span className="leading-snug">{snapshot.inventory.lastNotice}</span>
                <button
                  type="button"
                  onClick={onClearInventoryNotice}
                  aria-label="Bildirimi kapat"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#9cb7c8] hover:text-[#fde68a]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Item list for selected section */}
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {(() => {
                const items =
                  inventoryTab === 'cep'
                    ? snapshot.inventory.pocketItems
                    : snapshot.inventory.bagItems;
                if (items.length === 0) {
                  return (
                    <p className="rounded-lg border border-dashed border-[#2c4657] bg-[#0e1f2b] px-3 py-5 text-center text-xs leading-relaxed text-[#9db6c6]">
                      {inventoryTab === 'cep'
                        ? 'Cep bölümünde henüz eşya yok. Anı Feneri bulunduğunda burada saklanır.'
                        : 'Çanta bölümünde henüz eşya yok.'}
                    </p>
                  );
                }

                return (
                  <ul className="space-y-2.5">
                    {items.map((item) => {
                      const otherSection: InventorySection = item.section === 'cep' ? 'canta' : 'cep';
                      const otherLabel = otherSection === 'cep' ? 'Cebe taşı' : 'Çantaya taşı';
                      const storedLabel = item.section === 'cep' ? 'Cepte' : 'Çantada';
                      return (
                        <li
                          key={item.id}
                          data-testid={`inventory-item-${item.id}`}
                          className={`rounded-xl border p-3 ${
                            item.held
                              ? 'border-[#fbbf24] bg-[#172c3a]'
                              : 'border-[#274152] bg-[#102331]'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
                                item.icon === 'lantern'
                                  ? 'border-[#b48940]/80 bg-[#231d12] text-[#fbbf24]'
                                  : 'border-[#3a5c73] bg-[#132938] text-[#dce6ed]'
                              }`}
                            >
                              {item.icon === 'lantern' ? (
                                <Flame className="h-5 w-5" />
                              ) : (
                                <BookOpen className="h-5 w-5" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="text-sm font-semibold text-[#f1e1b5]">
                                  {item.name}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                    item.held
                                      ? 'border-[#fbbf24] bg-[#f59e0b]/20 text-[#fde68a]'
                                      : 'border-[#324f63] bg-[#0c1b26] text-[#9eb9ca]'
                                  }`}
                                >
                                  {item.held ? 'Elde' : storedLabel}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-snug text-[#c0d2de]">
                                {item.description}
                              </p>
                              {item.id === 'gozlem_defteri' && (
                                <p className="mt-1 text-[11px] tabular-nums text-[#9eb9ca]">
                                  {snapshot.notebook.loggedCount} / {snapshot.notebook.totalTraceCount} gözlem kayıtlı
                                </p>
                              )}
                              {item.lockedToSection && item.lockedReason && (
                                <p className="mt-1 text-[11px] text-[#8da8b9]">
                                  {item.lockedReason}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            {item.holdable && (
                              <button
                                type="button"
                                onClick={() =>
                                  item.held ? onReleaseHeldItem() : onHoldInventoryItem(item.id)
                                }
                                className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                  item.held
                                    ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921] hover:bg-[#fbbf24]'
                                    : 'border-[#c79338] bg-[#162d3d] text-[#fde68a] hover:border-[#fbbf24] hover:bg-[#1e3a4e]'
                                }`}
                              >
                                <Hand className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                  {item.held
                                    ? item.section === 'cep'
                                      ? 'Cebe koy'
                                      : 'Çantaya koy'
                                    : 'Eline al'}
                                </span>
                              </button>
                            )}

                            {item.id === 'gozlem_defteri' && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSetInventoryOpen(false);
                                  setNotebookOpen(true);
                                }}
                                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#3a596c] bg-[#112432] px-3 text-xs font-medium text-[#e4eef5] transition-colors hover:border-[#b48940] whitespace-nowrap"
                              >
                                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                                <span>Defteri aç</span>
                              </button>
                            )}

                            {!item.lockedToSection && (
                              <button
                                type="button"
                                onClick={() => onMoveInventoryItem(item.id, otherSection)}
                                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#2f4a5d] bg-[#0e1f2b] px-3 text-xs font-medium text-[#cbd9e3] transition-colors hover:border-[#8da8b9] whitespace-nowrap"
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
                                <span>{otherLabel}</span>
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

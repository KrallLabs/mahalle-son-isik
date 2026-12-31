import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  finishBackendRun,
  recordBackendCheckpoint,
  recordBackendEvent,
  startBackendRun,
} from './game/api';
import { CoastalStreetEngine } from './game/engine';
import {
  createInitialGeneratorPuzzleState,
  TerminalPortId,
} from './game/generatorPuzzle';
import {
  createInitialNodePuzzleSnapshot,
  RouteNodeId,
} from './game/nodePuzzles';
import { createIdleElectricalReading } from './game/electricalMemoryAdapter';
import { createEmptyFieldNotebookSnapshot } from './game/fieldNotebook';
import { createInitialHumanMemorySnapshot } from './game/humanMemory';
import {
  createEmptyInventorySnapshot,
  InventoryItemId,
  InventorySection,
} from './game/inventory';
import {
  createEmptyLanternContextSnapshot,
  createIdleAutoLanternModeSnapshot,
} from './game/memoryLantern';
import { createInactiveOpeningSnapshot } from './game/openingChapter';
import { createInitialSpatialMemorySnapshot } from './game/spatialMemory';
import {
  DEFAULT_CAMERA_PITCH,
  DEFAULT_CAMERA_SENSITIVITY,
} from './game/simulation';
import { CharacterGender, GameSnapshot, MoveInput } from './game/types';

const GENDER_STORAGE_KEY = 'mahalle_son_isik_gender';

function loadSavedGender(): CharacterGender {
  try {
    const val = window.localStorage.getItem(GENDER_STORAGE_KEY);
    return val === 'female' ? 'female' : 'male';
  } catch {
    return 'male';
  }
}

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'title',
  characterGender: 'male',
  completionDismissed: false,
  cameraYaw: 0,
  cameraPitch: DEFAULT_CAMERA_PITCH,
  cameraSensitivity: DEFAULT_CAMERA_SENSITIVITY,
  currentZone: 'street',
  currentZoneLabel: 'Sahil Sokağı',
  lightingZones: {
    street: false,
    house: false,
    pier: false,
  },
  discoveredCount: 0,
  totalNodes: 3,
  nextNodeLabel: 'İskele Bağlantısı',
  nodes: [],
  nearGenerator: false,
  canActivateGenerator: false,
  nearBarrier: false,
  lanternOn: false,
  lanternFocused: false,
  generatorStarted: false,
  lampLit: false,
  powerProgress: 0,
  hintText: 'İlk kablo noktası iskelede. Anı Feneri ile iskeledeki bağlantı kutusuna gidin.',
  muted: false,
  runId: null,
  apiSyncError: null,
  contextLost: false,
  generatorPuzzle: {
    ...createInitialGeneratorPuzzleState(),
    cluesFoundCount: 0,
    totalClues: 3,
    canRepair: false,
    panelOpen: false,
    nearClueLabel: null,
    nearClueDetail: null,
  },
  nodePuzzle: createInitialNodePuzzleSnapshot(),
  notebook: createEmptyFieldNotebookSnapshot(),
  spatialMemory: createInitialSpatialMemorySnapshot(),
  humanMemory: createInitialHumanMemorySnapshot(),
  electricalReading: createIdleElectricalReading(),
  lanternContext: createEmptyLanternContextSnapshot(),
  autoLanternMode: createIdleAutoLanternModeSnapshot(),
  opening: createInactiveOpeningSnapshot(false),
  melahatHaven: {
    inside: false,
    floor: 0,
    doorOpen: true,
    nearDoor: false,
    resting: false,
    nearDivan: false,
    nearMelahat: false,
    dialogueOpen: false,
    dialogueMode: 'opening',
    dialogueLine: null,
    dialogueStep: 0,
    dialogueTotal: 3,
  },
  inventory: createEmptyInventorySnapshot(),
};

function makeFinishRequestId(): string {
  try {
    return `finish_${crypto.randomUUID()}`;
  } catch {
    return `finish_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CoastalStreetEngine | null>(null);
  const runIdRef = useRef<string | null>(null);
  const runEpochRef = useRef(0);
  const finishRequestIdRef = useRef<string>(makeFinishRequestId());
  const sentCheckpointsRef = useRef<Set<string>>(new Set());
  const finishSentRef = useRef(false);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CoastalStreetEngine(container, {
      onSnapshot: (next) => {
        setSnapshot(next);
      },
      onNodeDiscovered: ({ seq, id, label }) => {
        const epoch = runEpochRef.current;
        const activeRunId = runIdRef.current;
        const key = `${epoch}:${seq}:${id}`;
        if (!activeRunId || sentCheckpointsRef.current.has(key)) return;
        sentCheckpointsRef.current.add(key);

        void recordBackendCheckpoint(activeRunId, seq, id, label).then((result) => {
          if (epoch !== runEpochRef.current) return;
          if (!result.ok) {
            sentCheckpointsRef.current.delete(key);
            engineRef.current?.setApiSyncError(result.error);
          } else {
            engineRef.current?.setApiSyncError(null);
          }
        });
      },
      onPuzzleEvent: (eventId, eventType, payload) => {
        const epoch = runEpochRef.current;
        const activeRunId = runIdRef.current;
        if (!activeRunId) return;
        void recordBackendEvent(activeRunId, eventId, eventType, payload).then((result) => {
          if (epoch !== runEpochRef.current) return;
          if (!result.ok) {
            engineRef.current?.setApiSyncError(result.error);
          }
        });
      },
      onLampLit: () => {
        const epoch = runEpochRef.current;
        const activeRunId = runIdRef.current;
        if (!activeRunId || finishSentRef.current) return;
        finishSentRef.current = true;

        void finishBackendRun(activeRunId, finishRequestIdRef.current).then((result) => {
          if (epoch !== runEpochRef.current) return;
          if (!result.ok) {
            finishSentRef.current = false;
            engineRef.current?.setApiSyncError(result.error);
          } else {
            engineRef.current?.setApiSyncError(null);
          }
        });
      },
    });
    engineRef.current = engine;
    const savedGender = loadSavedGender();
    if (savedGender !== 'male') {
      engine.setCharacterGender(savedGender);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const beginRunTracking = useCallback(() => {
    runEpochRef.current += 1;
    const epoch = runEpochRef.current;
    runIdRef.current = null;
    sentCheckpointsRef.current.clear();
    finishSentRef.current = false;
    finishRequestIdRef.current = makeFinishRequestId();
    engineRef.current?.setRunId(null);
    engineRef.current?.setApiSyncError(null);

    void startBackendRun().then((result) => {
      if (epoch !== runEpochRef.current) return;
      if (result.ok && result.data) {
        runIdRef.current = result.data;
        engineRef.current?.setRunId(result.data);
        engineRef.current?.setApiSyncError(null);
      } else {
        engineRef.current?.setApiSyncError(result.error);
      }
    });
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
    beginRunTracking();
  }, [beginRunTracking]);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
    beginRunTracking();
  }, [beginRunTracking]);

  const handleSelectGender = useCallback((gender: CharacterGender) => {
    try {
      window.localStorage.setItem(GENDER_STORAGE_KEY, gender);
    } catch {
      // Ignore storage failures in private browsing modes
    }
    engineRef.current?.setCharacterGender(gender);
  }, []);

  const handleMove = useCallback((input: MoveInput) => {
    engineRef.current?.setTouchMove(input);
  }, []);

  const handleCameraDrag = useCallback((deltaX: number, deltaY: number) => {
    engineRef.current?.addCameraDrag(deltaX, deltaY);
  }, []);

  const handleCameraSensitivityChange = useCallback((value: number) => {
    engineRef.current?.setCameraSensitivity(value);
  }, []);

  const handleDismissCompletion = useCallback(() => {
    engineRef.current?.dismissCompletion();
  }, []);

  const handleToggleLantern = useCallback(() => {
    engineRef.current?.toggleLantern();
  }, []);

  const handleLanternFocus = useCallback((focused: boolean) => {
    engineRef.current?.setLanternFocus(focused);
  }, []);

  const handleToggleTerminalPanel = useCallback((open?: boolean) => {
    engineRef.current?.toggleTerminalPanel(open);
  }, []);

  const handleTryStartGenerator = useCallback(() => {
    engineRef.current?.tryStartGenerator();
  }, []);

  const handleSelectTerminalPort = useCallback((portId: TerminalPortId) => {
    engineRef.current?.selectTerminalPort(portId);
  }, []);

  const handleActivateGenerator = useCallback(() => {
    engineRef.current?.activateGenerator();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleOpenNodePuzzle = useCallback((nodeId?: RouteNodeId) => {
    engineRef.current?.openNodePuzzle(nodeId);
  }, []);

  const handleCloseNodePuzzle = useCallback(() => {
    engineRef.current?.closeNodePuzzle();
  }, []);

  const handleRotatePierTile = useCallback((index: number) => {
    engineRef.current?.rotatePierTile(index);
  }, []);

  const handleWipeHouseSalt = useCallback((index: number) => {
    engineRef.current?.wipeHouseSaltPatch(index);
  }, []);

  const handleToggleHouseSwitch = useCallback((index: number) => {
    engineRef.current?.toggleHouseLoadSwitch(index);
  }, []);

  const handleToggleRoadsideRelay = useCallback((index: number) => {
    engineRef.current?.toggleRoadsideRelay(index);
  }, []);

  const handleResetRoadsideRelay = useCallback(() => {
    engineRef.current?.resetRoadsideRelay();
  }, []);

  const handleInspectTrace = useCallback(() => {
    engineRef.current?.inspectActiveTrace();
  }, []);

  const handleDismissNotebookNotice = useCallback(() => {
    engineRef.current?.dismissNotebookNotice();
  }, []);

  const handleTriggerSpatialEcho = useCallback(() => {
    engineRef.current?.triggerSpatialEcho();
  }, []);

  const handleOpenHumanDialogue = useCallback(() => {
    engineRef.current?.openHumanDialogue();
  }, []);

  const handleCloseHumanDialogue = useCallback(() => {
    engineRef.current?.closeHumanDialogue();
  }, []);

  const handleAskHumanAboutEvidence = useCallback(() => {
    engineRef.current?.askHumanAboutEvidence();
  }, []);

  const handleCycleLanternContext = useCallback((direction: 1 | -1) => {
    engineRef.current?.cycleLanternContext(direction);
  }, []);

  const handleSkipOpeningIntro = useCallback(() => {
    engineRef.current?.skipOpeningIntro();
  }, []);

  const handlePickUpOpeningLantern = useCallback(() => {
    engineRef.current?.pickUpOpeningLantern();
  }, []);

  const handleFinishOpeningChapter = useCallback(() => {
    engineRef.current?.finishOpeningChapter();
  }, []);

  const handleToggleMelahatDoor = useCallback(() => {
    engineRef.current?.toggleMelahatDoor();
  }, []);

  const handleToggleMelahatRest = useCallback(() => {
    engineRef.current?.toggleMelahatRest();
  }, []);

  const handleOpenMelahatDialogue = useCallback(() => {
    engineRef.current?.openMelahatDialogue();
  }, []);

  const handleAdvanceMelahatDialogue = useCallback(() => {
    engineRef.current?.advanceMelahatDialogue();
  }, []);

  const handleCloseMelahatDialogue = useCallback(() => {
    engineRef.current?.closeMelahatDialogue();
  }, []);

  const handleSetInventoryOpen = useCallback((open: boolean) => {
    engineRef.current?.setInventoryOpen(open);
  }, []);

  const handleHoldInventoryItem = useCallback((itemId: InventoryItemId) => {
    engineRef.current?.holdInventoryItem(itemId);
  }, []);

  const handleReleaseHeldItem = useCallback(() => {
    engineRef.current?.releaseHeldItem();
  }, []);

  const handleMoveInventoryItem = useCallback(
    (itemId: InventoryItemId, targetSection: InventorySection) => {
      engineRef.current?.moveInventoryItem(itemId, targetSection);
    },
    [],
  );

  const handleClearInventoryNotice = useCallback(() => {
    engineRef.current?.clearInventoryNotice();
  }, []);

  const handleToggleColliderDebug = useCallback(() => {
    engineRef.current?.toggleColliderDebug();
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#08131d]">
      <div ref={mountRef} className="h-full w-full" />
      <GameHud
        snapshot={snapshot}
        onStart={handleStart}
        onRestart={handleRestart}
        onSelectGender={handleSelectGender}
        onDismissCompletion={handleDismissCompletion}
        onMove={handleMove}
        onCameraDrag={handleCameraDrag}
        onCameraSensitivityChange={handleCameraSensitivityChange}
        onToggleLantern={handleToggleLantern}
        onLanternFocus={handleLanternFocus}
        onToggleTerminalPanel={handleToggleTerminalPanel}
        onTryStartGenerator={handleTryStartGenerator}
        onSelectTerminalPort={handleSelectTerminalPort}
        onActivateGenerator={handleActivateGenerator}
        onToggleMute={handleToggleMute}
        onOpenNodePuzzle={handleOpenNodePuzzle}
        onCloseNodePuzzle={handleCloseNodePuzzle}
        onRotatePierTile={handleRotatePierTile}
        onWipeHouseSalt={handleWipeHouseSalt}
        onToggleHouseSwitch={handleToggleHouseSwitch}
        onToggleRoadsideRelay={handleToggleRoadsideRelay}
        onResetRoadsideRelay={handleResetRoadsideRelay}
        onInspectTrace={handleInspectTrace}
        onDismissNotebookNotice={handleDismissNotebookNotice}
        onTriggerSpatialEcho={handleTriggerSpatialEcho}
        onOpenHumanDialogue={handleOpenHumanDialogue}
        onCloseHumanDialogue={handleCloseHumanDialogue}
        onAskHumanAboutEvidence={handleAskHumanAboutEvidence}
        onCycleLanternContext={handleCycleLanternContext}
        onSkipOpeningIntro={handleSkipOpeningIntro}
        onPickUpOpeningLantern={handlePickUpOpeningLantern}
        onFinishOpeningChapter={handleFinishOpeningChapter}
        onToggleMelahatDoor={handleToggleMelahatDoor}
        onToggleMelahatRest={handleToggleMelahatRest}
        onOpenMelahatDialogue={handleOpenMelahatDialogue}
        onAdvanceMelahatDialogue={handleAdvanceMelahatDialogue}
        onCloseMelahatDialogue={handleCloseMelahatDialogue}
        onSetInventoryOpen={handleSetInventoryOpen}
        onHoldInventoryItem={handleHoldInventoryItem}
        onReleaseHeldItem={handleReleaseHeldItem}
        onMoveInventoryItem={handleMoveInventoryItem}
        onClearInventoryNotice={handleClearInventoryNotice}
        onToggleColliderDebug={handleToggleColliderDebug}
      />
    </main>
  );
};

export default App;

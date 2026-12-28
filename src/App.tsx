import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  finishBackendRun,
  recordBackendCheckpoint,
  startBackendRun,
} from './game/api';
import { CoastalStreetEngine } from './game/engine';
import { MAX_LIGHT_ENERGY } from './game/simulation';
import { GameSnapshot, MoveInput } from './game/types';

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'title',
  currentZone: 'street',
  currentZoneLabel: 'Sahil Sokağı',
  lightingZones: {
    street: false,
    house: false,
    pier: false,
  },
  discoveredCount: 0,
  totalNodes: 3,
  nextNodeLabel: 'Başlangıç Bağlantısı',
  nodes: [],
  nearGenerator: false,
  canActivateGenerator: false,
  nearBarrier: false,
  lanternOn: true,
  lanternFocused: false,
  lightEnergy: MAX_LIGHT_ENERGY,
  maxLightEnergy: MAX_LIGHT_ENERGY,
  generatorStarted: false,
  lampLit: false,
  powerProgress: 0,
  hintText: 'Anı Feneri ile karanlık sahil sokağındaki eski kablo izini takip edin.',
  muted: false,
  runId: null,
  apiSyncError: null,
  contextLost: false,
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

  const handleMove = useCallback((input: MoveInput) => {
    engineRef.current?.setTouchMove(input);
  }, []);

  const handleToggleLantern = useCallback(() => {
    engineRef.current?.toggleLantern();
  }, []);

  const handleLanternFocus = useCallback((focused: boolean) => {
    engineRef.current?.setLanternFocus(focused);
  }, []);

  const handleActivateGenerator = useCallback(() => {
    engineRef.current?.activateGenerator();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#08131d]">
      <div ref={mountRef} className="h-full w-full" />
      <GameHud
        snapshot={snapshot}
        onStart={handleStart}
        onRestart={handleRestart}
        onMove={handleMove}
        onToggleLantern={handleToggleLantern}
        onLanternFocus={handleLanternFocus}
        onActivateGenerator={handleActivateGenerator}
        onToggleMute={handleToggleMute}
      />
    </main>
  );
};

export default App;

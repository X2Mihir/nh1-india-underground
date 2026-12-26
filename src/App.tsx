import { useEffect, useRef, useState } from 'react';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar } from '@capacitor/status-bar';
import { GameEngine } from './engine/GameEngine';
import { INITIAL_HUD, useGameStore, type LiveHUDData, type ScreenMode } from './state/gameStore';
import { DrivingHUD } from './ui/DrivingHUD';
import { EventResultModal } from './ui/EventResultModal';
import { GarageModal } from './ui/GarageModal';
import { SettingsModal } from './ui/SettingsModal';
import { TitleScreen } from './ui/TitleScreen';
import { WorldMapModal } from './ui/WorldMapModal';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const returnScreenRef = useRef<ScreenMode>('title');
  const [hud, setHud] = useState<LiveHUDData>(INITIAL_HUD);
  const { screen, setScreen, activeEventResult, setEventResult } = useGameStore();

  useEffect(() => {
    // Request mobile landscape & hide system bar inside Capacitor Android shell
    ScreenOrientation.lock({ orientation: 'landscape' }).catch(() => {});
    StatusBar.hide().catch(() => {});

    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (data) => setHud(data));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const openModal = (next: ScreenMode) => {
    if (screen === 'title' || screen === 'drive') {
      returnScreenRef.current = screen;
    }
    setScreen(next);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#07090f]">
      {/* Full-screen WebGL2 3D Canvas */}
      <div ref={mountRef} className="h-full w-full" />

      {screen === 'title' && (
        <TitleScreen
          onDrive={() => setScreen('drive')}
          onGarage={() => openModal('garage')}
          onMap={() => openModal('map')}
          onSettings={() => openModal('settings')}
        />
      )}

      {screen === 'drive' && !activeEventResult && (
        <DrivingHUD hud={hud} engineRef={engineRef} />
      )}

      {screen === 'garage' && (
        <GarageModal
          engineRef={engineRef}
          onClose={() => setScreen(returnScreenRef.current)}
        />
      )}

      {screen === 'map' && (
        <WorldMapModal
          engineRef={engineRef}
          onClose={() => setScreen(returnScreenRef.current)}
        />
      )}

      {screen === 'settings' && (
        <SettingsModal
          engineRef={engineRef}
          onClose={() => setScreen(returnScreenRef.current)}
        />
      )}

      {activeEventResult && (
        <EventResultModal
          result={activeEventResult}
          onContinue={() => setEventResult(null)}
        />
      )}
    </div>
  );
}

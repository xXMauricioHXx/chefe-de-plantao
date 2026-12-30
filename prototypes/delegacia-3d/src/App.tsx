// PROTOTYPE - NOT FOR PRODUCTION
import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccountModal } from './components/ui/AccountModal.tsx';
import { BookingPanel } from './components/ui/BookingPanel.tsx';
import { CallDispatchModal } from './components/ui/CallDispatchModal.tsx';
import { CellsModal } from './components/ui/CellsModal.tsx';
import { DailyPanel } from './components/ui/DailyPanel.tsx';
import { DevControls } from './components/ui/DevControls.tsx';
import { ComputerCaseModal } from './components/ui/ComputerCaseModal.tsx';
import { ExpansionModal, type ZoneChoice } from './components/ui/ExpansionModal.tsx';
import { FleetModal } from './components/ui/FleetModal.tsx';
import { GuideModal, SectorGuide } from './components/ui/GuideModal.tsx';
import { GameHud } from './components/ui/GameHud.tsx';
import { OfflineModal } from './components/ui/OfflineModal.tsx';
import { PhoneCaseModal } from './components/ui/PhoneCaseModal.tsx';
import { ReceptionPanel } from './components/ui/ReceptionPanel.tsx';
import { RewardScreen } from './components/ui/RewardScreen.tsx';
import { SecretaryTutorialOverlay } from './components/ui/SecretaryTutorialOverlay.tsx';
import { useSounds } from './components/ui/useSounds.ts';
import { StaffModal, type StaffScreen } from './components/ui/StaffModal.tsx';
import { ChiefOfficeProps } from './components/scene/ChiefOfficeProps.tsx';
import { CustodyFurniture } from './components/scene/CustodyFurniture.tsx';
import { ExpansionOverlay } from './components/scene/ExpansionOverlay.tsx';
import { FloatingTextManager } from './components/scene/FloatingTextManager.tsx';
import { IsometricCamera } from './components/scene/IsometricCamera.tsx';
import { MapGrid } from './components/scene/MapGrid.tsx';
import { NpcManager } from './components/scene/NpcManager.tsx';
import { ReceptionFurniture } from './components/scene/ReceptionFurniture.tsx';
import { SceneLighting } from './components/scene/SceneLighting.tsx';
import { City } from './components/scene/City.tsx';
import { CorridorProps } from './components/scene/CorridorProps.tsx';
import { InterrogationProps } from './components/scene/InterrogationProps.tsx';
import { SectorTaps } from './components/scene/SectorTaps.tsx';
import { SupportRoomProps } from './components/scene/SupportRoomProps.tsx';
import { VehicleManager } from './components/scene/VehicleManager.tsx';
import type { DailyKind } from './config/daily.ts';
import type { MissionConfig } from './config/missions.ts';
import type { GuideId } from './config/guide.ts';
import { tutorialStep } from './config/tutorialSteps.ts';
import { CONFIG } from './config/game.ts';
import { useAccountStore } from './store/accountStore.ts';
import { newCases, useCaseStore } from './store/caseStore.ts';
import { useDispatchStore } from './store/dispatchStore.ts';
import { useGameStore } from './store/gameStore.ts';
import { useMapStore } from './store/mapStore.ts';
import { useTutorialStore } from './store/tutorialStore.ts';
import { missionDestination, type PanelItem } from './systems/missionDestination.ts';

const CAM = CONFIG.camera;
/** Controles de teste: só com `npm run dev`. A versão publicada não os mostra. */
const TESTING = import.meta.env.DEV;
/** Tempo em que a sala mostrada no mapa fica em destaque (ms). */
const HIGHLIGHT_MS = 4000;
const query = new URLSearchParams(location.search);
/** Número vindo da URL, para abrir direto em um ponto (capturas). */
const param = (name: string, fallback: number) => {
  const n = parseFloat(query.get(name) ?? '');
  return Number.isFinite(n) ? n : fallback;
};
const START = { x: param('x', CAM.start.x), z: param('z', CAM.start.z) };
const START_WIDTH = param('largura', CAM.viewWidth.start);

export function App() {
  useSounds();
  const labels = useRef<HTMLDivElement>(null!);
  const [receptionOpen, setReceptionOpen] = useState(false);
  const [zoneChoice, setZoneChoice] = useState<ZoneChoice | null>(null);
  const [devOpen, setDevOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const account = useAccountStore((s) => s.phase);
  // Dois progressos diferentes: a escolha se apresenta sozinha.
  useEffect(() => { if (account === 'choice') setAccountOpen(true); }, [account]);
  const [highlight, setHighlight] = useState<ZoneChoice | null>(null);
  const zones = useMapStore((s) => s.zones);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [cellsOpen, setCellsOpen] = useState(false);
  /** Aba em que o pátio abre; null = fechado. */
  const [fleetTab, setFleetTab] = useState<string | null>(null);
  const [staffScreen, setStaffScreen] = useState<StaffScreen | null>(null);
  const [callsOpen, setCallsOpen] = useState(false);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [guide, setGuide] = useState<GuideId | 'all' | null>(null);
  const focusZone = useTutorialStore((s) => (s.activeStepId ? tutorialStep(s.activeStepId).messages[s.currentMessageIndex]?.focusZone : undefined));
  /** Sala de que a secretária está falando. */
  const stepSpot = useMemo(() => {
    const zone = useMapStore.getState().zones.find((z) => z.id === focusZone);
    return zone && { x: (zone.bounds.xStart + zone.bounds.xEnd) / 2, z: (zone.bounds.zStart + zone.bounds.zEnd) / 2 };
  }, [focusZone]);
  const openFleet = () => setFleetTab('main');
  const [caseView, setCaseView] = useState<{ device: 'phone' | 'computer'; id?: string; tab?: 'wanted' } | null>(null);
  const openPhone = () => setCaseView({ device: 'phone' });
  const openComputer = (id?: string) => setCaseView({ device: 'computer', id });
  /** Item pedido pela missão que abriu o painel. */
  const [panelItem, setPanelItem] = useState<PanelItem>();
  const openReception = () => { setPanelItem(undefined); setReceptionOpen(true); };
  const openBooking = () => { setPanelItem(undefined); setBookingOpen(true); };
  const openCases = () => {
    if (newCases(useCaseStore.getState().records).length > 0) openPhone();
    else openComputer();
  };
  /** Telefone da sala: caso novo primeiro; sem nenhum, os chamados à espera. */
  const answerPhone = () => {
    const cases = newCases(useCaseStore.getState().records).length;
    const calls = useDispatchStore.getState().calls.some((c) => c.status === 'open');
    if (cases === 0 && calls) setCallsOpen(true);
    else openPhone();
  };
  const openMission = (mission: MissionConfig) => {
    const to = missionDestination(mission, zones, useGameStore.getState());
    switch (to.panel) {
      case 'reception': setPanelItem(to.item); return setReceptionOpen(true);
      case 'booking': setPanelItem(to.item); return setBookingOpen(true);
      case 'cells': return setCellsOpen(true);
      case 'calls': return setCallsOpen(true);
      case 'patrol': return setFleetTab('patrol');
      case 'staff': return setStaffScreen('collection');
      case 'hire': return setStaffScreen('hire');
      case 'zone':
        // A câmera vai junto, para o jogador ver de que lugar se trata.
        setHighlight({ id: to.id, at: to.at });
        return setZoneChoice({ id: to.id, at: to.at });
    }
  };
  /** Painel em que a tarefa do dia se cumpre. */
  const openDailyTask = (kind: DailyKind) => {
    setDailyOpen(false);
    switch (kind) {
      case 'serve': return openReception();
      case 'detainees': return setCellsOpen(true);
      case 'calls': case 'reputation': return setCallsOpen(true);
      case 'patrols': return setFleetTab('patrol');
      default: return openCases();
    }
  };
  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlight]);
  return (
    <main className="frame">
      <Canvas orthographic flat shadows="percentage" dpr={[1, 1.5]} camera={{ near: CAM.near, far: CAM.far }}>
        <color attach="background" args={[CONFIG.colors.ground]} />
        <SceneLighting />
        <IsometricCamera start={START} startWidth={START_WIDTH} focus={highlight?.at ?? stepSpot} />
        <City />
        <MapGrid />
        <ExpansionOverlay labels={labels} highlighted={highlight?.id} onSelect={(id, at) => setZoneChoice({ id, at })} />
        <SectorTaps labels={labels} onExplain={setGuide} />
        <ReceptionFurniture onSelect={openReception} />
        <CustodyFurniture onSelect={openBooking} onSelectCells={() => setCellsOpen(true)} />
        <SupportRoomProps />
        <InterrogationProps />
        <CorridorProps />
        <ChiefOfficeProps labels={labels} onOpenPhone={answerPhone} onOpenComputer={() => openComputer()} />
        <VehicleManager labels={labels} onSelect={openFleet} />
        <NpcManager />
        <FloatingTextManager labels={labels} />
      </Canvas>
      <div ref={labels} className="labels" />
      <GameHud onOpenCalls={() => setCallsOpen(true)} onOpenFleet={openFleet} onOpenCases={openCases} onOpenWanted={() => setCaseView({ device: 'computer', tab: 'wanted' })} onOpenStaff={() => setStaffScreen('collection')} onOpenMission={openMission} onOpenGuide={() => setGuide('all')} onOpenDaily={() => setDailyOpen(true)}
        onOpenSettings={() => setAccountOpen(true)} />
      {TESTING && devOpen && <DevControls />}
      {receptionOpen && <ReceptionPanel startItem={panelItem} onClose={() => setReceptionOpen(false)} />}
      {bookingOpen && <BookingPanel startItem={panelItem} onClose={() => setBookingOpen(false)} />}
      {cellsOpen && <CellsModal onClose={() => setCellsOpen(false)} />}
      {fleetTab && <FleetModal startTab={fleetTab} onClose={() => setFleetTab(null)} />}
      {staffScreen && <StaffModal start={staffScreen} onClose={() => setStaffScreen(null)} />}
      {callsOpen && <CallDispatchModal onClose={() => setCallsOpen(false)} />}
      {caseView?.device === 'phone' && <PhoneCaseModal onOpenComputer={openComputer} onClose={() => setCaseView(null)} />}
      {caseView?.device === 'computer' && <ComputerCaseModal focusId={caseView.id} startTab={caseView.tab} onOpenCalls={() => { setCaseView(null); setCallsOpen(true); }} onClose={() => setCaseView(null)} />}
      {zoneChoice && <ExpansionModal choice={zoneChoice} onClose={() => setZoneChoice(null)} />}
      {guide === 'all' ? <GuideModal onClose={() => setGuide(null)} /> : guide && <SectorGuide id={guide} onClose={() => setGuide(null)} />}
      {dailyOpen && <DailyPanel onGo={openDailyTask} onClose={() => setDailyOpen(false)} />}
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} onToggleDev={TESTING ? () => setDevOpen(!devOpen) : undefined} />}
      <OfflineModal />
      <RewardScreen />
      <SecretaryTutorialOverlay />
    </main>
  );
}

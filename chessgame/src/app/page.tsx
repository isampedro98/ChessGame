'use client';

import { useEffect, useRef, useState, type JSX } from 'react';
import dynamic from 'next/dynamic';
import { ChessPieceIcon } from '@/app/components/ChessPieceIcon';
import { useUiPreferences } from '@/app/hooks/useUiPreferences';
import { useGameSound } from '@/app/hooks/useGameSound';
import { AppearanceSettings } from '@/app/components/AppearanceSettings';
import { useBoardTheme } from '@/app/hooks/useBoardTheme';
import { BOARD_THEMES } from '@/application/chess/boardTheme';
import { BoardGrid } from '@/app/components/BoardGrid';
import { HistoryPanel } from '@/app/components/HistoryPanel';
import { GameStatusPanel } from '@/app/components/GameStatusPanel';
import { InfoPanel } from '@/app/components/InfoPanel';
import { LanguageSwitcher } from '@/app/components/LanguageSwitcher';
import { RulesPanel } from '@/app/components/RulesPanel';
import { StatsPanel } from '@/app/components/StatsPanel';
import { WorkspaceTabs } from '@/app/components/WorkspaceTabs';
import { GameResultPanel } from '@/app/components/GameResultPanel';
import { GameDialog } from '@/app/components/GameDialog';
import { SceneFallback } from '@/app/components/SceneFallback';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import { useGameSession } from '@/app/hooks/useGameSession';
import { AnalysisPanel } from '@/app/components/AnalysisPanel';
import { useGameAnalysis } from '@/app/hooks/useGameAnalysis';
import { useCoach } from '@/app/hooks/useCoach';
import { CoachPanel } from '@/app/components/CoachPanel';
import { useGameArchive } from '@/app/hooks/useGameArchive';
import { PieceType, Team } from '@/domain/chess';

const ChessScene = dynamic(() => import('@/app/components/ChessScene'), { ssr: false });
const cameras = ['player', 'studio', 'free'] as const;
const promotionTypes = [PieceType.Queen, PieceType.Rook, PieceType.Bishop, PieceType.Knight];

export default function Home(): JSX.Element {
  const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0';
  const { t } = useTranslation();
  const boardHeadingRef = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const { theme, changeTheme, themeWarning } = useBoardTheme();
  const { preferences, updatePreferences, preferencesWarning } = useUiPreferences();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [cameraMode, setCameraMode] = useState<typeof cameras[number]>('player');
  const {
    game, squares, availableDestinations, history, instruction, message, scenePieces, sessionId, revision, canInteract,
    selectedSquareKey, currentTurn, captureDestinations, inCheckSquareKey, checkmateSquareKey,
    result, stats, replaceStats, storageWarning, maxMoves, setMaxMoves, trainingFeedback,
    botEnabled, botSide, humanSideChoice, changeHumanSide, botLevel, setBotLevel, botThinking, botFallback, botSearch, pendingSummary, pendingPromotion, canUndo,
    handleNewGame, handleRematchSwapColors, handleToggleBot, handleUndoMove, handlePickSquare, handleDrop, clearSelection,
    replaceGame, promote, cancelPromotion, dismissSummary, reopenSummary, hasFinishedSummary,
  } = useGameSession();
  const {
    fileInputRef, showImportModal, importError, fenInput, setFenInput, closeImport, handleImportClick,
    handleImportFile, handleImportFEN, handleExportGame, handleExportStats,
  } = useGameArchive(game, stats, replaceGame, replaceStats);
  const analysisBlocked = botThinking || Boolean(pendingPromotion);
  const analysis = useGameAnalysis(game, sessionId, revision, result, analysisBlocked);
  const coachBlocked = !canInteract || botThinking || settingsOpen || showImportModal || analysis.progress !== undefined;
  const coach = useCoach(game, sessionId + ":" + revision + ":" + botEnabled + ":" + botSide, coachBlocked);
  const lastRecord = game.moveHistory().at(-1);
  const last = lastRecord?.move;
  const unlockSound = useGameSound({ enabled: preferences.sound, volume: preferences.volume, sessionId, revision, ply: history.length,
    cue: result ? 'result' : inCheckSquareKey ? 'check' : lastRecord?.resolution.capturedPiece ? 'capture' : 'move' });
  useEffect(() => { if (botEnabled) setFlipped(botSide === Team.White); }, [botEnabled, botSide, sessionId]);
  const lastMoveKeys = last ? [last.from.toKey(), last.to.toKey()] : [];
  const resultText = result === Team.White ? t('info.winner.whites')
    : result === Team.Black ? t('info.winner.blacks') : t('info.winner.draw');

  // Buttons in the result panel may disappear after an action. Restore keyboard
  // focus to a persistent heading instead of leaving it on the document body.
  const afterResultAction = (action: () => void) => {
    action();
    boardHeadingRef.current?.focus({ preventScroll: true });
  };
  const resultPanel = pendingSummary ? (
    <GameResultPanel summary={pendingSummary} botEnabled={botEnabled}
      onRematch={() => afterResultAction(handleRematchSwapColors)}
      onNewGame={() => afterResultAction(handleNewGame)}
      onKeepViewing={() => afterResultAction(dismissSummary)} />
  ) : null;

  return (
    <div className="min-h-dvh bg-background text-foreground" onPointerDownCapture={() => unlockSound()} onKeyDownCapture={() => unlockSound()}>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <div aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-xl bg-accent"><ChessPieceIcon className="h-8 w-8" type={PieceType.Knight} team={Team.Black} /></div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">{t('app.title')}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" className="cg-button cg-button--small" onClick={() => setSettingsOpen(true)} aria-haspopup="dialog">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16"/><path d="M9 3v6M16 9v6M8 15v6"/>
              </svg>{t('settings.title')}
            </button>
            <LanguageSwitcher />
            <span className="text-xs tabular-nums text-muted">v{appVersion}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1180px] items-start gap-5 px-3 py-5 sm:px-7 sm:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,365px)]">
        <section aria-labelledby="board-heading" className="cg-panel min-w-0 p-3 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="board-heading" ref={boardHeadingRef} tabIndex={-1} className="text-lg font-semibold">{t('board.title')}</h2>
              <p className="mt-0.5 text-xs text-muted">{botEnabled ? t('workspace.vsBot') : t('workspace.localGame')}</p>
            </div>
            <div role="group" aria-label={t('workspace.view')} className="flex gap-1 rounded-xl bg-background p-1">
              <button type="button" className="cg-button cg-button--small" aria-pressed={view === '2d'} onClick={() => setView('2d')}>2D</button>
              <button type="button" className="cg-button cg-button--small" aria-pressed={view === '3d'} onClick={() => setView('3d')}>3D</button>
            </div>
          </div>

          <div className="cg-board-stage mx-auto">
            {view === '3d' && (
              <div role="group" aria-label={t('scene.camera')} className="mb-3 flex flex-wrap items-center gap-2">
                <span className="cg-label">{t('scene.camera')}</span>
                {cameras.map(mode => (
                  <button key={mode} type="button" aria-pressed={cameraMode === mode} className="cg-button cg-button--small" onClick={() => setCameraMode(mode)}>
                    {t(`scene.camera.${mode}`)}
                  </button>
                ))}
              </div>
            )}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span aria-live="polite" className="flex items-center gap-2 font-semibold">
                <span aria-hidden="true" className={`inline-block h-3.5 w-3.5 rounded-full border border-muted ${currentTurn === Team.White ? 'bg-[#f2ebd8]' : 'bg-[#222a23]'}`} />
                {result ? resultText : t('workspace.turn', { team: t(`team.${currentTurn.toLowerCase()}`) })}
              </span>
              {view === '2d' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="board-theme" className="cg-label">{t('theme.title')}</label>
                  <select id="board-theme" className="cg-input cg-theme-select" value={theme} onChange={e => changeTheme(e.target.value)}>
                    {BOARD_THEMES.map(value => <option key={value} value={value}>{t('theme.' + value)}</option>)}
                  </select>
                  <button type="button" className="cg-button cg-button--small cg-button--ghost" aria-pressed={flipped} onClick={() => setFlipped(value => !value)}>
                    <span aria-hidden="true">↻</span> {t('workspace.flip')}
                  </button>
                </div>
              )}
            </div>
            {view === '2d' && themeWarning && <p role="status" className="mb-2 text-xs text-amber-300">{t('theme.storageWarning')}</p>}
            {view === '2d' ? (
              <BoardGrid squares={squares} availableDestinations={availableDestinations} captureDestinations={captureDestinations}
                selectedSquareKey={selectedSquareKey} inCheckSquareKey={inCheckSquareKey} checkmateSquareKey={checkmateSquareKey}
                lastMoveKeys={lastMoveKeys} flipped={flipped} theme={theme} onPickSquare={handlePickSquare}
                onDrop={handleDrop} onCancel={clearSelection} canInteract={canInteract && !settingsOpen && !showImportModal}
                sessionId={sessionId} revision={revision} currentTurn={currentTurn} ply={history.length}
                pieceStyle={preferences.pieceStyle} animationSpeed={preferences.animationSpeed} />
            ) : (
              <div className="cg-scene-stage relative aspect-[1/1] overflow-hidden rounded-xl border border-line bg-background sm:aspect-[5/4]">
                <SceneFallback message={t('workspace.sceneUnavailable')} action={t('workspace.return2d')} onFallback={() => setView('2d')}>
                  <ChessScene initialPieces={scenePieces} currentTurn={currentTurn} sessionId={sessionId} cameraMode={cameraMode}
                    onPickSquare={canInteract && !settingsOpen && !showImportModal ? handlePickSquare : undefined} selectedSquareKey={selectedSquareKey} availableDestinations={availableDestinations}
                    captureDestinations={captureDestinations} inCheckSquareKey={inCheckSquareKey} checkmateSquareKey={checkmateSquareKey} />
                </SceneFallback>
                {resultPanel && <div className="cg-scene-result">{resultPanel}</div>}
              </div>
            )}

            <p className="mt-3 min-h-5 text-sm text-muted" role="status">{instruction}</p>
            {message && <p role="status" className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-2 text-sm text-amber-200">{message}</p>}
            {!result && <CoachPanel coach={coach} blocked={coachBlocked} />}
            {view === '2d' && resultPanel && <div className="mt-4">{resultPanel}</div>}
            {!pendingSummary && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                <button type="button" className="cg-button cg-button--primary flex-1" onClick={handleNewGame}>{t('menu.newGame')}</button>
                <button type="button" className="cg-button flex-1" disabled={!canUndo} onClick={handleUndoMove}><span aria-hidden="true">↶</span>{t('menu.undo')}</button>
                {hasFinishedSummary && <button type="button" className="cg-button flex-1" onClick={() => afterResultAction(reopenSummary)}>{t('workspace.result.show')}</button>}
              </div>
            )}
          </div>
        </section>

        <aside className="min-w-0 space-y-4" aria-label={t('workspace.controls')}>
          <GameStatusPanel movesCount={history.length} maxMoves={maxMoves} onChangeMaxMoves={setMaxMoves}
            inCheck={Boolean(inCheckSquareKey) && !checkmateSquareKey} isCheckmate={Boolean(checkmateSquareKey)} result={result} />
          <WorkspaceTabs label={t('workspace.controls')} tabs={[
            { id: 'game', label: t('workspace.game'), content: <InfoPanel trainingFeedback={trainingFeedback}
              onExportGame={handleExportGame} onImportGame={handleImportClick} onPlayBot={handleToggleBot}
              botEnabled={botEnabled} botLevel={botLevel} onBotLevelChange={setBotLevel} botThinking={botThinking}
              botFallback={botFallback} botSearch={botSearch} finished={result !== null}
              humanSideChoice={humanSideChoice} botSide={botSide} onHumanSideChange={changeHumanSide} /> },
            { id: 'history', label: t('workspace.history'), content: <HistoryPanel history={history} title={t('history.title')} emptyState={t('history.empty')} /> },
            { id: 'stats', label: t('workspace.stats'), content: <StatsPanel stats={stats} onExport={handleExportStats} /> },
            { id: 'analysis', label: t('analysis.tab'), content: <AnalysisPanel analysis={analysis} blocked={analysisBlocked || Boolean(coach.busy)} plies={history.length} /> },
            { id: 'guide', label: t('workspace.guide'), content: <RulesPanel /> },
          ]} />
          {storageWarning && <p role="status" className="text-sm text-amber-300">{t('stats.storageWarning')}</p>}
        </aside>
      </main>
      <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImportFile} hidden />
      {settingsOpen && !pendingPromotion && !showImportModal && (
        <GameDialog title={t('settings.title')} titleId="settings-modal-title" onClose={() => setSettingsOpen(false)}>
          <AppearanceSettings theme={theme} changeTheme={changeTheme} preferences={preferences} update={updatePreferences}
            warning={preferencesWarning || themeWarning} unlockSound={() => unlockSound(true)} />
          <button type="button" className="cg-button cg-button--primary mt-4 w-full" onClick={() => setSettingsOpen(false)}>{t('workspace.close')}</button>
        </GameDialog>
      )}
      {showImportModal && (
        <GameDialog title={t('menu.import')} titleId="import-modal-title" onClose={closeImport}>
          {importError && <p role="alert" className="mb-3 rounded-lg bg-red-950 p-3 text-sm text-red-200">{importError}</p>}
          <div className="space-y-4">
            <div>
              <p className="mb-2 cg-label">{t('workspace.importJson')}</p>
              <button type="button" className="cg-button w-full" onClick={() => fileInputRef.current?.click()}>{t('workspace.chooseFile')}</button>
            </div>
            <div>
              <label htmlFor="fen-input" className="mb-2 block cg-label">{t('workspace.importFen')}</label>
              <textarea id="fen-input" className="cg-input font-mono" rows={3} value={fenInput} onChange={e => setFenInput(e.target.value)}
                placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" />
              <button type="button" className="cg-button cg-button--primary mt-2 w-full" onClick={handleImportFEN}>{t('workspace.loadFen')}</button>
            </div>
            <button type="button" className="cg-button w-full" onClick={closeImport}>{t('workspace.close')}</button>
          </div>
        </GameDialog>
      )}
      {pendingPromotion && (
        <GameDialog title={t('promotion.title')} titleId="promotion-modal-title" onClose={cancelPromotion}>
          <p className="mb-4 text-sm text-muted">{t('promotion.subtitle')}</p>
          <div className="grid grid-cols-2 gap-2">
            {promotionTypes.map(type => <button type="button" key={type} className="cg-button" onClick={() => promote(type)}><ChessPieceIcon className="h-9 w-9 shrink-0" type={type} team={currentTurn} style={preferences.pieceStyle} />{t(`piece.${type.toLowerCase()}`)}</button>)}
          </div>
          <button type="button" className="cg-button mt-3 w-full" onClick={cancelPromotion}>{t('promotion.cancel')}</button>
        </GameDialog>
      )}
    </div>
  );
}

'use client';

import { useState, type JSX } from 'react';
import { BoardGrid } from '@/app/components/BoardGrid';
import { HistoryPanel } from '@/app/components/HistoryPanel';
import { GameStatusPanel } from '@/app/components/GameStatusPanel';
import { InfoPanel } from '@/app/components/InfoPanel';
import { LanguageSwitcher } from '@/app/components/LanguageSwitcher';
import { RulesPanel } from '@/app/components/RulesPanel';
import { StatsPanel } from '@/app/components/StatsPanel';
import ChessScene from '@/app/components/ChessScene';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import { useGameSession } from '@/app/hooks/useGameSession';
import { useGameArchive } from '@/app/hooks/useGameArchive';
import { PieceType } from '@/domain/chess';

export default function Home(): JSX.Element {
  const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0';
  const { t } = useTranslation();
  const [cameraMode, setCameraMode] = useState<'player' | 'studio' | 'free'>('player');
  const {
    game, squares, availableDestinations, history, instruction, message, scenePieces,
    selectedSquareKey, currentTurn, captureDestinations, inCheckSquareKey, checkmateSquareKey,
    result, stats, replaceStats, storageWarning, maxMoves, setMaxMoves, trainingFeedback,
    botEnabled, botLevel, setBotLevel, botThinking, botFallback, botSearch, pendingSummary, pendingPromotion, canUndo, handleNewGame, handleRematchSwapColors,
    handleToggleBot, handleUndoMove, handlePickSquare, replaceGame, promote, cancelPromotion, dismissSummary,
  } = useGameSession();
  const {
    fileInputRef, showImportModal, importError, fenInput, setFenInput, closeImport, handleImportClick,
    handleImportFile, handleImportFEN, handleExportGame, handleExportStats,
  } = useGameArchive(game, stats, replaceGame, replaceStats);
  return (
		<div className="min-h-screen bg-slate-950 px-6 py-12 text-slate-100">
			<main className="mx-auto flex w-full max-w-6xl flex-col gap-12">
				<header className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-3">
						<p className="text-sm uppercase tracking-[0.3em] text-slate-500">
							{t('app.tagline')}
						</p>
						<div className="flex flex-wrap items-center gap-3">
							<h1 className="text-3xl font-semibold">{t('app.title')}</h1>
							<span className="rounded-full border border-slate-800 bg-slate-900/60 px-2 py-0.5 text-xs font-semibold tracking-[0.2em] text-slate-400">
								v{appVersion}
							</span>
						</div>
						<p className="max-w-3xl text-slate-400">{t('app.description')}</p>
					</div>
                    <LanguageSwitcher />
				</header>

				<section className="grid gap-12 lg:grid-cols-[minmax(0,420px)_1fr]">
					<div className="space-y-4">
						<h2 className="text-lg font-semibold">{t('board.title')}</h2>
						<BoardGrid
							squares={squares}
							availableDestinations={availableDestinations}
							selectedSquareKey={selectedSquareKey}
              inCheckSquareKey={inCheckSquareKey}
              checkmateSquareKey={checkmateSquareKey}
							currentTurn={currentTurn}
						/>
                    <p className="text-sm text-slate-500">{t('board.subtitle')}</p>
                    <p className="text-xs text-slate-500">{t('board.interactionHint')}</p>
                    {pendingSummary ? (
                      <div className="relative z-10 mt-2 rounded-md border border-emerald-700/40 bg-emerald-900/30 p-3 text-sm text-emerald-200">
                        <div className="mb-2 font-medium">Game finished. {pendingSummary.winner ?? 'DRAW'}</div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleNewGame}
                            className="cursor-pointer rounded-md bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-slate-950"
                          >
                            Start New Game
                          </button>
                          <button
                            type="button"
                            onClick={handleRematchSwapColors}
                            className="cursor-pointer rounded-md bg-indigo-700 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-950"
                          >
                            Rematch (swap colors)
                          </button>
                          <button
                            type="button"
                            onClick={dismissSummary}
                            className="cursor-pointer rounded-md bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 focus:ring-offset-slate-950"
                          >
                            Keep Viewing
                          </button>
                        </div>
                      </div>
                    ) : null}
                    <RulesPanel />
                    <StatsPanel stats={stats} onExport={handleExportStats} />
                    {storageWarning ? <p role="status" className="text-xs text-amber-300">{t('stats.storageWarning')}</p> : null}
					</div>

					<div className="space-y-4">
            <GameStatusPanel
              currentTurn={currentTurn}
              movesCount={history.length}
              maxMoves={maxMoves}
              onChangeMaxMoves={(v) => setMaxMoves(v)}
              inCheck={Boolean(inCheckSquareKey) && !checkmateSquareKey}
              isCheckmate={Boolean(checkmateSquareKey)}
              result={result}
            />
						<div className="flex items-center justify-between gap-3">
							<h2 className="text-lg font-semibold">{t('scene.title')}</h2>
							<div className="flex items-center gap-2 text-xs text-slate-300">
								<span className="uppercase tracking-[0.25em] text-slate-500">{t('scene.camera')}</span>
								<div className="flex overflow-hidden rounded-full border border-slate-800 bg-slate-900/60">
									<button
										className={`px-3 py-1 text-[11px] font-semibold tracking-[0.2em] ${cameraMode === 'player' ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-200'}`}
										onClick={() => setCameraMode('player')}
									>
										{t('scene.camera.player')}
									</button>
									<button
										className={`px-3 py-1 text-[11px] font-semibold tracking-[0.2em] ${cameraMode === 'studio' ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-200'}`}
										onClick={() => setCameraMode('studio')}
									>
										{t('scene.camera.studio')}
									</button>
									<button
										className={`px-3 py-1 text-[11px] font-semibold tracking-[0.2em] ${cameraMode === 'free' ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-200'}`}
										onClick={() => setCameraMode('free')}
									>
										{t('scene.camera.free')}
									</button>
								</div>
							</div>
						</div>
						<div className="flex h-[420px] w-full items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-900/50">
							<ChessScene
								initialPieces={scenePieces}
								currentTurn={currentTurn}
								cameraMode={cameraMode}
								onPickSquare={handlePickSquare}
								selectedSquareKey={selectedSquareKey}
								availableDestinations={availableDestinations}
								captureDestinations={captureDestinations}
                inCheckSquareKey={inCheckSquareKey}
                checkmateSquareKey={checkmateSquareKey}
							/>
						</div>
						<input
							ref={fileInputRef}
							type="file"
							accept="application/json"
							onChange={handleImportFile}
							className="hidden"
						/>
						{showImportModal ? (
							<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="import-modal-title">
								<div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-xl">
									<h2 id="import-modal-title" className="mb-3 text-lg font-semibold text-slate-100">Import</h2>
									{importError ? (
										<p className="mb-3 rounded bg-rose-500/20 px-3 py-2 text-sm text-rose-200">{importError}</p>
									) : null}
									<div className="space-y-4">
										<div>
											<p className="mb-1 text-sm text-slate-400">Import from JSON file</p>
											<button
												type="button"
												onClick={() => fileInputRef.current?.click()}
												className="rounded-md bg-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-600"
											>
												Select JSON file
											</button>
										</div>
										<div>
											<p className="mb-1 text-sm text-slate-400">Import from FEN string</p>
											<textarea
												value={fenInput}
												onChange={(e) => setFenInput(e.target.value)}
												placeholder="e.g. rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1"
												className="mb-2 w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
												rows={3}
											/>
											<button
												type="button"
												onClick={handleImportFEN}
												className="rounded-md bg-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-600"
											>
												Load FEN
											</button>
										</div>
									</div>
									<div className="mt-4 flex justify-end">
										<button
											type="button"
											onClick={closeImport}
											className="rounded-md bg-slate-700 px-3 py-1.5 text-sm text-slate-100 hover:bg-slate-600"
										>
											Close
										</button>
									</div>
								</div>
							</div>
						) : null}
						<div className="space-y-4">
                        <InfoPanel
                            instruction={instruction}
                            message={message}
                            trainingFeedback={trainingFeedback}
                            onNewGame={handleNewGame}
                            onExportGame={handleExportGame}
                            onImportGame={handleImportClick}
                            onPlayBot={handleToggleBot}
                            onUndoMove={handleUndoMove}
                            canUndo={canUndo}
                            botEnabled={botEnabled}
                            botLevel={botLevel}
                            onBotLevelChange={setBotLevel}
                            botThinking={botThinking}
                            botFallback={botFallback}
                            botSearch={botSearch}
                        />
                        {pendingPromotion ? (
                          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                            <div className="text-sm font-semibold">{t('promotion.title')}</div>
                            <div className="text-xs text-amber-200/80">{t('promotion.subtitle')}</div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                className="rounded-md border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs text-amber-50 hover:bg-amber-400/30"
                                onClick={() => promote(PieceType.Queen)}
                              >
                                {t('piece.queen')}
                              </button>
                              <button
                                className="rounded-md border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs text-amber-50 hover:bg-amber-400/30"
                                onClick={() => promote(PieceType.Rook)}
                              >
                                {t('piece.rook')}
                              </button>
                              <button
                                className="rounded-md border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs text-amber-50 hover:bg-amber-400/30"
                                onClick={() => promote(PieceType.Bishop)}
                              >
                                {t('piece.bishop')}
                              </button>
                              <button
                                className="rounded-md border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs text-amber-50 hover:bg-amber-400/30"
                                onClick={() => promote(PieceType.Knight)}
                              >
                                {t('piece.knight')}
                              </button>
                              <button
                                className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200 hover:bg-slate-700"
                                onClick={cancelPromotion}
                              >
                                {t('promotion.cancel')}
                              </button>
                            </div>
                          </div>
                        ) : null}
							<HistoryPanel
								history={history}
								title={t('history.title')}
								emptyState={t('history.empty')}
							/>
						</div>
					</div>
				</section>
			</main>
		</div>
	);
}

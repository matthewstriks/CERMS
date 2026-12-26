import { Check, Circle, Download, LoaderCircle } from 'lucide-react'
import type { AiSupportState } from '../../../shared/ai-support'

const size = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(2)} GB`
export default function AssistantSetup({
  state,
  action,
  onReady,
  onLater,
}: {
  state: AiSupportState | null
  action(run: () => Promise<AiSupportState>): Promise<void>
  onReady(): void
  onLater(): void
}) {
  const setup = state?.setup
  const stage = setup?.stage ?? 'idle'
  const ready = !!state?.modelReady
  const busy = !!state?.busy
  const initialCheck = !state || (state.busy === 'checking' && stage === 'idle')
  const platform = setup?.platform
  if (ready && stage !== 'ready') return null
  const unsupported = state?.runtime === 'unsupported' || platform === 'unsupported'
  const modelDownload = stage === 'downloading-model'
  const percent = modelDownload ? state?.percent : setup?.percent
  const completed = modelDownload ? state?.completed : setup?.completed
  const total = modelDownload ? state?.total : setup?.total
  const hasOllama = state?.runtime === 'available'
  const gotInstaller =
    hasOllama ||
    !!setup?.installerAvailable ||
    ['opening-installer', 'waiting-for-ollama', 'downloading-model', 'ready'].includes(stage)
  const steps = [
    {
      label: 'Get Ollama',
      detail: hasOllama
        ? 'Already available on this computer'
        : 'Official download, handled by CERMS',
      done: gotInstaller,
      active: stage === 'downloading-installer',
    },
    {
      label: 'Install and open Ollama',
      detail: hasOllama
        ? 'Ollama is running'
        : stage === 'waiting-for-ollama'
          ? 'Checking the local connection automatically'
          : platform === 'darwin'
            ? 'Drag it to Applications, then open Ollama'
            : 'Follow the prompts in the installer window',
      done: hasOllama,
      active: ['opening-installer', 'waiting-for-ollama'].includes(stage),
    },
    {
      label: 'Get the AI model',
      detail: ready ? 'Ready to help' : 'About 1 GB · downloads automatically',
      done: ready,
      active: modelDownload,
    },
  ]
  return (
    <section className="assistant-setup assistant-guided-setup" aria-label="Set up CERMS Assistant">
      <div className="assistant-setup-heading">
        <span className="assistant-setup-symbol">
          {ready ? <Check size={24} /> : <Download size={24} />}
        </span>
        <div>
          <h2>{ready ? 'Your assistant is ready' : 'Set up your assistant'}</h2>
          <p>
            {ready
              ? 'Setup is complete on this computer.'
              : 'One-time setup. We will take care of the downloads.'}
          </p>
        </div>
      </div>
      {!unsupported && (
        <ol className="assistant-setup-steps">
          {steps.map((step) => (
            <li
              key={step.label}
              className={step.done ? 'is-complete' : step.active ? 'is-active' : ''}
            >
              <span className="assistant-step-icon" aria-hidden="true">
                {step.done ? (
                  <Check size={17} />
                ) : step.active ? (
                  <LoaderCircle size={17} />
                ) : (
                  <Circle size={17} />
                )}
              </span>
              <div>
                <strong>{step.label}</strong>
                <span>{step.detail}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
      {unsupported ? (
        <p>
          Guided setup is available on Windows and Mac. You can still use Support to report a
          problem.
        </p>
      ) : (
        <>
          {!ready && stage === 'idle' && (
            <p className="assistant-small">
              No commands to type, account to create, or model to choose. Ollama needs additional
              disk space. Starting setup also downloads the AI model.
            </p>
          )}
          {(busy || stage === 'paused' || stage === 'ready') && (
            <div className="assistant-guided-status" role="status">
              {initialCheck
                ? 'Checking what is already installed…'
                : modelDownload
                  ? state?.message
                  : setup?.message}
            </div>
          )}
          {busy && ['downloading-installer', 'downloading-model'].includes(stage) && (
            <div className="assistant-download">
              <progress
                aria-label={
                  modelDownload
                    ? 'AI model download progress'
                    : 'Ollama installer download progress'
                }
                max={100}
                {...(percent === undefined ? {} : { value: percent })}
              />
              <span>
                {percent === undefined ? 'Preparing download…' : `${percent}%`}
                {total !== undefined && completed !== undefined
                  ? ` · ${size(completed)} of ${size(total)}`
                  : ''}
              </span>
            </div>
          )}
          {(setup?.error || (stage === 'error' && state?.error)) && (
            <p className="assistant-setup-error" role="alert">
              {setup?.error || state?.error}
            </p>
          )}
          <div className="assistant-buttons">
            {ready ? (
              <button className="primary" disabled={busy} onClick={onReady}>
                Start chatting
              </button>
            ) : (
              !busy && (
                <button
                  className="primary"
                  onClick={() => void action(() => window.desktop.setupAiSupport())}
                >
                  {stage === 'error'
                    ? 'Retry setup'
                    : stage === 'paused'
                      ? 'Continue setup'
                      : 'Start setup'}
                </button>
              )
            )}
            {stage === 'waiting-for-ollama' && busy && (
              <>
                <button
                  className="primary"
                  onClick={() => void action(() => window.desktop.checkAiConnection())}
                >
                  Check connection
                </button>
                <button onClick={() => void action(() => window.desktop.reopenAiInstaller())}>
                  {setup?.installerAvailable ? 'Open installer again' : 'Open Ollama'}
                </button>
              </>
            )}
            {!ready && busy && !initialCheck && (
              <button onClick={() => void action(() => window.desktop.cancelAiSupport())}>
                Pause setup
              </button>
            )}
          </div>
        </>
      )}
      {!ready && (
        <button className="assistant-setup-later" onClick={onLater}>
          Set up later
        </button>
      )}
    </section>
  )
}

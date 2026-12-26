export type AssistantSetupStage =
  | 'idle'
  | 'checking'
  | 'downloading-installer'
  | 'opening-installer'
  | 'waiting-for-ollama'
  | 'downloading-model'
  | 'ready'
  | 'paused'
  | 'error'
export interface AssistantSetupState {
  stage: AssistantSetupStage
  platform: 'win32' | 'darwin' | 'unsupported'
  message: string
  percent?: number
  completed?: number
  total?: number
  error?: string
  installerAvailable?: boolean
}

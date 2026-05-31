export type DesktopOpenSuccess = {
  ok: true
  body: string
  filePath: string
  title: string
}

export type DesktopSaveSuccess = {
  ok: true
  filePath: string
  title: string
}

export type DesktopErrorResult = {
  ok: false
  error: string
}

export type DesktopOpenResult = DesktopOpenSuccess | DesktopErrorResult
export type DesktopSaveResult = DesktopSaveSuccess | DesktopErrorResult

export type DesktopApi = {
  isDesktop: true
  openMarkdownFile: () => Promise<DesktopOpenResult | null>
  saveMarkdownFile: (payload: {
    body: string
    filePath?: string
    title: string
  }) => Promise<DesktopSaveResult | null>
  onOpenMarkdown: (callback: () => void) => () => void
  onSaveMarkdown: (callback: () => void) => () => void
}

declare global {
  interface Window {
    triMdDesktop?: DesktopApi
  }
}

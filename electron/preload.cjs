const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('triMdDesktop', {
  isDesktop: true,
  openMarkdownFile: () => ipcRenderer.invoke('dialog:open-markdown'),
  saveMarkdownFile: (payload) => ipcRenderer.invoke('dialog:save-markdown', payload),
  onOpenMarkdown: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('menu:open-markdown', listener)
    return () => ipcRenderer.removeListener('menu:open-markdown', listener)
  },
  onSaveMarkdown: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('menu:save-markdown', listener)
    return () => ipcRenderer.removeListener('menu:save-markdown', listener)
  },
})

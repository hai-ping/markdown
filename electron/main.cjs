const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron')
const fs = require('node:fs/promises')
const path = require('node:path')

const isDev = !app.isPackaged
const allowedExternalProtocols = new Set(['http:', 'https:', 'mailto:'])

function isSafeExternalUrl(url) {
  try {
    return allowedExternalProtocols.has(new URL(url).protocol)
  } catch {
    return false
  }
}

function openSafeExternalUrl(url) {
  if (isSafeExternalUrl(url)) {
    void shell.openExternal(url)
  }
}

function sanitizeFileName(value) {
  return String(value || 'untitled')
    .replace(/[<>:"/\\|?*]/g, '-')
    .split('')
    .filter((character) => character.charCodeAt(0) >= 32)
    .join('')
    .trim()
    .slice(0, 120) || 'untitled'
}

function hasMarkdownFileExtension(value) {
  return ['.md', '.markdown', '.txt'].includes(path.extname(value).toLowerCase())
}

function getErrorMessage(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback
}

function normalizeSavePayload(payload) {
  const filePath = typeof payload?.filePath === 'string' && payload.filePath.trim()
    ? payload.filePath
    : undefined

  return {
    body: typeof payload?.body === 'string' ? payload.body : '',
    filePath,
    title: sanitizeFileName(payload?.title),
  }
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 940,
    minHeight: 620,
    title: 'T MD',
    backgroundColor: '#f5f1e8',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openSafeExternalUrl(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const currentUrl = mainWindow.webContents.getURL()
    if (url === currentUrl) return

    event.preventDefault()
    openSafeExternalUrl(url)
  })

  return mainWindow
}

function createMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '打开 Markdown',
          accelerator: 'CmdOrCtrl+O',
          click: (_menuItem, browserWindow) => {
            browserWindow?.webContents.send('menu:open-markdown')
          },
        },
        {
          label: '保存当前文档',
          accelerator: 'CmdOrCtrl+S',
          click: (_menuItem, browserWindow) => {
            browserWindow?.webContents.send('menu:save-markdown')
          },
        },
        { type: 'separator' },
        { role: 'quit', label: '退出' },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '刷新' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '实际大小' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'togglefullscreen', label: '全屏' },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

ipcMain.handle('dialog:open-markdown', async () => {
  try {
    const result = await dialog.showOpenDialog({
      title: '打开 Markdown 文档',
      properties: ['openFile'],
      filters: [
        { name: 'Markdown', extensions: ['md', 'markdown', 'txt'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    })

    if (result.canceled || !result.filePaths[0]) {
      return null
    }

    const filePath = result.filePaths[0]
    const body = await fs.readFile(filePath, 'utf8')
    return {
      ok: true,
      body,
      filePath,
      title: path.basename(filePath),
    }
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, '打开 Markdown 文档失败'),
    }
  }
})

ipcMain.handle('dialog:save-markdown', async (_event, payload) => {
  try {
    const safePayload = normalizeSavePayload(payload)

    if (safePayload.filePath) {
      await fs.writeFile(safePayload.filePath, safePayload.body, 'utf8')
      return {
        ok: true,
        filePath: safePayload.filePath,
        title: path.basename(safePayload.filePath),
      }
    }

    const defaultName = hasMarkdownFileExtension(safePayload.title)
      ? safePayload.title
      : `${safePayload.title}.md`
    const result = await dialog.showSaveDialog({
      title: '保存 Markdown 文档',
      defaultPath: defaultName,
      filters: [
        { name: 'Markdown', extensions: ['md', 'markdown'] },
        { name: 'Text', extensions: ['txt'] },
      ],
    })

    if (result.canceled || !result.filePath) {
      return null
    }

    await fs.writeFile(result.filePath, safePayload.body, 'utf8')
    return {
      ok: true,
      filePath: result.filePath,
      title: path.basename(result.filePath),
    }
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, '保存 Markdown 文档失败'),
    }
  }
})

app.whenReady().then(() => {
  createMenu()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

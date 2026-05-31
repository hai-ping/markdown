import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { KeyboardEvent, ReactElement, ReactNode } from 'react'
import mermaid from 'mermaid'
import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import {
  BadgeCheck,
  Bold,
  Braces,
  CheckSquare,
  Columns3,
  Code2,
  Download,
  Eye,
  FilePlus2,
  FolderOpen,
  HardDrive,
  Heading1,
  Heading2,
  Heading3,
  Image,
  Italic,
  LayoutList,
  Link,
  List,
  ListOrdered,
  Minus,
  PencilLine,
  Plus,
  Quote,
  Search,
  Sparkles,
  Strikethrough,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import './App.css'

type DocumentItem = {
  id: string
  title: string
  body: string
  updatedAt: number
  filePath?: string
}

type ViewMode = 'edit' | 'preview' | 'split'

type MarkdownAction =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'inline-code'
  | 'heading-1'
  | 'heading-2'
  | 'heading-3'
  | 'quote'
  | 'code-block'
  | 'link'
  | 'image'
  | 'unordered-list'
  | 'ordered-list'
  | 'task-list'
  | 'table'
  | 'divider'
  | 'mermaid'

type MarkdownTool = {
  action: MarkdownAction
  group: 'text' | 'block' | 'insert'
  icon: LucideIcon
  label: string
}

const storageKey = 'tri-md-documents'
const activeKey = 'tri-md-active-document'

mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'neutral',
})

const starterBody = `# 项目周报

> 一个能在桌面、平板、手机三端舒适使用的 Markdown 编辑预览器。

## 本周完成

- [x] 搭建文档工作台
- [x] 支持实时预览
- [x] 支持 GFM 表格、任务列表和代码高亮

## 数据表

| 模块 | 状态 | 负责人 |
| --- | --- | --- |
| 编辑器 | 完成 | Product |
| 预览 | 完成 | Design |
| 导入导出 | 完成 | Ops |

## 代码片段

\`\`\`ts
type Draft = {
  title: string
  body: string
  updatedAt: number
}
\`\`\`

## Mermaid 流程图

\`\`\`mermaid
flowchart TD
  A[打开文档] --> B[编辑 Markdown]
  B --> C[实时预览]
  C --> D[保存文件]
\`\`\`

继续写下去，右侧会即时预览。`

const secondBody = `# 会议记录模板

## 目标

记录讨论结论、待办事项和风险。

## 议题

1. 当前进度
2. 阻塞问题
3. 下次交付

## Action Items

- [ ] 明确验收标准
- [ ] 同步下一步负责人
- [ ] 更新项目文档`

const createId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`

const createStarterDocuments = (): DocumentItem[] => [
  {
    id: createId(),
    title: '项目周报.md',
    body: starterBody,
    updatedAt: Date.now(),
  },
  {
    id: createId(),
    title: '会议记录模板.md',
    body: secondBody,
    updatedAt: Date.now() - 1000 * 60 * 60,
  },
]

const formatTime = (time: number) =>
  new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(time)

const getDocumentStats = (value: string) => {
  const trimmed = value.trim()
  const latinWords = trimmed.match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g) ?? []
  const cjkCharacters = trimmed.match(/[\u3400-\u9fff]/g) ?? []
  const wordCount = latinWords.length + cjkCharacters.length
  const lineCount = value ? value.split(/\r\n|\r|\n/).length : 0
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 280))

  return {
    characterCount: value.length,
    lineCount,
    readingMinutes,
    wordCount,
  }
}

const markdownFileExtensions = ['.md', '.markdown', '.txt']

const markdownTools: MarkdownTool[] = [
  { action: 'bold', group: 'text', icon: Bold, label: '加粗' },
  { action: 'italic', group: 'text', icon: Italic, label: '斜体' },
  { action: 'strike', group: 'text', icon: Strikethrough, label: '删除线' },
  { action: 'inline-code', group: 'text', icon: Code2, label: '行内代码' },
  { action: 'heading-1', group: 'block', icon: Heading1, label: '一级标题' },
  { action: 'heading-2', group: 'block', icon: Heading2, label: '二级标题' },
  { action: 'heading-3', group: 'block', icon: Heading3, label: '三级标题' },
  { action: 'quote', group: 'block', icon: Quote, label: '引用' },
  { action: 'unordered-list', group: 'block', icon: List, label: '无序列表' },
  { action: 'ordered-list', group: 'block', icon: ListOrdered, label: '有序列表' },
  { action: 'task-list', group: 'block', icon: CheckSquare, label: '任务列表' },
  { action: 'link', group: 'insert', icon: Link, label: '链接' },
  { action: 'image', group: 'insert', icon: Image, label: '图片' },
  { action: 'code-block', group: 'insert', icon: Code2, label: '代码块' },
  { action: 'table', group: 'insert', icon: Table2, label: '表格' },
  { action: 'divider', group: 'insert', icon: Minus, label: '分隔线' },
  { action: 'mermaid', group: 'insert', icon: Braces, label: 'Mermaid 图表' },
]

const hasMarkdownFileExtension = (value: string) =>
  markdownFileExtensions.some((extension) =>
    value.toLowerCase().endsWith(extension),
  )

const ensureMarkdownFileName = (value: string) =>
  hasMarkdownFileExtension(value) ? value : `${value}.md`

const getErrorMessage = (error: unknown) =>
  error instanceof Error && error.message ? error.message : '未知错误'

type CodeElementProps = {
  className?: string
  children?: ReactNode
}

let mermaidRenderCounter = 0

const getNodeText = (node: ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node)

  return Children.toArray(node)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') {
        return String(child)
      }

      if (isValidElement<CodeElementProps>(child)) {
        return getNodeText(child.props.children)
      }

      return ''
    })
    .join('')
}

const getMermaidChart = (children: ReactNode) => {
  const codeElement = Children.toArray(children).find(
    (child): child is ReactElement<CodeElementProps> =>
      isValidElement<CodeElementProps>(child) && child.type === 'code',
  )

  if (!codeElement?.props.className?.includes('language-mermaid')) return null

  return getNodeText(codeElement.props.children).trim()
}

type MermaidRenderState = {
  chart: string
  error: string
  svg: string
}

function MermaidDiagram({ chart }: { chart: string }) {
  const [renderState, setRenderState] = useState<MermaidRenderState>({
    chart: '',
    error: '',
    svg: '',
  })

  useEffect(() => {
    let isCurrent = true

    if (!chart) {
      return () => {
        isCurrent = false
      }
    }

    const renderId = `mermaid-diagram-${mermaidRenderCounter}`
    mermaidRenderCounter += 1

    void mermaid
      .render(renderId, chart)
      .then(({ svg: renderedSvg }) => {
        if (isCurrent) {
          setRenderState({ chart, error: '', svg: renderedSvg })
        }
      })
      .catch((renderError: unknown) => {
        if (isCurrent) {
          setRenderState({
            chart,
            error: getErrorMessage(renderError),
            svg: '',
          })
        }
      })

    return () => {
      isCurrent = false
    }
  }, [chart])

  if (!chart) {
    return (
      <div className="mermaid-error" role="alert">
        <strong>Mermaid 图表渲染失败</strong>
        <p>Mermaid 图表内容为空</p>
      </div>
    )
  }

  if (renderState.chart === chart && renderState.error) {
    return (
      <div className="mermaid-error" role="alert">
        <strong>Mermaid 图表渲染失败</strong>
        <p>{renderState.error}</p>
        <pre>
          <code>{chart}</code>
        </pre>
      </div>
    )
  }

  if (renderState.chart !== chart || !renderState.svg) {
    return <div className="mermaid-loading">正在渲染 Mermaid 图表...</div>
  }

  return (
    <div
      className="mermaid-diagram"
      dangerouslySetInnerHTML={{ __html: renderState.svg }}
    />
  )
}

const markdownComponents: Components = {
  pre({ children, node, ...props }) {
    const chart = getMermaidChart(children)
    void node

    if (chart !== null) return <MermaidDiagram chart={chart} />

    return <pre {...props}>{children}</pre>
  },
}

const desktop = window.triMdDesktop

function App() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const editorRef = useRef<HTMLTextAreaElement>(null)
  const [documents, setDocuments] = useState<DocumentItem[]>(() => {
    const saved = localStorage.getItem(storageKey)
    if (!saved) return createStarterDocuments()

    try {
      const parsed = JSON.parse(saved) as DocumentItem[]
      return parsed.length ? parsed : createStarterDocuments()
    } catch {
      return createStarterDocuments()
    }
  })
  const [activeId, setActiveId] = useState(() => {
    return localStorage.getItem(activeKey) ?? ''
  })
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('split')
  const [notice, setNotice] = useState('已自动保存到本地')

  const activeDocument = useMemo(() => {
    return documents.find((doc) => doc.id === activeId) ?? documents[0]
  }, [activeId, documents])

  const activeStats = useMemo(() => {
    return getDocumentStats(activeDocument?.body ?? '')
  }, [activeDocument])

  const filteredDocuments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) return documents

    return documents.filter((doc) => {
      return (
        doc.title.toLowerCase().includes(normalizedQuery) ||
        doc.body.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [documents, query])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(documents))
    } catch (error) {
      queueMicrotask(() => {
        setNotice(`本地自动保存失败：${getErrorMessage(error)}`)
      })
    }
  }, [documents])

  useEffect(() => {
    if (!activeDocument) return

    try {
      localStorage.setItem(activeKey, activeDocument.id)
    } catch (error) {
      queueMicrotask(() => {
        setNotice(`保存当前文档状态失败：${getErrorMessage(error)}`)
      })
    }
  }, [activeDocument])

  const updateActiveDocument = useCallback((updates: Partial<DocumentItem>) => {
    if (!activeDocument) return

    setDocuments((current) =>
      current.map((doc) =>
        doc.id === activeDocument.id
          ? { ...doc, ...updates, updatedAt: Date.now() }
          : doc,
      ),
    )
  }, [activeDocument])

  const commitEditorChange = useCallback(({
    body,
    notice: nextNotice,
    selectionEnd,
    selectionStart,
  }: {
    body: string
    notice: string
    selectionEnd: number
    selectionStart: number
  }) => {
    updateActiveDocument({ body })
    setNotice(nextNotice)

    requestAnimationFrame(() => {
      editorRef.current?.focus()
      editorRef.current?.setSelectionRange(selectionStart, selectionEnd)
    })
  }, [updateActiveDocument])

  const applyLinePrefix = useCallback(({
    body,
    prefixLine,
    selectionEnd,
    selectionStart,
  }: {
    body: string
    prefixLine: (line: string, index: number) => string
    selectionEnd: number
    selectionStart: number
  }) => {
    const blockStart = body.lastIndexOf('\n', selectionStart - 1) + 1
    const nextBreak = body.indexOf('\n', selectionEnd)
    const blockEnd = nextBreak === -1 ? body.length : nextBreak
    const block = body.slice(blockStart, blockEnd)
    const nextBlock = block
      .split('\n')
      .map((line, index) => prefixLine(line, index))
      .join('\n')
    const nextBody = `${body.slice(0, blockStart)}${nextBlock}${body.slice(blockEnd)}`
    const delta = nextBlock.length - block.length

    return {
      body: nextBody,
      selectionEnd: selectionEnd + delta,
      selectionStart: selectionStart + (blockStart === selectionStart ? delta : 0),
    }
  }, [])

  const applyMarkdownTool = useCallback((action: MarkdownAction) => {
    if (!activeDocument) return

    const textarea = editorRef.current
    const body = activeDocument.body
    const selectionStart = textarea?.selectionStart ?? body.length
    const selectionEnd = textarea?.selectionEnd ?? body.length
    const selectedText = body.slice(selectionStart, selectionEnd)

    const replaceSelection = ({
      fallback,
      label,
      prefix = '',
      suffix = '',
    }: {
      fallback: string
      label: string
      prefix?: string
      suffix?: string
    }) => {
      const value = selectedText || fallback
      const nextText = `${prefix}${value}${suffix}`
      const nextBody = `${body.slice(0, selectionStart)}${nextText}${body.slice(selectionEnd)}`
      const cursorStart = selectionStart + prefix.length

      commitEditorChange({
        body: nextBody,
        notice: `已插入${label}`,
        selectionEnd: cursorStart + value.length,
        selectionStart: cursorStart,
      })
    }

    if (action === 'bold') {
      replaceSelection({ fallback: '加粗文字', label: '加粗', prefix: '**', suffix: '**' })
      return
    }

    if (action === 'italic') {
      replaceSelection({ fallback: '斜体文字', label: '斜体', prefix: '*', suffix: '*' })
      return
    }

    if (action === 'strike') {
      replaceSelection({
        fallback: '删除线文字',
        label: '删除线',
        prefix: '~~',
        suffix: '~~',
      })
      return
    }

    if (action === 'inline-code') {
      replaceSelection({
        fallback: 'code',
        label: '行内代码',
        prefix: '`',
        suffix: '`',
      })
      return
    }

    if (action === 'link') {
      const value = selectedText || '链接文字'
      const nextText = `[${value}](https://example.com)`
      const nextBody = `${body.slice(0, selectionStart)}${nextText}${body.slice(selectionEnd)}`
      const urlStart = selectionStart + value.length + 3

      commitEditorChange({
        body: nextBody,
        notice: '已插入链接',
        selectionEnd: urlStart + 'https://example.com'.length,
        selectionStart: urlStart,
      })
      return
    }

    if (action === 'image') {
      const value = selectedText || '图片描述'
      const nextText = `![${value}](https://example.com/image.png)`
      const nextBody = `${body.slice(0, selectionStart)}${nextText}${body.slice(selectionEnd)}`
      const urlStart = selectionStart + value.length + 4

      commitEditorChange({
        body: nextBody,
        notice: '已插入图片',
        selectionEnd: urlStart + 'https://example.com/image.png'.length,
        selectionStart: urlStart,
      })
      return
    }

    if (action === 'code-block') {
      const value = selectedText || 'const message = "Hello Markdown"'
      const nextText = `\`\`\`ts\n${value}\n\`\`\``
      const nextBody = `${body.slice(0, selectionStart)}${nextText}${body.slice(selectionEnd)}`

      commitEditorChange({
        body: nextBody,
        notice: '已插入代码块',
        selectionEnd: selectionStart + 6 + value.length,
        selectionStart: selectionStart + 6,
      })
      return
    }

    if (action === 'divider') {
      const divider = `${selectionStart > 0 && !body.slice(0, selectionStart).endsWith('\n') ? '\n\n' : ''}---\n`
      const nextBody = `${body.slice(0, selectionStart)}${divider}${body.slice(selectionEnd)}`

      commitEditorChange({
        body: nextBody,
        notice: '已插入分隔线',
        selectionEnd: selectionStart + divider.length,
        selectionStart: selectionStart + divider.length,
      })
      return
    }

    if (action === 'table') {
      const table = '| 标题 | 说明 |\n| --- | --- |\n| 项目 | 内容 |'
      const nextBody = `${body.slice(0, selectionStart)}${table}${body.slice(selectionEnd)}`

      commitEditorChange({
        body: nextBody,
        notice: '已插入表格',
        selectionEnd: selectionStart + table.length,
        selectionStart,
      })
      return
    }

    if (action === 'mermaid') {
      const chart = '```mermaid\nflowchart TD\n  A[开始] --> B[处理]\n  B --> C[完成]\n```'
      const nextBody = `${body.slice(0, selectionStart)}${chart}${body.slice(selectionEnd)}`

      commitEditorChange({
        body: nextBody,
        notice: '已插入 Mermaid 图表',
        selectionEnd: selectionStart + chart.length,
        selectionStart,
      })
      return
    }

    const lineActionMap = {
      'heading-1': {
        label: '一级标题',
        prefixLine: (line: string) => `# ${line.replace(/^#{1,6}\s*/, '') || '一级标题'}`,
      },
      'heading-2': {
        label: '二级标题',
        prefixLine: (line: string) => `## ${line.replace(/^#{1,6}\s*/, '') || '二级标题'}`,
      },
      'heading-3': {
        label: '三级标题',
        prefixLine: (line: string) => `### ${line.replace(/^#{1,6}\s*/, '') || '三级标题'}`,
      },
      quote: {
        label: '引用',
        prefixLine: (line: string) => `> ${line.replace(/^>\s?/, '') || '引用内容'}`,
      },
      'unordered-list': {
        label: '无序列表',
        prefixLine: (line: string) => `- ${line.replace(/^[-*]\s+/, '') || '列表项'}`,
      },
      'ordered-list': {
        label: '有序列表',
        prefixLine: (line: string, index: number) =>
          `${index + 1}. ${line.replace(/^\d+\.\s+/, '') || '列表项'}`,
      },
      'task-list': {
        label: '任务列表',
        prefixLine: (line: string) =>
          `- [ ] ${line.replace(/^[-*]\s+\[[ xX]\]\s+/, '') || '待办事项'}`,
      },
    } satisfies Partial<Record<MarkdownAction, {
      label: string
      prefixLine: (line: string, index: number) => string
    }>>

    const lineAction = lineActionMap[action]
    if (!lineAction) return

    const next = applyLinePrefix({
      body,
      prefixLine: lineAction.prefixLine,
      selectionEnd,
      selectionStart,
    })

    commitEditorChange({
      ...next,
      notice: `已插入${lineAction.label}`,
    })
  }, [activeDocument, applyLinePrefix, commitEditorChange])

  const handleEditorKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(event.ctrlKey || event.metaKey)) return

    if (event.key.toLowerCase() === 'b') {
      event.preventDefault()
      applyMarkdownTool('bold')
    }

    if (event.key.toLowerCase() === 'i') {
      event.preventDefault()
      applyMarkdownTool('italic')
    }
  }, [applyMarkdownTool])

  const addImportedDocument = useCallback(({
    body,
    filePath,
    title,
  }: {
    body: string
    filePath?: string
    title: string
  }) => {
    const importedDocument: DocumentItem = {
      id: createId(),
      title,
      body,
      filePath,
      updatedAt: Date.now(),
    }

    setDocuments((current) => [importedDocument, ...current])
    setActiveId(importedDocument.id)
    setViewMode('split')
    setNotice(filePath ? '已从桌面文件打开' : '已导入文档')
  }, [])

  const createDocument = () => {
    const nextDocument: DocumentItem = {
      id: createId(),
      title: `未命名文档-${documents.length + 1}.md`,
      body: '# 新文档\n\n开始写作...',
      updatedAt: Date.now(),
    }

    setDocuments((current) => [nextDocument, ...current])
    setActiveId(nextDocument.id)
    setViewMode('edit')
    setNotice('已新建文档')
  }

  const deleteActiveDocument = () => {
    if (!activeDocument || documents.length === 1) return
    if (!window.confirm(`确定要删除“${activeDocument.title}”吗？`)) return

    const nextDocuments = documents.filter((doc) => doc.id !== activeDocument.id)
    setDocuments(nextDocuments)
    setActiveId(nextDocuments[0].id)
    setNotice('已删除当前文档')
  }

  const downloadActiveDocument = useCallback(() => {
    if (!activeDocument) return

    if (desktop) {
      void desktop
        .saveMarkdownFile({
          body: activeDocument.body,
          filePath: activeDocument.filePath,
          title: activeDocument.title,
        })
        .then((result) => {
          if (!result) {
            setNotice('已取消保存')
            return
          }

          if (!result.ok) {
            setNotice(`保存失败：${result.error}`)
            return
          }

          updateActiveDocument({
            filePath: result.filePath,
            title: result.title,
          })
          setNotice(activeDocument.filePath ? '已保存到原文件' : '已保存到桌面文件')
        })
        .catch((error: unknown) => {
          setNotice(`保存失败：${getErrorMessage(error)}`)
        })
      return
    }

    let url = ''
    try {
      const blob = new Blob([activeDocument.body], {
        type: 'text/markdown;charset=utf-8',
      })
      url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = ensureMarkdownFileName(activeDocument.title)
      link.click()
      setNotice('已导出当前文档')
    } catch (error) {
      setNotice(`导出失败：${getErrorMessage(error)}`)
    } finally {
      if (url) URL.revokeObjectURL(url)
    }
  }, [activeDocument, updateActiveDocument])

  const importDocument = async (file: File) => {
    try {
      const text = await file.text()
      addImportedDocument({
        body: text,
        title: ensureMarkdownFileName(file.name),
      })
    } catch (error) {
      setNotice(`导入失败：${getErrorMessage(error)}`)
    }
  }

  const openDocument = useCallback(() => {
    if (!desktop) {
      fileInputRef.current?.click()
      return
    }

    void desktop
      .openMarkdownFile()
      .then((result) => {
        if (!result) {
          setNotice('已取消打开')
          return
        }

        if (!result.ok) {
          setNotice(`打开失败：${result.error}`)
          return
        }

        addImportedDocument(result)
      })
      .catch((error: unknown) => {
        setNotice(`打开失败：${getErrorMessage(error)}`)
      })
  }, [addImportedDocument])

  useEffect(() => {
    if (!desktop) return undefined

    const removeOpen = desktop.onOpenMarkdown(openDocument)
    const removeSave = desktop.onSaveMarkdown(downloadActiveDocument)

    return () => {
      removeOpen()
      removeSave()
    }
  }, [downloadActiveDocument, openDocument])

  if (!activeDocument) return null

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="文档列表">
        <div className="brand">
          <div className="brand-mark">
            <Sparkles size={18} />
          </div>
          <div>
            <p>T MD</p>
            <span>{desktop ? '桌面 Markdown 工作台' : 'Markdown文档工作台'}</span>
          </div>
        </div>

        <div className="environment-pill">
          <HardDrive size={15} />
          {desktop ? 'Desktop App' : 'Web Preview'}
        </div>

        <button className="primary-action" type="button" onClick={createDocument}>
          <Plus size={18} />
          新建 Markdown
        </button>

        <label className="search-box">
          <Search size={17} />
          <input
            aria-label="搜索标题或正文"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索标题或正文"
          />
          {query && (
            <button
              aria-label="清空搜索"
              type="button"
              onClick={() => setQuery('')}
              title="清空搜索"
            >
              <X size={15} />
            </button>
          )}
        </label>

        <div className="document-list">
          {filteredDocuments.map((doc) => (
            <button
              aria-current={doc.id === activeDocument.id ? 'true' : undefined}
              className={`document-card ${
                doc.id === activeDocument.id ? 'is-active' : ''
              }`}
              key={doc.id}
              type="button"
              onClick={() => setActiveId(doc.id)}
            >
              <FilePlus2 size={17} />
              <span>
                <strong>{doc.title}</strong>
                <small>
                  {formatTime(doc.updatedAt)}
                  {doc.filePath ? ' · 桌面文件' : ' · 本地草稿'}
                </small>
              </span>
            </button>
          ))}
          {filteredDocuments.length === 0 && (
            <div className="empty-state">没有匹配的文档</div>
          )}
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="title-block">
            <input
              aria-label="文档标题"
              value={activeDocument.title}
              onChange={(event) =>
                updateActiveDocument({ title: event.target.value })
              }
            />
            <div className="document-meta" aria-label="文档统计">
              <span>{activeStats.characterCount} 字符</span>
              <span>{activeStats.wordCount} 词</span>
              <span>{activeStats.lineCount} 行</span>
              <span>约 {activeStats.readingMinutes} 分钟阅读</span>
              {activeDocument.filePath && (
                <span className="file-path" title={activeDocument.filePath}>
                  {activeDocument.filePath}
                </span>
              )}
            </div>
          </div>

          <div className="toolbar" aria-label="文档工具">
            <div className="mode-switch" aria-label="视图模式">
              <button
                aria-label="切换到编辑视图"
                aria-pressed={viewMode === 'edit'}
                className={viewMode === 'edit' ? 'is-selected' : ''}
                type="button"
                onClick={() => setViewMode('edit')}
                title="编辑"
              >
                <PencilLine size={17} />
              </button>
              <button
                aria-label="切换到分栏视图"
                aria-pressed={viewMode === 'split'}
                className={viewMode === 'split' ? 'is-selected' : ''}
                type="button"
                onClick={() => setViewMode('split')}
                title="分栏"
              >
                <Columns3 size={17} />
              </button>
              <button
                aria-label="切换到预览视图"
                aria-pressed={viewMode === 'preview'}
                className={viewMode === 'preview' ? 'is-selected' : ''}
                type="button"
                onClick={() => setViewMode('preview')}
                title="预览"
              >
                <Eye size={17} />
              </button>
            </div>

            <button
              aria-label={desktop ? '打开 Markdown' : '导入 Markdown'}
              className="icon-button"
              type="button"
              onClick={openDocument}
              title={desktop ? '打开 Markdown' : '导入 Markdown'}
            >
              <Upload size={17} />
            </button>
            <button
              aria-label={desktop ? '保存当前文档' : '导出当前文档'}
              className="icon-button"
              type="button"
              onClick={downloadActiveDocument}
              title={desktop ? '保存当前文档' : '导出当前文档'}
            >
              <Download size={17} />
            </button>
            <button
              aria-label="删除当前文档"
              className="icon-button danger"
              type="button"
              onClick={deleteActiveDocument}
              disabled={documents.length === 1}
              title="删除当前文档"
            >
              <Trash2 size={17} />
            </button>
          </div>
        </header>

        <div className={`panes view-${viewMode}`}>
          <section className="editor-pane" aria-label="Markdown 编辑区">
            <div className="pane-label">
              <PencilLine size={16} />
              编辑
            </div>
            <div className="markdown-toolbar" aria-label="Markdown 快捷编辑工具栏">
              {(['text', 'block', 'insert'] as const).map((group) => (
                <div className="markdown-toolbar-group" key={group}>
                  {markdownTools
                    .filter((tool) => tool.group === group)
                    .map(({ action, icon: Icon, label }) => (
                      <button
                        aria-label={label}
                        key={action}
                        type="button"
                        onClick={() => applyMarkdownTool(action)}
                        title={label}
                      >
                        <Icon size={16} />
                      </button>
                    ))}
                </div>
              ))}
            </div>
            <textarea
              ref={editorRef}
              value={activeDocument.body}
              onChange={(event) =>
                updateActiveDocument({ body: event.target.value })
              }
              onKeyDown={handleEditorKeyDown}
              spellCheck="false"
            />
          </section>

          <section className="preview-pane" aria-label="Markdown 预览区">
            <div className="pane-label">
              <LayoutList size={16} />
              预览
            </div>
            <article className="markdown-preview">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={markdownComponents}
              >
                {activeDocument.body}
              </ReactMarkdown>
            </article>
          </section>
        </div>

        <footer className="statusbar">
          <span>
            <BadgeCheck size={15} />
            {notice}
          </span>
          <span>{desktop ? 'Ctrl+O 打开 / Ctrl+S 保存' : '浏览器本地保存'}</span>
        </footer>
      </section>

      <input
        ref={fileInputRef}
        className="hidden-input"
        type="file"
        accept=".md,.markdown,text/markdown,text/plain"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void importDocument(file)
          event.target.value = ''
        }}
      />

      <button
        className="mobile-import"
        type="button"
        onClick={openDocument}
      >
        <FolderOpen size={18} />
        {desktop ? '打开' : '导入'}
      </button>
    </main>
  )
}

export default App

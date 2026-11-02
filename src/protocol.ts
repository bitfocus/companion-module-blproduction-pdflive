export type ServerConfig = {
    host: string
    port: number
    protocol: 'http' | 'https'
    session: string
    adminPin?: string
}

export type SharedState = {
    page: number | null
    file: string | null
    maxPage: number | null
}

export type StateUpdate = {
    state: SharedState
    refreshFiles: boolean
}

export type ActionRequest = {
    url: URL
    method: 'GET' | 'DELETE' | 'POST'
}

export function getActionRequest(
    config: ServerConfig,
    action: 'next_page' | 'previous_page' | 'go_to_page' | 'load_pdf' | 'delete_pdf' | 'refresh_files' | 'upload_pdf',
    options: { page?: number; file?: string; replace?: boolean } = {},
): ActionRequest {
    switch (action) {
        case 'next_page':
            return { url: getApiUrl(config, '/next'), method: 'GET' }
        case 'previous_page':
            return { url: getApiUrl(config, '/prev'), method: 'GET' }
        case 'go_to_page':
            if (!isPositiveInteger(options.page)) throw new Error('Page must be a positive integer')
            return { url: getApiUrl(config, `/page/${options.page}`), method: 'GET' }
        case 'load_pdf':
            if (!options.file) throw new Error('PDF filename is required')
            return { url: getFileApiUrl(config, 'load', options.file), method: 'GET' }
        case 'delete_pdf':
            if (!options.file) throw new Error('PDF filename is required')
            return { url: getFileApiUrl(config, 'delete', options.file), method: 'DELETE' }
        case 'refresh_files':
            return { url: getApiUrl(config, '/files'), method: 'GET' }
        case 'upload_pdf': {
            const url = getApiUrl(config, '/upload')
            // Without this the server refuses to replace a PDF of the same name
            if (options.replace) url.searchParams.set('overwrite', '1')
            return { url, method: 'POST' }
        }
    }
}

// The admin PIN header, needed by uploads and deletes once a PIN is set in PDF Live
export function getRequestHeaders(config: ServerConfig): Record<string, string> {
    const pin = config.adminPin?.trim()
    return pin ? { 'X-PDF-Live-Pin': pin } : {}
}

// Explains PDF Live error responses that need a change in the module configuration
export function describeErrorResponse(status: number, body: string): string {
    let error = ''
    try {
        const parsed: unknown = JSON.parse(body)
        if (typeof parsed === 'object' && parsed !== null && typeof (parsed as Record<string, unknown>).error === 'string') {
            error = (parsed as Record<string, string>).error
        }
    } catch {
        // Not JSON, fall back to the raw text
    }
    if (error === 'pin_required') return 'PDF Live needs the admin PIN; enter it in the module configuration'
    if (error === 'pin_invalid') return 'The admin PIN in the module configuration is wrong'
    if (error === 'pin_locked') return 'Too many wrong admin PINs; PDF Live is locked for a moment'
    if (error === 'file_exists') return 'A PDF with this name exists; turn on "Replace existing PDF" in the action'
    const detail = body.slice(0, 300)
    return `HTTP ${status}${detail ? `: ${detail}` : ''}`
}

// "3 / 12", or just the page while the page count is not known yet
export function formatPagePosition(state: SharedState): string {
    if (state.page === null) return ''
    return state.maxPage === null ? String(state.page) : `${state.page} / ${state.maxPage}`
}

export function isFirstPage(state: SharedState): boolean {
    return state.file !== null && state.page === 1
}

export function isLastPage(state: SharedState): boolean {
    return state.file !== null && state.page !== null && state.maxPage !== null && state.page >= state.maxPage
}

export function getBaseUrl(config: ServerConfig): URL {
    const host = config.host.trim()
    if (!host || !Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
        throw new Error('Enter a valid server host and port')
    }

    const formattedHost = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host
    return new URL(`${config.protocol}://${formattedHost}:${config.port}`)
}

export function getWebSocketUrl(config: ServerConfig): URL {
    const url = getBaseUrl(config)
    url.protocol = config.protocol === 'https' ? 'wss:' : 'ws:'
    url.searchParams.set('session', config.session || 'default')
    return url
}

export function getApiUrl(config: ServerConfig, path: string): URL {
    const url = new URL(path, getBaseUrl(config))
    url.searchParams.set('session', config.session || 'default')
    return url
}

export function getFileApiUrl(config: ServerConfig, action: 'load' | 'delete', file: string): URL {
    return getApiUrl(config, `/${action}/${encodeURIComponent(file)}`)
}

export function isPositiveInteger(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value > 0
}

export function canAdvancePage(page: number | null, maxPage: number | null): boolean {
    return maxPage === null || page === null || page < maxPage
}

export function reduceWebSocketMessage(state: SharedState, message: unknown): StateUpdate {
    if (typeof message !== 'object' || message === null || !('action' in message)) {
        return { state, refreshFiles: false }
    }

    const event = message as Record<string, unknown>
    const nextState = { ...state }
    let refreshFiles = false

    switch (event.action) {
        case 'init': {
            const shared = event.state
            if (typeof shared === 'object' && shared !== null) {
                const initial = shared as Record<string, unknown>
                nextState.page = isPositiveInteger(initial.page) ? initial.page : null
                nextState.file = typeof initial.file === 'string' ? initial.file : null
                nextState.maxPage = isPositiveInteger(initial.maxPage) ? initial.maxPage : null
            }
            refreshFiles = true
            break
        }
        case 'load':
            if (typeof event.file === 'string') nextState.file = event.file
            if (isPositiveInteger(event.page)) nextState.page = event.page
            nextState.maxPage = null
            refreshFiles = true
            break
        case 'page_count':
            if (isPositiveInteger(event.maxPage)) nextState.maxPage = event.maxPage
            if (isPositiveInteger(event.page)) nextState.page = event.page
            break
        case 'next':
        case 'prev':
        case 'page':
            if (isPositiveInteger(event.page)) nextState.page = event.page
            break
        case 'file_deleted':
            if (typeof event.file === 'string' && event.file === nextState.file) {
                nextState.file = null
                nextState.maxPage = null
            }
            refreshFiles = true
            break
        case 'reload_file':
            refreshFiles = true
            break
    }

    return { state: nextState, refreshFiles }
}
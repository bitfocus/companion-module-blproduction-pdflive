import { openAsBlob } from 'node:fs'
import path from 'node:path'
import {
    InstanceBase,
    InstanceStatus,
    type SomeCompanionConfigField,
} from '@companion-module/base'
import { updateActions, type ActionsSchema } from './actions.js'
import { getConfigFields, type ModuleConfig } from './config.js'
import { updateFeedbacks, type FeedbacksSchema } from './feedbacks.js'
import {
    getApiUrl,
    getActionRequest,
    getWebSocketUrl,
    canAdvancePage,
    isPositiveInteger,
    reduceWebSocketMessage,
    type SharedState,
} from './protocol.js'
import { updatePresets } from './presets.js'
import { updateVariableDefinitions } from './variables.js'

export type ModuleSchema = {
    config: ModuleConfig
    secrets: undefined
    actions: ActionsSchema
    feedbacks: FeedbacksSchema
    variables: {
        connection_state: string
        current_page: number | string
        current_pdf: string
        current_session: string
    }
}

export class ModuleInstance extends InstanceBase<ModuleSchema> {
    private config!: ModuleConfig
    private state: SharedState = { page: null, file: null, maxPage: null }
    private currentSession = 'default'
    private currentSessionName = 'default'
    private files: string[] = []
    private socket?: WebSocket
    private reconnectTimer?: ReturnType<typeof setTimeout>
    private requestControllers = new Set<AbortController>()
    private generation = 0
    private connected = false
    private destroyed = false

    async init(config: ModuleConfig): Promise<void> {
        this.config = config
        this.currentSession = config.session?.trim() || 'default'
        this.currentSessionName = this.currentSession
        this.destroyed = false
        updateActions(this)
        updateFeedbacks(this)
        updatePresets(this)
        updateVariableDefinitions(this)
        this.updateVariables()
        this.startConnection()
    }

    async configUpdated(config: ModuleConfig): Promise<void> {
        this.stopConnection()
        this.config = config
        this.currentSession = config.session?.trim() || 'default'
        this.currentSessionName = this.currentSession
        this.state = { page: null, file: null, maxPage: null }
        this.destroyed = false
        this.startConnection()
    }

    async destroy(): Promise<void> {
        this.destroyed = true
        this.stopConnection()
    }

    getConfigFields(): SomeCompanionConfigField[] {
        return getConfigFields()
    }

    getPdfChoices(): Array<{ id: string; label: string }> {
        return this.files.length > 0
            ? this.files.map((file) => ({ id: file, label: file }))
            : [{ id: '', label: 'No PDFs found; refresh the list' }]
    }

    isPositivePage(value: unknown): value is number {
        return isPositiveInteger(value)
    }

    isConnected(): boolean {
        return this.connected
    }

    getCurrentFile(): string | null {
        return this.state.file
    }

    getCurrentPage(): number | null {
        return this.state.page
    }

    getCurrentSession(): string {
        return this.currentSessionName
    }

    async changeSession(sessionName: string): Promise<void> {
        const requestedName = sessionName.trim()
        if (!requestedName) {
            this.log('warn', 'Session name cannot be empty')
            return
        }

        try {
            const sessionsResponse = await this.fetchWithLifecycle(
                getApiUrl(this.getRuntimeConfig(), '/sessions'),
            )
            if (!sessionsResponse.ok) throw new Error(`HTTP ${sessionsResponse.status}`)
            const result: unknown = await sessionsResponse.json()
            if (!Array.isArray(result)) throw new Error('Unexpected response from /sessions')

            const session = result.find((item): item is { id: string; name: string } =>
                typeof item === 'object' && item !== null &&
                typeof item.id === 'string' && typeof item.name === 'string' &&
                (item.name === requestedName || item.id === requestedName),
            )
            if (!session) {
                this.log('warn', `Session not found: ${requestedName}`)
                return
            }

            this.stopConnection()
            this.currentSession = session.id
            this.currentSessionName = session.name
            this.state = { page: null, file: null, maxPage: null }
            this.updateVariables()
            this.startConnection()
        } catch (error) {
            this.log('error', `Could not change PDF Live session: ${errorMessage(error)}`)
        }
    }

    async sendApiRequest(action: 'next_page' | 'previous_page' | 'go_to_page', page?: number): Promise<void> {
        if (action === 'next_page' && !canAdvancePage(this.state.page, this.state.maxPage)) {
            return
        }

        try {
            const request = getActionRequest(this.getRuntimeConfig(), action, { page })
            const response = await this.fetchWithLifecycle(request.url, { method: request.method })
            if (!response.ok) {
                const detail = (await response.text()).slice(0, 300)
                throw new Error(`HTTP ${response.status}${detail ? `: ${detail}` : ''}`)
            }
        } catch (error) {
            this.log('error', `PDF Live request failed: ${errorMessage(error)}`)
        }
    }

    async sendFileRequest(action: 'load' | 'delete', file: string): Promise<void> {
        try {
            const request = getActionRequest(this.getRuntimeConfig(), action === 'load' ? 'load_pdf' : 'delete_pdf', { file })
            const response = await this.fetchWithLifecycle(request.url, { method: request.method })
            if (!response.ok) {
                const detail = (await response.text()).slice(0, 300)
                throw new Error(`HTTP ${response.status}${detail ? `: ${detail}` : ''}`)
            }
            if (action === 'delete') await this.refreshFiles()
        } catch (error) {
            this.log('error', `PDF Live ${action} request failed: ${errorMessage(error)}`)
        }
    }

    async refreshFiles(): Promise<void> {
        try {
            const request = getActionRequest(this.getRuntimeConfig(), 'refresh_files')
            const response = await this.fetchWithLifecycle(request.url, { method: request.method })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const result: unknown = await response.json()
            if (!Array.isArray(result) || result.some((file) => typeof file !== 'string')) {
                throw new Error('Unexpected response from /files')
            }
            this.files = result.filter((file: string) => file.toLowerCase().endsWith('.pdf')).sort()
            updateActions(this)
        } catch (error) {
            this.log('error', `Could not refresh the PDF list: ${errorMessage(error)}`)
        }
    }

    async uploadPdf(filePath: string): Promise<void> {
        try {
            const localPath = filePath.trim()
            if (!localPath || path.extname(localPath).toLowerCase() !== '.pdf') {
                throw new Error('Enter a path to a PDF file on the Companion machine')
            }
            const file = await openAsBlob(localPath, { type: 'application/pdf' })
            const form = new FormData()
            form.append('pdf', file, path.basename(localPath))
            const request = getActionRequest(this.getRuntimeConfig(), 'upload_pdf')
            const response = await this.fetchWithLifecycle(request.url, {
                method: request.method,
                body: form,
            })
            if (!response.ok) {
                const detail = (await response.text()).slice(0, 300)
                throw new Error(`HTTP ${response.status}${detail ? `: ${detail}` : ''}`)
            }
            await this.refreshFiles()
        } catch (error) {
            this.log('error', `PDF upload failed: ${errorMessage(error)}`)
        }
    }

    private startConnection(): void {
        const generation = ++this.generation
        this.setConnected(false)
        this.updateVariables()
        this.updateStatus(InstanceStatus.Connecting)
        updateActions(this)
        void this.refreshFiles()
        this.openSocket(generation)
    }

    private openSocket(generation: number): void {
        if (this.destroyed || generation !== this.generation) return
        try {
            const socket = new WebSocket(getWebSocketUrl(this.getRuntimeConfig()))
            this.socket = socket
            socket.onopen = () => {
                if (generation !== this.generation) return
                this.setConnected(true)
                this.updateStatus(InstanceStatus.Ok)
            }
            socket.onmessage = (event) => {
                if (generation !== this.generation || typeof event.data !== 'string') return
                try {
                    const message = JSON.parse(event.data) as unknown
                    if (typeof message === 'object' && message !== null) {
                        const payload = message as Record<string, unknown>
                        if (payload.action === 'init') {
                            if (typeof payload.sessionId === 'string') this.currentSession = payload.sessionId
                            if (typeof payload.sessionName === 'string') this.currentSessionName = payload.sessionName
                        } else if (payload.action === 'session_renamed' && payload.sessionId === this.currentSession) {
                            if (typeof payload.name === 'string') this.currentSessionName = payload.name
                        } else if (payload.action === 'session_deleted' && payload.sessionId === this.currentSession) {
                            this.currentSession = typeof payload.fallbackSessionId === 'string' ? payload.fallbackSessionId : 'default'
                            this.currentSessionName = typeof payload.fallbackSessionName === 'string' ? payload.fallbackSessionName : 'Default'
                            this.state = { page: null, file: null, maxPage: null }
                        }
                    }

                    const update = reduceWebSocketMessage(this.state, message)
                    this.state = update.state
                    this.updateVariables()
                    this.checkFeedbacks('current_page', 'current_pdf')
                    if (update.refreshFiles) void this.refreshFiles()
                } catch (error) {
                    this.log('warn', `Invalid PDF Live WebSocket message: ${errorMessage(error)}`)
                }
            }
            socket.onerror = () => {
                if (generation !== this.generation) return
                this.log('warn', 'PDF Live WebSocket error')
                this.setConnected(false)
                this.updateStatus(InstanceStatus.ConnectionFailure, 'WebSocket error')
            }
            socket.onclose = () => {
                if (generation !== this.generation) return
                this.socket = undefined
                this.setConnected(false)
                this.updateStatus(InstanceStatus.Disconnected, 'WebSocket closed; reconnecting')
                this.scheduleReconnect(generation)
            }
        } catch (error) {
            this.log('error', `Could not connect to PDF Live: ${errorMessage(error)}`)
            this.setConnected(false)
            this.updateStatus(InstanceStatus.ConnectionFailure, errorMessage(error))
            this.scheduleReconnect(generation)
        }
    }

    private scheduleReconnect(generation: number): void {
        if (this.destroyed || generation !== this.generation || this.reconnectTimer) return
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = undefined
            this.openSocket(generation)
        }, 2000)
    }

    private stopConnection(): void {
        this.generation++
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
        this.reconnectTimer = undefined
        this.socket?.close()
        this.socket = undefined
        for (const controller of this.requestControllers) controller.abort()
        this.requestControllers.clear()
        this.setConnected(false)
    }

    private async fetchWithLifecycle(input: URL, init?: RequestInit): Promise<Response> {
        const controller = new AbortController()
        this.requestControllers.add(controller)
        const timeout = setTimeout(() => controller.abort(), 15000)
        try {
            return await fetch(input, { ...init, signal: controller.signal })
        } finally {
            clearTimeout(timeout)
            this.requestControllers.delete(controller)
        }
    }

    private setConnected(connected: boolean): void {
        if (this.connected === connected) return
        this.connected = connected
        this.setVariableValues({ connection_state: connected ? 'Connected' : 'Disconnected' })
        this.checkFeedbacks('connection')
    }

    private updateVariables(): void {
        this.setVariableValues({
            connection_state: this.connected ? 'Connected' : 'Disconnected',
            current_page: this.state.page ?? '',
            current_pdf: this.state.file ?? '',
            current_session: this.currentSessionName,
        })
    }

    private getRuntimeConfig(): ModuleConfig {
        return { ...this.config, session: this.currentSession }
    }
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error)
}

export default ModuleInstance
import type { CompanionPresetDefinitions, CompanionPresetSection } from '@companion-module/base'
import type { ModuleSchema, ModuleInstance } from './main.js'

export function updatePresets(self: ModuleInstance): void {
    const structure: CompanionPresetSection[] = [
        {
            id: 'navigation',
            name: 'Navigation',
            definitions: [
                { id: 'previous', name: 'Previous page', description: 'Go to the previous PDF page', type: 'simple', presets: ['previous'] },
                { id: 'next', name: 'Next page', description: 'Go to the next PDF page', type: 'simple', presets: ['next'] },
                { id: 'first', name: 'First page', description: 'Go to page 1', type: 'simple', presets: ['first'] },
            ],
        },
        {
            id: 'current_state',
            name: 'Current state',
            definitions: [
                { id: 'current_page', name: 'Current page', description: 'Display the shared current page and page count', type: 'simple', presets: ['current_page'] },
                { id: 'current_pdf', name: 'Current PDF', description: 'Display the currently loaded PDF', type: 'simple', presets: ['current_pdf'] },
            ],
        },
        {
            id: 'sessions',
            name: 'Sessions',
            definitions: [
                { id: 'current_session', name: 'Current session', description: 'Display the active PDF Live session', type: 'simple', presets: ['current_session'] },
                { id: 'change_session', name: 'Change session', description: 'Change the active PDF Live session', type: 'simple', presets: ['change_session'] },
            ],
        },
    ]
    const presets: CompanionPresetDefinitions<ModuleSchema> = {
        previous: {
            type: 'simple',
            name: 'Previous page',
            style: { text: 'Page\n◀', size: 'auto', color: 0xffffff, bgcolor: 0x315b70, show_topbar: false },
            steps: [{ down: [{ actionId: 'previous_page', options: {} }], up: [] }],
            feedbacks: [{ feedbackId: 'first_page', options: {}, style: { bgcolor: 0x3a3a3a, color: 0x8a8a8a } }],
        },
        next: {
            type: 'simple',
            name: 'Next page',
            style: { text: 'Page\n▶', size: 'auto', color: 0xffffff, bgcolor: 0x315b70, show_topbar: false },
            steps: [{ down: [{ actionId: 'next_page', options: {} }], up: [] }],
            feedbacks: [{ feedbackId: 'last_page', options: {}, style: { bgcolor: 0x3a3a3a, color: 0x8a8a8a } }],
        },
        first: {
            type: 'simple',
            name: 'Go to page',
            style: { text: '1', size: 'auto', color: 0xffffff, bgcolor: 0x315b70, show_topbar: false },
            steps: [{ down: [{ actionId: 'go_to_page', options: { page: 1 } }], up: [] }],
            feedbacks: [],
        },
        current_page: {
            type: 'simple',
            name: 'Current page',
            style: { text: 'Page\n$(pdflive:page_position)', size: 'auto', color: 0xffffff, bgcolor: 0x34495e, show_topbar: false },
            steps: [{ down: [], up: [] }],
            feedbacks: [],
        },
        current_pdf: {
            type: 'simple',
            name: 'Current PDF',
            style: { text: '$(pdflive:current_title)', size: 'auto', color: 0xffffff, bgcolor: 0x34495e, show_topbar: false },
            steps: [{ down: [], up: [] }],
            feedbacks: [],
        },
        current_session: {
            type: 'simple',
            name: 'Current session',
            style: { text: 'Session\n$(pdflive:current_session)', size: 'auto', color: 0xffffff, bgcolor: 0x34495e, show_topbar: false },
            steps: [{ down: [], up: [] }],
            feedbacks: [],
        },
        change_session: {
            type: 'simple',
            name: 'Change session',
            style: { text: 'Set\nSession', size: 'auto', color: 0xffffff, bgcolor: 0x315b70, show_topbar: false },
            steps: [{ down: [{ actionId: 'set_session', options: { session: 'default' } }], up: [] }],
            feedbacks: [],
        },
    }
    self.setPresetDefinitions(structure, presets)
}
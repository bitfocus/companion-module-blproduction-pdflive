import type { ModuleInstance } from './main.js'

export function updateVariableDefinitions(self: ModuleInstance): void {
    self.setVariableDefinitions({
        connection_state: { name: 'Connection state' },
        current_page: { name: 'Current page' },
        current_pdf: { name: 'Current PDF' },
        current_session: { name: 'Current session' },
        page_count: { name: 'Number of pages' },
        page_position: { name: 'Page position, e.g. 3 / 12' },
        current_title: { name: 'Current PDF without .pdf' },
    })
}
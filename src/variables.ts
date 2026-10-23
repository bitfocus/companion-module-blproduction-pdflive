import type { ModuleInstance } from './main.js'

export function updateVariableDefinitions(self: ModuleInstance): void {
    self.setVariableDefinitions({
        connection_state: { name: 'Connection state' },
        current_page: { name: 'Current page' },
        current_pdf: { name: 'Current PDF' },
        current_session: { name: 'Current session' },
    })
}
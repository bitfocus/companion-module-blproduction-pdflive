import type { ModuleInstance } from './main.js'

export type FeedbacksSchema = {
    connection: { type: 'boolean'; options: Record<string, never> }
    current_pdf: { type: 'boolean'; options: { file: string } }
    current_page: { type: 'boolean'; options: { page: number } }
    first_page: { type: 'boolean'; options: Record<string, never> }
    last_page: { type: 'boolean'; options: Record<string, never> }
}

export function updateFeedbacks(self: ModuleInstance): void {
    self.setFeedbackDefinitions({
        connection: {
            type: 'boolean',
            name: 'Connection is established',
            defaultStyle: { bgcolor: 0x16803c, color: 0xffffff },
            options: [],
            callback: () => self.isConnected(),
        },
        current_pdf: {
            type: 'boolean',
            name: 'Current PDF matches',
            defaultStyle: { bgcolor: 0x16803c, color: 0xffffff },
            options: [
                {
                    id: 'file',
                    type: 'textinput',
                    label: 'PDF filename',
                    default: '',
                },
            ],
            callback: (feedback) => Boolean(feedback.options.file) && self.getCurrentFile() === feedback.options.file,
        },
        current_page: {
            type: 'boolean',
            name: 'Current page matches',
            defaultStyle: { bgcolor: 0x16803c, color: 0xffffff },
            options: [
                {
                    id: 'page',
                    type: 'number',
                    label: 'Page number',
                    default: 1,
                    min: 1,
                    max: 2147483647,
                    step: 1,
                },
            ],
            callback: (feedback) => self.getCurrentPage() === feedback.options.page,
        },
        first_page: {
            type: 'boolean',
            name: 'On the first page',
            description: 'For example to dim a "previous page" button',
            defaultStyle: { bgcolor: 0x3a3a3a, color: 0x8a8a8a },
            options: [],
            callback: () => self.isOnFirstPage(),
        },
        last_page: {
            type: 'boolean',
            name: 'On the last page',
            description: 'For example to dim a "next page" button',
            defaultStyle: { bgcolor: 0x3a3a3a, color: 0x8a8a8a },
            options: [],
            callback: () => self.isOnLastPage(),
        },
    })
}
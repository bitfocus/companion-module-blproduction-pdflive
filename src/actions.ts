import type { DropdownChoice } from '@companion-module/base'
import type { ModuleInstance } from './main.js'

export type ActionsSchema = {
    next_page: { options: Record<string, never> }
    previous_page: { options: Record<string, never> }
    go_to_page: { options: { page: number } }
    load_pdf: { options: { file: string } }
    delete_pdf: { options: { file: string } }
    refresh_files: { options: Record<string, never> }
    upload_pdf: { options: { file_path: string; replace: boolean } }
    set_session: { options: { session: string } }
}

export function updateActions(self: ModuleInstance): void {
    const fileChoices: DropdownChoice<string>[] = self.getPdfChoices()

    self.setActionDefinitions({
        next_page: {
            name: 'Next page',
            options: [],
            callback: async () => self.sendApiRequest('next_page'),
        },
        previous_page: {
            name: 'Previous page',
            options: [],
            callback: async () => self.sendApiRequest('previous_page'),
        },
        go_to_page: {
            name: 'Go to page',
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
            callback: async (event) => {
                if (!self.isPositivePage(event.options.page)) {
                    self.log('warn', 'Go to page requires a positive integer')
                    return
                }
                await self.sendApiRequest('go_to_page', event.options.page)
            },
        },
        load_pdf: {
            name: 'Load PDF',
            options: [
                {
                    id: 'file',
                    type: 'dropdown',
                    label: 'PDF file',
                    choices: fileChoices,
                    default: fileChoices[0]?.id ?? '',
                },
            ],
            callback: async (event) => {
                if (event.options.file) await self.sendFileRequest('load', event.options.file)
            },
        },
        delete_pdf: {
            name: 'Delete PDF',
            options: [
                {
                    id: 'file',
                    type: 'dropdown',
                    label: 'PDF file',
                    choices: fileChoices,
                    default: fileChoices[0]?.id ?? '',
                },
            ],
            callback: async (event) => {
                if (event.options.file) await self.sendFileRequest('delete', event.options.file)
            },
        },
        refresh_files: {
            name: 'Refresh PDF list',
            options: [],
            callback: async () => self.refreshFiles(),
        },
        upload_pdf: {
            name: 'Upload PDF',
            options: [
                {
                    id: 'file_path',
                    type: 'textinput',
                    label: 'PDF path on Companion machine',
                    default: '',
                    useVariables: false,
                    description: 'This path must be accessible to the machine running Companion.',
                },
                {
                    id: 'replace',
                    type: 'checkbox',
                    label: 'Replace existing PDF',
                    default: false,
                    description: 'Otherwise the upload fails when PDF Live already has a PDF with this name.',
                },
            ],
            callback: async (event) => self.uploadPdf(event.options.file_path, event.options.replace),
        },
        set_session: {
            name: 'Change session',
            options: [
                {
                    id: 'session',
                    type: 'textinput',
                    label: 'Session name',
                    default: self.getCurrentSession(),
                    useVariables: true,
                },
            ],
            callback: async (event) => self.changeSession(event.options.session),
        },
    })
}
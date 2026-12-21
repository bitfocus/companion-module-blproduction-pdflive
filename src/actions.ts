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
			callback: async (_event, context) => self.sendApiRequest('next_page', undefined, context.signal),
		},
		previous_page: {
			name: 'Previous page',
			options: [],
			callback: async (_event, context) => self.sendApiRequest('previous_page', undefined, context.signal),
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
			callback: async (event, context) => {
				if (!self.isPositivePage(event.options.page)) {
					self.log('warn', 'Go to page requires a positive integer')
					return
				}
				await self.sendApiRequest('go_to_page', event.options.page, context.signal)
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
					// An expression may name a PDF that isn't in the list yet; PDF Live checks it
					allowInvalidValues: true,
				},
			],
			callback: async (event, context) => {
				const file = String(event.options.file ?? '').trim()
				if (file) await self.sendFileRequest('load', file, context.signal)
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
					// An expression may name a PDF that isn't in the list yet; PDF Live checks it
					allowInvalidValues: true,
				},
			],
			callback: async (event, context) => {
				const file = String(event.options.file ?? '').trim()
				if (file) await self.sendFileRequest('delete', file, context.signal)
			},
		},
		refresh_files: {
			name: 'Refresh PDF list',
			options: [],
			callback: async (_event, context) => self.refreshFiles(context.signal),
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
			callback: async (event, context) =>
				self.uploadPdf(event.options.file_path, event.options.replace, context.signal),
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
			callback: async (event, context) => self.changeSession(event.options.session, context.signal),
		},
	})
}

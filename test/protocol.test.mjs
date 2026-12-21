import assert from 'node:assert/strict'
import test from 'node:test'
import {
	getApiUrl,
	getActionRequest,
	getFileApiUrl,
	getWebSocketUrl,
	canAdvancePage,
	describeErrorResponse,
	formatPagePosition,
	getRequestHeaders,
	hasValidServerAddress,
	isFirstPage,
	isLastPage,
	isPositiveInteger,
	reduceWebSocketMessage,
} from '../dist/protocol.js'

const config = { host: 'localhost', port: 3000, protocol: 'http', session: 'default' }

test('builds root HTTP and WebSocket URLs from configuration', () => {
	assert.equal(getApiUrl(config, '/next').href, 'http://localhost:3000/next?session=default')
	assert.equal(getWebSocketUrl(config).href, 'ws://localhost:3000/?session=default')
	assert.equal(getWebSocketUrl({ ...config, protocol: 'https' }).href, 'wss://localhost:3000/?session=default')
	assert.equal(getApiUrl({ ...config, session: 'Second screen' }, '/next').searchParams.get('session'), 'Second screen')
	assert.equal(getWebSocketUrl({ ...config, session: 'Second screen' }).searchParams.get('session'), 'Second screen')
})

test('treats an empty host or invalid port as a setting to fix', () => {
	assert.equal(hasValidServerAddress(config), true)
	assert.equal(hasValidServerAddress({ ...config, host: '' }), false)
	assert.equal(hasValidServerAddress({ ...config, host: '   ' }), false)
	assert.equal(hasValidServerAddress({ ...config, port: 0 }), false)
	assert.equal(hasValidServerAddress({ ...config, port: Number.NaN }), false)
})

test('encodes PDF filenames as one URL path segment', () => {
	assert.equal(
		getFileApiUrl(config, 'load', 'Choir rehearsal #1 & notes.pdf').href,
		'http://localhost:3000/load/Choir%20rehearsal%20%231%20%26%20notes.pdf?session=default',
	)
	assert.equal(getFileApiUrl(config, 'delete', 'A B.pdf').pathname, '/delete/A%20B.pdf')
})

test('constructs each Companion action request using the PDF Live API', () => {
	assert.deepEqual(getActionRequest(config, 'next_page'), {
		url: new URL('http://localhost:3000/next?session=default'),
		method: 'GET',
	})
	assert.equal(getActionRequest(config, 'previous_page').url.pathname, '/prev')
	assert.equal(getActionRequest(config, 'go_to_page', { page: 12 }).url.pathname, '/page/12')
	assert.equal(getActionRequest(config, 'load_pdf', { file: 'set list.pdf' }).url.pathname, '/load/set%20list.pdf')
	assert.equal(getActionRequest(config, 'delete_pdf', { file: 'set list.pdf' }).method, 'DELETE')
	assert.equal(getActionRequest(config, 'refresh_files').url.pathname, '/files')
	assert.equal(getActionRequest(config, 'upload_pdf').method, 'POST')
	assert.throws(() => getActionRequest(config, 'go_to_page', { page: 0 }), /positive integer/)
})

test('accepts only positive integer page numbers', () => {
	assert.equal(isPositiveInteger(1), true)
	assert.equal(isPositiveInteger(2.5), false)
	assert.equal(isPositiveInteger(0), false)
	assert.equal(isPositiveInteger('3'), false)
})

test('blocks next page at the known PDF maximum', () => {
	assert.equal(canAdvancePage(4, 5), true)
	assert.equal(canAdvancePage(5, 5), false)
	assert.equal(canAdvancePage(null, 5), true)
	assert.equal(canAdvancePage(100, null), true)
})

test('uses init and subsequent WebSocket events for shared state', () => {
	let state = { page: null, file: null, maxPage: null }
	let update = reduceWebSocketMessage(state, {
		action: 'init',
		state: { page: 4, file: 'score.pdf', maxPage: 40 },
	})
	state = update.state
	assert.deepEqual(state, { page: 4, file: 'score.pdf', maxPage: 40 })
	assert.equal(update.refreshFiles, true)

	for (const action of ['next', 'prev', 'page']) {
		update = reduceWebSocketMessage(state, { action, page: 7 })
		state = update.state
		assert.equal(state.page, 7)
	}

	update = reduceWebSocketMessage(state, { action: 'load', file: 'new.pdf', page: 1 })
	state = update.state
	assert.deepEqual(state, { page: 1, file: 'new.pdf', maxPage: null })

	update = reduceWebSocketMessage(state, { action: 'page_count', maxPage: 12, page: 1 })
	state = update.state
	assert.deepEqual(state, { page: 1, file: 'new.pdf', maxPage: 12 })

	update = reduceWebSocketMessage(state, { action: 'reload_file', file: 'new.pdf' })
	assert.equal(update.refreshFiles, true)
	assert.deepEqual(update.state, state)

	update = reduceWebSocketMessage(state, { action: 'file_deleted', file: 'new.pdf' })
	assert.equal(update.state.file, null)
	assert.equal(update.state.maxPage, null)
	assert.equal(update.refreshFiles, true)
})
test('sends the admin PIN only when one is configured', () => {
	assert.deepEqual(getRequestHeaders(config), {})
	assert.deepEqual(getRequestHeaders({ ...config, adminPin: '  ' }), {})
	assert.deepEqual(getRequestHeaders({ ...config, adminPin: ' 2468 ' }), { 'X-PDF-Live-Pin': '2468' })
})

test('asks the server to replace an upload only when wanted', () => {
	assert.equal(getActionRequest(config, 'upload_pdf').url.searchParams.get('overwrite'), null)
	assert.equal(getActionRequest(config, 'upload_pdf', { replace: true }).url.searchParams.get('overwrite'), '1')
})

test('explains PIN and replace errors from PDF Live', () => {
	assert.match(describeErrorResponse(401, '{"error":"pin_required"}'), /admin PIN/)
	assert.match(describeErrorResponse(401, '{"error":"pin_invalid"}'), /wrong/)
	assert.match(describeErrorResponse(429, '{"error":"pin_locked","retryAfter":20}'), /locked/)
	assert.match(describeErrorResponse(409, '{"error":"file_exists","file":"a.pdf"}'), /Replace existing PDF/)
	assert.equal(describeErrorResponse(500, 'boom'), 'HTTP 500: boom')
})

test('formats the page position and knows the first and last page', () => {
	assert.equal(formatPagePosition({ page: null, file: null, maxPage: null }), '')
	assert.equal(formatPagePosition({ page: 3, file: 'a.pdf', maxPage: null }), '3')
	assert.equal(formatPagePosition({ page: 3, file: 'a.pdf', maxPage: 12 }), '3 / 12')
	assert.equal(isFirstPage({ page: 1, file: 'a.pdf', maxPage: 12 }), true)
	assert.equal(isFirstPage({ page: 1, file: null, maxPage: null }), false)
	assert.equal(isLastPage({ page: 12, file: 'a.pdf', maxPage: 12 }), true)
	assert.equal(isLastPage({ page: 11, file: 'a.pdf', maxPage: 12 }), false)
	assert.equal(isLastPage({ page: 3, file: 'a.pdf', maxPage: null }), false)
})

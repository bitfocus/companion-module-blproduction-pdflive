import type { SomeCompanionConfigField } from '@companion-module/base'

export type ModuleConfig = {
    host: string
    port: number
    protocol: 'http' | 'https'
    session: string
}

export function getConfigFields(): SomeCompanionConfigField[] {
    return [
        {
            type: 'textinput',
            id: 'host',
            label: 'Server host',
            width: 6,
            default: 'localhost',
        },
        {
            type: 'number',
            id: 'port',
            label: 'Server port',
            width: 3,
            default: 3000,
            min: 1,
            max: 65535,
        },
        {
            type: 'dropdown',
            id: 'protocol',
            label: 'Protocol',
            width: 3,
            default: 'http',
            choices: [
                { id: 'http', label: 'HTTP' },
                { id: 'https', label: 'HTTPS' },
            ],
        },
        {
            type: 'textinput',
            id: 'session',
            label: 'Initial session name',
            width: 6,
            default: 'default',
            description: 'Used on startup. The active session can also be changed with an action.',
        },
    ]
}
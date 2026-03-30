export interface AppCapability {
  action: string        // short verb phrase, e.g. "Create documents"
  description: string   // one-line detail
  // Playground fields — present = runnable card
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path?: string         // path appended to base_url, supports {param} placeholders
  examplePayload?: Record<string, unknown>
}

export interface AppDef {
  id: string
  name: string
  tagline: string
  description: string
  category: string
  authType: 'oauth2' | 'api_key' | 'webhook'
  color: string
  initials: string
  capabilities: AppCapability[]
  scopes?: string[]
  baseUrl: string
  oauthAuthUrl?: string
  fields: Array<{ key: string; label: string; placeholder: string; hint?: string }>
}

export const APP_CATALOG: AppDef[] = [
  {
    id: 'notion',
    name: 'Notion',
    tagline: 'All-in-one workspace',
    description: 'Connect to Notion to read and write pages, manage databases, and automate your workspace. Ideal for syncing content, creating documents programmatically, and querying structured data.',
    category: 'Productivity',
    authType: 'oauth2',
    color: '#191919',
    initials: 'N',
    capabilities: [
      { action: 'Read page', description: 'Fetch any Notion page content as structured blocks', method: 'GET', path: '/pages/{page_id}' },
      { action: 'Create page', description: 'Create a new page under any parent in your workspace', method: 'POST', path: '/pages', examplePayload: { parent: { page_id: '{parent_page_id}' }, properties: { title: [{ text: { content: 'New Page' } }] } } },
      { action: 'Query database', description: 'Filter, sort, and paginate records in a Notion database', method: 'POST', path: '/databases/{database_id}/query', examplePayload: { filter: { property: 'Status', select: { equals: 'Active' } }, page_size: 10 } },
      { action: 'Create database row', description: 'Add new entries to a Notion database with typed properties', method: 'POST', path: '/pages', examplePayload: { parent: { database_id: '{database_id}' }, properties: { Name: { title: [{ text: { content: 'New Row' } }] } } } },
      { action: 'Search workspace', description: 'Full-text search across all pages and databases', method: 'POST', path: '/search', examplePayload: { query: 'your search term', sort: { direction: 'descending', timestamp: 'last_edited_time' } } },
    ],
    baseUrl: 'https://api.notion.com/v1',
    oauthAuthUrl: 'https://api.notion.com/v1/oauth/authorize',
    scopes: ['read_content', 'update_content', 'insert_content'],
    fields: [
      { key: 'client_id', label: 'OAuth Client ID', placeholder: 'abc123-...' },
      { key: 'client_secret', label: 'OAuth Client Secret', placeholder: 'secret_••••••••' },
    ],
  },
  {
    id: 'google_docs',
    name: 'Google Docs',
    tagline: 'Cloud word processor',
    description: 'Integrate with Google Docs to create, read, and update documents programmatically. Automate report generation, sync content from external sources, or extract text for processing.',
    category: 'Productivity',
    authType: 'oauth2',
    color: '#1A73E8',
    initials: 'GD',
    capabilities: [
      { action: 'Read document', description: 'Retrieve full document content including headings and paragraphs', method: 'GET', path: '/documents/{documentId}' },
      { action: 'Create document', description: 'Create a blank or pre-filled document in Google Drive', method: 'POST', path: '/documents', examplePayload: { title: 'New Document' } },
      { action: 'Batch update document', description: 'Insert text, apply formatting, or replace content', method: 'POST', path: '/documents/{documentId}:batchUpdate', examplePayload: { requests: [{ insertText: { location: { index: 1 }, text: 'Hello world\n' } }] } },
      { action: 'Get document metadata', description: 'Fetch title, revision history, and document properties', method: 'GET', path: '/documents/{documentId}?fields=title,revisionId' },
    ],
    baseUrl: 'https://docs.googleapis.com/v1',
    oauthAuthUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    scopes: ['https://www.googleapis.com/auth/documents'],
    fields: [
      { key: 'client_id', label: 'Client ID', placeholder: '123456.apps.googleusercontent.com' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'GOCSPX-••••••••' },
    ],
  },
  {
    id: 'google_sheets',
    name: 'Google Sheets',
    tagline: 'Spreadsheets & live data tables',
    description: 'Use Google Sheets as a lightweight database or reporting layer. Read cell ranges, append rows, update values, and build live dashboards by pushing data from any source.',
    category: 'Productivity',
    authType: 'oauth2',
    color: '#0F9D58',
    initials: 'GS',
    capabilities: [
      { action: 'Read cell range', description: 'Fetch values from any cell range with A1 notation', method: 'GET', path: '/spreadsheets/{spreadsheetId}/values/{range}' },
      { action: 'Append rows', description: 'Add new rows of data to the end of a sheet', method: 'POST', path: '/spreadsheets/{spreadsheetId}/values/{range}:append?valueInputOption=USER_ENTERED', examplePayload: { values: [['Alice', '30', 'Engineer'], ['Bob', '25', 'Designer']] } },
      { action: 'Update cells', description: 'Write or overwrite values in any cell range', method: 'PUT', path: '/spreadsheets/{spreadsheetId}/values/{range}?valueInputOption=USER_ENTERED', examplePayload: { values: [['Updated Value']] } },
      { action: 'Create spreadsheet', description: 'Create a new spreadsheet with custom sheets', method: 'POST', path: '/spreadsheets', examplePayload: { properties: { title: 'My Spreadsheet' }, sheets: [{ properties: { title: 'Sheet1' } }] } },
      { action: 'Clear range', description: 'Delete contents of a range without removing formatting', method: 'POST', path: '/spreadsheets/{spreadsheetId}/values/{range}:clear' },
    ],
    baseUrl: 'https://sheets.googleapis.com/v4',
    oauthAuthUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    fields: [
      { key: 'client_id', label: 'Client ID', placeholder: '123456.apps.googleusercontent.com' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'GOCSPX-••••••••' },
    ],
  },
  {
    id: 'slack',
    name: 'Slack',
    tagline: 'Team messaging platform',
    description: "Integrate with Slack to send notifications, post messages to channels, and build internal alert pipelines. Route integration events, errors, or reports directly into your team's workspace.",
    category: 'Communication',
    authType: 'oauth2',
    color: '#4A154B',
    initials: 'SL',
    capabilities: [
      { action: 'Post message', description: 'Send a rich-text message to any channel or DM', method: 'POST', path: '/chat.postMessage', examplePayload: { channel: '#general', text: 'Hello from IntegrationHub!', username: 'IntegrationHub Bot' } },
      { action: 'Send notification', description: 'Push an alert with attachments and action buttons', method: 'POST', path: '/chat.postMessage', examplePayload: { channel: '#alerts', text: 'Alert', attachments: [{ color: '#ff0000', title: 'Integration Error', text: 'Something went wrong.' }] } },
      { action: 'Create channel', description: 'Create a new public or private channel', method: 'POST', path: '/conversations.create', examplePayload: { name: 'new-channel', is_private: false } },
      { action: 'List channels', description: 'Retrieve all channels in the workspace', method: 'GET', path: '/conversations.list?limit=20' },
      { action: 'Get channel history', description: 'Retrieve recent messages from a channel', method: 'GET', path: '/conversations.history?channel={channel_id}&limit=10' },
      { action: 'List users', description: 'List all members in the workspace', method: 'GET', path: '/users.list' },
    ],
    baseUrl: 'https://slack.com/api',
    oauthAuthUrl: 'https://slack.com/oauth/v2/authorize',
    scopes: ['chat:write', 'channels:read', 'channels:write', 'files:write'],
    fields: [
      { key: 'client_id', label: 'Client ID', placeholder: '123456789.abcdef...' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'a1b2c3d4e5f6...' },
    ],
  },
  {
    id: 'zapier',
    name: 'Zapier',
    tagline: 'Workflow automation hub',
    description: 'Trigger Zapier workflows (Zaps) from IntegrationHub executions. Use Zapier as a bridge to connect with 5000+ apps — send data to CRMs, spreadsheets, email tools, and more without writing extra code.',
    category: 'Automation',
    authType: 'webhook',
    color: '#FF4A00',
    initials: 'Z',
    capabilities: [
      { action: 'Trigger Zap', description: 'Fire a Zap by sending a POST to your webhook URL', method: 'POST', path: '', examplePayload: { event: 'new_record', data: { id: '123', name: 'Example', timestamp: '2026-03-26T00:00:00Z' } } },
      { action: 'Send structured data', description: 'Push a typed JSON payload that maps to Zapier input fields', method: 'POST', path: '', examplePayload: { type: 'form_submission', fields: { email: 'user@example.com', message: 'Hello!' } } },
    ],
    baseUrl: 'https://hooks.zapier.com',
    fields: [
      { key: 'webhook_url', label: 'Zapier Webhook URL', placeholder: 'https://hooks.zapier.com/hooks/catch/…', hint: "Found in your Zap's \"Webhooks by Zapier\" trigger step" },
    ],
  },
]

export const APP_CATEGORIES = [...new Set(APP_CATALOG.map(a => a.category))]

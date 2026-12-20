import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve, sep } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const dist = resolve(process.argv[2] ?? 'dist')
const manifest = JSON.parse(await readFile(resolve(dist, 'manifest.json'), 'utf8'))
assert.deepEqual(manifest.permissions, ['activeTab', 'scripting'])
assert.deepEqual(manifest.optional_permissions, ['downloads'])
assert.equal(manifest.host_permissions, undefined)
assert.equal(manifest.content_scripts, undefined)

const exe = process.env.AI2PDF_CHROME ?? (process.platform === 'win32'
  ? resolve(process.env.ProgramFiles ?? 'C:/Program Files', 'Google/Chrome/Application/chrome.exe') : 'google-chrome')
const temp = resolve(tmpdir())
const profile = await mkdtemp(resolve(temp, 'ai2pdf-qa-'))
const browser = spawn(exe, [
  '--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true })

const requests = new Map()
const attached = new Map()
const fixtureSessions = new Set()
const observedNetwork = new Set()
let observedWorkspace
let input = ''
let sequence = 0
let browserError

browser.on('error', (error) => {
  browserError = error
  for (const request of requests.values()) request.reject(error)
})
browser.stderr.resume()
browser.stdio[3].on('error', () => {})

function send(method, params = {}, sessionId) {
  if (browserError) return Promise.reject(browserError)
  return new Promise((resolveCall, reject) => {
    const id = ++sequence
    const timeout = setTimeout(() => {
      requests.delete(id)
      reject(new Error(`Chrome timed out during ${method}`))
    }, 8000)
    requests.set(id, {
      resolve: (value) => { clearTimeout(timeout); resolveCall(value) },
      reject: (error) => { clearTimeout(timeout); reject(error) },
    })
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0')
  })
}

const turns = Array.from({ length: 200 }, (_, index) => {
  const role = index % 2 ? 'assistant' : 'user'
  const content = index === 1 ? `<p>Searchable fixture answer.</p><pre><code>${'long_identifier_'.repeat(600)}</code></pre>` : `<p>Fixture turn ${index + 1}.</p>`
  return `<article data-testid="conversation-turn-${index}"><div data-message-author-role="${role}">${content}</div></article>`
}).join('')
const demo = `<article data-testid="conversation-turn-1" data-message-author-role="user"><p>How does a database transaction work?</p></article>
<article data-testid="conversation-turn-2" data-message-author-role="assistant"><h2>Account transfer example</h2>
<p>The debit and credit commit together. If either operation fails, both changes roll back.</p>
<table><caption>Transfer ledger</caption><thead><tr><th>Operation</th><th>Account A</th><th>Account B</th></tr></thead>
<tbody><tr><td>Before</td><td>500</td><td>200</td></tr><tr><td>After commit</td><td>425</td><td>275</td></tr></tbody></table></article>`
function fixture(pathname) {
  const content = pathname.endsWith('/empty') ? '' : pathname.endsWith('/demo') ? demo : turns
  return `<!doctype html><title>AI2PDF QA fixture</title><main>${content}</main>`
}

browser.stdio[4].setEncoding('utf8').on('data', (chunk) => {
  input += chunk
  let index
  while ((index = input.indexOf('\0')) !== -1) {
    const message = JSON.parse(input.slice(0, index))
    input = input.slice(index + 1)
    const request = requests.get(message.id)
    if (request) {
      requests.delete(message.id)
      if (message.error) request.reject(new Error(message.error.message))
      else request.resolve(message.result)
    }
    if (message.method === 'Target.attachedToTarget' && message.params.targetInfo.type === 'page') attached.set(message.sessionId, message.params)
    if (message.method === 'Network.requestWillBeSent' && message.sessionId === observedWorkspace) observedNetwork.add(new URL(message.params.request.url).protocol)
    if (message.method === 'Fetch.requestPaused' && fixtureSessions.has(message.sessionId)) {
      const { requestId } = message.params
      const url = new URL(message.params.request.url)
      const fixtureRequest = url.origin === 'https://chatgpt.com' && url.pathname.startsWith('/c/ai2pdf-qa/')
      const command = fixtureRequest ? 'Fetch.fulfillRequest' : 'Fetch.failRequest'
      const params = fixtureRequest ? { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
        body: Buffer.from(fixture(url.pathname)).toString('base64') } : { requestId, errorReason: 'BlockedByClient' }
      void send(command, params, message.sessionId).catch(() => undefined)
    }
  }
})

async function until(read, predicate, label) {
  const end = Date.now() + 12000
  let value
  while (Date.now() < end) {
    value = await read().catch(() => undefined)
    if (predicate(value)) return value
    await pause(100)
  }
  throw new Error(`${label}. Last observed value: ${JSON.stringify(value)}`)
}

const attach = async (targetId) => (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId
async function evaluate(session, expression) {
  const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, session)
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text)
  return response.result.value
}

async function openSource(path) {
  const { targetId: tabId } = await send('Target.createTarget', { url: 'about:blank', forTab: true })
  const tab = await attach(tabId)
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, tab)
  const page = await until(async () => attached.get(tab), Boolean, 'Fixture page target was not attached')
  fixtureSessions.add(page.sessionId)
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, page.sessionId)
  await send('Page.navigate', { url: `https://chatgpt.com/c/ai2pdf-qa/${path}` }, page.sessionId)
  await until(() => evaluate(page.sessionId, 'document.title'), (title) => title === 'AI2PDF QA fixture', 'Fixture did not load')
  return { tabId, session: page.sessionId, pageId: page.targetInfo.targetId }
}

const allTargets = async () => (await send('Target.getTargets')).targetInfos
const readyText = (workspace) => evaluate(workspace, 'document.querySelector(".source-info [role=status]")?.textContent')
const click = (workspace, label) => evaluate(workspace,
  `Array.from(document.querySelectorAll('button')).find((button) => button.textContent === ${JSON.stringify(label)}).click()`)

try {
  const version = await send('Browser.getVersion')
  console.log(`Isolated ${version.product}`)
  const { id } = await send('Extensions.loadUnpacked', { path: dist })
  await pause(1500)
  const source = await openSource('large')
  const base = `chrome-extension://${id}/workspace.html`
  const start = performance.now()
  await send('Page.bringToFront', {}, source.session)
  await send('Extensions.triggerAction', { id, targetId: source.tabId })
  const target = await until(async () => (await allTargets()).find((item) => item.url.startsWith(`${base}#`)), Boolean, 'Toolbar did not open the workspace')
  const workspace = await attach(target.targetId)
  await until(() => readyText(workspace), (value) => value?.includes('200 displayed messages'), 'The 200-turn capture was incomplete')
  console.log(`200 turns rendered in ${Math.round(performance.now() - start)} ms from toolbar invocation`)
  assert.equal(await evaluate(source.session, 'Reflect.has(globalThis, "__ai2pdfProbeReady")'), false)
  assert.equal(await evaluate(workspace, 'document.querySelector(".paper code").textContent.length'), 'long_identifier_'.length * 600)
  assert.equal(await evaluate(workspace, 'document.body.textContent.includes("Open sample workspace")'), false)

  const copied = await attach((await send('Target.createTarget', { url: target.url })).targetId)
  await until(() => readyText(copied), (value) => value?.includes('session has expired'), 'Copied workspace session was accepted')

  observedWorkspace = workspace
  await send('Network.enable', {}, workspace)
  await send('ServiceWorker.enable', {}, workspace)
  await send('ServiceWorker.stopAllWorkers', {}, workspace)
  await until(async () => (await allTargets()).some((item) => item.type === 'service_worker' && item.url.startsWith(`chrome-extension://${id}/`)),
    (running) => running === false, 'The worker did not stop')
  await send('Page.reload', {}, workspace)
  await until(() => readyText(workspace), (value) => value?.includes('200 displayed messages'), 'The workspace did not recover after worker shutdown')

  const keys = await evaluate(workspace, `new Promise((resolve, reject) => {
    const open = indexedDB.open('ai2pdf-routing'); open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const store = open.result.transaction('sessions').objectStore('sessions'); const values = store.getAll();
      values.onsuccess = () => { resolve(values.result.map(({source, ...row}) => [Object.keys(row).sort(), Object.keys(source).sort()])); open.result.close(); };
      values.onerror = () => reject(values.error);
    };
  })`)
  assert.deepEqual(keys, [[['expiresAt', 'id', 'workspaceTabId'], ['documentId', 'status', 'tabId']]])
  assert.ok(observedNetwork.size > 0 && [...observedNetwork].every((protocol) => protocol === 'chrome-extension:' || protocol === 'data:'))

  await evaluate(workspace, 'document.querySelector("[role=tab][aria-selected=true]").focus()')
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }, workspace)
  assert.equal(await evaluate(workspace, 'document.activeElement.textContent'), 'PDF files')
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }, workspace)
  assert.equal(await evaluate(workspace, 'document.activeElement.textContent'), 'Conversation')
  await evaluate(workspace, 'chrome.tabs.getCurrent().then(tab => chrome.tabs.setZoom(tab.id, 2))')
  assert.equal(await evaluate(workspace, 'chrome.tabs.getCurrent().then(tab => chrome.tabs.getZoom(tab.id))'), 2)
  assert.equal(await evaluate(workspace, 'document.documentElement.scrollWidth > innerWidth'), false)
  await evaluate(workspace, 'chrome.tabs.getCurrent().then(tab => chrome.tabs.setZoom(tab.id, 1))')

  await evaluate(source.session, `new Promise((resolve) => {
    const canvas = document.createElement('canvas'); canvas.width = 2020; canvas.height = 2020;
    const image = document.createElement('img'); image.alt = 'Oversized synthetic image';
    image.addEventListener('load', resolve, {once:true}); image.src = canvas.toDataURL();
    document.querySelector('[data-message-author-role="assistant"]').append(image);
  })`)
  await evaluate(workspace, 'document.querySelector(".workspace-tools input").click()')
  await until(() => evaluate(workspace, 'document.querySelector(".image-placeholder")?.textContent'),
    (text) => text?.includes('Oversized synthetic image'), 'Oversized image did not fall back to a placeholder')
  assert.equal(await evaluate(workspace, 'document.querySelectorAll(".paper img").length'), 0)

  await Promise.all([click(workspace, 'Rescan'), send('Page.navigate', { url: 'https://chatgpt.com/c/ai2pdf-qa/empty' }, source.session)])
  await until(() => evaluate(source.session, 'location.pathname'), (path) => path.endsWith('/empty'), 'Source navigation did not complete')
  await until(() => evaluate(workspace, '!document.querySelector(".scan-action button").disabled'), Boolean, 'The previous rescan did not finish')
  await click(workspace, 'Rescan')
  await until(() => readyText(workspace), (value) => value?.includes('no longer accessible'), 'The old document still looked accessible')
  assert.equal(await evaluate(workspace, 'document.querySelectorAll(".selection .item").length'), 0)

  await send('Page.bringToFront', {}, source.session)
  await send('Extensions.triggerAction', { id, targetId: source.tabId })
  await until(() => readyText(workspace), (value) => value?.includes('No rendered conversation'), 'The empty conversation state was missing')
  await send('Target.closeTarget', { targetId: source.pageId })
  await click(workspace, 'Rescan')
  await until(() => readyText(workspace), (value) => value?.includes('no longer accessible'), 'A closed source still looked accessible')
  const routingCount = (session) => evaluate(session, `new Promise((resolve) => {
    const open = indexedDB.open('ai2pdf-routing'); open.onsuccess = () => {
      const request = open.result.transaction('sessions').objectStore('sessions').count();
      request.onsuccess = () => { resolve(request.result); open.result.close(); };
    };
  })`)
  await until(() => routingCount(workspace), (count) => count === 1, 'The previous source route was not cleared')
  const workspaceTabId = await evaluate(workspace, 'chrome.tabs.getCurrent().then(tab => tab.id)')
  await evaluate(copied, `chrome.tabs.remove(${workspaceTabId})`)
  await until(() => routingCount(copied), (count) => count === 0, 'Closed workspace routing metadata remained')

  if (process.env.AI2PDF_QA_SCREENSHOT) {
    const path = resolve(process.env.AI2PDF_QA_SCREENSHOT)
    if (!path.startsWith(`${resolve()}${sep}`)) throw new Error('Keep QA screenshots under the repository.')
    await mkdir(dirname(path), { recursive: true })
    const demoSource = await openSource('demo')
    await send('Page.bringToFront', {}, demoSource.session)
    await send('Extensions.triggerAction', { id, targetId: demoSource.tabId })
    const screenshotWorkspace = await until(async () => {
      for (const item of (await allTargets()).filter((item) => item.url.startsWith(`${base}#`))) {
        const session = item.url === target.url ? copied : await attach(item.targetId)
        if ((await readyText(session))?.includes('2 displayed messages')) return session
      }
    }, Boolean, 'The demo workspace did not load')
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, screenshotWorkspace)
    const screenshot = await send('Page.captureScreenshot', { format: 'png' }, screenshotWorkspace)
    await writeFile(path, Buffer.from(screenshot.data, 'base64'))
  }
  console.log('Passed worker restart, copied-session rejection, keyboard and 200% zoom, image limits, stale navigation, empty and closed-source checks, and the routing/network audit.')
} finally {
  if (browser.exitCode === null && !browserError) {
    await send('Browser.close').catch(() => browser.kill())
    if (browser.exitCode === null) await Promise.race([once(browser, 'exit'), pause(3000)])
  }
  if (dirname(profile) === temp && profile.startsWith(`${temp}${sep}ai2pdf-qa-`)) {
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => undefined)
  }
}

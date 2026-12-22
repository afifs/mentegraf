const { app, BrowserWindow, ipcMain, dialog, Menu, session, utilityProcess } = require('electron')
const path = require('path')
const fs = require('fs')
const ProjectFormat = require('./projectFormat')
const ProjectStore = require('./projectStore')
const Exporter = require('./exporter')
const Styles = require('./styles')
const Compiler = require('./compiler')
const Obsidian = require('./obsidian')
const Dictionary = require('./dictionary')
const TranslationStore = require('./translationStore')
const Lookup = require('./lookup')
const TranslationCore = require('./translationCore')
const UI_TEXT = { tr: require('./lang/tr.json'), en: require('./lang/en.json') }

// Resolve paths
const isDev = !app.isPackaged
const srcPath = __dirname
const assetsPath = isDev
  ? path.join(__dirname, '..', 'assets')
  : path.join(process.resourcesPath, 'assets')

let mainWindow
let currentDir = null      // folder of the open project; null = untitled
let isDirty = false
let forceClose = false
let autoSaveOn = true                 // mirrors the renderer's setting, for the File menu
let currentLang = 'tr'

const MENU_LABELS = {
  tr: {
    file: 'Dosya', newProject: 'Yeni Proje', open: 'Aç...', save: 'Kaydet',
    saveAs: 'Farklı Kaydet...', autoSave: 'Otomatik kaydet', quit: 'Çıkış',
    checkUpdates: 'Güncellemeleri denetle', autoUpdates: 'Güncellemeleri otomatik denetle',
    help: 'Yardım', guide: 'Kılavuz', feedback: 'Geri bildirim gönder…', about: 'Hakkında',
    edit: 'Düzenle', addNode: 'Düğüm Ekle', linkMode: 'Bağlantı Modu',
    deleteSelected: 'Seçili Sil', undo: 'Geri Al', redo: 'Yinele',
    view: 'Görünüm', relayout: 'Yeniden Düzenle', fitAll: 'Tümüne Sığdır',
    devTools: 'Geliştirici Araçları',
    unsavedTitle: 'Kaydedilmemiş değişiklikler', unsavedMsg: 'Projede kaydedilmemiş değişiklikler var.',
    saveBtn: 'Kaydet', dontSave: 'Kaydetme', cancel: 'İptal', discard: 'Değişiklikleri at',
    openError: 'Proje açılamadı', obsidianTitle: 'Obsidian kasasına aktar', obsidianDone: 'Notlar yazıldı.', obsidianPick: 'Obsidian kasasını seçin', obsidianCounts: 'Yeni: %c · güncellenen: %u · değişmeyen: %s', obsidianOrphans: 'Haritada artık olmayan %n not olduğu gibi bırakıldı.', obsidianNoFolder: 'Kasada kitabın klasörü bulunamadı: %f', obsidianImport: 'Obsidian\'dan al…', saveError: 'Proje kaydedilemedi',
    newProjectTitle: 'Yeni proje klasörü', newProjectName: 'Yeni Proje', createBtn: 'Oluştur',
    newTranslation: 'Yeni çeviri projesi…', trFrom: 'Orijinal nereden gelsin?', trFromDetail: 'Orijinal yalnızca okunur; ona hiçbir şey yazılmaz. Çeviri projesinde orijinalin bir kopyası tutulur.', trFromProject: 'Mentegraf projesi', trFromMarkdown: 'Markdown dosyası', cancel: 'Vazgeç',
    trPickProject: 'Orijinal Mentegraf projesinin klasörünü seçin', trPickMarkdown: 'Orijinal Markdown dosyasını seçin', trNotProject: 'Bu klasörde bir Mentegraf projesi yok.',
    trReimport: 'Orijinali yeniden içe aktar…', trReimportSaveFirst: 'Önce projeyi kaydedin.', trReimportSaveDetail: 'Orijinal yeniden içe aktarılırken çeviri metinleri diskten okunur; kaydedilmemiş düzenlemeler kaybolmasın diye önce kaydedin.',
    trNoOriginal: 'Orijinal bulunamadı.', trNoOriginalDetail: 'Orijinal taşınmış ya da silinmiş olabilir: %p', trLocate: 'Yerini göster', trReimportDone: 'Orijinal yeniden içe aktarıldı',
    trReimportSummary: 'Değişen paragraf: %c (çevirisi olup yeniden bakılacak: %s)\nYeni paragraf: %a\nOrijinal\'den silinen paragraf: %r\nYeni bölüm: %ca · Orijinal\'de artık olmayan bölüm: %cr\n\nÖnce bir yedek alındı.',
    trLevel: 'Bölümler hangi başlık düzeyinde başlıyor?', trLevelDetail: 'Bir üst düzeydeki başlıklar kısım olur. Belgedeki en üst düzey: %l', trOrigLang: 'Orijinalin dili?', trTargetLang: 'Çevirinin dili?', trNewName: 'Çeviri', trError: 'Çeviri projesi kurulamadı', trPreTitle: 'Ön metin', trWarnings: 'Uyarılar', trMissingText: 'Metni bulunamadı: %f', trPictures: 'Resimler kopyalanmadı, elle eklenmeli: %f', trSame: 'Orijinal ile çeviri aynı dilde olamaz.',
    notEmpty: 'Bu adla dolu bir klasör zaten var. Başka bir ad seçin.',
    notFolder: 'Bu adla bir dosya zaten var. Başka bir ad seçin.',
    convertTitle: 'Eski proje biçimi',
    convertMsg: 'Bu, eski tek dosyalı bir proje. Mentegraf yanına bir proje klasörü oluşturacak; özgün dosyaya dokunulmayacak.',
    convertBtn: 'Klasöre dönüştür',
    convertDone: 'Proje klasörü oluşturuldu:',
    recoveryTitle: 'Kurtarılan değişiklikler',
    recoveryMsg: 'Önceki oturumdan kaydedilmemiş değişiklikler bulundu.',
    restoreBtn: 'Geri yükle', discardBtn: 'At',
    warningsTitle: 'Proje uyarıları',
    warningsMsg: 'Proje açıldı, ancak bazı dosyalar sorun içeriyor:',
    wConflict: 'Eşitleme çakışması kopyası (yüklenmedi, yerinde bırakıldı)',
    wDuplicate: 'Yinelenen düğüm (yüklenmedi)',
    wUnreadable: 'Okunamayan dosya (yüklenmedi)',
    wDangling: 'eksik düğüme bağlı bağlantı yüklenmedi',
    exportTitle: 'Word (DOCX) olarak dışa aktar', exportDone: 'Belge oluşturuldu.', openBtn: 'Aç',
    pandocMissing: 'Pandoc bulunamadı. pandoc.org adresinden kurun, ardından Mentegraf\'ı yeniden başlatın.',
    pandocOld: 'Pandoc sürümü çok eski (%s). pandoc.org adresinden güncel sürümü kurun.',
    importStyleTitle: 'Kaynak gösterme biçimi seçin (.csl)', importTemplateTitle: 'Word şablonu seçin (.docx)',
    compileTitle: 'Kitabı derle', compileDone: 'Kitap derlendi.',
    textSearch: 'Metinlerde ara', spellcheck: 'Yazım denetimi',
    assetFigureTitle: 'Görsel seçin', assetTableTitle: 'Tablo için CSV dosyası seçin', imagesLabel: 'Görseller'
  },
  en: {
    file: 'File', newProject: 'New Project', open: 'Open...', save: 'Save',
    saveAs: 'Save As...', autoSave: 'Auto-save', quit: 'Quit',
    checkUpdates: 'Check for updates', autoUpdates: 'Check for updates automatically',
    help: 'Help', guide: 'User guide', feedback: 'Send feedback…', about: 'About',
    edit: 'Edit', addNode: 'Add Node', linkMode: 'Link Mode',
    deleteSelected: 'Delete Selected', undo: 'Undo', redo: 'Redo',
    view: 'View', relayout: 'Relayout', fitAll: 'Fit All',
    devTools: 'Developer Tools',
    unsavedTitle: 'Unsaved changes', unsavedMsg: 'The project has unsaved changes.',
    saveBtn: 'Save', dontSave: "Don't Save", cancel: 'Cancel', discard: 'Discard changes',
    openError: 'Could not open project', obsidianTitle: 'Export to an Obsidian vault', obsidianDone: 'Notes written.', obsidianPick: 'Choose the Obsidian vault', obsidianCounts: 'New: %c · updated: %u · unchanged: %s', obsidianOrphans: '%n notes of nodes no longer in the map were left as they are.', obsidianNoFolder: 'The book\'s folder was not found in the vault: %f', obsidianImport: 'Bring back from Obsidian…', saveError: 'Could not save project',
    newProjectTitle: 'New project folder', newProjectName: 'New Project', createBtn: 'Create',
    newTranslation: 'New Translation Project…', trFrom: 'Where does the Original come from?', trFromDetail: 'The Original is only read; nothing is written to it. The translation project keeps a copy of it.', trFromProject: 'Mentegraf project', trFromMarkdown: 'Markdown file', cancel: 'Cancel',
    trPickProject: 'Choose the folder of the Original Mentegraf project', trPickMarkdown: 'Choose the Original Markdown file', trNotProject: 'There is no Mentegraf project in this folder.',
    trReimport: 'Re-import the Original…', trReimportSaveFirst: 'Save the project first.', trReimportSaveDetail: 'Re-importing reads the translation texts from disk; save first so that no unsaved edit is lost.',
    trNoOriginal: 'The Original was not found.', trNoOriginalDetail: 'It may have been moved or deleted: %p', trLocate: 'Show where it is', trReimportDone: 'The Original was re-imported',
    trReimportSummary: 'Changed paragraphs: %c (already translated, to look at again: %s)\nNew paragraphs: %a\nParagraphs removed from the Original: %r\nNew chapters: %ca · Chapters no longer in the Original: %cr\n\nA backup was made first.',
    trLevel: 'At which heading level do chapters begin?', trLevelDetail: 'Headings one level up become parts. Top level in the document: %l', trOrigLang: 'Language of the Original?', trTargetLang: 'Language of the Translation?', trNewName: 'Translation', trError: 'The translation project could not be made', trPreTitle: 'Front matter', trWarnings: 'Warnings', trMissingText: 'Text not found: %f', trPictures: 'Pictures were not copied, add them by hand: %f', trSame: 'The Original and the Translation cannot be in the same language.',
    notEmpty: 'A folder with this name already exists and is not empty. Choose another name.',
    notFolder: 'A file with this name already exists. Choose another name.',
    convertTitle: 'Older project format',
    convertMsg: 'This is an older single-file project. Mentegraf will create a project folder next to it; the original file is not changed.',
    convertBtn: 'Convert to folder',
    convertDone: 'Project folder created:',
    recoveryTitle: 'Recovered changes',
    recoveryMsg: 'Unsaved changes from a previous session were found.',
    restoreBtn: 'Restore', discardBtn: 'Discard',
    warningsTitle: 'Project warnings',
    warningsMsg: 'The project opened, but some files have problems:',
    wConflict: 'Sync conflict copy (not loaded, left in place)',
    wDuplicate: 'Duplicate node (not loaded)',
    wUnreadable: 'Unreadable file (not loaded)',
    wDangling: 'link(s) to a missing node not loaded',
    exportTitle: 'Export to Word (DOCX)', exportDone: 'Document created.', openBtn: 'Open',
    pandocMissing: 'Pandoc was not found. Install it from pandoc.org, then restart Mentegraf.',
    pandocOld: 'Pandoc %s is too old. Install the current version from pandoc.org.',
    importStyleTitle: 'Choose a citation style (.csl)', importTemplateTitle: 'Choose a Word template (.docx)',
    compileTitle: 'Compile the book', compileDone: 'The book was compiled.',
    textSearch: 'Search in texts', spellcheck: 'Spell checking',
    assetFigureTitle: 'Choose an image', assetTableTitle: 'Choose a CSV file for the table', imagesLabel: 'Images'
  }
}

function labels() { return MENU_LABELS[currentLang] || MENU_LABELS.tr }
function windowAlive() { return !!(mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) }
function send(channel, ...args) { if (windowAlive()) mainWindow.webContents.send(channel, ...args) }

// Tell the renderer where the project folder is, so it can show images from assets/.
let lastBase
function sendProjectBase(force) {
  const u = currentDir ? require('url').pathToFileURL(currentDir + path.sep).href : null
  if (force || u !== lastBase) { lastBase = u; send('project-base', u) }
}

function updateTitle() {
  if (!windowAlive()) return
  sendProjectBase()
  mainWindow.setTitle('Mentegraf' + (currentDir ? ' — ' + path.basename(currentDir) : '') + (isDirty ? ' •' : ''))
}

// ───────── recovery file (replaces the old localStorage autosave) ─────────

// Recovery files live in Mentegraf's own settings folder on this computer, never
// in the project: they change every 30 s and must not be picked up by sync clients.
function untitledRecoveryPath() { return path.join(app.getPath('userData'), 'recovery-untitled.json') }
function recoveryPath() {
  if (!currentDir) return untitledRecoveryPath()
  const key = require('crypto').createHash('sha1').update(path.resolve(currentDir).toLowerCase()).digest('hex').slice(0, 16)
  return path.join(app.getPath('userData'), 'recovery', key + '.json')
}
let lastRecovery = { file: null, text: null }
function removeQuietly(file) { try { fs.unlinkSync(file) } catch (e) { /* not there */ } }
function clearRecovery() { removeQuietly(recoveryPath()); lastRecovery = { file: null, text: null } }

// If a recovery file exists, ask whether to restore it. Returns project data or null.
function offerRecovery(file, newerThan) {
  let stat
  try { stat = fs.statSync(file) } catch (e) { return null }
  if (newerThan && stat.mtimeMs <= newerThan) { removeQuietly(file); return null }
  let data = null
  try { data = ProjectFormat.migrate(JSON.parse(fs.readFileSync(file, 'utf8'))).data } catch (e) { removeQuietly(file); return null }
  const L = labels()
  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'question', title: L.recoveryTitle, message: L.recoveryMsg,
    detail: new Date(stat.mtimeMs).toLocaleString(currentLang === 'tr' ? 'tr-TR' : 'en-GB'),
    buttons: [L.restoreBtn, L.discardBtn], defaultId: 0, cancelId: 1
  })
  if (choice === 0) return data
  removeQuietly(file)
  return null
}

// ───────── citations (Zotero + Better BibTeX) and DOCX export (Pandoc) ─────────

let pickInFlight = false
ipcMain.handle('cite-pick', async () => {
  if (pickInFlight) return { error: 'busy' }
  pickInFlight = true
  try {
    const text = await Exporter.citePicker()
    try { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus() } } catch (e) { /* stay put */ }   // back from Zotero
    return { text }
  } catch (e) {
    return { error: e.code || 'zotero', message: e.message }
  } finally { pickInFlight = false }
})

// Export settings -> exporter options. citationStyle / wordTemplate: project-relative path,
// 'default' (none) or unset (use what the project folder has).
function exportOptions(settings) {
  const s = settings && typeof settings === 'object' ? settings : { language: settings }
  const notes = []
  const pick = v => {
    if (v === undefined || v === null || v === '') return undefined
    if (v === 'default') return null
    try { return Styles.resolve(currentDir, v) } catch (e) { notes.push(e.message); return null }
  }
  const pictures = Array.isArray(s.pictures) ? s.pictures.filter(x => typeof x === 'string').slice(0, 5000) : []
  const lists = s.lists && typeof s.lists === 'object' ? s.lists : null
  return { lang: s.language === 'en' ? 'en' : 'tr', csl: pick(s.citationStyle), reference: pick(s.wordTemplate), pictures, lists, notes }
}

const COMPILE_FORMATS = { docx: ['Word', 'docx'], epub: ['EPUB', 'epub'], md: ['Markdown', 'md'] }

ipcMain.handle('compile-book', async (event, job) => {
  if (!currentDir) return { error: 'untitled' }
  const L = labels()
  const format = job && COMPILE_FORMATS[job.format] ? job.format : 'docx'
  const items = job && Array.isArray(job.items) ? job.items.slice(0, 5000) : []
  if (!items.some(i => i && i.kind === 'node')) return { error: 'empty' }
  const title = String((job && job.title) || '').trim() || path.basename(currentDir)
  const res = await dialog.showSaveDialog(mainWindow, {
    title: L.compileTitle, defaultPath: path.join(currentDir, 'exports', ProjectStore.slugify(title) + '.' + COMPILE_FORMATS[format][1]),
    filters: [{ name: COMPILE_FORMATS[format][0], extensions: [COMPILE_FORMATS[format][1]] }]
  })
  if (res.canceled || !res.filePath) return { canceled: true }
  try {
    fs.mkdirSync(path.dirname(res.filePath), { recursive: true })
    const o = exportOptions(job.settings)
    const r = await Compiler.compileBook({
      projectDir: currentDir, items, title, format, lang: o.lang, csl: o.csl, reference: o.reference, outFile: res.filePath,
      pictures: o.pictures, lists: o.lists, index: Array.isArray(job.index) ? job.index.slice(0, 20000) : [],
      readText: rel => { const f = ProjectStore.readFragment(currentDir, rel); return f.exists ? f.text : null }
    })
    const warnings = o.notes.concat(r.warnings)
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: warnings.length ? 'warning' : 'info', title: L.compileTitle, message: L.compileDone,
      detail: res.filePath + (warnings.length ? '\n\n' + warnings.slice(0, 10).join('\n') : ''),
      buttons: [L.openBtn, 'OK'], defaultId: 0, cancelId: 1
    })
    if (choice === 0) require('electron').shell.openPath(res.filePath)
    return { ok: true, out: res.filePath }
  } catch (e) {
    if (e.code === 'empty') return { error: 'empty' }
    const info = e.code === 'pandoc-old' ? Exporter.pandocInfo() : null
    dialog.showErrorBox(L.compileTitle, e.code === 'pandoc' ? L.pandocMissing : info ? L.pandocOld.replace('%s', info.version) : e.message)
    return { error: e.code || 'failed' }
  }
})

// Images and CSV files for figure and table nodes, copied into <project>/assets.
function importAssetSafely(src) {
  if (!currentDir) return { error: 'untitled' }
  try { return ProjectStore.importAsset(currentDir, src) } catch (e) { return { error: e.code || 'failed', message: e.message } }
}

ipcMain.handle('asset-import', async (event, kind) => {
  if (!currentDir) return { error: 'untitled' }
  const L = labels(), table = kind === 'table'
  const res = await dialog.showOpenDialog(mainWindow, {
    title: table ? L.assetTableTitle : L.assetFigureTitle, properties: ['openFile'],
    filters: [table ? { name: 'CSV', extensions: ['csv'] } : { name: L.imagesLabel, extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }]
  })
  if (res.canceled || !res.filePaths.length) return { canceled: true }
  return importAssetSafely({ file: res.filePaths[0] })
})

ipcMain.handle('asset-import-path', (event, file) => {
  try { if (typeof file !== 'string' || !fs.statSync(file).isFile()) return { error: 'failed', message: 'Not a file.' } } catch (e) { return { error: 'failed', message: e.message } }
  return importAssetSafely({ file })
})

ipcMain.handle('asset-import-data', (event, name, data) => {
  if (!data || typeof data.length !== 'number') return { error: 'failed', message: 'No data.' }
  return importAssetSafely({ name: String(name || 'gorsel.png'), data: Buffer.from(data) })
})

// Citation styles and Word templates for the Settings window.
ipcMain.handle('styles-list', () => {
  try { return Object.assign({ untitled: !currentDir }, Styles.listOptions(currentDir, app.getPath('userData'))) } catch (e) {
    return { untitled: !currentDir, styles: [], templates: [], error: e.message }
  }
})

ipcMain.handle('styles-import', async (event, kind) => {
  const L = labels(), csl = kind === 'csl'
  const res = await dialog.showOpenDialog(mainWindow, {
    title: csl ? L.importStyleTitle : L.importTemplateTitle, properties: ['openFile'],
    defaultPath: (csl && Styles.zoteroStylesDir()) || app.getPath('documents'),
    filters: [csl ? { name: 'CSL', extensions: ['csl'] } : { name: 'Word', extensions: ['docx'] }]
  })
  if (res.canceled || !res.filePaths.length) return { canceled: true }
  try { return Styles.importToLibrary(res.filePaths[0], csl ? 'csl' : 'docx', app.getPath('userData')) } catch (e) {
    return { error: e.code || 'failed', message: e.message }
  }
})

ipcMain.handle('styles-use', (event, value) => {
  if (!currentDir) return { error: 'untitled' }
  try { return { rel: Styles.useInProject(currentDir, value) } } catch (e) { return { error: e.code || 'failed', message: e.message } }
})

ipcMain.handle('export-docx', async (event, rel, text, settings) => {
  if (!currentDir) return { error: 'untitled' }
  const L = labels()
  const base = path.basename(String(rel || 'metin')).replace(/\.md$/i, '')
  const res = await dialog.showSaveDialog(mainWindow, {
    title: L.exportTitle, defaultPath: path.join(currentDir, 'exports', base + '.docx'),
    filters: [{ name: 'Word', extensions: ['docx'] }]
  })
  if (res.canceled || !res.filePath) return { canceled: true }
  try {
    fs.mkdirSync(path.dirname(res.filePath), { recursive: true })
    // Settings: language, citationStyle / wordTemplate = project-relative path, 'default' (none),
    // or unset (use what the project folder has). Older callers pass just the language.
    const s = settings && typeof settings === 'object' ? settings : { language: settings }
    const notes = []
    const pick = v => {
      if (v === undefined || v === null || v === '') return undefined
      if (v === 'default') return null
      try { return Styles.resolve(currentDir, v) } catch (e) { notes.push(e.message); return null }
    }
    const r = await Exporter.exportDocx({
      projectDir: currentDir, fragmentPath: rel, text: String(text || ''), lang: s.language === 'en' ? 'en' : 'tr',
      csl: pick(s.citationStyle), reference: pick(s.wordTemplate), outFile: res.filePath,
      pictures: Array.isArray(s.pictures) ? s.pictures.filter(x => typeof x === 'string').slice(0, 5000) : []
    })
    r.warnings = notes.concat(r.warnings)
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: r.warnings.length ? 'warning' : 'info', title: L.exportTitle, message: L.exportDone,
      detail: res.filePath + (r.warnings.length ? '\n\n' + r.warnings.slice(0, 8).join('\n') : ''),
      buttons: [L.openBtn, 'OK'], defaultId: 0, cancelId: 1
    })
    if (choice === 0) require('electron').shell.openPath(res.filePath)
    return { ok: true, out: res.filePath }
  } catch (e) {
    const info = e.code === 'pandoc-old' ? Exporter.pandocInfo() : null
    dialog.showErrorBox(L.exportTitle, e.code === 'pandoc' ? L.pandocMissing : info ? L.pandocOld.replace('%s', info.version) : e.message)
    return { error: e.code || 'failed' }
  }
})

// ───────── texts (Markdown files attached to nodes) ─────────

let textWatchers = []
const textTimers = {}
function unwatchTexts() { textWatchers.forEach(w => { try { w.close() } catch (e) { /* ignore */ } }); textWatchers = [] }
// Tell the renderer when a text changes on disk (another editor, a sync client).
function watchTexts() {
  unwatchTexts()
  if (!currentDir) return
  ProjectStore.TEXT_DIRS.forEach(sub => {
    const d = path.join(currentDir, sub)
    try {
      fs.mkdirSync(d, { recursive: true })
      textWatchers.push(fs.watch(d, { recursive: true }, (ev, fname) => {
        if (!fname || !/\.md$/i.test(String(fname))) return
        const rel = (sub + '/' + String(fname)).split(path.sep).join('/')
        clearTimeout(textTimers[rel])
        textTimers[rel] = setTimeout(() => send('fragment-changed', rel), 250)
      }))
    } catch (e) { console.warn('Text watch failed:', e.message) }
  })
}

// Text templates of the project (.mentegraf/templates/<type>.md). A project without a folder yet
// (new, maybe from a project template) keeps them here and gets them written at its first save.
let pendingTemplates = null
function writePendingTemplates() {
  if (!pendingTemplates || !currentDir) return
  Object.keys(pendingTemplates).forEach(type => {
    try { ProjectStore.writeTemplate(currentDir, type, pendingTemplates[type]) } catch (e) { console.warn('Template not written:', type, e.message) }
  })
  pendingTemplates = null
}
ipcMain.handle('templates-read', () => {
  if (!currentDir) return { templates: Object.assign({}, pendingTemplates || {}) }
  try { return { templates: ProjectStore.readTemplates(currentDir) } } catch (e) { return { templates: {}, error: e.message } }
})
ipcMain.handle('templates-write', (event, type, text) => {
  if (!currentDir) {
    pendingTemplates = pendingTemplates || {}
    if (typeof text === 'string') pendingTemplates[String(type)] = text; else delete pendingTemplates[String(type)]
    return { ok: true }
  }
  try { ProjectStore.writeTemplate(currentDir, type, typeof text === 'string' ? text : null); return { ok: true } } catch (e) { return { error: e.code || 'failed', message: e.message } }
})
// A project template's text templates, for the new project (only while it has no folder).
ipcMain.handle('templates-pending', (event, map) => {
  if (currentDir) return { error: 'has-folder' }
  pendingTemplates = {}
  if (map && typeof map === 'object') Object.keys(map).forEach(k => { if (typeof map[k] === 'string') pendingTemplates[k] = map[k] })
  return { ok: true }
})

ipcMain.handle('fragment-new-path', (event, label, type, nodeId, taken) => {
  if (!currentDir) return { error: 'untitled' }
  try { return { path: ProjectStore.newFragmentPath(currentDir, label, type, nodeId, taken) } } catch (e) { return { error: 'failed', message: e.message } }
})

// Search in all texts; open editor texts come along so unsaved changes are found too.
ipcMain.handle('text-search', (event, query, opts) => {
  const o = opts && typeof opts === 'object' ? opts : {}
  try {
    return ProjectStore.searchTexts(currentDir || null, String(query || '').slice(0, 200), {
      overrides: o.overrides && typeof o.overrides === 'object' ? o.overrides : {},
      only: Array.isArray(o.only) ? o.only.slice(0, 5000) : undefined,
      exact: !!o.exact, wholeWord: !!o.wholeWord, skipUntranslated: !!o.skipUntranslated,
      limit: 300
    })
  } catch (e) { return { files: [], total: 0, truncated: false, error: e.message } }
})

// Write the map into an Obsidian vault (one note per node, in the book's own folder).
// payload.vaultDir skips the folder dialog (writing back after an import); payload.quiet the report.
// What was written is kept in the project (.mentegraf/obsidian.json) for the next import.
function obsidianBaselinePath() { return currentDir ? path.join(currentDir, '.mentegraf', 'obsidian.json') : null }
function readObsidianBaseline() {
  const p = obsidianBaselinePath()
  try { return p ? JSON.parse(fs.readFileSync(p, 'utf8')) : null } catch (e) { return null }
}
ipcMain.handle('obsidian-export', async (event, payload) => {
  const L = labels()
  const p = payload && typeof payload === 'object' ? payload : {}
  let vaultDir = typeof p.vaultDir === 'string' && p.vaultDir ? p.vaultDir : null
  if (!vaultDir) {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: L.obsidianPick, defaultPath: p.vault || undefined, properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || !res.filePaths || !res.filePaths[0]) return { canceled: true }
    vaultDir = res.filePaths[0]
  }
  try {
    const r = Obsidian.exportVault({
      vaultDir, folderName: p.folderName, projectTitle: p.projectTitle, projectDir: currentDir,
      nodes: Array.isArray(p.nodes) ? p.nodes : [], labels: p.labels,
      adopt: p.adopt && typeof p.adopt === 'object' ? p.adopt : undefined
    })
    const bp = obsidianBaselinePath()
    if (bp) {
      try { fs.mkdirSync(path.dirname(bp), { recursive: true }); fs.writeFileSync(bp, JSON.stringify(Object.assign({ vault: vaultDir }, r.baseline)) + '\n', 'utf8') } catch (e) { /* the export itself worked */ }
    }
    const out = Object.assign({ vault: vaultDir }, r); delete out.baseline
    if (p.quiet) return out
    const detail = r.folder + '\n\n' + L.obsidianCounts.replace('%c', r.created).replace('%u', r.updated).replace('%s', r.unchanged) +
      (r.orphaned ? '\n' + L.obsidianOrphans.replace('%n', r.orphaned) : '')
    const choice = dialog.showMessageBoxSync(mainWindow, { type: 'info', title: L.obsidianTitle, message: L.obsidianDone, detail, buttons: [L.openBtn, 'OK'], defaultId: 0, cancelId: 1 })
    if (choice === 0) require('electron').shell.openPath(r.folder)
    return out
  } catch (e) {
    dialog.showErrorBox(L.obsidianTitle, e.message)
    return { error: e.message }
  }
})

// Read the book's folder in the vault back: what the author changed there since the last export.
// Uses the folder of the last export; asks for the vault when there is none.
ipcMain.handle('obsidian-scan', async (event, payload) => {
  const L = labels()
  const p = payload && typeof payload === 'object' ? payload : {}
  const base = readObsidianBaseline()
  let folder = base && base.folder && fs.existsSync(base.folder) ? base.folder : null
  let vault = folder ? base.vault : null
  if (!folder) {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: L.obsidianPick, defaultPath: p.vault || undefined, properties: ['openDirectory']
    })
    if (res.canceled || !res.filePaths || !res.filePaths[0]) return { canceled: true }
    vault = res.filePaths[0]
    folder = path.join(vault, Obsidian.safeName(p.folderName || 'Mentegraf'))
    if (!fs.existsSync(folder)) return { error: L.obsidianNoFolder.replace('%f', folder) }
  }
  try {
    const plan = Obsidian.scanImport({
      folder, folderName: p.folderName, nodes: Array.isArray(p.nodes) ? p.nodes : [], labels: p.labels,
      baseline: base && base.folder === folder ? base : null,
      quoteOf: n => Obsidian.passageText(currentDir, n.passage)
    })
    return Object.assign({ vault }, plan)
  } catch (e) { return { error: e.message } }
})

// Where terms occur in the texts (for the glossary and index export).
ipcMain.handle('text-mentions', (event, terms, opts) => {
  const o = opts && typeof opts === 'object' ? opts : {}
  try {
    return ProjectStore.mentionCounts(currentDir || null, Array.isArray(terms) ? terms.slice(0, 5000) : [], {
      overrides: o.overrides && typeof o.overrides === 'object' ? o.overrides : {},
      only: Array.isArray(o.only) ? o.only.slice(0, 5000) : undefined
    })
  } catch (e) { return { counts: {}, error: e.message } }
})

// Book-wide consistency checks for the work queue: spelling variants and repeated paragraphs.
function checkOpts(o) {
  o = o && typeof o === 'object' ? o : {}
  return { overrides: o.overrides && typeof o.overrides === 'object' ? o.overrides : {}, only: Array.isArray(o.only) ? o.only.slice(0, 5000) : undefined, min: typeof o.min === 'number' ? o.min : undefined,
    lang: o.lang === 'en' ? 'en' : 'tr', style: o.style && typeof o.style === 'object' ? o.style : undefined }
}
ipcMain.handle('text-variants', (event, opts) => {
  try { return ProjectStore.spellingVariants(currentDir || null, checkOpts(opts)) } catch (e) { return { groups: [], error: e.message } }
})
ipcMain.handle('text-punctuation', (event, opts) => {
  try { return ProjectStore.punctuationIssues(currentDir || null, checkOpts(opts)) } catch (e) { return { rules: [], error: e.message } }
})
ipcMain.handle('text-repeats', (event, opts) => {
  try { return ProjectStore.similarParagraphs(currentDir || null, checkOpts(opts)) } catch (e) { return { clusters: [], error: e.message } }
})

// How far a translation project is, chapter by chapter (translationStore.progress).
ipcMain.handle('translation-progress', (event, opts) => {
  const o = opts && typeof opts === 'object' ? opts : {}
  if (!currentDir) return { chapters: {} }
  try {
    return TranslationStore.progress(currentDir, {
      overrides: o.overrides && typeof o.overrides === 'object' ? o.overrides : {},
      marks: o.marks && typeof o.marks === 'object' ? o.marks : {}
    })
  } catch (e) { return { chapters: {}, error: e.message } }
})

// The glossary of a translation project (translation/glossary.json; written at once, on its own).
ipcMain.handle('glossary-get', () => {
  if (!isTranslationProject()) return { terms: [], error: 'not-translation' }
  try { return TranslationStore.readGlossary(currentDir) } catch (e) { return { terms: [], error: e.message } }
})
ipcMain.handle('glossary-set', (event, terms) => {
  if (!isTranslationProject()) return { terms: [], error: 'not-translation' }
  try { return TranslationStore.writeGlossary(currentDir, Array.isArray(terms) ? terms : []) } catch (e) { return { terms: [], error: e.message } }
})
// "How did I translate it before?" (part 4b): the book searched on one side, with the texts open
// in the editor and the marks the renderer holds.
ipcMain.handle('translation-search', (event, query, opts) => {
  if (!isTranslationProject()) return { results: [], error: 'not-translation' }
  const o = opts && typeof opts === 'object' ? opts : {}
  try {
    return TranslationStore.translationSearch(currentDir, String(query || ''), {
      side: o.side === 'trans' ? 'trans' : 'orig', substring: !!o.substring, onlyTranslated: o.onlyTranslated !== false,
      overrides: o.overrides && typeof o.overrides === 'object' ? o.overrides : {},
      marks: o.marks && typeof o.marks === 'object' ? o.marks : {}
    })
  } catch (e) { return { results: [], error: e.message } }
})
ipcMain.handle('glossary-suggest', () => {
  if (!isTranslationProject()) return { items: [], error: 'not-translation' }
  try { return TranslationStore.glossarySuggestions(currentDir) } catch (e) { return { items: [], error: e.message } }
})

ipcMain.handle('fragment-stats', (event, paths) => {
  if (!currentDir) return { counts: {} }
  try { return { counts: ProjectStore.fragmentStats(currentDir, Array.isArray(paths) ? paths.slice(0, 2000) : []) } } catch (e) { return { counts: {} } }
})

ipcMain.handle('fragment-read', (event, rel) => {
  if (!currentDir) return { error: 'untitled', message: '' }
  try { return ProjectStore.readFragment(currentDir, rel) } catch (e) { return { error: 'failed', message: e.message } }
})

ipcMain.on('write-recovery', (event, data) => {
  const file = recoveryPath(), text = JSON.stringify(data)
  if (file === lastRecovery.file && text === lastRecovery.text) return   // nothing new
  try { ProjectStore.atomicWrite(file, text); lastRecovery = { file, text } } catch (e) { console.warn('Recovery write failed:', e.message) }
})

// ───────── open / new / save ─────────

// Ask before throwing away unsaved work. Returns true when it is OK to proceed.
function confirmDiscard() {
  if (!isDirty) return true
  const L = labels()
  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'warning', title: L.unsavedTitle, message: L.unsavedMsg,
    buttons: [L.discard, L.cancel], defaultId: 1, cancelId: 1
  })
  if (choice !== 0) return false
  clearRecovery()
  return true
}

function showWarnings(warnings) {
  if (!warnings || !warnings.length) return
  const L = labels()
  const lines = warnings.slice(0, 12).map(w => {
    if (w.kind === 'conflict') return '• ' + L.wConflict + ': ' + w.file
    if (w.kind === 'duplicate') return '• ' + L.wDuplicate + ': ' + w.file
    if (w.kind === 'dangling') return '• ' + w.count + ' ' + L.wDangling
    return '• ' + L.wUnreadable + ': ' + w.file
  })
  if (warnings.length > 12) lines.push('… +' + (warnings.length - 12))
  dialog.showMessageBox(mainWindow, { type: 'warning', title: L.warningsTitle, message: L.warningsMsg, detail: lines.join('\n') })
}

// The TDK word list (https://sozluk.gov.tr/data/autocomplete.json, not a published API): read from
// userData once a Turkish translation project is open, fetched in the background when missing or
// older than 90 days. Without it everything works as before (tdkWords.js, translationStore.js).
const TDK_WORDS_URL = 'https://sozluk.gov.tr/data/autocomplete.json'
let tdkWordsState = 'none'          // none → loaded | fetching | failed
function tdkWordsFile() { return path.join(app.getPath('userData'), 'tdk-maddeler.json') }
async function ensureTurkishWords() {
  const langs = translationLangs()
  if (!langs || (langs.orig !== 'tr' && langs.target !== 'tr') || tdkWordsState === 'fetching') return
  let saved = null
  try { saved = JSON.parse(fs.readFileSync(tdkWordsFile(), 'utf8')) } catch (e) { saved = null }
  if (saved && Array.isArray(saved.words) && tdkWordsState === 'none') { TranslationStore.setTurkishWords(saved.words); tdkWordsState = 'loaded' }
  const old = !saved || !saved.fetched || Date.now() - Date.parse(saved.fetched) > 90 * 864e5
  if (!old || tdkWordsState === 'failed') return
  tdkWordsState = 'fetching'
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000)
  try {
    const res = await require('electron').net.fetch(TDK_WORDS_URL, { signal: ctl.signal })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const list = JSON.parse(await res.text())
    const words = (Array.isArray(list) ? list : []).map(x => x && typeof x.madde === 'string' ? x.madde.trim() : '').filter(Boolean)
    if (words.length < 1000) throw new Error('short list')
    fs.mkdirSync(path.dirname(tdkWordsFile()), { recursive: true })
    fs.writeFileSync(tdkWordsFile(), JSON.stringify({ fetched: new Date().toISOString(), source: TDK_WORDS_URL, words }) + '\n')
    TranslationStore.setTurkishWords(words)
    tdkWordsState = 'loaded'
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('translation-words-loaded')
  } catch (e) {
    tdkWordsState = saved ? 'loaded' : 'failed'      // an old list stays in use; no list: as before
  } finally { clearTimeout(timer) }
}

function loadDir(dir) {
  let res
  try { res = ProjectStore.readProject(dir) } catch (e) {
    dialog.showErrorBox(labels().openError, path.basename(dir) + '\n\n' + e.message)
    return
  }
  currentDir = dir
  pendingTemplates = null
  watchTexts()
  syncProjectWords()
  ensureTurkishWords()
  // Older builds kept the recovery file inside the project: move it out.
  const oldRecovery = path.join(dir, '.mentegraf', 'recovery.json')
  if (fs.existsSync(oldRecovery)) {
    try { fs.mkdirSync(path.dirname(recoveryPath()), { recursive: true }); if (!fs.existsSync(recoveryPath())) fs.copyFileSync(oldRecovery, recoveryPath()) } catch (e) { /* ignore */ }
    removeQuietly(oldRecovery)
  }
  let data = res.project
  let manifestTime = 0
  try { manifestTime = fs.statSync(path.join(dir, ProjectStore.MANIFEST)).mtimeMs } catch (e) { /* ignore */ }
  const recovered = offerRecovery(recoveryPath(), manifestTime)
  if (recovered) data = recovered
  isDirty = !!recovered
  send('file-opened', data, currentDir, { recovered: !!recovered })
  updateTitle()
  showWarnings(res.warnings)
  buildMenu()                 // "Re-import the Original" is for translation projects
}

// Open a project.mentegraf manifest, or convert an old single-file project.
function openPath(file) {
  let kind
  try { kind = ProjectStore.classify(file) } catch (e) {
    dialog.showErrorBox(labels().openError, path.basename(file) + '\n\n' + e.message)
    return
  }
  if (kind === 'folder') return loadDir(path.dirname(file))
  const L = labels()
  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'question', title: L.convertTitle, message: L.convertMsg, detail: path.basename(file),
    buttons: [L.convertBtn, L.cancel], defaultId: 0, cancelId: 1
  })
  if (choice !== 0) return
  let dir
  try { dir = ProjectStore.convertLegacy(file) } catch (e) {
    dialog.showErrorBox(labels().openError, path.basename(file) + '\n\n' + e.message)
    return
  }
  loadDir(dir)
  dialog.showMessageBox(mainWindow, { type: 'info', title: L.convertTitle, message: L.convertDone, detail: dir })
}

async function openFile() {
  if (!confirmDiscard()) return
  const result = await dialog.showOpenDialog(mainWindow, {
    filters: [{ name: 'Mentegraf', extensions: ['mentegraf', 'json'] }],
    properties: ['openFile']
  })
  if (!result.canceled && result.filePaths.length > 0) openPath(result.filePaths[0])
}

function newProject() {
  if (!confirmDiscard()) return
  currentDir = null
  pendingTemplates = null
  unwatchTexts()
  syncProjectWords()
  isDirty = false
  updateTitle()
  buildMenu()
  send('menu-action', 'new')
}

// Ask for a name; the project becomes a folder of that name. Returns the folder or null.
async function chooseNewProjectDir(near, name) {
  const L = labels()
  for (;;) {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: L.newProjectTitle, buttonLabel: L.createBtn,
      defaultPath: path.join(near || (currentDir ? path.dirname(currentDir) : app.getPath('documents')), name || L.newProjectName),
      properties: ['createDirectory', 'showOverwriteConfirmation']
    })
    if (result.canceled || !result.filePath) return null
    const dir = result.filePath.replace(/\.(mentegraf|json)$/i, '')
    const problem = ProjectStore.checkNewProjectDir(dir)
    if (!problem) return dir
    dialog.showErrorBox(L.saveError, path.basename(dir) + '\n\n' + (problem === 'not-a-folder' ? L.notFolder : L.notEmpty))
  }
}

// File → New Translation Project: a project of its own that translates an Original (a Mentegraf
// project or a Markdown file). The Original is only read (translationStore.js).
async function newTranslationProject() {
  const L = labels()
  if (!confirmDiscard()) return
  const ask = async (message, buttons, detail, defaultId) => {
    const r = await dialog.showMessageBox(mainWindow, { type: 'question', message, detail: detail || '', buttons: buttons.concat([L.cancel]), cancelId: buttons.length, defaultId: defaultId || 0, noLink: true })
    return r.response >= buttons.length ? -1 : r.response
  }
  const from = await ask(L.trFrom, [L.trFromProject, L.trFromMarkdown], L.trFromDetail)
  if (from < 0) return
  let source = null, opts = {}
  if (from === 0) {
    const r = await dialog.showOpenDialog(mainWindow, { title: L.trPickProject, properties: ['openDirectory'] })
    if (r.canceled || !r.filePaths[0]) return
    source = r.filePaths[0]
    if (!ProjectStore.isProjectDir(source)) { dialog.showErrorBox(L.trError, source + '\n\n' + L.trNotProject); return }
    let origLang = 'tr'
    try { origLang = ProjectStore.readProject(source).project.lang || 'tr' } catch (e) { dialog.showErrorBox(L.trError, e.message); return }
    opts.targetLang = origLang === 'en' ? 'tr' : 'en'
  } else {
    const r = await dialog.showOpenDialog(mainWindow, { title: L.trPickMarkdown, properties: ['openFile'], filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }] })
    if (r.canceled || !r.filePaths[0]) return
    source = r.filePaths[0]
    let md = ''
    try { md = fs.readFileSync(source, 'utf8') } catch (e) { dialog.showErrorBox(L.trError, e.message); return }
    const top = TranslationCore.topHeadingLevel(md)
    const level = await ask(L.trLevel, ['#', '##', '###'], L.trLevelDetail.replace('%l', '#'.repeat(top)), Math.min(top, 3) - 1)
    if (level < 0) return
    const ORIG = ['en', 'tr', 'de', 'fr']
    const o = await ask(L.trOrigLang, ['English', 'Türkçe', 'Deutsch', 'Français'])
    if (o < 0) return
    const t = await ask(L.trTargetLang, ['Türkçe', 'English'])
    if (t < 0) return
    opts = { level: level + 1, originalLang: ORIG[o], targetLang: ['tr', 'en'][t], preTitle: L.trPreTitle }
    if (opts.originalLang === opts.targetLang) { dialog.showErrorBox(L.trError, L.trSame); return }
  }
  const name = path.basename(source).replace(/\.\w+$/, '') + ' - ' + L.trNewName + ' (' + opts.targetLang.toUpperCase() + ')'
  const dir = await chooseNewProjectDir(path.dirname(source), name)
  if (!dir) return
  let res
  try { res = from === 0 ? TranslationStore.fromProject(source, dir, opts) : TranslationStore.fromMarkdown(source, dir, opts) } catch (e) {
    dialog.showErrorBox(L.trError, path.basename(dir) + '\n\n' + e.message)
    return
  }
  loadDir(dir)
  if (res.warnings.length) {
    const lines = res.warnings.map(w => (w.kind === 'pictures' ? L.trPictures : L.trMissingText).replace('%f', w.file))
    dialog.showMessageBox(mainWindow, { type: 'warning', message: L.trWarnings, detail: lines.join('\n') })
  }
}

// Is the open project a translation project (translationStore.js)?
function isTranslationProject() {
  if (!currentDir) return false
  try { return JSON.parse(fs.readFileSync(path.join(currentDir, ProjectStore.MANIFEST), 'utf8')).kind === 'translation' } catch (e) { return false }
}

// File → Re-import the Original: bring the Original's changes into the translation project
// (translationStore.reimport). The project must be saved; the Original is only read.
async function reimportOriginal() {
  const L = labels()
  if (!isTranslationProject()) return
  if (isDirty) { await dialog.showMessageBox(mainWindow, { type: 'info', message: L.trReimportSaveFirst, detail: L.trReimportSaveDetail }); return }
  const dir = currentDir
  let res = null, opts = { preTitle: L.trPreTitle }
  try { res = TranslationStore.reimport(dir, opts) } catch (e) {
    if (e.code !== 'no-original') { dialog.showErrorBox(L.trError, e.message); return }
    let kind = 'mentegraf'
    try { kind = JSON.parse(fs.readFileSync(path.join(dir, 'original', 'original.json'), 'utf8')).origin.kind } catch (er) { /* keep */ }
    const r = await dialog.showMessageBox(mainWindow, { type: 'warning', message: L.trNoOriginal, detail: L.trNoOriginalDetail.replace('%p', e.message.replace(/^.*: /, '')), buttons: [L.trLocate, L.cancel], cancelId: 1, noLink: true })
    if (r.response !== 0) return
    const pick = await dialog.showOpenDialog(mainWindow, kind === 'mentegraf'
      ? { title: L.trPickProject, properties: ['openDirectory'] }
      : { title: L.trPickMarkdown, properties: ['openFile'], filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }] })
    if (pick.canceled || !pick.filePaths[0]) return
    try { res = TranslationStore.reimport(dir, Object.assign({}, opts, { originPath: pick.filePaths[0] })) } catch (er) { dialog.showErrorBox(L.trError, er.message); return }
  }
  loadDir(dir)
  const s = res.summary
  dialog.showMessageBox(mainWindow, { type: 'info', message: L.trReimportDone,
    detail: L.trReimportSummary.replace('%ca', s.chaptersAdded).replace('%cr', s.chaptersRemoved).replace('%c', s.changed).replace('%s', s.stale).replace('%a', s.added).replace('%r', s.removed) })
}

async function saveFileAs() {
  const dir = await chooseNewProjectDir()
  if (!dir) return
  if (currentDir) {
    try { ProjectStore.copyTextFolders(currentDir, dir) } catch (e) {
      dialog.showErrorBox(labels().saveError, path.basename(dir) + '\n\n' + e.message)
      return
    }
  }
  clearRecovery()        // the old location's recovery no longer applies
  try { Dictionary.copy(currentDir, dir) } catch (e) { console.warn('Word lists not copied:', e.message) }
  if (currentDir) {
    try { const own = ProjectStore.readTemplates(currentDir); Object.keys(own).forEach(k => ProjectStore.writeTemplate(dir, k, own[k])) } catch (e) { console.warn('Templates not copied:', e.message) }
  }
  currentDir = dir
  writePendingTemplates()
  watchTexts()
  syncProjectWords()
  updateTitle()
  send('menu-action', 'save')
}

// Save data from renderer
let lastAutoSaveError = null, lastAutoSaveErrorAt = 0
ipcMain.handle('save-data', async (event, data, fragments, opts) => {
  const auto = !!(opts && opts.auto)
  if (!currentDir) {
    if (auto) return 'untitled'           // auto-save never asks for a folder
    const dir = await chooseNewProjectDir()
    if (!dir) return false
    currentDir = dir
    syncProjectWords()
    writePendingTemplates()
  }
  try {
    ProjectStore.writeFragments(currentDir, fragments || [])   // texts first, graph last
    ProjectStore.writeProject(currentDir, data)
  } catch (e) {
    if (auto) {
      console.warn('Auto-save failed:', e.message)
      // say so in the window (not every minute: once per problem, then every 10 minutes)
      const now = Date.now()
      if (e.message !== lastAutoSaveError || now - lastAutoSaveErrorAt > 600000) {
        lastAutoSaveError = e.message; lastAutoSaveErrorAt = now
        send('autosave-failed', e.message.split('\n')[0])
      }
      return false
    }
    dialog.showErrorBox(labels().saveError, path.basename(currentDir) + '\n\n' + e.message)
    return false
  }
  lastAutoSaveError = null
  clearRecovery()
  removeQuietly(untitledRecoveryPath())
  if (!textWatchers.length) watchTexts()
  updateTitle()
  return true
})

ipcMain.on('autosave-state', (event, on) => { autoSaveOn = !!on; buildMenu() })
ipcMain.on('set-dirty', (event, dirty) => { isDirty = !!dirty; updateTitle() })
ipcMain.on('close-window', () => { forceClose = true; if (mainWindow) mainWindow.close() })

// Renderer finished its start-up: open a project passed on the command line
// (double-click on project.mentegraf), else offer an untitled recovery.
ipcMain.once('renderer-ready', () => {
  sendProjectBase(true)
  scheduleUpdateChecks()
  const arg = process.argv.slice(1).find(a => /\.(mentegraf|json)$/i.test(a) && fs.existsSync(a))
  if (arg) return openPath(path.resolve(arg))
  const recovered = offerRecovery(untitledRecoveryPath(), 0)
  if (recovered) {
    isDirty = true
    send('file-opened', recovered, null, { recovered: true })
    updateTitle()
  }
})

function buildMenu() {
  const L = labels()

  const menu = Menu.buildFromTemplate([
    {
      label: L.file,
      submenu: [
        { label: L.newProject, accelerator: 'CmdOrCtrl+N', click: newProject },
        { label: L.newTranslation, click: () => { void newTranslationProject() } },
        { label: L.trReimport, enabled: isTranslationProject(), click: () => { void reimportOriginal() } },
        { label: L.open, accelerator: 'CmdOrCtrl+O', click: openFile },
        { label: L.save, accelerator: 'CmdOrCtrl+S', click: () => mainWindow.webContents.send('menu-action', 'save') },
        { label: L.saveAs, accelerator: 'CmdOrCtrl+Shift+S', click: saveFileAs },
        { label: L.obsidianImport, click: () => send('menu-action', 'obsidian-import') },
        { type: 'separator' },
        { label: L.autoSave, type: 'checkbox', checked: autoSaveOn, click: () => send('menu-action', 'toggle-autosave') },
        { type: 'separator' },
        { label: L.quit, accelerator: 'CmdOrCtrl+Q', click: () => app.quit() }
      ]
    },
    {
      label: L.edit,
      submenu: [
        { label: L.addNode, accelerator: 'CmdOrCtrl+D', click: () => mainWindow.webContents.send('menu-action', 'add-node') },
        { label: L.linkMode, accelerator: 'CmdOrCtrl+L', click: () => mainWindow.webContents.send('menu-action', 'link-mode') },
        { type: 'separator' },
        { label: L.deleteSelected, accelerator: 'Delete', click: () => mainWindow.webContents.send('menu-action', 'delete') },
        { type: 'separator' },
        { label: L.undo, accelerator: 'CmdOrCtrl+Z', click: () => mainWindow.webContents.send('menu-action', 'undo') },
        { label: L.redo, accelerator: 'CmdOrCtrl+Shift+Z', click: () => mainWindow.webContents.send('menu-action', 'redo') }
      ]
    },
    {
      label: L.view,
      submenu: [
        { label: L.relayout, accelerator: 'CmdOrCtrl+R', click: () => mainWindow.webContents.send('menu-action', 'relayout') },
        { label: L.fitAll, accelerator: 'CmdOrCtrl+0', click: () => mainWindow.webContents.send('menu-action', 'fit') },
        { label: L.textSearch, accelerator: 'CmdOrCtrl+Shift+H', click: () => mainWindow.webContents.send('menu-action', 'text-search') },
        { label: L.spellcheck, type: 'checkbox', checked: spell.enabled, click: () => send('menu-action', 'toggle-spellcheck') },
        { type: 'separator' },
        { label: L.devTools, accelerator: 'F12', click: () => mainWindow.webContents.toggleDevTools() }
      ]
    },
    {
      label: L.help,
      role: 'help',
      submenu: [
        { label: L.guide, accelerator: 'F1', click: openGuide },
        { label: L.feedback, click: sendFeedback },
        { type: 'separator' },
        ...(STORE_BUILD ? [] : [
          { label: L.checkUpdates, click: () => { void checkForUpdate(true) } },
          { label: L.autoUpdates, type: 'checkbox', checked: readUpdateState().auto, click: (item) => { writeUpdateState({ auto: !!item.checked }); buildMenu() } },
          { type: 'separator' }
        ]),
        { label: L.about, click: openAbout }
      ]
    }
  ])
  Menu.setApplicationMenu(menu)
}

// ───────── spell checking ─────────
//
// The editor (writer.js) checks the words it shows; this process answers with the
// dictionaries that ship with Mentegraf (speller.js), in a process of its own
// (spellerProcess.js) so that loading them never holds up the windows. Chromium's own checker
// is not used: on Windows it cannot be asked about a word, and it downloads its dictionaries
// from Google. The renderer (spell.js) says whether checking is on and which language the book
// is in; a Turkish book is checked in Turkish and US English together. The project's word
// lists (dictionary.js) are sent to the editor, which never marks those words.
let spell = { enabled: true, lang: 'tr', style: {} }
let loadedWords = []          // the open project's words (dictionary.txt + ignore.txt)
let wordsDir = null           // the project they came from

const Languages = require('./languages')
let speller = null            // the utility process
let spellerState = { languages: [], ms: null, status: null, error: null, started: null }
let spellerLangs = null       // languages last asked for
const spellerCalls = new Map() // id -> resolve
let spellerSeq = 0

function startSpeller() {
  if (speller) return speller
  try {
    speller = utilityProcess.fork(path.join(srcPath, 'spellerProcess.js'), [], { serviceName: 'Mentegraf spelling' })
  } catch (e) { spellerState.error = e.message; speller = null; return null }
  spellerState.started = new Date().toISOString()
  speller.on('message', (m) => {
    if (!m || typeof m !== 'object') return
    if (m.type === 'ready') {
      spellerState = Object.assign({}, spellerState, { languages: m.languages, ms: m.ms, status: m.status, error: null })
      console.log('Spelling: ' + (m.languages.join(', ') || 'no dictionary') + ' (' + m.ms + ' ms)')
      if (!m.languages.length) send('spellcheck-problem', { kind: 'no-dictionary', lang: (spellerLangs || []).join(', ') })
      send('spell-ready')
    } else if (m.type === 'result') {
      const done = spellerCalls.get(m.id)
      if (done) { spellerCalls.delete(m.id); done(m.value) }
    }
  })
  speller.on('exit', (code) => {
    speller = null
    spellerState.error = 'spelling process ended (' + code + ')'
    spellerCalls.forEach(done => done(null))
    spellerCalls.clear()
    spellerLangs = null
  })
  return speller
}
function askSpeller(msg) {
  const p = startSpeller()
  if (!p) return Promise.resolve(null)
  const id = ++spellerSeq
  return new Promise((resolve) => {
    spellerCalls.set(id, resolve)
    p.postMessage(Object.assign({ id }, msg))
    setTimeout(() => { if (spellerCalls.has(id)) { spellerCalls.delete(id); resolve(null) } }, 30000)
  })
}

ipcMain.handle('spell-check', (event, words) => {
  if (!spell.enabled) return []
  const list = (Array.isArray(words) ? words : []).slice(0, 2000).map(String)
  return askSpeller({ type: 'check', words: list }).then(v => Array.isArray(v) ? v : list.map(() => false))
})
ipcMain.handle('spell-suggest', (event, word) => askSpeller({ type: 'suggest', word: String(word || '') }).then(v => Array.isArray(v) ? v : []))

// For "await mentegraf.spellcheckStatus()" in the developer tools (F12).
ipcMain.handle('spellcheck-status', () => ({
  platform: process.platform, electron: process.versions.electron,
  wanted: spell, running: !!speller, speller: spellerState,
  projectWords: loadedWords.length
}))

function applySpell() {
  // Chromium's own checker stays off (see above)
  try { session.defaultSession.setSpellCheckerEnabled(false) } catch (e) { /* older Electron */ }
  if (!spell.enabled) return
  // the dictionaries come from the module of the book's language (English: British, -ize or -ise)
  const codes = Languages.get(spell.lang).spellCodes(Languages.styleFor(spell.lang, spell.style))
  if (spellerLangs && spellerLangs.join() === codes.join() && speller) return
  spellerLangs = codes
  const p = startSpeller()
  if (p) p.postMessage({ type: 'languages', codes })
}

ipcMain.on('spellcheck-config', (event, cfg) => {
  const c = cfg && typeof cfg === 'object' ? cfg : {}
  const next = { enabled: c.enabled !== false, lang: c.lang === 'en' ? 'en' : 'tr', style: c.style && typeof c.style === 'object' ? c.style : {} }
  const menuChanged = next.enabled !== spell.enabled
  spell = next
  applySpell()
  send('spell-ready')
  if (menuChanged) buildMenu()
})

function unloadProjectWords() {
  loadedWords = []
  wordsDir = null
  sendProjectWords()
}
function addProjectWord(w) {
  if (loadedWords.indexOf(w) < 0) loadedWords.push(w)
}
// The editor (writer.js) skips the project's words: send it the list.
function sendProjectWords() { send('spell-words', loadedWords.slice()) }
// The open project changed (opened, new, saved in a new folder): swap its words in.
function syncProjectWords() {
  if (wordsDir === currentDir && currentDir) return
  unloadProjectWords()
  if (!currentDir) return
  wordsDir = currentDir
  Dictionary.projectWords(currentDir).forEach(addProjectWord)
  sendProjectWords()
}
// Version 2.4.0 builds before this one put project words into Electron's own dictionary,
// which keeps them on disk; take any such words out again.
function forgetLeftoverWords() {
  const file = path.join(app.getPath('userData'), 'spellcheck-project-words.json')
  let words = []
  try { words = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { return }
  if (Array.isArray(words) && process.platform !== 'darwin') {
    words.forEach(w => { try { session.defaultSession.removeWordFromSpellCheckerDictionary(String(w)) } catch (e) { /* ignore */ } })
  }
  try { fs.unlinkSync(file) } catch (e) { /* ignore */ }
}

// Right-click menu in editable fields and on selected text: cut / copy / paste. (On a
// misspelled word in the editor, writer.js opens the spelling menu below instead.)
function uiText(key) { const d = UI_TEXT[currentLang] || UI_TEXT.tr; return d[key] || UI_TEXT.en[key] || key }
// The editor's menu for a misspelled word (writer.js finds the word and its suggestions).
// Resolves with { replace: text } for a suggestion, { known: word } after adding it to one of
// the project's lists, or null.
ipcMain.handle('spell-menu', (event, info) => new Promise((resolve) => {
  const i = info && typeof info === 'object' ? info : {}
  const word = String(i.word || '')
  let done = false
  const finish = (v) => { if (!done) { done = true; resolve(v) } }
  const items = []
  const sugg = (Array.isArray(i.suggestions) ? i.suggestions : []).slice(0, 6).map(String)
  if (sugg.length) sugg.forEach(s => items.push({ label: s, click: () => finish({ replace: s }) }))
  else items.push({ label: uiText('ctxNoSuggestions'), enabled: false })
  items.push({ type: 'separator' })
  const add = (kind) => () => {
    if (!currentDir) return finish(null)
    let w = null
    try { w = Dictionary.add(currentDir, kind, word) } catch (e) { dialog.showErrorBox(uiText('ctxDictionaryError'), e.message); return finish(null) }
    w = w || Dictionary.clean(word) || word
    addProjectWord(w)
    finish({ known: w })
  }
  items.push({ label: uiText('ctxAddToDictionary'), enabled: !!currentDir, click: add('dictionary') })
  items.push({ label: uiText('ctxIgnoreInProject'), enabled: !!currentDir, click: add('ignore') })
  if (!currentDir) items.push({ label: uiText('ctxSaveFirst'), enabled: false })
  freshPick(null)
  const look = lookupItems(word, 'trans', event.sender, true)
  if (look.length) { items.push({ type: 'separator' }); look.forEach(x => items.push(x)) }
  items.push({ type: 'separator' })
  items.push({ label: uiText('ctxCut'), role: 'cut', enabled: !!i.hasSelection })
  items.push({ label: uiText('ctxCopy'), role: 'copy', enabled: !!i.hasSelection })
  items.push({ label: uiText('ctxPaste'), role: 'paste' })
  // the editor may be in a text window of its own: show the menu over the window in front
  const win = BrowserWindow.getFocusedWindow() || BrowserWindow.fromWebContents(event.sender) || undefined
  // on some systems the click comes after the menu has closed: wait a moment before giving up
  Menu.buildFromTemplate(items).popup({ window: win, callback: () => setTimeout(() => finish(null), 200) })
}))

ipcMain.handle('spell-words-get', () => loadedWords.slice())

// "Look up" (lookup.js) and "Add to the glossary" in a translation project. Just before the menu the
// renderer sends the word it picked (the selection, or the word under the pointer) and its pane.
let lookupPick = null
ipcMain.on('lookup-context', (event, o) => {
  lookupPick = o && typeof o === 'object' ? { word: String(o.word || '').slice(0, 100), side: o.side === 'orig' ? 'orig' : 'trans', at: Date.now(), wc: event.sender.id } : null
  event.returnValue = true
})
function translationLangs() {
  if (!isTranslationProject()) return null
  try {
    const t = JSON.parse(fs.readFileSync(path.join(currentDir, ProjectStore.MANIFEST), 'utf8')).translation || {}
    return { orig: t.originalLang || 'tr', target: t.targetLang || 'en' }
  } catch (e) { return null }
}
// The dictionaries of the menu: the author's list (lookup.js gives its defaults and checks it).
function dictionariesFile() { return path.join(app.getPath('userData'), 'dictionaries.json') }
function readDictionaries() {
  try { return Lookup.clean(JSON.parse(fs.readFileSync(dictionariesFile(), 'utf8')).items) } catch (e) { return Lookup.defaults() }
}
ipcMain.handle('dictionaries-get', () => ({ items: readDictionaries(), defaults: Lookup.defaults(), langs: Lookup.langs }))
ipcMain.handle('dictionaries-set', (event, items) => {
  try {
    const list = Lookup.clean(items).map(({ ok, ...i }) => i)
    fs.mkdirSync(path.dirname(dictionariesFile()), { recursive: true })
    fs.writeFileSync(dictionariesFile(), JSON.stringify({ version: 1, items: list }, null, 2) + '\n')
    return { items: readDictionaries() }
  } catch (e) { return { items: readDictionaries(), error: e.message } }
})

// TDK's meanings in the app (https://sozluk.gov.tr/gts?ara=…; not a published API): read in the
// main process, kept for the session, shown by the renderer (dictionaryPanel.js).
const tdkCache = new Map()
async function showTdk(wc, word) {
  const send = (o) => { if (wc && !wc.isDestroyed()) wc.send('tdk-show', Object.assign({ word, page: 'https://sozluk.gov.tr/?ara=' + encodeURIComponent(word) }, o)) }
  if (tdkCache.has(word)) return send({ entries: tdkCache.get(word) })
  send({ loading: true })
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000)
  try {
    const res = await require('electron').net.fetch('https://sozluk.gov.tr/gts?ara=' + encodeURIComponent(word), { signal: ctl.signal })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const entries = Lookup.tdkEntries(JSON.parse(await res.text()))
    tdkCache.set(word, entries)
    send({ entries })
  } catch (e) {
    send({ error: e.name === 'AbortError' ? 'timeout' : e.message })
  } finally { clearTimeout(timer) }
}

function lookupItems(word, side, wc, spelling) {
  const langs = translationLangs()
  word = String(word || '').trim()
  if (!langs || !word) return []
  const lang = side === 'orig' ? langs.orig : langs.target, other = side === 'orig' ? langs.target : langs.orig
  const links = Lookup.linksFor(word, lang, other, readDictionaries()), out = []
  const sub = links.map(l => ({ label: l.label, click: () => { if (l.inApp) showTdk(wc, l.word); else require('electron').shell.openExternal(l.url) } }))
  if (wc) { if (sub.length) sub.push({ type: 'separator' }); sub.push({ label: uiText('ctxDictionariesEdit'), click: () => { if (!wc.isDestroyed()) wc.send('dictionaries-edit') } }) }
  if (sub.length) out.push({ label: uiText('ctxLookup'), submenu: sub })
  if (wc) out.push({ label: uiText('ctxConcordance'), click: () => { if (!wc.isDestroyed()) wc.send('concordance-open', { word, side }) } })
  if (side === 'orig' && wc && !spelling) out.push({ label: uiText('ctxGlossaryAdd'), click: () => { if (!wc.isDestroyed()) wc.send('glossary-add', word) } })
  return out
}
function freshPick(wc) {
  const p = lookupPick && Date.now() - lookupPick.at < 1500 && (!wc || lookupPick.wc === wc.id) ? lookupPick : null
  lookupPick = null
  return p
}

function attachContextMenu(wc) {
  wc.on('context-menu', (event, params) => {
    const items = []
    const f = params.editFlags || {}
    if (params.isEditable) {
      items.push({ label: uiText('ctxCut'), role: 'cut', enabled: !!f.canCut })
      items.push({ label: uiText('ctxCopy'), role: 'copy', enabled: !!f.canCopy })
      items.push({ label: uiText('ctxPaste'), role: 'paste', enabled: !!f.canPaste })
    } else if (params.selectionText && params.selectionText.trim()) {
      items.push({ label: uiText('ctxCopy'), role: 'copy', enabled: !!f.canCopy })
    }
    const pick = freshPick(wc), look = pick ? lookupItems(pick.word, pick.side, wc) : []
    if (look.length) { if (items.length) items.push({ type: 'separator' }); look.forEach(x => items.push(x)) }
    if (!items.length) return
    Menu.buildFromTemplate(items).popup({ window: BrowserWindow.fromWebContents(wc) || undefined })
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900,
    minWidth: 900, minHeight: 600,
    title: 'Mentegraf',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,          // the editor checks spelling itself (see "spell checking")
      preload: path.join(srcPath, 'preload.js')
    },
    backgroundColor: '#0e0e14',
    icon: path.join(assetsPath, process.platform === 'win32' ? 'icon.ico' : 'icon.png')
  })

  mainWindow.loadFile(path.join(srcPath, 'index.html'))
  // A text opened in a window of its own (writer.js): the page fills that window itself, from
  // the main window, so the texts stay one set. It gets no menu (whose shortcuts act on the main
  // window) and closes with the main window. Other windows are not opened from the page.
  mainWindow.webContents.setWindowOpenHandler(({ frameName }) => {
    if (!/^mentegraf-text-/.test(frameName || '')) return { action: 'deny' }
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: 900, height: 1000, minWidth: 420, minHeight: 400, autoHideMenuBar: true,
        backgroundColor: '#ffffff',
        webPreferences: { spellcheck: false },
        icon: path.join(assetsPath, process.platform === 'win32' ? 'icon.ico' : 'icon.png')
      }
    }
  })
  attachContextMenu(mainWindow.webContents)
  mainWindow.webContents.on('did-create-window', (win) => {
    win.removeMenu()
    attachContextMenu(win.webContents)
    const closeIt = () => { if (!win.isDestroyed()) win.destroy() }
    mainWindow.once('closed', closeIt)
    win.once('closed', () => { if (mainWindow) mainWindow.removeListener('closed', closeIt) })
  })
  mainWindow.on('close', (e) => {
    if (forceClose || !isDirty) return
    e.preventDefault()
    const L = labels()
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning', title: L.unsavedTitle, message: L.unsavedMsg,
      buttons: [L.saveBtn, L.dontSave, L.cancel], defaultId: 0, cancelId: 2
    })
    if (choice === 0) mainWindow.webContents.send('menu-action', 'save-then-close')
    else if (choice === 1) { clearRecovery(); forceClose = true; mainWindow.close() }
  })
  // After closing, a text watcher or timer may still fire (saving writes the texts): stop them all.
  mainWindow.on('closed', () => {
    unwatchTexts()
    Object.keys(textTimers).forEach(k => clearTimeout(textTimers[k]))
    mainWindow = null
  })
  buildMenu()
}

// Language change from renderer
ipcMain.on('lang-changed', (event, lang) => {
  currentLang = lang
  buildMenu()
})


function openAbout() {
  const aboutWin = new BrowserWindow({
    width: 600, height: 700,
    resizable: true,
    minimizable: false,
    maximizable: false,
    parent: mainWindow,
    modal: false,
    title: currentLang === 'tr' ? 'Hakkında' : 'About',
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  })
  aboutWin.setMenuBarVisibility(false)
  aboutWin.loadFile(path.join(srcPath, 'about.html'), {
    query: { lang: currentLang, v: app.getVersion() }
  })
}

// ───────── update check ─────────
// At start (a few seconds after the window is ready) and once a day while Mentegraf stays open, ask
// GitHub for the latest release; nothing about the user or the project is sent. A failed automatic
// check stays silent; one asked from the menu always answers. userData/update.json keeps
// { auto, skipped }. Opening the release page is the only "download": no automatic install.
const UpdateCheck = require('./updateCheck')
const UPDATE_URL = 'https://api.github.com/repos/afifs/mentegraf/releases/latest'
const RELEASES_PREFIX = 'https://github.com/afifs/mentegraf/'
function updateFile() { return path.join(app.getPath('userData'), 'update.json') }
function readUpdateState() {
  let s = null
  try { s = JSON.parse(fs.readFileSync(updateFile(), 'utf8')) } catch (e) { /* none yet: defaults */ }
  return { auto: !(s && s.auto === false), skipped: s && typeof s.skipped === 'string' ? s.skipped : null }
}
function writeUpdateState(change) {
  const s = Object.assign(readUpdateState(), change)
  try { fs.mkdirSync(path.dirname(updateFile()), { recursive: true }); fs.writeFileSync(updateFile(), JSON.stringify(s) + '\n') } catch (e) { /* not kept: asks again next time */ }
}
let updateChecking = false, updateAskedWhileChecking = false, updateTimer = null
async function checkForUpdate(manual) {
  if (updateChecking) { if (manual) updateAskedWhileChecking = true; return }
  updateChecking = true
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 10000)
  let release = null
  try {
    const res = await require('electron').net.fetch(UPDATE_URL, {
      signal: ctl.signal,
      headers: { 'User-Agent': 'Mentegraf/' + app.getVersion(), Accept: 'application/vnd.github+json' }
    })
    if (res.ok) release = UpdateCheck.parseRelease(JSON.parse(await res.text()))
  } catch (e) { release = null } finally { clearTimeout(timer); updateChecking = false }
  if (updateAskedWhileChecking) { manual = true; updateAskedWhileChecking = false }
  if (!release) { if (manual) send('update-result', 'failed'); return }
  const what = UpdateCheck.decide(release, app.getVersion(), readUpdateState().skipped, manual)
  if (what === 'new') send('update-available', release)
  else if (manual) send('update-result', 'current')
}
// The Microsoft Store version is updated by the Store: no checks of our own, no menu items.
const STORE_BUILD = !!process.windowsStore
function scheduleUpdateChecks() {
  if (STORE_BUILD) return
  const auto = () => { if (readUpdateState().auto) void checkForUpdate(false) }
  setTimeout(auto, 5000)
  if (!updateTimer) updateTimer = setInterval(auto, 24 * 3600 * 1000)
}
ipcMain.on('update-open', (event, url) => {
  if (typeof url === 'string' && url.startsWith(RELEASES_PREFIX)) void require('electron').shell.openExternal(url)
})
ipcMain.on('update-skip', (event, version) => { if (typeof version === 'string') writeUpdateState({ skipped: version }) })

// ───────── help: the guide on the web, feedback by e-mail ─────────
// The guide site is built from docs/kilavuz by tools/build-guide-site.js and published on GitHub
// Pages; the github.io address keeps working (it forwards) once the site has its own domain.
const GUIDE_URL = 'https://afifs.github.io/mentegraf/'
const FEEDBACK_MAIL = 'afif@afifsay.org'
function openGuide() {
  const url = GUIDE_URL + (currentLang === 'tr' ? 'tr/' : 'en/')
  require('electron').shell.openExternal(url).catch(() => cannotOpen(url))
}
// No browser or mail program answered: say where to go instead of doing nothing.
function cannotOpen(target, mail) {
  const tr = currentLang === 'tr'
  const { clipboard } = require('electron')
  const buttons = mail
    ? (tr ? ['Adresi kopyala', 'GitHub’da bildir', 'Kapat'] : ['Copy the address', 'Report on GitHub', 'Close'])
    : (tr ? ['Adresi kopyala', 'Kapat'] : ['Copy the address', 'Close'])
  const message = mail
    ? (tr ? 'E-posta programı açılamadı. Geri bildiriminizi şu adrese yazabilirsiniz:' : 'No mail program could be opened. You can write your feedback to:')
    : (tr ? 'Tarayıcı açılamadı. Kılavuzun adresi:' : 'No browser could be opened. The guide is at:')
  dialog.showMessageBox(mainWindow, { type: 'info', message, detail: target, buttons, defaultId: 0, cancelId: buttons.length - 1 }).then(({ response }) => {
    if (response === 0) clipboard.writeText(target)
    else if (mail && response === 1) require('electron').shell.openExternal('https://github.com/afifs/mentegraf/issues/new').catch(() => {})
  }).catch(() => {})
}
// An e-mail to the author in the user's mail program, nothing sent until they send it.
function feedbackMailto(lang, version, system) {
  const tr = lang === 'tr'
  const subject = tr ? 'Mentegraf geri bildirim' : 'Mentegraf feedback'
  const body = (tr
    ? ['Ne yapıyordunuz?', '', '', 'Ne bekliyordunuz?', '', '', 'Ne oldu?', '', '']
    : ['What were you doing?', '', '', 'What did you expect?', '', '', 'What happened?', '', '']
  ).concat(['---', 'Mentegraf ' + version + ' · ' + system]).join('\r\n')
  return 'mailto:' + FEEDBACK_MAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)
}
function sendFeedback() {
  const os = require('os')
  const system = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' }[process.platform] || process.platform
  require('electron').shell.openExternal(feedbackMailto(currentLang, app.getVersion() + (STORE_BUILD ? ' (Store)' : ''), system + ' ' + os.release()))
    .catch(() => cannotOpen(FEEDBACK_MAIL, true))
}

// ═══ ZOTERO LOCAL API PROXY ═══
const { shell } = require('electron')
const http = require('http')

function zoteroRequest(endpoint) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 23119,
      path: '/api/users/0' + endpoint,
      method: 'GET',
      headers: {
        'Zotero-API-Version': '3',
        'Accept': 'application/json'
      }
    }
    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)) }
          catch(e) { reject(new Error('Invalid JSON from Zotero')) }
        } else {
          reject(new Error('Zotero API ' + res.statusCode))
        }
      })
    })
    req.on('error', (e) => reject(e))
    req.setTimeout(5000, () => { req.destroy(); reject(new Error('Zotero timeout')) })
    req.end()
  })
}

function zoteroCheckAlive() {
  return new Promise((resolve) => {
    const req = http.request({
      hostname: 'localhost',
      port: 23119,
      path: '/api/users/0/items?limit=1&format=json',
      method: 'GET',
      headers: { 'Zotero-API-Version': '3', 'Accept': 'application/json' }
    }, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        console.log('Zotero check: status=' + res.statusCode)
        resolve(res.statusCode >= 200 && res.statusCode < 400)
      })
    })
    req.on('error', (e) => { console.log('Zotero check error:', e.message); resolve(false) })
    req.setTimeout(5000, () => { req.destroy(); resolve(false) })
    req.end()
  })
}

ipcMain.handle('open-external', async (event, url) => {
  await shell.openExternal(url)
})

ipcMain.handle('zotero-check', async () => {
  return await zoteroCheckAlive()
})

ipcMain.handle('zotero-collections', async () => {
  return await zoteroRequest('/collections?format=json')
})

ipcMain.handle('zotero-items', async (event, collectionKey, limit) => {
  let url = collectionKey
    ? '/collections/' + collectionKey + '/items?format=json&limit=' + (limit || 200)
    : '/items?format=json&limit=' + (limit || 200)
  url += '&itemType=-attachment+-note'
  return await zoteroRequest(url)
})

ipcMain.handle('zotero-search', async (event, query) => {
  const url = '/items?format=json&q=' + encodeURIComponent(query) + '&itemType=-attachment+-note&limit=50'
  return await zoteroRequest(url)
})


app.whenReady().then(() => { forgetLeftoverWords(); applySpell(); createWindow() })
// The project's words are taken out of Electron's dictionary again, so they never reach another project.
app.on('will-quit', () => { if (speller) { try { speller.kill() } catch (e) { /* gone */ } } })
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })

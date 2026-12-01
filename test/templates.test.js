// Run: node test/templates.test.js
'use strict'
const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const vm = require('vm')
const Store = require('../src/projectStore')

let passed = 0
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mentegraf-tpl-'))

// templates.js in a small window of its own, with a fake main process
function load(own, extra) {
  const written = []
  const ctx = Object.assign({ console, Date, exportSettings: { language: 'tr' } }, extra || {})
  ctx.mentegraf = {
    templatesRead: async () => ({ templates: Object.assign({}, own) }),
    templatesWrite: async (type, text) => { written.push([type, text]); if (text == null) delete own[type]; else own[type] = text; return { ok: true } }
  }
  ctx.window = ctx
  vm.createContext(ctx)
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'templates.js'), 'utf8') + ';this.Templates = Templates', ctx)
  return { T: ctx.Templates, written, ctx }
}
const node = (type, label, description) => ({ data: k => ({ type, label, description })[k] })

;(async () => {
  console.log('templates')

  await test('the project keeps its templates in .mentegraf/templates/<type>.md; removing one is allowed', () => {
    const dir = tmp()
    assert.deepStrictEqual(Store.readTemplates(dir), {})
    Store.writeTemplate(dir, 'book', '# {{ad}}\r\n\r\nÖzet\r\n')
    Store.writeTemplate(dir, 'person', '# {{ad}}\n')
    assert.deepStrictEqual(Store.readTemplates(dir), { book: '# {{ad}}\n\nÖzet\n', person: '# {{ad}}\n' })
    assert.ok(fs.existsSync(path.join(dir, '.mentegraf', 'templates', 'book.md')))
    Store.writeTemplate(dir, 'person', null)
    Store.writeTemplate(dir, 'person', null)      // already gone: no error
    assert.deepStrictEqual(Object.keys(Store.readTemplates(dir)), ['book'])
    assert.throws(() => Store.writeTemplate(dir, '../x', 'a'), e => e.code === 'bad-type')
    assert.throws(() => Store.writeTemplate(null, 'book', 'a'), e => e.code === 'untitled')
  })

  await test('a new text starts from its type: name, description and date filled in, cursor found', async () => {
    const { T } = load({})
    const r = await T.textFor(node('concept', 'Geri besleme', 'Çıktının\n girdiyi etkilemesi'))
    assert.ok(r.text.startsWith('# Geri besleme\n\n**Tanım:** Çıktının girdiyi etkilemesi\n\n## Kaynak'), r.text)
    assert.strictEqual(r.text.indexOf('{{'), -1)
    assert.strictEqual(r.cursor, '# Geri besleme\n\n**Tanım:** Çıktının girdiyi etkilemesi'.length)
    const other = await T.textFor(node('location', 'Lefkoşa', ''))
    assert.strictEqual(other.text, '# Lefkoşa\n\n\n')
    const d = T._fill('{{tarih}} {{date}}', node('x', 'a', '')).text
    assert.ok(/\d{4}/.test(d), d)
  })

  await test("the project's own template wins; claims and questions get theirs in the notes", async () => {
    const { T } = load({ chapter: '# {{ad}}\n\n> Bölümün amacı: {{imleç}}\n', claim: 'Dayanak: {{imleç}}\nKontrol ({{tarih}}): \n' })
    const c = await T.textFor(node('chapter', 'Kaos', ''))
    assert.strictEqual(c.text, '# Kaos\n\n> Bölümün amacı: \n')
    assert.strictEqual(c.cursor, '# Kaos\n\n> Bölümün amacı: '.length)
    const notes = await T.notesFor(node('claim', 'Kelebek etkisi abartılıyor', ''))
    assert.ok(/^Dayanak: \nKontrol \(\d/.test(notes), notes)
    assert.strictEqual(await T.notesFor(node('chapter', 'Kaos', '')), '', 'only claims and questions')
    const text = await T.textFor(node('claim', 'Bir iddia', ''))
    assert.strictEqual(text.text, '# Bir iddia\n\n\n', 'a text for a claim still starts like any text')
  })

  await test("Settings: an edit is written; one equal to Mentegraf's own, or reset, removes the copy", async () => {
    const own = { book: 'eski kaynak şablonu' }
    const els = {}
    const el = id => els[id] || (els[id] = { id, value: '', textContent: '', disabled: false, innerHTML: '', selectedIndex: 0, on: {},
      addEventListener (ev, f) { this.on[ev] = f } })
    const { T, written, ctx } = load(own, { document: { getElementById: el }, L: k => k, categories: [{ id: 'chapter', tr: 'Bölüm' }, { id: 'book', tr: 'Kitap' }], catLabel: c => c.tr })
    await T.open()
    assert.ok(els.tplType.innerHTML.includes('Kitap •'), 'own template marked: ' + els.tplType.innerHTML)
    // the chapter template edited
    els.tplType.value = 'chapter'; els.tplType.on.change()
    els.tplText.value = '# {{ad}}\n\n{{imleç}}\n\n## Notlar\n'; els.tplText.on.input()
    // the book template put back to Mentegraf's own
    els.tplType.value = 'book'; els.tplType.on.change()
    assert.strictEqual(els.tplText.value, 'eski kaynak şablonu')
    els.tplReset.on.click()
    assert.ok(els.tplText.value.startsWith('# {{ad}}\n\n**Künye:**'), els.tplText.value)
    await T.save()
    assert.deepStrictEqual(written, [['chapter', '# {{ad}}\n\n{{imleç}}\n\n## Notlar\n'], ['book', null]])
    assert.deepStrictEqual(own, { chapter: '# {{ad}}\n\n{{imleç}}\n\n## Notlar\n' })
    // typing Mentegraf's own text again keeps no copy either
    await T.open()
    els.tplType.value = 'chapter'; els.tplType.on.change()
    els.tplText.value = T._builtIn('chapter'); els.tplText.on.input()
    await T.save()
    assert.deepStrictEqual(written.slice(-1), [['chapter', null]])
    void ctx
  })

  console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
})()

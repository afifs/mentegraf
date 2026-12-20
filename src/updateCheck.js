// updateCheck.js — what a GitHub "latest release" answer means for this copy of Mentegraf: is there
// a newer version, and what its release notes are about (the "## " headings of its own section of
// RELEASE_NOTES.md, which is the release's body). No network here; main.js asks GitHub.
// UMD (main process; tests).
(function (root, factory) {
  var api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.UpdateCheck = api
})(this, function () {
  'use strict'

  var VERSION_RE = /^v?(\d+(?:\.\d+)*)(?:-(.+))?$/

  // -1, 0 or 1. A leading v is ignored, a missing part counts as 0 (3.1 = 3.1.0), and a version
  // with a suffix (3.1.0-beta) comes before the same version without one.
  function compare(a, b) {
    var x = VERSION_RE.exec(String(a || '').trim()), y = VERSION_RE.exec(String(b || '').trim())
    if (!x || !y) return 0
    var p = x[1].split('.').map(Number), q = y[1].split('.').map(Number)
    for (var i = 0; i < Math.max(p.length, q.length); i++) {
      var d = (p[i] || 0) - (q[i] || 0)
      if (d) return d > 0 ? 1 : -1
    }
    if (!!x[2] !== !!y[2]) return x[2] ? -1 : 1
    return 0
  }

  // The "## " headings of the version's own "# … v<version>" section; the first section's when the
  // body has none for it. At most five.
  function headingsFor(body, version) {
    var lines = String(body || '').split(/\r?\n/), sections = [], cur = null
    lines.forEach(function (l) {
      if (/^# /.test(l)) { cur = { title: l, heads: [] }; sections.push(cur) }
      else if (cur && /^## /.test(l)) cur.heads.push(l.slice(3).trim())
    })
    var v = String(version || '').replace(/[.]/g, '\\.')
    var own = sections.filter(function (s) { return new RegExp('\\bv?' + v + '(?![.\\d])').test(s.title) })[0]
    var sec = own || sections[0]
    return sec ? sec.heads.filter(Boolean).slice(0, 5) : []
  }

  // { version, url, headings } of a GitHub release, or null: a draft, a pre-release, a tag that is
  // not a version, or an answer that is not a release.
  function parseRelease(json) {
    if (!json || typeof json !== 'object' || json.draft || json.prerelease) return null
    var tag = typeof json.tag_name === 'string' ? json.tag_name.trim() : ''
    var url = typeof json.html_url === 'string' ? json.html_url : ''
    var m = VERSION_RE.exec(tag)
    if (!m || !url) return null
    var version = tag.replace(/^v/, '')
    return { version: version, url: url, headings: headingsFor(json.body, version) }
  }

  // 'new' | 'current' | 'skipped'. A version skipped with "Skip this version" is still shown when
  // the user asks by hand.
  function decide(release, current, skipped, manual) {
    if (compare(release.version, current) <= 0) return 'current'
    if (!manual && skipped && compare(skipped, release.version) === 0) return 'skipped'
    return 'new'
  }

  return { compare: compare, headingsFor: headingsFor, parseRelease: parseRelease, decide: decide }
})

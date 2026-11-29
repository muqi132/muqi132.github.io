/* Math presentation for Butterfly search results. */
;(function () {
  'use strict'

  const escapeHTML = value => value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character])

  function expandRange(start, end, formulas) {
    for (const [from, to] of formulas) {
      if (from < start && start < to) start = from
      if (from < end && end < to) end = to
    }
    return { start, end }
  }

  function highlightText(text, start, end, hits) {
    let html = ''
    let cursor = start
    for (const hit of hits) {
      const from = Math.max(start, hit.position)
      const to = Math.min(end, hit.position + hit.length)
      if (to <= from) continue
      html += escapeHTML(text.slice(cursor, from))
      html += `<mark class="search-keyword">${escapeHTML(text.slice(from, to))}</mark>`
      cursor = to
    }
    return html + escapeHTML(text.slice(cursor, end))
  }

  function highlightSnippet(text, slice, formulas) {
    let cursor = slice.start
    let html = ''
    for (const [start, end, display] of formulas) {
      if (end <= slice.start || start >= slice.end) continue
      html += highlightText(text, cursor, start, slice.hits)
      const matched = slice.hits.some(hit => hit.position < end && hit.position + hit.length > start)
      const classes = 'search-math' + (display ? ' search-math-display' : '') + (matched ? ' search-keyword' : '')
      const tex = escapeHTML(text.slice(start + 2, end - 2))
      html += `<span class="${classes}" data-tex="${tex}" data-display="${display}">${tex}</span>`
      cursor = end
    }
    return html + highlightText(text, cursor, slice.end, slice.hits)
  }

  const api = { expandRange, highlightSnippet }
  if (typeof module === 'object' && module.exports) module.exports = api
  if (typeof window === 'undefined') return

  const settings = document.currentScript.dataset
  let loading = null

  function loadStyle(url) {
    return new Promise((resolve, reject) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = url
      link.onload = resolve
      link.onerror = () => reject(new Error('Search math stylesheet could not be loaded'))
      document.head.appendChild(link)
    })
  }

  function loadScript(url) {
    if (window.katex) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = url
      script.onload = resolve
      script.onerror = () => reject(new Error('Search math renderer could not be loaded'))
      document.head.appendChild(script)
    })
  }

  function loadRenderer() {
    if (!loading) {
      loading = Promise.all([
        loadStyle(settings.katexBase + 'katex.min.css'),
        loadStyle(settings.searchMathStyle),
        loadScript(settings.katexBase + 'katex.min.js')
      ]).catch(error => {
        loading = null
        throw error
      })
    }
    return loading
  }

  api.render = async container => {
    const nodes = [...container.querySelectorAll('.search-math[data-tex]:not([data-rendered])')]
    if (!nodes.length) return
    try {
      await loadRenderer()
    } catch (_) {
      return
    }
    for (const node of nodes) {
      if (node.dataset.rendered || !node.isConnected || !container.contains(node)) continue
      try {
        window.katex.render(node.dataset.tex, node, {
          displayMode: node.dataset.display === '1', throwOnError: true, strict: false, trust: false
        })
        node.querySelectorAll('.katex').forEach(formula => formula.classList.add('katex-show'))
        node.dataset.rendered = 'true'
      } catch (_) {
        node.textContent = node.dataset.tex
      }
    }
  }
  window.BlogSearchMath = api
})()

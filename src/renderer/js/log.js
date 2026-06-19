(function () {
  'use strict';
  window.Pumpium = window.Pumpium || {};
  const C = window.Pumpium.Constants;
  const U = window.Pumpium.Utils;

  const WARN_AT_LINES = 10000;

  function createLog(dom) {
    const logLines = [];
    let searchQuery = '';
    let currentMatchIndex = 0;
    let nextWarnThreshold = WARN_AT_LINES;
    const outputEl = dom.logOutput || dom.logOutputRemote;

    function matchesFilters(line) {
      if (!dom.filter4xx && !dom.filter5xx) return true;
      const want4 = dom.filter4xx ? dom.filter4xx.checked : false;
      const want5 = dom.filter5xx ? dom.filter5xx.checked : false;
      if (!want4 && !want5) return true;
      const has4 = C.RE_4XX.test(line);
      const has5 = C.RE_5XX.test(line);
      if (want4 && want5) return has4 || has5;
      return want4 ? has4 : has5;
    }

    function highlightLine(line, query) {
      const re = new RegExp(U.escapeRegex(query), 'gi');
      if (!re.test(line)) return U.escapeHtml(line);
      re.lastIndex = 0;
      const parts = [];
      let lastEnd = 0;
      let m;
      while ((m = re.exec(line)) !== null) {
        parts.push(U.escapeHtml(line.slice(lastEnd, m.index)));
        parts.push('<mark class="log-search-match">', U.escapeHtml(m[0]), '</mark>');
        lastEnd = m.index + m[0].length;
      }
      parts.push(U.escapeHtml(line.slice(lastEnd)));
      return parts.join('');
    }

    function buildHighlightedHtml(lines, query) {
      const parts = [];
      for (let i = 0; i < lines.length; i++) {
        if (i > 0) parts.push('\n');
        parts.push(highlightLine(lines[i], query));
      }
      return parts.join('');
    }

    function refreshSearchCount(scroll) {
      if (!outputEl) return;
      const marks = outputEl.querySelectorAll('.log-search-match');
      const total = marks.length;
      if (currentMatchIndex >= total) currentMatchIndex = 0;
      marks.forEach((el, i) => el.classList.toggle('current', i === currentMatchIndex));
      if (dom.logSearchCount) {
        dom.logSearchCount.textContent = total === 0 ? U.t('log.noMatches')
          : (total === 1 ? '1' : (currentMatchIndex + 1) + ' / ' + total);
      }
      if (dom.logSearchPrev) dom.logSearchPrev.disabled = total === 0;
      if (dom.logSearchNext) dom.logSearchNext.disabled = total === 0;
      if (scroll && total > 0) marks[currentMatchIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function renderLog() {
      if (!outputEl) return;
      const filtered = logLines.filter(matchesFilters);
      const q = searchQuery.trim();
      if (!q || !dom.logSearchBar) {
        outputEl.textContent = filtered.length ? filtered.join('\n') : '';
        if (dom.logSearchCount) dom.logSearchCount.textContent = '';
        return;
      }
      outputEl.innerHTML = buildHighlightedHtml(filtered, q);
      refreshSearchCount(true);
    }

    function appendLineIncremental(line) {
      if (!outputEl || !matchesFilters(line)) return;
      const q = searchQuery.trim();
      if (!q) {
        const cur = outputEl.textContent;
        outputEl.textContent = cur ? cur + '\n' + line : line;
        return;
      }
      const html = (outputEl.childNodes.length > 0 ? '\n' : '') + highlightLine(line, q);
      outputEl.insertAdjacentHTML('beforeend', html);
      refreshSearchCount(false);
    }

    function showWarn() {
      if (dom.logWarn) dom.logWarn.classList.remove('hidden');
    }

    function hideWarn() {
      if (dom.logWarn) dom.logWarn.classList.add('hidden');
    }

    function dismissWarn() {
      hideWarn();
      nextWarnThreshold = logLines.length + WARN_AT_LINES;
    }

    function addLogLine(text, isStderr) {
      if (!text) return;
      logLines.push(text);
      appendLineIncremental(text);
      if (dom.logWarn && logLines.length >= nextWarnThreshold) showWarn();
    }

    function goToMatch(delta) {
      if (!outputEl) return;
      const total = outputEl.querySelectorAll('.log-search-match').length;
      if (total === 0) return;
      currentMatchIndex = (currentMatchIndex + delta + total) % total;
      refreshSearchCount(true);
    }

    function openSearch() {
      if (dom.logSearchBar) {
        dom.logSearchBar.classList.remove('hidden');
        if (dom.logSearchInput) dom.logSearchInput.focus();
      }
    }

    function closeSearch() {
      if (dom.logSearchBar) dom.logSearchBar.classList.add('hidden');
      searchQuery = '';
      if (dom.logSearchInput) dom.logSearchInput.value = '';
      currentMatchIndex = 0;
      renderLog();
    }

    function clearLog() {
      logLines.length = 0;
      if (outputEl) outputEl.textContent = '';
      nextWarnThreshold = WARN_AT_LINES;
      hideWarn();
    }

    function setSearchQuery(q) {
      searchQuery = q;
      currentMatchIndex = 0;
    }

    return {
      addLogLine,
      renderLog,
      clearLog,
      dismissWarn,
      goToMatch,
      openSearch,
      closeSearch,
      setSearchQuery,
      get searchQuery() { return searchQuery; },
      get logSearchBar() { return dom.logSearchBar || null; },
      get logSearchInput() { return dom.logSearchInput || null; },
    };
  }

  window.Pumpium.Log = { create: createLog };
})();

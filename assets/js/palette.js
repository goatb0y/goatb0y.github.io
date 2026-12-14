/**
 * palette.js
 * Global Cmd/Ctrl+K (and '/') Command Palette indexing Field Logs,
 * Selected Works, Dashboard Modules, and System Actions.
 */

(function () {
    let overlay, input, resultsContainer;
    let selectedIndex = 0;
    let renderedItems = [];

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function highlightMatch(text, query) {
        const safe = escapeHtml(text);
        if (!query) return safe;
        const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return safe.replace(new RegExp(`(${escapedQuery})`, 'gi'), '<mark>$1</mark>');
    }

    function extractSnippet(content, query) {
        if (!content || !query) return '';
        const clean = content
            .replace(/!\[[^\]]*\]\([^)]*\)(?:\{[^}]*\})?/g, ' ')
            .replace(/[#*_`>]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        const idx = clean.toLowerCase().indexOf(query.toLowerCase());
        if (idx === -1) return '';
        const start = Math.max(0, idx - 35);
        const end = Math.min(clean.length, idx + query.length + 65);
        return (start > 0 ? '...' : '') + clean.slice(start, end) + (end < clean.length ? '...' : '');
    }

    function buildCommandItems(query) {
        const q = query.trim().toLowerCase();
        const items = [];

        // 1. Field Logs
        if (typeof blogData !== 'undefined') {
            blogData.forEach(post => {
                const hay = `${post.title} ${post.summary} ${post.collection} ${(post.tags || []).join(' ')} ${post.content}`.toLowerCase();
                if (!q || hay.includes(q)) {
                    const snippet = q ? extractSnippet(post.content, q) : '';
                    items.push({
                        group: 'FIELD LOGS',
                        title: post.title,
                        sub: snippet || `${post.date} // ${post.collection} (${post.readingTime || 3} MIN)`,
                        badge: 'LOG',
                        action: () => window.navigateToPost && window.navigateToPost(post.id)
                    });
                }
            });
        }

        // 2. Selected Works
        if (typeof projectsData !== 'undefined') {
            projectsData.forEach(proj => {
                const hay = `${proj.title} ${proj.description} ${proj.location} ${(proj.tags || []).join(' ')}`.toLowerCase();
                if (!q || hay.includes(q)) {
                    items.push({
                        group: 'SELECTED WORKS',
                        title: proj.title,
                        sub: `${proj.year} // ${proj.location} — ${proj.description}`,
                        badge: 'WORK',
                        action: () => {
                            if (proj.link && proj.link.startsWith('/')) {
                                window.navigateToPost && window.navigateToPost(proj.link.slice(1));
                            } else {
                                window.navigateToPost && window.navigateToPost('home');
                                setTimeout(() => window.switchHomeTab && window.switchHomeTab('project-gallery'), 60);
                            }
                        }
                    });
                }
            });
        }

        // 3. Dashboard Modules
        const modules = [
            { title: 'Dashboard: Field Logs', sub: 'Jump to latest essays and thesis logs', tab: 'recent-posts-list' },
            { title: 'Dashboard: Selected Works', sub: 'Browse hardware, systems, and makerspace projects', tab: 'project-gallery' },
            { title: 'Dashboard: Career & Skills', sub: 'Experience timeline from Linköping University & T-Works', tab: 'career-journey' },
            { title: 'Dashboard: Quantified Self Telemetry', sub: 'Live HRV, Sleep, 24h Pulse, and Energy Output graphs', tab: 'quantified-self' }
        ];
        modules.forEach(mod => {
            if (!q || mod.title.toLowerCase().includes(q) || mod.sub.toLowerCase().includes(q)) {
                items.push({
                    group: 'MODULES',
                    title: mod.title,
                    sub: mod.sub,
                    badge: 'VIEW',
                    action: () => {
                        window.navigateToPost && window.navigateToPost('home');
                        setTimeout(() => window.switchHomeTab && window.switchHomeTab(mod.tab), 60);
                    }
                });
            }
        });

        // 4. System Actions
        const actions = [
            {
                title: 'Toggle Color Theme (Stealth Dark / Archival Paper)',
                sub: 'Switch interface between dark cockpit and daylight paper mode',
                badge: 'CMD',
                action: () => window.toggleSysTheme && window.toggleSysTheme()
            },
            {
                title: 'Subspace Audio: Play / Pause Stream',
                sub: 'Toggle on-demand YouTube Music ambient stream',
                badge: 'AUDIO',
                action: () => window.toggleSubspaceAudio && window.toggleSubspaceAudio()
            },
            {
                title: 'Copy Email Address (hello@sid.com.de)',
                sub: 'Copy contact email directly to clipboard',
                badge: 'COPY',
                action: () => {
                    navigator.clipboard.writeText('hello@sid.com.de').then(() => {
                        window.showToast && window.showToast('EMAIL COPIED TO CLIPBOARD');
                    });
                }
            },
            {
                title: 'Open Curriculum Vitae',
                sub: 'View PDF CV in new tab',
                badge: 'EXT',
                action: () => window.open('https://drive.google.com/file/d/18RhpkXNTpdee1n3KLuqbKZqa_usMnH8Y/view?usp=drive_link', '_blank', 'noopener,noreferrer')
            },
            {
                title: 'Open LinkedIn Profile',
                sub: 'linkedin.com/in/siddoh',
                badge: 'EXT',
                action: () => window.open('https://linkedin.com/in/siddoh', '_blank', 'noopener,noreferrer')
            },
            {
                title: 'Open RSS Feed (/feed.xml)',
                sub: 'Subscribe to field logs via RSS 2.0',
                badge: 'RSS',
                action: () => window.open('/feed.xml', '_blank', 'noopener,noreferrer')
            }
        ];

        actions.forEach(act => {
            if (!q || act.title.toLowerCase().includes(q) || act.sub.toLowerCase().includes(q)) {
                items.push({ group: 'SYSTEM ACTIONS', ...act });
            }
        });

        return items;
    }

    function renderResults(query) {
        if (!resultsContainer) return;
        renderedItems = buildCommandItems(query);
        selectedIndex = 0;

        if (!renderedItems.length) {
            resultsContainer.innerHTML = `<div class="cmd-empty">NO MATCHING LOGS OR COMMANDS FOR "${escapeHtml(query)}"</div>`;
            return;
        }

        let html = '';
        let lastGroup = '';
        renderedItems.forEach((item, idx) => {
            if (item.group !== lastGroup) {
                html += `<div class="cmd-group-label">${item.group}</div>`;
                lastGroup = item.group;
            }
            html += `
                <button type="button" class="cmd-item ${idx === 0 ? 'selected' : ''}" data-cmd-idx="${idx}">
                    <div class="cmd-item-main">
                        <span class="cmd-item-title">${highlightMatch(item.title, query)}</span>
                        <span class="cmd-item-sub">${highlightMatch(item.sub, query)}</span>
                    </div>
                    <span class="cmd-item-badge">${item.badge}</span>
                </button>
            `;
        });

        resultsContainer.innerHTML = html;
        resultsContainer.querySelectorAll('.cmd-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-cmd-idx'));
                executeItem(idx);
            });
            btn.addEventListener('mouseenter', () => {
                selectedIndex = Number(btn.getAttribute('data-cmd-idx'));
                updateSelection();
            });
        });
    }

    function updateSelection() {
        const els = resultsContainer.querySelectorAll('.cmd-item');
        els.forEach((el, idx) => {
            const isSel = idx === selectedIndex;
            el.classList.toggle('selected', isSel);
            if (isSel) el.scrollIntoView({ block: 'nearest' });
        });
    }

    function executeItem(idx) {
        const item = renderedItems[idx];
        closePalette();
        if (item && typeof item.action === 'function') {
            item.action();
        }
    }

    function openPalette() {
        if (!overlay) return;
        overlay.classList.add('open');
        input.value = '';
        renderResults('');
        setTimeout(() => input.focus(), 10);
    }

    function closePalette() {
        if (!overlay) return;
        overlay.classList.remove('open');
    }

    window.openCommandPalette = openPalette;

    document.addEventListener('DOMContentLoaded', () => {
        overlay = document.getElementById('cmd-palette-overlay');
        input = document.getElementById('cmd-input');
        resultsContainer = document.getElementById('cmd-results');

        const trigger = document.getElementById('cmd-palette-trigger');
        const mobileTrigger = document.getElementById('mobile-search-btn');
        const escBtn = document.getElementById('cmd-esc-btn');

        if (trigger) trigger.addEventListener('click', openPalette);
        if (mobileTrigger) mobileTrigger.addEventListener('click', openPalette);
        if (escBtn) escBtn.addEventListener('click', closePalette);

        if (overlay) {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closePalette();
            });
        }

        if (input) {
            input.addEventListener('input', (e) => renderResults(e.target.value));
            input.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (renderedItems.length) {
                        selectedIndex = (selectedIndex + 1) % renderedItems.length;
                        updateSelection();
                    }
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (renderedItems.length) {
                        selectedIndex = (selectedIndex - 1 + renderedItems.length) % renderedItems.length;
                        updateSelection();
                    }
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    executeItem(selectedIndex);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    closePalette();
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                if (overlay && overlay.classList.contains('open')) {
                    closePalette();
                } else {
                    openPalette();
                }
            } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
                const tag = document.activeElement ? document.activeElement.tagName : '';
                if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
                    e.preventDefault();
                    openPalette();
                }
            }
        });
    });
})();

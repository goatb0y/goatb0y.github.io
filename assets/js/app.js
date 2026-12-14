/**
 * app.js
 * Core SPA router, theme switcher, Linköping clock, markdown editorial pipeline,
 * scroll-spy outline, reading progress, and pro pan/wheel-zoom lightbox.
 */

document.addEventListener('DOMContentLoaded', () => {
    const treeContainer = document.getElementById('collection-tree');
    const contentHeader = document.getElementById('content-header');
    const contentBreadcrumb = document.getElementById('content-breadcrumb');
    const contentTitle = document.getElementById('content-title');
    const contentDate = document.getElementById('content-date');
    const contentReadingTime = document.getElementById('content-reading-time');
    const readingProgressBar = document.getElementById('reading-progress-bar');

    const articleContentContainer = document.getElementById('article-content');
    const articleFooterNav = document.getElementById('article-footer-nav');
    const homeView = document.getElementById('home-view');
    const contentBodyLayout = document.getElementById('content-body-layout');
    const recentPostsList = document.getElementById('recent-posts-list');
    const sidebarBottom = document.querySelector('.sidebar-bottom');
    const contentScroller = document.getElementById('content-scroller');
    const searchInput = document.getElementById('post-search');
    const shareBtn = document.getElementById('share-btn');

    const sidebarPostTab = document.getElementById('sidebar-post-tab');
    const sidebarPostName = document.getElementById('sidebar-post-name');
    const sidebarPostMeta = document.getElementById('sidebar-post-meta');
    const closePostTab = document.getElementById('close-post-tab');

    const outlineContainer = document.getElementById('outline-container');
    const postOutline = document.getElementById('post-outline');
    const mobileOutlineDetails = document.getElementById('mobile-outline-details');
    const mobilePostOutline = document.getElementById('mobile-post-outline');

    const sidebarDrawer = document.getElementById('mobile-sidebar');
    const mobileToggleBtn = document.getElementById('mobile-nav-toggle');

    let activePostId = null;
    let activeHeadings = [];
    let mermaidPromise = null;
    let toastTimer = null;

    /* =====================================================================
       TOAST NOTIFICATIONS
       ===================================================================== */
    window.showToast = (message) => {
        const toast = document.getElementById('sys-toast');
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('visible'), 2400);
    };

    /* =====================================================================
       THEME MANAGER (Stealth Void Dark <-> Braun Archival Paper Light)
       ===================================================================== */
    const themeToggleBtn = document.getElementById('theme-toggle');
    const themeToggleLabel = document.getElementById('theme-toggle-label');
    const mobileThemeBtn = document.getElementById('mobile-theme-btn');

    function syncThemeUI() {
        const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
        if (themeToggleLabel) {
            themeToggleLabel.textContent = theme === 'light' ? '☀ PAPER' : '◐ STEALTH';
        }
        if (mobileThemeBtn) {
            mobileThemeBtn.textContent = theme === 'light' ? '☀' : '◐';
        }
    }

    window.toggleSysTheme = () => {
        const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
        const next = current === 'light' ? 'dark' : 'light';
        document.documentElement.dataset.theme = next;
        try {
            localStorage.setItem('sysTheme', next);
        } catch (e) { }
        syncThemeUI();
        window.showToast(next === 'light' ? 'THEME: ARCHIVAL PAPER' : 'THEME: STEALTH VOID');
        if (window.redrawActiveBiometricChart) {
            requestAnimationFrame(window.redrawActiveBiometricChart);
        }
    };

    syncThemeUI();
    if (themeToggleBtn) themeToggleBtn.addEventListener('click', window.toggleSysTheme);
    if (mobileThemeBtn) mobileThemeBtn.addEventListener('click', window.toggleSysTheme);

    /* =====================================================================
       LIVE BANGALORE TELEMETRY CLOCK (IST)
       ===================================================================== */
    const clockEl = document.getElementById('sys-clock');
    function updateClock() {
        if (!clockEl) return;
        try {
            const timePart = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            }).format(new Date());
            clockEl.textContent = `BLR // ${timePart} IST`;
        } catch (e) {
            clockEl.textContent = `BLR // ${new Date().toTimeString().slice(0, 8)} IST`;
        }
    }
    updateClock();
    setInterval(updateClock, 1000);

    /* =====================================================================
       EMAIL COPY & SHARE BUTTONS
       ===================================================================== */
    function copyEmail() {
        navigator.clipboard.writeText('hello@sid.com.de').then(() => {
            window.showToast('EMAIL COPIED: HELLO@SID.COM.DE');
        });
    }

    const copyEmailBtn = document.getElementById('copy-email-btn');
    const footerCopyEmail = document.getElementById('footer-copy-email');
    if (copyEmailBtn) copyEmailBtn.addEventListener('click', copyEmail);
    if (footerCopyEmail) footerCopyEmail.addEventListener('click', copyEmail);

    if (shareBtn) {
        shareBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(window.location.href).then(() => {
                const orig = shareBtn.textContent;
                shareBtn.textContent = '[ LINK COPIED ]';
                window.showToast('PERMALINK COPIED TO CLIPBOARD');
                setTimeout(() => { shareBtn.textContent = orig; }, 2000);
            });
        });
    }

    /* =====================================================================
       SCROLL HANDLER: COMPACT HEADER, READING PROGRESS, & OUTLINE SCROLL-SPY
       ===================================================================== */
    function updateScrollEffects() {
        if (!contentScroller) return;
        const isPost = activePostId !== null;
        const scrollTop = contentScroller.scrollTop;

        if (isPost && scrollTop > 60) {
            document.body.classList.add('scrolled-down');
        } else {
            document.body.classList.remove('scrolled-down');
        }

        if (readingProgressBar) {
            if (!isPost) {
                readingProgressBar.style.width = '0%';
            } else {
                const maxScroll = Math.max(1, contentScroller.scrollHeight - contentScroller.clientHeight);
                const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
                readingProgressBar.style.width = `${pct.toFixed(1)}%`;
            }
        }

        // Scroll-spy for post outline
        if (isPost && activeHeadings.length > 0) {
            const scrollerRect = contentScroller.getBoundingClientRect();
            let currentId = activeHeadings[0].id;
            for (const h of activeHeadings) {
                const topRel = h.getBoundingClientRect().top - scrollerRect.top;
                if (topRel <= 120) {
                    currentId = h.id;
                } else {
                    break;
                }
            }
            document.querySelectorAll('#post-outline .outline-link').forEach(link => {
                link.classList.toggle('active', link.getAttribute('data-target') === currentId);
            });
        }
    }

    if (contentScroller) {
        contentScroller.addEventListener('scroll', updateScrollEffects, { passive: true });
    }

    /* =====================================================================
       TOP BRAND & MOBILE NAV CONTROLS
       ===================================================================== */
    const homeBrandBtn = document.getElementById('home-brand-btn');
    const mobileBrandBtn = document.getElementById('mobile-brand-btn');
    if (homeBrandBtn) homeBrandBtn.addEventListener('click', () => window.navigateToPost('home'));
    if (mobileBrandBtn) mobileBrandBtn.addEventListener('click', () => window.navigateToPost('home'));

    const navHome = document.getElementById('nav-btn-home');
    const navWorks = document.getElementById('nav-btn-works');
    const navIndex = document.getElementById('nav-btn-index');
    const navAudio = document.getElementById('nav-btn-audio');

    function updateBottomNav(activeId) {
        [navHome, navWorks, navIndex, navAudio].forEach(btn => {
            if (btn) btn.classList.remove('active');
        });
        if (activeId) {
            const activeBtn = document.getElementById(activeId);
            if (activeBtn) activeBtn.classList.add('active');
        }
    }

    function closeMobileAudioSheet() {
        const musicPanel = document.getElementById('floating-audio-widget');
        if (musicPanel) musicPanel.classList.remove('is-expanded');
    }

    function closeMobileSidebar() {
        if (sidebarDrawer) sidebarDrawer.classList.remove('active');
        if (mobileToggleBtn) mobileToggleBtn.textContent = 'INDEX';
    }

    if (mobileToggleBtn) {
        mobileToggleBtn.addEventListener('click', () => {
            closeMobileAudioSheet();
            const active = sidebarDrawer.classList.toggle('active');
            mobileToggleBtn.textContent = active ? 'CLOSE' : 'INDEX';
            updateBottomNav(active ? 'nav-btn-index' : (activePostId ? 'nav-btn-index' : 'nav-btn-home'));
        });
    }

    if (navHome) {
        navHome.addEventListener('click', () => {
            closeMobileSidebar();
            closeMobileAudioSheet();
            window.navigateToPost('home');
            updateBottomNav('nav-btn-home');
            if (contentScroller) contentScroller.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    if (navWorks) {
        navWorks.addEventListener('click', () => {
            closeMobileSidebar();
            closeMobileAudioSheet();
            window.navigateToPost('home');
            window.switchHomeTab('project-gallery', true);
            updateBottomNav('nav-btn-works');
            setTimeout(() => {
                const works = document.getElementById('project-gallery');
                if (works) works.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
        });
    }

    if (navIndex) {
        navIndex.addEventListener('click', () => {
            closeMobileAudioSheet();
            const active = sidebarDrawer.classList.toggle('active');
            if (mobileToggleBtn) mobileToggleBtn.textContent = active ? 'CLOSE' : 'INDEX';
            updateBottomNav(active ? 'nav-btn-index' : (activePostId ? 'nav-btn-index' : 'nav-btn-home'));
        });
    }

    if (navAudio) {
        navAudio.addEventListener('click', () => {
            closeMobileSidebar();
            const musicPanel = document.getElementById('floating-audio-widget');
            if (musicPanel) {
                const expanded = musicPanel.classList.toggle('is-expanded');
                updateBottomNav(expanded ? 'nav-btn-audio' : (activePostId ? 'nav-btn-index' : 'nav-btn-home'));
            }
        });
    }

    /* =====================================================================
       SIDEBAR EXPANDERS & TREE STATE
       ===================================================================== */
    const aboutToggle = document.getElementById('about-toggle');
    const aboutContent = document.getElementById('about-content');
    const aboutIndicator = document.getElementById('about-indicator');

    if (aboutToggle && aboutContent) {
        aboutToggle.addEventListener('click', () => {
            const isOpen = aboutContent.style.display === 'block';
            aboutContent.style.display = isOpen ? 'none' : 'block';
            aboutToggle.setAttribute('aria-expanded', String(!isOpen));
            if (aboutIndicator) aboutIndicator.textContent = isOpen ? '+' : '−';
        });
    }

    if (closePostTab) {
        closePostTab.addEventListener('click', (e) => {
            e.stopPropagation();
            window.navigateToPost('home');
        });
    }

    const icons = {
        chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="chevron-icon"><polyline points="9 18 15 12 9 6"></polyline></svg>`,
        folder: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="sys-icon folder"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`
    };

    function getFolderState() {
        try {
            return JSON.parse(localStorage.getItem('sysFolderState')) || {};
        } catch (e) {
            return {};
        }
    }

    function saveFolderState(state) {
        try {
            localStorage.setItem('sysFolderState', JSON.stringify(state));
        } catch (e) { }
    }

    let folderState = getFolderState();

    function toggleFolder(folderId, forceState) {
        const newState = forceState !== undefined ? forceState : !folderState[folderId];
        folderState[folderId] = newState;
        saveFolderState(folderState);

        const children = document.getElementById(`children-${folderId}`);
        const chevron = document.getElementById(`chevron-${folderId}`);
        if (children) {
            children.classList.toggle('expanded', newState);
            if (chevron && chevron.firstElementChild) {
                chevron.firstElementChild.classList.toggle('expanded', newState);
            }
        }
    }

    const expandAllBtn = document.getElementById('btn-expand-all');
    const collapseAllBtn = document.getElementById('btn-collapse-all');
    if (expandAllBtn) {
        expandAllBtn.addEventListener('click', () => {
            document.querySelectorAll('.tree-children').forEach(el => {
                toggleFolder(el.id.replace('children-', ''), true);
            });
        });
    }
    if (collapseAllBtn) {
        collapseAllBtn.addEventListener('click', () => {
            document.querySelectorAll('.tree-children').forEach(el => {
                toggleFolder(el.id.replace('children-', ''), false);
            });
        });
    }

    function buildTreeData() {
        const tree = {};
        if (typeof blogData === 'undefined') return tree;
        blogData.forEach(post => {
            if (!tree[post.collection]) tree[post.collection] = {};
            if (!tree[post.collection][post.subCollection]) tree[post.collection][post.subCollection] = [];
            tree[post.collection][post.subCollection].push(post);
        });
        return tree;
    }

    function renderSidebarTree(filterText = '') {
        if (!treeContainer) return;
        const treeData = buildTreeData();
        let html = '';
        const lowerFilter = filterText.toLowerCase();

        for (const [collection, subCollections] of Object.entries(treeData)) {
            const colId = 'col-' + collection.replace(/\s+/g, '-').toLowerCase();
            if (folderState[colId] === undefined) folderState[colId] = true;

            const totalInCol = Object.values(subCollections).reduce((sum, arr) => sum + arr.length, 0);
            let innerHtml = '';
            let hasCollectionMatch = false;

            for (const [subCol, posts] of Object.entries(subCollections)) {
                const isGeneral = subCol.toLowerCase() === 'general';
                if (isGeneral) {
                    posts.forEach(post => {
                        const matches = post.title.toLowerCase().includes(lowerFilter) ||
                            post.summary.toLowerCase().includes(lowerFilter);
                        if (matches) {
                            innerHtml += `
                                <li>
                                    <div class="folder-item file-item post-link ${activePostId === post.id ? 'active' : ''}" data-id="${post.id}" role="button" tabindex="0">
                                        <span class="folder-name"><span class="folder-name-inner">${post.title}</span></span>
                                        <span class="file-meta-badge">${post.readingTime || 3}M</span>
                                    </div>
                                </li>
                            `;
                            hasCollectionMatch = true;
                        }
                    });
                } else {
                    const subId = colId + '-' + subCol.replace(/\s+/g, '-').toLowerCase();
                    if (folderState[subId] === undefined) folderState[subId] = false;
                    let subPostsHtml = '';
                    let hasSubMatch = false;

                    posts.forEach(post => {
                        const matches = post.title.toLowerCase().includes(lowerFilter) ||
                            post.summary.toLowerCase().includes(lowerFilter);
                        if (matches) {
                            subPostsHtml += `
                                <li>
                                    <div class="folder-item file-item post-link ${activePostId === post.id ? 'active' : ''}" data-id="${post.id}" role="button" tabindex="0">
                                        <span class="folder-name"><span class="folder-name-inner">${post.title}</span></span>
                                        <span class="file-meta-badge">${post.readingTime || 3}M</span>
                                    </div>
                                </li>
                            `;
                            hasSubMatch = true;
                            hasCollectionMatch = true;
                        }
                    });

                    if (hasSubMatch || !filterText) {
                        const expanded = folderState[subId] || Boolean(filterText);
                        innerHtml += `
                            <li class="tree-group sub-group">
                                <div class="folder-item sub-folder" data-folder="${subId}" role="button" tabindex="0">
                                    <span id="chevron-${subId}">${icons.chevron}</span>
                                    <span class="folder-icon-wrapper">${icons.folder}</span>
                                    <span class="folder-name"><span class="folder-name-inner">${subCol}</span></span>
                                    <span class="folder-count">${posts.length}</span>
                                </div>
                                <ul class="tree-children ${expanded ? 'expanded' : ''}" id="children-${subId}">
                                    ${subPostsHtml}
                                </ul>
                            </li>
                        `;
                    }
                }
            }

            if (hasCollectionMatch || !filterText) {
                const expanded = folderState[colId] || Boolean(filterText);
                html += `
                    <li class="tree-group">
                        <div class="folder-item collection-folder" data-folder="${colId}" role="button" tabindex="0">
                            <span id="chevron-${colId}">${icons.chevron}</span>
                            <span class="folder-icon-wrapper">${icons.folder}</span>
                            <span class="folder-name"><span class="folder-name-inner">${collection}</span></span>
                            <span class="folder-count">${totalInCol}</span>
                        </div>
                        <ul class="tree-children ${expanded ? 'expanded' : ''}" id="children-${colId}">
                            ${innerHtml}
                        </ul>
                    </li>
                `;
            }
        }

        if (!html) {
            html = '<li class="tree-group"><div class="folder-item" style="color:var(--sys-accent)">NO RECORDS FOUND</div></li>';
        }

        treeContainer.innerHTML = html;
        saveFolderState(folderState);

        document.querySelectorAll('.tree-children.expanded').forEach(el => {
            const folderId = el.id.replace('children-', '');
            const chevron = document.getElementById(`chevron-${folderId}`);
            if (chevron && chevron.firstElementChild) {
                chevron.firstElementChild.classList.add('expanded');
            }
        });

        attachClickHandlers();
    }

    if (searchInput) {
        searchInput.addEventListener('input', (e) => renderSidebarTree(e.target.value));
    }

    function attachClickHandlers() {
        document.querySelectorAll('.collection-folder, .sub-folder').forEach(folder => {
            const handler = (e) => {
                e.preventDefault();
                toggleFolder(folder.getAttribute('data-folder'));
            };
            folder.addEventListener('click', handler);
            folder.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') handler(e);
            });
        });

        document.querySelectorAll('.post-link').forEach(file => {
            const handler = (e) => {
                e.preventDefault();
                window.navigateToPost(file.getAttribute('data-id'));
            };
            file.addEventListener('click', handler);
            file.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') handler(e);
            });
        });
    }

    /* =====================================================================
       OUTLINE GENERATOR (Desktop Sticky + Mobile Collapsible)
       ===================================================================== */
    function generateOutline(container) {
        activeHeadings = [];
        if (postOutline) postOutline.innerHTML = '';
        if (mobilePostOutline) mobilePostOutline.innerHTML = '';

        const headers = Array.from(container.querySelectorAll('h1, h2, h3, h4'));
        if (headers.length === 0) {
            if (outlineContainer) outlineContainer.style.display = 'none';
            if (mobileOutlineDetails) mobileOutlineDetails.style.display = 'none';
            return;
        }

        if (outlineContainer) outlineContainer.style.display = 'block';
        if (mobileOutlineDetails) mobileOutlineDetails.style.display = '';

        headers.forEach((header, index) => {
            if (!header.id) {
                let textId = header.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                if (!textId) textId = `heading-${index}`;
                if (/^[0-9]/.test(textId)) textId = `header-${textId}`;
                let uniqueId = textId;
                let counter = 1;
                while (document.getElementById(uniqueId)) {
                    uniqueId = `${textId}-${counter++}`;
                }
                header.id = uniqueId;
            }
            activeHeadings.push(header);

            const level = parseInt(header.tagName.substring(1), 10);
            const indent = Math.max(0, level - 2) * 12;

            const buildLink = (isMobile) => {
                const li = document.createElement('li');
                li.style.marginBottom = '2px';
                const link = document.createElement('div');
                link.className = `folder-item file-item outline-link ${index === 0 ? 'active' : ''}`;
                link.setAttribute('data-target', header.id);
                link.setAttribute('role', 'button');
                link.setAttribute('tabindex', '0');
                link.style.paddingLeft = `${indent + 10}px`;

                const nameWrapper = document.createElement('span');
                nameWrapper.className = 'folder-name';
                const nameInner = document.createElement('span');
                nameInner.className = 'folder-name-inner';
                nameInner.textContent = header.textContent;
                if (level > 3) nameInner.style.opacity = '0.78';

                nameWrapper.appendChild(nameInner);
                link.appendChild(nameWrapper);

                const jump = (e) => {
                    e.preventDefault();
                    header.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    if (isMobile && mobileOutlineDetails) {
                        mobileOutlineDetails.open = false;
                    }
                };
                link.addEventListener('click', jump);
                link.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') jump(e);
                });

                li.appendChild(link);
                return li;
            };

            if (postOutline) postOutline.appendChild(buildLink(false));
            if (mobilePostOutline) mobilePostOutline.appendChild(buildLink(true));
        });
    }

    /* =====================================================================
       BENTO TABS & HASH SYNC
       ===================================================================== */
    const HASH_TO_TAB = {
        '#logs': 'recent-posts-list',
        '#projects': 'project-gallery',
        '#career': 'career-journey',
        '#telemetry': 'quantified-self'
    };

    window.switchHomeTab = (targetId, updateHash = true) => {
        const tabs = document.querySelectorAll('.bento-tab');
        const targetTab = document.querySelector(`.bento-tab[data-tab="${targetId}"]`);
        if (!targetTab) return;

        tabs.forEach(t => {
            const isActive = t === targetTab;
            t.classList.toggle('active', isActive);
            t.setAttribute('aria-selected', String(isActive));
        });

        const panels = document.querySelectorAll('.bento-logs .posts-list, .bento-logs .project-gallery-container, .bento-logs .timeline-container');
        panels.forEach(panel => {
            panel.style.display = panel.id === targetId ? 'flex' : 'none';
        });

        if (updateHash && activePostId === null) {
            const hashName = targetTab.getAttribute('data-hash');
            if (hashName) {
                window.history.replaceState({ postId: '' }, '', `/#${hashName}`);
            }
        }

        if (targetId === 'quantified-self' && window.redrawActiveBiometricChart) {
            requestAnimationFrame(window.redrawActiveBiometricChart);
        }
    };

    document.querySelectorAll('.bento-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            window.switchHomeTab(tab.getAttribute('data-tab'), true);
        });
    });

    /* =====================================================================
       RENDER HOME PANE
       ===================================================================== */
    function renderHome(updateState = true) {
        activePostId = null;
        activeHeadings = [];
        document.title = 'Siddharth Arya | Design Researcher & Maker';
        document.body.classList.remove('scrolled-down');
        if (readingProgressBar) readingProgressBar.style.width = '0%';

        if (updateState) {
            const currentHash = HASH_TO_TAB[window.location.hash] ? window.location.hash : '';
            window.history.pushState({ postId: '' }, '', '/' + currentHash);
        }

        if (contentBodyLayout) contentBodyLayout.style.display = 'none';
        if (contentHeader) {
            contentHeader.style.display = 'none';
            contentHeader.style.visibility = 'hidden';
            contentHeader.style.opacity = '0';
        }
        if (contentScroller) {
            contentScroller.classList.add('is-home');
            contentScroller.scrollTop = 0;
        }
        if (sidebarBottom) sidebarBottom.style.display = 'none';
        if (sidebarPostTab) sidebarPostTab.style.display = 'none';

        if (homeView) {
            homeView.style.display = 'block';
            requestAnimationFrame(() => homeView.classList.remove('fade-out'));
        }

        // Populate Field Logs list
        if (recentPostsList && typeof blogData !== 'undefined') {
            const logsCount = document.getElementById('logs-count');
            if (logsCount) logsCount.textContent = String(blogData.length);

            if (recentPostsList.children.length === 0) {
                recentPostsList.innerHTML = blogData.map(post => `
                    <a href="/${post.id}" class="recent-post-item" data-id="${post.id}">
                        <div class="rp-body">
                            <div class="rp-meta">
                                <span>${post.date}</span>
                                <span>//</span>
                                <span>${post.collection}</span>
                                <span class="rp-reading-time">${post.readingTime || 3} MIN READ</span>
                            </div>
                            <div class="rp-title">${post.title}</div>
                            ${post.summary ? `<div class="rp-summary">${post.summary}</div>` : ''}
                            ${(post.tags && post.tags.length) ? `
                                <div class="rp-tags">
                                    ${post.tags.map(t => `<span class="rp-tag">${t}</span>`).join('')}
                                </div>
                            ` : ''}
                        </div>
                        <div class="rp-aside">
                            ${post.heroImage ? `<div class="rp-thumb"><img src="${post.heroImage}" alt="${post.title}" loading="lazy"></div>` : ''}
                            <span class="rp-arrow" aria-hidden="true">→</span>
                        </div>
                    </a>
                `).join('');

                recentPostsList.querySelectorAll('.recent-post-item').forEach(link => {
                    link.addEventListener('click', (e) => {
                        e.preventDefault();
                        window.navigateToPost(link.getAttribute('data-id'));
                    });
                });
            }
        }

        // Activate tab from URL hash if present, else default to Selected Works
        const hashTab = HASH_TO_TAB[window.location.hash];
        if (hashTab) {
            window.switchHomeTab(hashTab, false);
        } else {
            window.switchHomeTab('project-gallery', false);
        }

        if (window.innerWidth <= 900 && sidebarDrawer) {
            sidebarDrawer.classList.remove('active');
            if (mobileToggleBtn) mobileToggleBtn.textContent = 'INDEX';
            updateBottomNav(hashTab === 'project-gallery' ? 'nav-btn-works' : 'nav-btn-home');
        }

        document.querySelectorAll('.post-link').forEach(l => l.classList.remove('active'));
        const homeLink = document.querySelector('.post-link[data-id="home"]');
        if (homeLink) homeLink.classList.add('active');
    }

    /* =====================================================================
       MARKDOWN PRE/POST-PROCESSING & LAZY MERMAID
       ===================================================================== */
    function preprocessMarkdown(text) {
        const imageRegex = /!\[([^\]]*)\]\(([^)]*)\)\{([^}]*)\}/g;
        return text.replace(imageRegex, (match, alt, src, attrsStr) => {
            const attrs = {};
            attrsStr.trim().split(/\s+/).filter(Boolean).forEach(part => {
                const [key, value] = part.split('=');
                attrs[key.toLowerCase()] = value ? value.toLowerCase() : true;
            });

            const classes = [];
            if (attrs.size) classes.push(`img-size-${attrs.size}`);
            if (attrs.layout) classes.push(`img-layout-${attrs.layout}`);
            if (attrs.zoomable === true || attrs.zoomable === 'true') classes.push('is-zoomable');

            return `<img src="${src}" alt="${alt}" class="${classes.join(' ')}">`;
        });
    }

    function enhanceRenderedArticle(container) {
        // 1. Convert image-only paragraphs into clean <figure> or multi-image diptych grids
        container.querySelectorAll('p').forEach(p => {
            const imgs = Array.from(p.querySelectorAll(':scope > img'));
            if (imgs.length === 0) return;

            const hasText = Array.from(p.childNodes).some(
                n => n.nodeType === Node.TEXT_NODE && n.textContent.trim() !== ''
            );
            const hasOtherElements = Array.from(p.children).some(
                el => el.tagName !== 'IMG' && el.tagName !== 'BR'
            );
            if (hasText || hasOtherElements) return;

            const buildFigure = (img) => {
                const fig = document.createElement('figure');
                fig.className = 'article-figure';
                ['img-layout-left', 'img-layout-right', 'img-layout-center', 'img-size-small', 'img-size-medium', 'img-size-large', 'img-size-full']
                    .forEach(cls => {
                        if (img.classList.contains(cls)) {
                            fig.classList.add(cls);
                            img.classList.remove(cls);
                        }
                    });

                const frame = document.createElement('div');
                frame.className = 'article-figure-frame';
                const clonedImg = img.cloneNode(true);
                frame.appendChild(clonedImg);

                if (img.classList.contains('is-zoomable')) {
                    const hint = document.createElement('div');
                    hint.className = 'zoom-hint';
                    hint.textContent = '[ + INSPECT HIGH-RES ]';
                    frame.appendChild(hint);
                }

                fig.appendChild(frame);
                if (img.alt && img.alt.trim()) {
                    const cap = document.createElement('figcaption');
                    cap.className = 'article-figcaption';
                    cap.textContent = img.alt.trim();
                    fig.appendChild(cap);
                }
                return fig;
            };

            if (imgs.length > 1) {
                const grid = document.createElement('div');
                grid.className = 'article-image-grid';
                imgs.forEach(img => grid.appendChild(buildFigure(img)));
                p.replaceWith(grid);
            } else {
                p.replaceWith(buildFigure(imgs[0]));
            }
        });

        // 2. External links open safely in new tab
        container.querySelectorAll('a[href]').forEach(a => {
            const href = a.getAttribute('href') || '';
            if (href.startsWith('http://') || href.startsWith('https://')) {
                a.setAttribute('target', '_blank');
                a.setAttribute('rel', 'noopener noreferrer');
            }
        });

        // 3. Wrap tables for mobile horizontal scroll
        container.querySelectorAll('table').forEach(table => {
            if (table.parentElement && table.parentElement.classList.contains('table-scroll-wrapper')) return;
            const wrapper = document.createElement('div');
            wrapper.className = 'table-scroll-wrapper';
            table.parentNode.insertBefore(wrapper, table);
            wrapper.appendChild(table);
        });

        // 4. Lazy-load Mermaid ONLY if diagrams exist, else add copy buttons to <pre>
        const mermaidBlocks = container.querySelectorAll('code.language-mermaid');
        mermaidBlocks.forEach(block => {
            const pre = block.parentElement;
            const div = document.createElement('div');
            div.className = 'mermaid';
            div.textContent = block.textContent;
            pre.replaceWith(div);
        });

        container.querySelectorAll('pre').forEach(pre => {
            if (pre.parentElement && pre.parentElement.classList.contains('code-block-wrapper')) return;
            const wrapper = document.createElement('div');
            wrapper.className = 'code-block-wrapper';
            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'copy-code-btn';
            copyBtn.textContent = 'COPY';
            copyBtn.addEventListener('click', () => {
                const codeText = pre.textContent || '';
                navigator.clipboard.writeText(codeText).then(() => {
                    copyBtn.textContent = 'COPIED';
                    setTimeout(() => { copyBtn.textContent = 'COPY'; }, 1800);
                });
            });
            pre.parentNode.insertBefore(wrapper, pre);
            wrapper.appendChild(pre);
            wrapper.appendChild(copyBtn);
        });

        if (mermaidBlocks.length > 0) {
            loadAndRunMermaid();
        }
    }

    function loadAndRunMermaid() {
        const theme = document.documentElement.dataset.theme === 'light' ? 'neutral' : 'dark';
        if (typeof mermaid !== 'undefined') {
            mermaid.initialize({ startOnLoad: false, theme });
            mermaid.run({ querySelector: '.mermaid' }).catch(err => console.error(err));
            return;
        }
        if (!mermaidPromise) {
            mermaidPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
                script.onload = resolve;
                script.onerror = reject;
                document.head.appendChild(script);
            });
        }
        mermaidPromise.then(() => {
            mermaid.initialize({ startOnLoad: false, theme });
            mermaid.run({ querySelector: '.mermaid' }).catch(err => console.error(err));
        }).catch(err => console.error('Failed to lazy-load Mermaid:', err));
    }

    function renderArticleFooterNav(currentPost) {
        if (!articleFooterNav || typeof blogData === 'undefined') return;
        const idx = blogData.findIndex(p => p.id === currentPost.id);
        const newerPost = idx > 0 ? blogData[idx - 1] : null;
        const olderPost = idx >= 0 && idx < blogData.length - 1 ? blogData[idx + 1] : null;

        articleFooterNav.innerHTML = `
            <div class="article-colophon">
                <div class="colophon-text">
                    <span class="colophon-kicker">RESEARCH &amp; PROTOTYPING COLLABORATION</span>
                    <span class="colophon-copy">Currently based in Bangalore and selectively exploring service design, design research, and prototyping opportunities in Sweden.</span>
                </div>
                <div class="colophon-actions">
                    <a href="mailto:hello@sid.com.de?subject=${encodeURIComponent('Re: ' + currentPost.title)}" class="ds-button" style="--widget-color: var(--sys-accent);">HELLO@SID.COM.DE ↗</a>
                    <button type="button" class="ds-button ds-copy-btn" id="colophon-copy-email" style="--widget-color: var(--sys-accent);">COPY EMAIL</button>
                </div>
            </div>
            <div class="footer-nav-grid">
                ${olderPost ? `
                    <button type="button" class="footer-nav-card prev" data-nav-id="${olderPost.id}">
                        <span class="footer-nav-dir">← PREVIOUS LOG</span>
                        <span class="footer-nav-title">${olderPost.title}</span>
                    </button>
                ` : '<div></div>'}
                ${newerPost ? `
                    <button type="button" class="footer-nav-card next" data-nav-id="${newerPost.id}">
                        <span class="footer-nav-dir">NEXT LOG →</span>
                        <span class="footer-nav-title">${newerPost.title}</span>
                    </button>
                ` : '<div></div>'}
            </div>
            <button type="button" class="footer-back-home" id="footer-back-home">← RETURN TO SYSTEM OVERVIEW</button>
        `;

        const colophonCopy = document.getElementById('colophon-copy-email');
        if (colophonCopy) colophonCopy.addEventListener('click', copyEmail);

        articleFooterNav.querySelectorAll('[data-nav-id]').forEach(btn => {
            btn.addEventListener('click', () => window.navigateToPost(btn.getAttribute('data-nav-id')));
        });
        const backBtn = document.getElementById('footer-back-home');
        if (backBtn) backBtn.addEventListener('click', () => window.navigateToPost('home'));
    }

    /* =====================================================================
       RENDER POST IN MAIN PANE
       ===================================================================== */
    function renderPost(postId, updateState = true) {
        if (typeof blogData === 'undefined') return;
        const post = blogData.find(p => p.id === postId);
        if (!post) return;

        activePostId = postId;
        document.title = `${post.title} — Siddharth Arya`;
        document.body.classList.remove('scrolled-down');

        if (updateState) {
            window.history.pushState({ postId }, '', `/${postId}`);
        }

        const colId = 'col-' + post.collection.replace(/\s+/g, '-').toLowerCase();
        const subId = colId + '-' + post.subCollection.replace(/\s+/g, '-').toLowerCase();
        if (!folderState[colId]) toggleFolder(colId, true);
        if (!folderState[subId]) toggleFolder(subId, true);

        if (contentScroller) contentScroller.classList.remove('is-home');
        if (homeView) homeView.style.display = 'none';
        if (contentBodyLayout) contentBodyLayout.style.display = 'flex';
        if (sidebarBottom) {
            sidebarBottom.style.display = 'block';
            if (window.innerWidth > 900 && aboutContent && aboutToggle) {
                aboutContent.style.display = 'block';
                aboutToggle.setAttribute('aria-expanded', 'true');
                if (aboutIndicator) aboutIndicator.textContent = '−';
            }
        }

        if (sidebarPostTab) {
            sidebarPostTab.style.display = 'block';
            if (sidebarPostName) sidebarPostName.textContent = post.title.toUpperCase();
            if (sidebarPostMeta) sidebarPostMeta.textContent = `${post.date} // ${post.readingTime || 3} MIN READ`;
        }

        if (window.innerWidth <= 900 && sidebarDrawer) {
            sidebarDrawer.classList.remove('active');
            if (mobileToggleBtn) mobileToggleBtn.textContent = 'INDEX';
        }

        if (contentBreadcrumb) contentBreadcrumb.textContent = `${post.collection} / ${post.subCollection}`;
        if (contentTitle) contentTitle.textContent = post.title.toUpperCase();
        if (contentDate) contentDate.textContent = post.date;
        if (contentReadingTime) contentReadingTime.textContent = `${post.readingTime || 3} MIN READ`;

        if (contentHeader) {
            contentHeader.style.display = 'block';
            contentHeader.style.visibility = 'visible';
            contentHeader.style.opacity = '1';
        }

        articleContentContainer.classList.add('fade-out');
        setTimeout(() => {
            try {
                if (typeof marked !== 'undefined') {
                    const processed = preprocessMarkdown(post.content);
                    articleContentContainer.innerHTML = marked.parse(processed);
                } else {
                    articleContentContainer.textContent = post.content;
                }

                enhanceRenderedArticle(articleContentContainer);
                generateOutline(articleContentContainer);
                renderArticleFooterNav(post);

                if (contentScroller) contentScroller.scrollTop = 0;
                updateScrollEffects();
            } catch (err) {
                console.error('CRITICAL ERROR DURING RENDER:', err);
            } finally {
                articleContentContainer.classList.remove('fade-out');
            }
        }, 120);

        document.querySelectorAll('.post-link').forEach(l => l.classList.remove('active'));
        const activeLink = document.querySelector(`.post-link[data-id="${postId}"]`);
        if (activeLink) activeLink.classList.add('active');
    }

    window.navigateToPost = (postId) => {
        if (!postId || postId === 'home') {
            renderHome(true);
            return;
        }
        renderPost(postId, true);
    };

    /* =====================================================================
       PRO 2D PAN-ZOOM LIGHTBOX (Pinch, Wheel, Drag, Double-Click, Stepping)
       ===================================================================== */
    const lightbox = document.getElementById('sys-lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxCaption = document.getElementById('lightbox-caption');
    const lightboxCounter = document.getElementById('lightbox-counter');
    const lightboxClose = document.getElementById('lightbox-close');
    const lightboxContent = document.getElementById('lightbox-content');
    const lightboxZoomLevel = document.getElementById('lightbox-zoom-level');
    const zoomInBtn = document.getElementById('zoom-in');
    const zoomOutBtn = document.getElementById('zoom-out');
    const zoomFitBtn = document.getElementById('zoom-fit');
    const zoomActualBtn = document.getElementById('zoom-actual');
    const prevImgBtn = document.getElementById('lightbox-prev');
    const nextImgBtn = document.getElementById('lightbox-next');

    let currentZoom = 1;
    let fitZoom = 1;
    let panX = 0;
    let panY = 0;
    let galleryImages = [];
    let currentImageIndex = 0;
    const activePointers = new Map();
    let pointerMoved = false;
    let lastPinchDist = 0;

    function getMinZoom() {
        return Math.min(0.1, fitZoom * 0.5);
    }

    function applyTransform(smooth = false) {
        if (!lightboxImg) return;
        lightboxImg.classList.toggle('smooth-zoom', smooth);
        lightboxImg.style.transform = `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(${currentZoom})`;
        if (lightboxZoomLevel) {
            lightboxZoomLevel.textContent = `${Math.round(currentZoom * 100)}%`;
        }
    }

    function fitToViewport(smooth = false) {
        if (!lightboxImg || !lightboxContent || !lightboxImg.naturalWidth) {
            currentZoom = 1;
            panX = 0;
            panY = 0;
            applyTransform(smooth);
            return;
        }
        const vw = lightboxContent.clientWidth || window.innerWidth;
        const vh = lightboxContent.clientHeight || window.innerHeight;
        const nw = lightboxImg.naturalWidth;
        const nh = lightboxImg.naturalHeight;
        const padX = vw < 600 ? 24 : 56;
        const padY = vw < 600 ? 130 : 140;

        fitZoom = Math.min(1, Math.max(0.08, Math.min((vw - padX) / nw, (vh - padY) / nh)));
        currentZoom = fitZoom;
        panX = (vw - nw * currentZoom) / 2;
        panY = (vh - nh * currentZoom) / 2;
        applyTransform(smooth);
    }

    function zoomAroundPoint(newZoom, originX, originY, smooth = false) {
        const clamped = Math.min(6, Math.max(getMinZoom(), newZoom));
        if (clamped === currentZoom) return;
        const ratio = clamped / currentZoom;
        panX = originX - (originX - panX) * ratio;
        panY = originY - (originY - panY) * ratio;
        currentZoom = clamped;
        applyTransform(smooth);
    }

    function refreshArticleGallery() {
        if (!articleContentContainer) {
            galleryImages = [];
            return;
        }
        galleryImages = Array.from(articleContentContainer.querySelectorAll('img'))
            .filter(img => img && img.src)
            .map(img => ({ src: img.src, alt: img.alt || '' }));
    }

    function showLightboxImageAt(index) {
        if (!galleryImages.length) return;
        currentImageIndex = (index + galleryImages.length) % galleryImages.length;
        const item = galleryImages[currentImageIndex];

        if (lightboxCounter) {
            lightboxCounter.textContent = `${currentImageIndex + 1} / ${galleryImages.length}`;
        }
        if (lightboxCaption) {
            lightboxCaption.textContent = item.alt && item.alt.trim() ? item.alt.trim() : 'IMAGE INSPECTOR';
        }
        const multi = galleryImages.length > 1;
        if (prevImgBtn) prevImgBtn.hidden = !multi;
        if (nextImgBtn) nextImgBtn.hidden = !multi;

        lightboxImg.onload = () => fitToViewport(false);
        lightboxImg.src = item.src;
        if (lightboxImg.complete && lightboxImg.naturalWidth) {
            fitToViewport(false);
        }
    }

    function openLightbox(src, alt) {
        if (!lightbox || !lightboxImg) return;
        refreshArticleGallery();
        let idx = galleryImages.findIndex(item => item.src === src);
        if (idx === -1) {
            galleryImages = [{ src, alt: alt || '' }];
            idx = 0;
        }
        lightbox.classList.add('active');
        showLightboxImageAt(idx);
    }

    function closeLightbox() {
        if (!lightbox) return;
        lightbox.classList.remove('active');
        activePointers.clear();
        if (lightboxContent) lightboxContent.classList.remove('is-dragging');
    }

    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    if (prevImgBtn) prevImgBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showLightboxImageAt(currentImageIndex - 1);
    });
    if (nextImgBtn) nextImgBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showLightboxImageAt(currentImageIndex + 1);
    });

    if (zoomInBtn) zoomInBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const vw = lightboxContent ? lightboxContent.clientWidth / 2 : window.innerWidth / 2;
        const vh = lightboxContent ? lightboxContent.clientHeight / 2 : window.innerHeight / 2;
        zoomAroundPoint(currentZoom * 1.25, vw, vh, true);
    });
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const vw = lightboxContent ? lightboxContent.clientWidth / 2 : window.innerWidth / 2;
        const vh = lightboxContent ? lightboxContent.clientHeight / 2 : window.innerHeight / 2;
        zoomAroundPoint(currentZoom * 0.8, vw, vh, true);
    });
    if (zoomFitBtn) zoomFitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fitToViewport(true);
    });
    if (zoomActualBtn) zoomActualBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const vw = lightboxContent ? lightboxContent.clientWidth / 2 : window.innerWidth / 2;
        const vh = lightboxContent ? lightboxContent.clientHeight / 2 : window.innerHeight / 2;
        zoomAroundPoint(1, vw, vh, true);
    });

    if (lightboxContent) {
        lightboxContent.addEventListener('wheel', (e) => {
            if (!lightbox.classList.contains('active')) return;
            e.preventDefault();
            const rect = lightboxContent.getBoundingClientRect();
            const ox = e.clientX - rect.left;
            const oy = e.clientY - rect.top;
            const factor = e.deltaY < 0 ? 1.14 : 0.88;
            zoomAroundPoint(currentZoom * factor, ox, oy, false);
        }, { passive: false });

        lightboxContent.addEventListener('dblclick', (e) => {
            if (!lightbox.classList.contains('active')) return;
            const rect = lightboxContent.getBoundingClientRect();
            const ox = e.clientX - rect.left;
            const oy = e.clientY - rect.top;
            if (Math.abs(currentZoom - fitZoom) < 0.05) {
                zoomAroundPoint(Math.max(1.2, fitZoom * 2.4), ox, oy, true);
            } else {
                fitToViewport(true);
            }
        });

        lightboxContent.addEventListener('pointerdown', (e) => {
            if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
            if (lightboxContent.setPointerCapture) lightboxContent.setPointerCapture(e.pointerId);
            activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            pointerMoved = false;
            lightboxContent.classList.add('is-dragging');
            if (activePointers.size === 2) {
                const pts = Array.from(activePointers.values());
                lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            }
        });

        lightboxContent.addEventListener('pointermove', (e) => {
            if (!activePointers.has(e.pointerId)) return;
            const prev = activePointers.get(e.pointerId);
            const dx = e.clientX - prev.x;
            const dy = e.clientY - prev.y;
            if (Math.abs(dx) > 2 || Math.abs(dy) > 2) pointerMoved = true;
            activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

            if (activePointers.size === 1) {
                panX += dx;
                panY += dy;
                applyTransform(false);
            } else if (activePointers.size === 2) {
                const pts = Array.from(activePointers.values());
                const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                const rect = lightboxContent.getBoundingClientRect();
                const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
                const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
                if (lastPinchDist > 0 && dist > 0) {
                    zoomAroundPoint(currentZoom * (dist / lastPinchDist), midX, midY, false);
                }
                lastPinchDist = dist;
            }
        });

        const handlePointerEnd = (e) => {
            const wasSingleTapOnBackdrop = !pointerMoved && activePointers.size === 1 && e.target === lightboxContent;
            activePointers.delete(e.pointerId);
            if (activePointers.size < 2) lastPinchDist = 0;
            if (activePointers.size === 0) lightboxContent.classList.remove('is-dragging');
            if (wasSingleTapOnBackdrop) closeLightbox();
        };

        lightboxContent.addEventListener('pointerup', handlePointerEnd);
        lightboxContent.addEventListener('pointercancel', handlePointerEnd);
    }

    document.addEventListener('keydown', (e) => {
        if (!lightbox || !lightbox.classList.contains('active')) return;
        const vw = lightboxContent ? lightboxContent.clientWidth / 2 : window.innerWidth / 2;
        const vh = lightboxContent ? lightboxContent.clientHeight / 2 : window.innerHeight / 2;
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === '+' || e.key === '=') zoomAroundPoint(currentZoom * 1.25, vw, vh, true);
        else if (e.key === '-') zoomAroundPoint(currentZoom * 0.8, vw, vh, true);
        else if (e.key === '0') fitToViewport(true);
        else if (e.key === 'ArrowLeft' && galleryImages.length > 1) showLightboxImageAt(currentImageIndex - 1);
        else if (e.key === 'ArrowRight' && galleryImages.length > 1) showLightboxImageAt(currentImageIndex + 1);
    });

    if (articleContentContainer) {
        articleContentContainer.addEventListener('click', (e) => {
            const frame = e.target.closest('.article-figure-frame');
            const img = frame ? frame.querySelector('img') : e.target.closest('img');
            if (img && img.src) {
                openLightbox(img.src, img.alt);
            }
        });
    }

    /* =====================================================================
       BOOT & INITIAL ROUTING
       ===================================================================== */
    if (typeof blogData !== 'undefined') {
        renderSidebarTree();

        const preRenderedId = typeof window.__INITIAL_POST_ID__ === 'string' ? window.__INITIAL_POST_ID__ : '';
        const pathId = window.location.pathname.substring(1).replace(/\/$/, '');
        const initialPath = preRenderedId || pathId;

        if (!initialPath || initialPath === 'home') {
            renderHome(false);
        } else if (blogData.some(p => p.id === initialPath)) {
            renderPost(initialPath, false);
        } else {
            renderHome(false);
        }
    } else {
        console.error('DATA CORE OFFLINE: data.js not found.');
        if (homeView) homeView.innerHTML = '<h2>ERROR</h2><p>data.js not loaded.</p>';
    }

    window.addEventListener('popstate', (event) => {
        const postId = event.state && event.state.postId !== undefined
            ? event.state.postId
            : window.location.pathname.substring(1).replace(/\/$/, '');

        if (!postId || postId === 'home') {
            renderHome(false);
        } else if (typeof blogData !== 'undefined' && blogData.some(p => p.id === postId)) {
            renderPost(postId, false);
        } else {
            renderHome(false);
        }
    });
});

/* =========================================================================
   projects.js
   Selected Works Gallery — Curated design research and systemic works
   ========================================================================= */

const projectsData = [
    {
        id: "mortality-probe",
        title: "THE MORTALITY PROBE",
        role: "DESIGN RESEARCHER & MAKER · 5-DAY IN-SITU DEPLOYMENT",
        year: "2025",
        location: "LINKÖPING UNIVERSITY",
        description: "A 7.5-inch e-paper ambient device on Raspberry Pi Pico 2W built to invite calm existential reflection in secular daily life.",
        image: "/assets/images/posts/mortality-probe/mortality-design-probe.webp",
        tags: ["DESIGN RESEARCH", "HARDWARE / FAB"],
        link: "/sign/mortality-probe",
        ctaLabel: "READ CASE STUDY ↗"
    },
    {
        id: "giga-map",
        title: "DYING IN SWEDEN: A GIGA-MAP",
        role: "SYSTEMIC DESIGNER · 40+ ACTORS MAPPED",
        year: "2025",
        location: "SWEDEN",
        description: "Holistic systemic map charting actors, legal frameworks, and implicit information loss across humanist end-of-life care.",
        image: "/assets/images/posts/giga-map/flow-of-information.webp",
        tags: ["SYSTEMS", "DESIGN RESEARCH"],
        link: "/sign/giga-map",
        ctaLabel: "EXPLORE SYSTEM MAP ↗"
    }
];

let activeProjectFilter = 'ALL';
let activeDrawerProjectId = null;

function buildSpecDrawerMarkup(drawerProject) {
    if (!drawerProject) return '';
    return `
        <div class="project-detail-head">
            <div>
                <div class="project-detail-meta">${drawerProject.year} // ${drawerProject.location}</div>
                <h3 class="project-detail-title">${drawerProject.title}</h3>
                <div class="gallery-card-role">${drawerProject.role}</div>
            </div>
            <button type="button" class="project-detail-close" id="close-project-drawer">[ CLOSE BRIEF ]</button>
        </div>
        <p class="gallery-card-desc">${drawerProject.description}</p>
        <ul class="project-detail-list">
            ${(drawerProject.highlights || []).map(item => `<li>${item}</li>`).join('')}
        </ul>
        <div class="project-detail-actions">
            <a href="mailto:hello@sid.com.de?subject=${encodeURIComponent('Inquiry: ' + drawerProject.title)}"
                class="ds-button" style="--widget-color: var(--sys-accent);">DISCUSS SIMILAR WORK →</a>
        </div>
    `;
}

function updateSpecDrawer() {
    const drawer = document.getElementById('project-detail-drawer');
    if (!drawer) return;
    const drawerProject = projectsData.find(p => p.id === activeDrawerProjectId);
    drawer.classList.toggle('open', Boolean(drawerProject));
    drawer.innerHTML = buildSpecDrawerMarkup(drawerProject);

    const closeDrawer = document.getElementById('close-project-drawer');
    if (closeDrawer) {
        closeDrawer.addEventListener('click', () => {
            activeDrawerProjectId = null;
            updateSpecDrawer();
        });
    }
    if (drawerProject) {
        requestAnimationFrame(() => drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
}

function renderProjectGallery() {
    const container = document.getElementById('project-gallery');
    const countBadge = document.getElementById('projects-count');
    if (countBadge) countBadge.textContent = String(projectsData.length);
    if (!container) return;

    const allTags = ['ALL', ...new Set(projectsData.flatMap(p => p.tags || []))];
    const filtered = activeProjectFilter === 'ALL'
        ? projectsData
        : projectsData.filter(p => (p.tags || []).includes(activeProjectFilter));

    const drawerProject = projectsData.find(p => p.id === activeDrawerProjectId);

    container.innerHTML = `
        <div class="gallery-filters" role="group" aria-label="Filter projects by discipline">
            ${allTags.map(tag => `
                <button type="button" class="gallery-filter-btn ${tag === activeProjectFilter ? 'active' : ''}" data-filter="${tag}">
                    ${tag}
                </button>
            `).join('')}
        </div>

        <div class="project-detail-drawer ${drawerProject ? 'open' : ''}" id="project-detail-drawer">
            ${buildSpecDrawerMarkup(drawerProject)}
        </div>

        <div class="gallery-grid">
            ${filtered.map((project, i) => `
                <button type="button" class="gallery-card" data-project-id="${project.id}">
                    <div class="gallery-card-image">
                        <img src="${project.image}" alt="${project.title}">
                        <div class="gallery-card-overlay">
                            <span class="gallery-card-year">${project.year}</span>
                            <span class="gallery-card-num">${String(i + 1).padStart(2, '0')}</span>
                        </div>
                    </div>
                    <div class="gallery-card-body">
                        <div class="gallery-card-tags">
                            ${(project.tags || []).map(tag => `<span class="gallery-tag">${tag}</span>`).join('')}
                        </div>
                        <div class="gallery-card-title">${project.title}</div>
                        <div class="gallery-card-role">${project.role}</div>
                        <div class="gallery-card-desc">${project.description}</div>
                        <div class="gallery-card-footer">
                            <span>${project.location}</span>
                            <span class="gallery-card-cta">${project.ctaLabel}</span>
                        </div>
                    </div>
                </button>
            `).join('')}
        </div>
    `;

    container.querySelectorAll('.gallery-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            activeProjectFilter = btn.getAttribute('data-filter');
            renderProjectGallery();
        });
    });

    const closeDrawer = document.getElementById('close-project-drawer');
    if (closeDrawer) {
        closeDrawer.addEventListener('click', () => {
            activeDrawerProjectId = null;
            updateSpecDrawer();
        });
    }

    container.querySelectorAll('.gallery-card').forEach(card => {
        card.addEventListener('click', () => {
            const pId = card.getAttribute('data-project-id');
            const project = projectsData.find(p => p.id === pId);
            if (!project) return;

            if (project.link) {
                if (project.link.startsWith('/') && !project.link.startsWith('//')) {
                    const postId = project.link.substring(1).replace(/\/$/, '');
                    if (window.navigateToPost) {
                        window.navigateToPost(postId || 'home');
                    }
                } else {
                    window.open(project.link, '_blank', 'noopener,noreferrer');
                }
            } else {
                activeDrawerProjectId = activeDrawerProjectId === pId ? null : pId;
                updateSpecDrawer();
            }
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderProjectGallery);
} else {
    renderProjectGallery();
}

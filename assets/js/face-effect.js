/**
 * face-effect.js
 * Implements a 3D face follow-cursor effect using a 9x9 grid video.
 * Buffers frames after window.load, batches with requestAnimationFrame,
 * deduplicates identical frame indices, and adds subtle scroll gaze on mobile.
 */

(function () {
    const video = document.getElementById('face-video');
    if (!video) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (prefersReducedMotion.matches) {
        return;
    }

    let videoLoaded = false;
    let width = 0;
    let height = 0;
    let centerX = 0;
    let centerY = 0;
    let lastFrameIndex = -1;
    let pendingNx = 0.5;
    let pendingNy = 0.5;
    let rafId = null;

    const range = 500;
    const gridSize = 9;
    const totalFrames = gridSize * gridSize;

    function updateDimensions() {
        const rect = video.getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        centerX = rect.left + width / 2;
        centerY = rect.top + height / 2;
    }

    video.addEventListener('loadedmetadata', () => {
        videoLoaded = true;
        updateDimensions();
        commitFrame(0.5, 0.5);
    });

    // Upgrade preload in background once initial page load completes
    window.addEventListener('load', () => {
        if (video.readyState < 3 && video.preload !== 'auto') {
            video.preload = 'auto';
            video.load();
        }
    }, { once: true });

    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(updateDimensions);
        ro.observe(video);
    } else {
        window.addEventListener('resize', updateDimensions);
    }
    window.addEventListener('scroll', updateDimensions, { passive: true });

    function commitFrame(nx, ny) {
        if (!video.duration || video.offsetParent === null || document.hidden) return;

        const col = Math.min(gridSize - 1, Math.max(0, Math.floor(nx * gridSize)));
        const row = Math.min(gridSize - 1, Math.max(0, Math.floor(ny * gridSize)));
        const index = row * gridSize + col;

        if (index === lastFrameIndex) return;
        lastFrameIndex = index;

        video.currentTime = (index / totalFrames) * video.duration;
    }

    function scheduleUpdate(clientX, clientY) {
        if (!videoLoaded || video.offsetParent === null || document.hidden) return;
        if (centerX === 0 && centerY === 0) updateDimensions();

        const dx = (clientX - centerX) / range;
        const dy = (clientY - centerY) / range;

        pendingNx = Math.max(0, Math.min(1, (1 - dx) / 2));
        pendingNy = Math.max(0, Math.min(1, (dy + 1) / 2));

        if (!rafId) {
            rafId = requestAnimationFrame(() => {
                rafId = null;
                commitFrame(pendingNx, pendingNy);
            });
        }
    }

    window.addEventListener('mousemove', (e) => {
        scheduleUpdate(e.clientX, e.clientY);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0]) {
            scheduleUpdate(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: true });

    // Subtle scroll-linked gaze on mobile/touch viewports
    const scroller = document.getElementById('content-scroller');
    if (scroller) {
        scroller.addEventListener('scroll', () => {
            if (!videoLoaded || window.innerWidth > 900 || video.offsetParent === null) return;
            const ny = Math.max(0.25, Math.min(0.85, 0.5 + scroller.scrollTop / 500));
            pendingNx = 0.5;
            pendingNy = ny;
            if (!rafId) {
                rafId = requestAnimationFrame(() => {
                    rafId = null;
                    commitFrame(pendingNx, pendingNy);
                });
            }
        }, { passive: true });
    }
})();

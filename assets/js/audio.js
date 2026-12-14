/**
 * SUBSPACE AUDIO // YT MUSIC INTEGRATION (On-Demand Lazy Load)
 * Handles YouTube IFrame API, resilient playlist fallback, volume control,
 * pointer-drag scrubbing, and mobile viewport-sheet behavior.
 */

(function () {
    const DEFAULT_PLAYLIST_ID = 'PL5AFV1HsQbkyE2A6ALd614B80lvV-NclH';
    let player = null;
    let isApiLoading = false;
    let isApiReady = false;
    let pendingAction = null;
    let isMuted = false;
    let currentVolume = 80;
    let hasShuffled = false;
    let consecutiveErrors = 0;
    let autoplayWatchdog = null;
    let progressInterval = null;
    let eqAnimationId = null;
    let floatingAudioWidget = null;

    const eqBars = [];
    const barStates = [];

    const PLAY_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
    const PAUSE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
    const UNMUTE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
    const MUTE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;

    function setStatusText(text, peekText) {
        const statusLabel = document.getElementById('audio-status-label');
        const peekTrack = document.getElementById('peek-track-name');
        if (statusLabel) statusLabel.textContent = text;
        if (peekText && peekTrack) peekTrack.textContent = peekText;
    }

    function ensureYouTubePlayer(actionOnReady) {
        if (player && isApiReady) {
            if (actionOnReady) actionOnReady();
            return;
        }
        pendingAction = actionOnReady || pendingAction;
        setStatusText('CONNECTING // SUBSPACE', 'CONNECTING...');

        if (isApiLoading) return;
        isApiLoading = true;

        window.onYouTubeIframeAPIReady = () => {
            player = new YT.Player('yt-player', {
                height: '100%',
                width: '100%',
                playerVars: {
                    listType: 'playlist',
                    list: DEFAULT_PLAYLIST_ID,
                    autoplay: 1,
                    mute: 0,
                    controls: 0,
                    showinfo: 0,
                    rel: 0,
                    modestbranding: 1,
                    enablejsapi: 1,
                    origin: window.location.origin
                },
                events: {
                    onReady: onPlayerReady,
                    onStateChange: onPlayerStateChange,
                    onError: onPlayerError
                }
            });
        };

        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.onerror = () => {
            isApiLoading = false;
            setStatusText('STREAM OFFLINE // USE YT ↗', 'STREAM UNAVAILABLE');
            if (window.showToast) window.showToast('YOUTUBE AUDIO BLOCKED — USE YT ↗ LINK');
        };
        document.head.appendChild(tag);
    }

    function onPlayerReady() {
        isApiReady = true;
        if (typeof player.setVolume === 'function') {
            player.setVolume(currentVolume);
        }
        if (isMuted) {
            player.mute();
        } else {
            player.unMute();
        }
        syncMuteUI();

        if (pendingAction) {
            const fn = pendingAction;
            pendingAction = null;
            fn();
        } else {
            player.playVideoAt(0);
        }

        clearTimeout(autoplayWatchdog);
        autoplayWatchdog = setTimeout(() => {
            if (!player || typeof player.getPlayerState !== 'function') return;
            const st = player.getPlayerState();
            if (st === YT.PlayerState.UNSTARTED || st === YT.PlayerState.CUED) {
                setStatusText('READY // TAP PLAY TO START', 'TAP PLAY TO START');
            }
        }, 1800);

        updatePlayerInfo();
        if (!progressInterval) {
            progressInterval = setInterval(updateProgress, 500);
        }
    }

    function onPlayerError(event) {
        const code = event ? event.data : 0;
        consecutiveErrors += 1;
        if (consecutiveErrors <= 5 && player && typeof player.nextVideo === 'function' && (code === 2 || code === 5 || code === 100 || code === 101 || code === 150)) {
            setStatusText('SKIPPING BLOCKED TRACK...', 'SKIPPING TRACK...');
            player.nextVideo();
            return;
        }
        setStatusText('STREAM RESTRICTED // USE YT ↗', 'OPEN ON YT MUSIC ↗');
        if (floatingAudioWidget) floatingAudioWidget.classList.remove('is-playing');
    }

    function onPlayerStateChange(event) {
        const playPauseBtn = document.getElementById('audio-play-pause');
        const peekPlayPause = document.getElementById('peek-play-pause');
        const navAudioDot = document.getElementById('nav-audio-dot');

        if (event.data === YT.PlayerState.PLAYING) {
            consecutiveErrors = 0;
            if (!hasShuffled && player && typeof player.setShuffle === 'function') {
                hasShuffled = true;
                player.setShuffle(true);
            }
            setStatusText('PLAYING // SUBSPACE');
            startEqualizer();
            updatePlayerInfo();
            if (playPauseBtn) playPauseBtn.innerHTML = PAUSE_ICON;
            if (peekPlayPause) peekPlayPause.innerHTML = PAUSE_ICON;
            if (floatingAudioWidget) floatingAudioWidget.classList.add('is-playing');
            if (navAudioDot) navAudioDot.classList.add('is-active');
        } else if (event.data === YT.PlayerState.BUFFERING) {
            setStatusText('BUFFERING // SUBSPACE');
            if (playPauseBtn) playPauseBtn.innerHTML = PAUSE_ICON;
            if (peekPlayPause) peekPlayPause.innerHTML = PAUSE_ICON;
            updatePlayerInfo();
        } else if (event.data === YT.PlayerState.CUED) {
            setStatusText('READY // TAP PLAY TO START');
            if (playPauseBtn) playPauseBtn.innerHTML = PLAY_ICON;
            if (peekPlayPause) peekPlayPause.innerHTML = PLAY_ICON;
            if (floatingAudioWidget) floatingAudioWidget.classList.remove('is-playing');
            if (navAudioDot) navAudioDot.classList.remove('is-active');
        } else {
            setStatusText('PAUSED // SUBSPACE');
            if (playPauseBtn) playPauseBtn.innerHTML = PLAY_ICON;
            if (peekPlayPause) peekPlayPause.innerHTML = PLAY_ICON;
            if (floatingAudioWidget) floatingAudioWidget.classList.remove('is-playing');
            if (navAudioDot) navAudioDot.classList.remove('is-active');
        }
    }

    function setMarqueeText(el, text) {
        if (!el) return;
        el.classList.remove('audio-marquee');
        el.textContent = text;
        requestAnimationFrame(() => {
            if (el.scrollWidth > el.offsetWidth) {
                el.textContent = '';
                const s1 = document.createElement('span');
                s1.textContent = text;
                const s2 = document.createElement('span');
                s2.style.paddingLeft = '40px';
                s2.textContent = text;
                el.appendChild(s1);
                el.appendChild(s2);
                el.classList.add('audio-marquee');
            }
        });
    }

    function updatePlayerInfo() {
        if (!player || !player.getVideoData) return;
        const data = player.getVideoData();
        if (!data) return;

        const title = data.title || 'Subspace Signal';
        const artist = data.author || 'Deep Space';

        setMarqueeText(document.getElementById('audio-title'), title);
        setMarqueeText(document.getElementById('audio-artist'), artist);

        const peekTrackName = document.getElementById('peek-track-name');
        const collapsedInfo = document.getElementById('collapsed-track-info');
        if (peekTrackName) peekTrackName.textContent = title;
        if (collapsedInfo) collapsedInfo.textContent = `// ${title}`;
    }

    function updateProgress() {
        if (!player || typeof player.getPlayerState !== 'function') return;
        if (player.getPlayerState() !== YT.PlayerState.PLAYING) return;

        const currentTime = player.getCurrentTime();
        const duration = player.getDuration();

        if (duration > 0) {
            const percent = Math.min(100, Math.max(0, (currentTime / duration) * 100));
            const fill = document.getElementById('audio-progress-fill');
            if (fill) fill.style.width = `${percent}%`;

            const curTimeEl = document.getElementById('audio-current-time');
            const durTimeEl = document.getElementById('audio-duration');
            if (curTimeEl) curTimeEl.textContent = formatTime(currentTime);
            if (durTimeEl) durTimeEl.textContent = formatTime(duration);
        }
    }

    function formatTime(seconds) {
        const min = Math.floor(seconds / 60);
        const sec = Math.floor(seconds % 60);
        return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
    }

    function createEqualizer() {
        const eqContainer = document.getElementById('equalizer');
        if (!eqContainer) return;

        eqContainer.innerHTML = '';
        eqBars.length = 0;
        barStates.length = 0;

        for (let i = 0; i < 24; i++) {
            const bar = document.createElement('div');
            bar.className = 'equalizer-bar';
            bar.style.height = '4%';
            eqContainer.appendChild(bar);
            eqBars.push(bar);
            barStates.push(4);
        }
    }

    function animateEqualizer() {
        const isPlaying = player && typeof player.getPlayerState === 'function' &&
            player.getPlayerState() === YT.PlayerState.PLAYING;

        if (isPlaying) {
            const time = Date.now() / 1000;
            eqBars.forEach((bar, i) => {
                let targetHeight = 4;
                if (i < 6) {
                    targetHeight = 25 + Math.sin(time * 4 + i) * 15 + Math.random() * 40;
                } else if (i < 16) {
                    targetHeight = 15 + Math.sin(time * 7 + i * 0.5) * 20 + Math.random() * 50;
                } else {
                    targetHeight = 10 + Math.sin(time * 12 + i * 0.2) * 10 + Math.random() * 60;
                }
                barStates[i] += (targetHeight - barStates[i]) * 0.2;
                bar.style.height = `${Math.max(4, barStates[i])}%`;
            });
            eqAnimationId = requestAnimationFrame(animateEqualizer);
            return;
        }

        let stillSettling = false;
        eqBars.forEach((bar, i) => {
            barStates[i] += (4 - barStates[i]) * 0.14;
            bar.style.height = `${barStates[i].toFixed(2)}%`;
            if (Math.abs(barStates[i] - 4) > 0.4) {
                stillSettling = true;
            }
        });

        if (stillSettling) {
            eqAnimationId = requestAnimationFrame(animateEqualizer);
        } else {
            eqAnimationId = null;
        }
    }

    function startEqualizer() {
        if (!eqAnimationId && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            eqAnimationId = requestAnimationFrame(animateEqualizer);
        }
    }

    function syncMuteUI() {
        const muteBtn = document.getElementById('audio-mute');
        if (!muteBtn) return;
        if (isMuted) {
            muteBtn.classList.add('is-muted');
            muteBtn.innerHTML = MUTE_ICON;
        } else {
            muteBtn.classList.remove('is-muted');
            muteBtn.innerHTML = UNMUTE_ICON;
        }
    }

    function togglePlay(e) {
        if (e) e.stopPropagation();
        if (!player || !isApiReady) {
            ensureYouTubePlayer(() => {
                player.playVideoAt(0);
            });
            return;
        }
        const state = player.getPlayerState();
        if (state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING) {
            player.pauseVideo();
        } else {
            player.playVideo();
        }
    }

    window.toggleSubspaceAudio = togglePlay;

    document.addEventListener('DOMContentLoaded', () => {
        createEqualizer();
        floatingAudioWidget = document.getElementById('floating-audio-widget');

        const playPauseBtn = document.getElementById('audio-play-pause');
        const nextBtn = document.getElementById('audio-next');
        const prevBtn = document.getElementById('audio-prev');
        const muteBtn = document.getElementById('audio-mute');
        const volumeSlider = document.getElementById('audio-volume');
        const volumeVal = document.getElementById('audio-volume-val');
        const peekPlayPause = document.getElementById('peek-play-pause');
        const peekCollapseBtn = document.getElementById('peek-collapse-btn');
        const progressBar = document.getElementById('audio-progress-bar');
        const musicToggle = document.getElementById('music-toggle');
        const musicIndicator = document.getElementById('music-indicator');

        if (floatingAudioWidget) {
            floatingAudioWidget.addEventListener('click', (e) => {
                if (window.innerWidth <= 900) {
                    if (e.target.closest('.peek-controls')) return;
                    if (e.target.closest('.floating-audio-peek')) {
                        floatingAudioWidget.classList.toggle('is-expanded');
                    }
                }
            });
        }

        if (peekCollapseBtn && floatingAudioWidget) {
            peekCollapseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                floatingAudioWidget.classList.remove('is-expanded');
            });
        }

        if (playPauseBtn) playPauseBtn.addEventListener('click', togglePlay);
        if (peekPlayPause) peekPlayPause.addEventListener('click', togglePlay);

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                ensureYouTubePlayer(() => player.nextVideo());
            });
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                ensureYouTubePlayer(() => player.previousVideo());
            });
        }

        if (muteBtn) {
            syncMuteUI();
            muteBtn.addEventListener('click', () => {
                if (!player || !isApiReady) {
                    isMuted = !isMuted;
                    syncMuteUI();
                    return;
                }
                if (player.isMuted()) {
                    player.unMute();
                    isMuted = false;
                } else {
                    player.mute();
                    isMuted = true;
                }
                syncMuteUI();
            });
        }

        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                currentVolume = Number(e.target.value);
                if (volumeVal) volumeVal.textContent = `${currentVolume}%`;
                if (player && isApiReady && typeof player.setVolume === 'function') {
                    player.setVolume(currentVolume);
                    if (currentVolume > 0 && player.isMuted()) {
                        player.unMute();
                        isMuted = false;
                        syncMuteUI();
                    }
                }
            });
        }

        if (progressBar) {
            let isScrubbing = false;
            const seekToClientX = (clientX) => {
                if (!player || !isApiReady || typeof player.getDuration !== 'function') return;
                const duration = player.getDuration();
                if (!duration) return;
                const rect = progressBar.getBoundingClientRect();
                const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
                player.seekTo(ratio * duration, true);
                const fill = document.getElementById('audio-progress-fill');
                if (fill) fill.style.width = `${ratio * 100}%`;
            };

            progressBar.addEventListener('pointerdown', (e) => {
                isScrubbing = true;
                if (progressBar.setPointerCapture) progressBar.setPointerCapture(e.pointerId);
                seekToClientX(e.clientX);
            });
            progressBar.addEventListener('pointermove', (e) => {
                if (isScrubbing) seekToClientX(e.clientX);
            });
            progressBar.addEventListener('pointerup', () => { isScrubbing = false; });
            progressBar.addEventListener('pointercancel', () => { isScrubbing = false; });
            progressBar.addEventListener('keydown', (e) => {
                if (!player || !isApiReady || typeof player.getCurrentTime !== 'function') return;
                if (e.key === 'ArrowRight') {
                    player.seekTo(player.getCurrentTime() + 5, true);
                } else if (e.key === 'ArrowLeft') {
                    player.seekTo(Math.max(0, player.getCurrentTime() - 5), true);
                }
            });
        }

        if (musicToggle && floatingAudioWidget) {
            musicToggle.addEventListener('click', () => {
                const isCollapsed = floatingAudioWidget.classList.toggle('is-collapsed');
                musicToggle.setAttribute('aria-expanded', String(!isCollapsed));
                if (musicIndicator) {
                    musicIndicator.textContent = isCollapsed ? '+' : '−';
                }
            });
        }
    });
})();

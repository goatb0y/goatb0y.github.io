/**
 * QUANTIFIED SELF // BIOMETRIC TELEMETRY ENGINE
 * Renders 4 live/fallback telemetry channels with statistics, reference lines,
 * ResizeObserver responsiveness, and pointer/touch scrubbing.
 */

document.addEventListener('DOMContentLoaded', () => {
    const hrvEl = document.getElementById('bio-hrv');
    const sleepEl = document.getElementById('bio-sleep');
    const pulseEl = document.getElementById('bio-pulse');
    const energyEl = document.getElementById('bio-energy');

    const hrvPills = document.getElementById('bio-hrv-pills');
    const sleepPills = document.getElementById('bio-sleep-pills');
    const pulsePills = document.getElementById('bio-pulse-pills');
    const energyPills = document.getElementById('bio-energy-pills');

    const hrvUpdated = document.getElementById('bio-updated-hrv');
    const sleepUpdated = document.getElementById('bio-updated-sleep');
    const pulseUpdated = document.getElementById('bio-updated-pulse');
    const energyUpdated = document.getElementById('bio-updated-energy');

    const subTabs = document.querySelectorAll('.bio-sub-tab');
    const bioPanels = document.querySelectorAll('.bio-panel');

    const FALLBACK_DATA = {
        metrics: {
            system_recovery: 62,
            neural_sync: 7.2,
            metabolic_output: 2150,
            current_heart_rate: 70
        },
        trends: {
            hrv_7d: [58, 61, 59, 64, 63, 66, 62],
            sleep_7d: [7.1, 6.8, 7.4, 7.9, 6.6, 7.3, 7.2],
            heart_rate_24h: [70, 72, 68, 65, 62, 60, 64, 68, 75, 80, 85, 82, 78, 75, 72, 70, 74, 78, 82, 80, 76, 74, 72, 70],
            calories_7d: [2050, 2200, 2100, 2400, 1950, 2300, 2150]
        },
        last_updated: new Date().toISOString()
    };

    let currentData = null;

    function hasPositiveData(arr) {
        return Array.isArray(arr) && arr.some(v => Number(v) > 0);
    }

    function normalizeData(raw) {
        const safe = raw && typeof raw === 'object' ? raw : {};
        const rawMetrics = safe.metrics || {};
        const rawTrends = safe.trends || {};

        const trends = {
            hrv_7d: hasPositiveData(rawTrends.hrv_7d) ? rawTrends.hrv_7d : FALLBACK_DATA.trends.hrv_7d,
            sleep_7d: hasPositiveData(rawTrends.sleep_7d) ? rawTrends.sleep_7d : FALLBACK_DATA.trends.sleep_7d,
            heart_rate_24h: hasPositiveData(rawTrends.heart_rate_24h) ? rawTrends.heart_rate_24h : FALLBACK_DATA.trends.heart_rate_24h,
            calories_7d: hasPositiveData(rawTrends.calories_7d) ? rawTrends.calories_7d : FALLBACK_DATA.trends.calories_7d
        };

        const latestFrom = (arr, fb) => {
            for (let i = arr.length - 1; i >= 0; i--) {
                if (Number(arr[i]) > 0) return arr[i];
            }
            return fb;
        };

        return {
            metrics: {
                system_recovery: Number(rawMetrics.system_recovery) > 0 ? rawMetrics.system_recovery : latestFrom(trends.hrv_7d, FALLBACK_DATA.metrics.system_recovery),
                neural_sync: Number(rawMetrics.neural_sync) > 0 ? rawMetrics.neural_sync : latestFrom(trends.sleep_7d, FALLBACK_DATA.metrics.neural_sync),
                current_heart_rate: Number(rawMetrics.current_heart_rate) > 0 ? rawMetrics.current_heart_rate : latestFrom(trends.heart_rate_24h, FALLBACK_DATA.metrics.current_heart_rate),
                metabolic_output: Number(rawMetrics.metabolic_output) > 0 ? rawMetrics.metabolic_output : latestFrom(trends.calories_7d, FALLBACK_DATA.metrics.metabolic_output)
            },
            trends,
            last_updated: safe.last_updated || FALLBACK_DATA.last_updated
        };
    }

    function formatTimeAgo(dateString) {
        if (!dateString) return 'LAST SYNC: --';
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = Math.max(0, now - date);
        const diffMins = Math.round(diffMs / 60000);

        if (diffMins < 60) return `LAST SYNC: ${diffMins} MIN AGO`;
        const diffHours = Math.round(diffMins / 60);
        if (diffHours < 24) return `LAST SYNC: ${diffHours}H AGO`;
        const diffDays = Math.round(diffHours / 24);
        if (diffDays < 30) return `LAST SYNC: ${diffDays}D AGO`;
        return `LAST SYNC: ${date.toISOString().slice(0, 10)}`;
    }

    function renderStatPills(container, series, unit, decimals = 0) {
        if (!container || !Array.isArray(series)) return;
        const valid = series.filter(v => Number(v) > 0).map(Number);
        if (!valid.length) return;

        const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
        const peak = Math.max(...valid);
        const latest = valid[valid.length - 1];
        const prev = valid.length > 1 ? valid[valid.length - 2] : latest;
        const delta = latest - prev;
        const sign = delta > 0 ? '+' : '';

        const fmt = (n) => decimals > 0 ? n.toFixed(decimals) : Math.round(n);

        container.innerHTML = `
            <span class="bio-pill">AVG ${fmt(avg)} ${unit}</span>
            <span class="bio-pill">PEAK ${fmt(peak)} ${unit}</span>
            <span class="bio-pill">DELTA ${sign}${fmt(delta)} ${unit}</span>
        `;
    }

    function updateUI(data) {
        currentData = normalizeData(data);
        const timestamp = formatTimeAgo(currentData.last_updated);

        if (hrvEl) hrvEl.textContent = currentData.metrics.system_recovery;
        if (sleepEl) sleepEl.textContent = currentData.metrics.neural_sync;
        if (pulseEl) pulseEl.textContent = currentData.metrics.current_heart_rate;
        if (energyEl) energyEl.textContent = currentData.metrics.metabolic_output;

        renderStatPills(hrvPills, currentData.trends.hrv_7d, 'MS', 0);
        renderStatPills(sleepPills, currentData.trends.sleep_7d, 'HRS', 1);
        renderStatPills(pulsePills, currentData.trends.heart_rate_24h, 'BPM', 0);
        renderStatPills(energyPills, currentData.trends.calories_7d, 'KCAL', 0);

        [hrvUpdated, sleepUpdated, pulseUpdated, energyUpdated].forEach(el => {
            if (el) el.textContent = timestamp;
        });

        const activeTab = document.querySelector('.bio-sub-tab.active');
        if (activeTab) {
            redrawVisibleChart(activeTab.getAttribute('data-bio-tab'));
        }
    }

    function dayLabels(len) {
        return Array.from({ length: len }, (_, i) => (i === len - 1 ? 'TODAY' : `${len - 1 - i}D AGO`));
    }

    function hourLabels(len) {
        return Array.from({ length: len }, (_, i) => (i === len - 1 ? 'NOW' : `-${len - 1 - i}H`));
    }

    function redrawVisibleChart(targetId) {
        if (!currentData || !currentData.trends) return;

        if (targetId === 'hrv') {
            const d = currentData.trends.hrv_7d;
            drawInteractiveTelemetryChart('chart-hrv', d, '#f43f5e', dayLabels(d.length), 'tooltip-hrv', 'MS', 0);
        } else if (targetId === 'sleep') {
            const d = currentData.trends.sleep_7d;
            drawInteractiveTelemetryChart('chart-sleep', d, '#38bdf8', dayLabels(d.length), 'tooltip-sleep', 'HRS', 1);
        } else if (targetId === 'pulse') {
            const d = currentData.trends.heart_rate_24h;
            drawInteractiveTelemetryChart('chart-pulse', d, '#10b981', hourLabels(d.length), 'tooltip-pulse', 'BPM', 0);
        } else if (targetId === 'energy') {
            const d = currentData.trends.calories_7d;
            drawInteractiveTelemetryChart('chart-trend', d, '#c084fc', dayLabels(d.length), 'tooltip-energy', 'KCAL', 0);
        }
    }

    window.redrawActiveBiometricChart = () => {
        const activeTab = document.querySelector('.bio-sub-tab.active');
        if (activeTab) {
            redrawVisibleChart(activeTab.getAttribute('data-bio-tab'));
        }
    };

    function drawInteractiveTelemetryChart(svgId, data, color, labels, tooltipId, unit, decimals = 0) {
        const svg = document.getElementById(svgId);
        const tooltip = document.getElementById(tooltipId);
        if (!svg || !data || data.length < 2) return;

        const width = svg.clientWidth;
        const height = svg.clientHeight;
        if (!width || !height) return;

        svg.innerHTML = '';
        const padding = { top: 26, right: 24, bottom: 28, left: 44 };
        const innerWidth = Math.max(40, width - padding.left - padding.right);
        const innerHeight = Math.max(40, height - padding.top - padding.bottom);

        const valid = data.filter(v => Number(v) > 0).map(Number);
        if (!valid.length) return;

        let minVal = Math.floor(Math.min(...valid) * 0.94);
        let maxVal = Math.ceil(Math.max(...valid) * 1.06);
        if (minVal === maxVal) {
            minVal = minVal * 0.9;
            maxVal = maxVal * 1.1;
        }
        const range = Math.max(1, maxVal - minVal);
        const avgVal = valid.reduce((a, b) => a + b, 0) / valid.length;

        const points = data.map((val, i) => {
            const x = padding.left + (i / (data.length - 1)) * innerWidth;
            const y = Number(val) === 0
                ? height - padding.bottom
                : padding.top + innerHeight - ((Number(val) - minVal) / range) * innerHeight;
            return { x, y, val: Number(val), label: labels[i] };
        });

        const ns = 'http://www.w3.org/2000/svg';
        const gridGroup = document.createElementNS(ns, 'g');

        for (let i = 0; i <= 3; i++) {
            const y = padding.top + (innerHeight / 3) * i;
            const labelVal = maxVal - (range / 3) * i;
            const line = document.createElementNS(ns, 'line');
            line.setAttribute('x1', padding.left);
            line.setAttribute('y1', y);
            line.setAttribute('x2', width - padding.right);
            line.setAttribute('y2', y);
            line.setAttribute('stroke', 'var(--sys-border-strong)');
            line.setAttribute('stroke-opacity', '0.5');
            line.setAttribute('stroke-dasharray', '3,4');
            gridGroup.appendChild(line);

            const text = document.createElementNS(ns, 'text');
            text.setAttribute('x', padding.left - 8);
            text.setAttribute('y', y + 4);
            text.setAttribute('fill', 'var(--sys-text-muted)');
            text.setAttribute('font-size', '10px');
            text.setAttribute('font-family', 'var(--font-mono)');
            text.setAttribute('text-anchor', 'end');
            text.textContent = decimals > 0 ? labelVal.toFixed(1) : Math.round(labelVal);
            gridGroup.appendChild(text);
        }

        // Mean reference line
        const avgY = padding.top + innerHeight - ((avgVal - minVal) / range) * innerHeight;
        const avgLine = document.createElementNS(ns, 'line');
        avgLine.setAttribute('x1', padding.left);
        avgLine.setAttribute('y1', avgY);
        avgLine.setAttribute('x2', width - padding.right);
        avgLine.setAttribute('y2', avgY);
        avgLine.setAttribute('stroke', color);
        avgLine.setAttribute('stroke-opacity', '0.35');
        avgLine.setAttribute('stroke-dasharray', '6,4');
        gridGroup.appendChild(avgLine);

        // X-axis labels
        [0, Math.floor((points.length - 1) / 2), points.length - 1].forEach(idx => {
            const pt = points[idx];
            if (!pt) return;
            const text = document.createElementNS(ns, 'text');
            text.setAttribute('x', pt.x);
            text.setAttribute('y', height - 6);
            text.setAttribute('fill', 'var(--sys-text-muted)');
            text.setAttribute('font-size', '10px');
            text.setAttribute('font-family', 'var(--font-mono)');
            text.setAttribute('text-anchor', idx === 0 ? 'start' : (idx === points.length - 1 ? 'end' : 'middle'));
            text.textContent = pt.label;
            gridGroup.appendChild(text);
        });
        svg.appendChild(gridGroup);

        // Smooth cubic bezier curve
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 1; i < points.length; i++) {
            const cpx = (points[i - 1].x + points[i].x) / 2;
            d += ` C ${cpx} ${points[i - 1].y}, ${cpx} ${points[i].y}, ${points[i].x} ${points[i].y}`;
        }

        const gradId = `grad-${svgId}`;
        const defs = document.createElementNS(ns, 'defs');
        const grad = document.createElementNS(ns, 'linearGradient');
        grad.setAttribute('id', gradId);
        grad.setAttribute('x1', '0%');
        grad.setAttribute('y1', '0%');
        grad.setAttribute('x2', '0%');
        grad.setAttribute('y2', '100%');

        const stop1 = document.createElementNS(ns, 'stop');
        stop1.setAttribute('offset', '0%');
        stop1.setAttribute('stop-color', color);
        stop1.setAttribute('stop-opacity', '0.28');
        const stop2 = document.createElementNS(ns, 'stop');
        stop2.setAttribute('offset', '100%');
        stop2.setAttribute('stop-color', color);
        stop2.setAttribute('stop-opacity', '0');

        grad.appendChild(stop1);
        grad.appendChild(stop2);
        defs.appendChild(grad);
        svg.appendChild(defs);

        const fillPath = document.createElementNS(ns, 'path');
        fillPath.setAttribute('d', `${d} L ${points[points.length - 1].x} ${height - padding.bottom} L ${points[0].x} ${height - padding.bottom} Z`);
        fillPath.setAttribute('fill', `url(#${gradId})`);
        svg.appendChild(fillPath);

        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', '2.5');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('class', 'telemetry-path');
        svg.appendChild(path);

        // Data point dots
        points.forEach(pt => {
            const dot = document.createElementNS(ns, 'circle');
            dot.setAttribute('cx', pt.x);
            dot.setAttribute('cy', pt.y);
            dot.setAttribute('r', points.length > 14 ? '2.2' : '3.2');
            dot.setAttribute('fill', color);
            dot.setAttribute('opacity', '0.75');
            svg.appendChild(dot);
        });

        const crosshair = document.createElementNS(ns, 'line');
        crosshair.setAttribute('y1', padding.top);
        crosshair.setAttribute('y2', height - padding.bottom);
        crosshair.setAttribute('stroke', 'var(--sys-text-muted)');
        crosshair.setAttribute('stroke-width', '1');
        crosshair.style.display = 'none';
        svg.appendChild(crosshair);

        const activePoint = document.createElementNS(ns, 'circle');
        activePoint.setAttribute('r', '5.5');
        activePoint.setAttribute('fill', color);
        activePoint.setAttribute('stroke', 'var(--sys-bg)');
        activePoint.setAttribute('stroke-width', '2');
        activePoint.style.display = 'none';
        svg.appendChild(activePoint);

        function showPoint(pt) {
            crosshair.setAttribute('x1', pt.x);
            crosshair.setAttribute('x2', pt.x);
            crosshair.style.display = 'block';

            activePoint.setAttribute('cx', pt.x);
            activePoint.setAttribute('cy', pt.y);
            activePoint.style.display = 'block';

            if (tooltip) {
                const formatted = decimals > 0 ? pt.val.toFixed(decimals) : Math.round(pt.val);
                tooltip.innerHTML = `<strong style="color:${color}">${formatted} ${unit}</strong><span>${pt.label}</span>`;
                const clampedLeft = Math.max(padding.left, Math.min(width - padding.right - 84, pt.x - 42));
                tooltip.style.left = `${clampedLeft}px`;
                tooltip.style.top = `${Math.max(6, padding.top - 12)}px`;
                tooltip.classList.add('visible');
            }
        }

        function hidePoint() {
            crosshair.style.display = 'none';
            activePoint.style.display = 'none';
            if (tooltip) tooltip.classList.remove('visible');
        }

        const handlePointer = (clientX) => {
            const rect = svg.getBoundingClientRect();
            const relX = clientX - rect.left;
            let closest = points[0];
            let minDist = Infinity;
            for (const pt of points) {
                const dist = Math.abs(pt.x - relX);
                if (dist < minDist) {
                    minDist = dist;
                    closest = pt;
                }
            }
            if (closest) showPoint(closest);
        };

        svg.onpointermove = (e) => handlePointer(e.clientX);
        svg.onpointerdown = (e) => handlePointer(e.clientX);
        svg.onpointerleave = hidePoint;
    }

    subTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetId = tab.getAttribute('data-bio-tab');
            subTabs.forEach(t => {
                t.classList.remove('active');
                t.setAttribute('aria-selected', 'false');
            });
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');

            bioPanels.forEach(p => {
                p.classList.toggle('active', p.id === `bio-panel-${targetId}`);
            });

            requestAnimationFrame(() => redrawVisibleChart(targetId));
        });
    });

    // ResizeObserver for crisp chart sizing
    if (typeof ResizeObserver !== 'undefined') {
        const qsContainer = document.getElementById('quantified-self');
        if (qsContainer) {
            const ro = new ResizeObserver(() => {
                if (qsContainer.style.display !== 'none') {
                    window.redrawActiveBiometricChart();
                }
            });
            ro.observe(qsContainer);
        }
    }

    async function fetchBiometrics() {
        try {
            const response = await fetch(`/data/biometrics.json?t=${Date.now()}`);
            if (!response.ok) throw new Error('Telemetry endpoint unavailable');
            const data = await response.json();
            updateUI(data);
        } catch (error) {
            console.warn('Telemetry offline, using fallback dataset:', error);
            updateUI(FALLBACK_DATA);
        }
    }

    fetchBiometrics();
    setInterval(fetchBiometrics, 3600000);
});

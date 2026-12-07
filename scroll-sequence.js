(() => {
  const FRAME_COUNT = 190;
  const FRAME_DIR = "frames";
  const SMOOTHING_SPEED = 14;
  const PRELOAD_CONCURRENCY = 8;

  const canvas = document.getElementById("sequence-canvas");
  const ctx = canvas ? canvas.getContext("2d", { alpha: false }) : null;

  if (!canvas || !ctx) {
    return;
  }

  const frames = new Array(FRAME_COUNT).fill(null);
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  let canvasWidth = 0;
  let canvasHeight = 0;
  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnIndex = -1;
  let lastRenderedSourceIndex = -1;
  let needsRedraw = true;
  let rafId = 0;
  let lastTimestamp = 0;

  function getFrameUrl(index) {
    const frameNumber = String(index + 1).padStart(4, "0");
    return `${FRAME_DIR}/frame_${frameNumber}.jpg`;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function resizeCanvas() {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextWidth = Math.max(1, Math.round(viewportWidth * dpr));
    const nextHeight = Math.max(1, Math.round(viewportHeight * dpr));

    if (nextWidth !== canvasWidth || nextHeight !== canvasHeight) {
      canvasWidth = nextWidth;
      canvasHeight = nextHeight;
      canvas.width = nextWidth;
      canvas.height = nextHeight;
      needsRedraw = true;
    }

    targetProgress = computeTargetProgress();
    scheduleRender();
  }

  function computeTargetProgress() {
    const doc = document.documentElement;
    const maxScroll = doc.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) {
      return 0;
    }
    return clamp(window.scrollY / maxScroll, 0, 1);
  }

  function findNearestLoadedIndex(targetIndex) {
    if (frames[targetIndex]) {
      return targetIndex;
    }

    for (let offset = 1; offset < FRAME_COUNT; offset += 1) {
      const prev = targetIndex - offset;
      if (prev >= 0 && frames[prev]) {
        return prev;
      }
      const next = targetIndex + offset;
      if (next < FRAME_COUNT && frames[next]) {
        return next;
      }
    }

    return -1;
  }

  function drawCoverFrame(img) {
    const imgWidth = img.naturalWidth;
    const imgHeight = img.naturalHeight;
    if (!imgWidth || !imgHeight || !canvasWidth || !canvasHeight) {
      return;
    }

    const scale = Math.max(canvasWidth / imgWidth, canvasHeight / imgHeight);
    const drawWidth = imgWidth * scale;
    const drawHeight = imgHeight * scale;
    const dx = (canvasWidth - drawWidth) * 0.5;
    const dy = (canvasHeight - drawHeight) * 0.5;

    ctx.drawImage(img, dx, dy, drawWidth, drawHeight);
  }

  function renderFrame(targetIndex) {
    const sourceIndex = findNearestLoadedIndex(targetIndex);
    if (sourceIndex === -1) {
      return;
    }

    if (!needsRedraw && sourceIndex === lastRenderedSourceIndex && targetIndex === lastDrawnIndex) {
      return;
    }

    drawCoverFrame(frames[sourceIndex]);
    lastDrawnIndex = targetIndex;
    lastRenderedSourceIndex = sourceIndex;
    needsRedraw = false;
  }

  function tick(timestamp) {
    rafId = 0;

    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
    lastTimestamp = timestamp;

    if (reducedMotionQuery.matches) {
      currentProgress = targetProgress;
    } else {
      const blend = 1 - Math.exp(-SMOOTHING_SPEED * dt);
      currentProgress += (targetProgress - currentProgress) * blend;

      if (Math.abs(targetProgress - currentProgress) < 0.0002) {
        currentProgress = targetProgress;
      }
    }

    const targetIndex = clamp(
      Math.round(currentProgress * (FRAME_COUNT - 1)),
      0,
      FRAME_COUNT - 1
    );

    renderFrame(targetIndex);

    if (currentProgress !== targetProgress || needsRedraw) {
      scheduleRender();
    } else {
      lastTimestamp = 0;
    }
  }

  function scheduleRender() {
    if (!rafId) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function loadFrame(index) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";

      const markReady = () => {
        frames[index] = img;

        if (!canvas.classList.contains("is-ready")) {
          canvas.classList.add("is-ready");
        }

        const activeTargetIndex = clamp(
          Math.round(currentProgress * (FRAME_COUNT - 1)),
          0,
          FRAME_COUNT - 1
        );

        if (
          lastRenderedSourceIndex === -1 ||
          index === activeTargetIndex ||
          Math.abs(index - activeTargetIndex) < Math.abs(lastRenderedSourceIndex - activeTargetIndex)
        ) {
          needsRedraw = true;
          scheduleRender();
        }

        resolve();
      };

      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(markReady, markReady);
        } else {
          markReady();
        }
      };

      img.onerror = () => resolve();
      img.src = getFrameUrl(index);
    });
  }

  function buildPreloadOrder() {
    const seen = new Set([0]);
    const order = [];
    const strides = [16, 8, 4, 2, 1];

    for (const stride of strides) {
      for (let i = 0; i < FRAME_COUNT; i += stride) {
        if (!seen.has(i)) {
          seen.add(i);
          order.push(i);
        }
      }
    }

    return order;
  }

  async function preloadRemainingFrames() {
    const queue = buildPreloadOrder();
    let cursor = 0;

    async function worker() {
      while (cursor < queue.length) {
        const index = queue[cursor];
        cursor += 1;
        await loadFrame(index);
      }
    }

    const workers = Array.from({ length: PRELOAD_CONCURRENCY }, () => worker());
    await Promise.all(workers);
  }

  function onScroll() {
    targetProgress = computeTargetProgress();
    scheduleRender();
  }

  function init() {
    resizeCanvas();
    targetProgress = computeTargetProgress();
    currentProgress = targetProgress;

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", resizeCanvas, { passive: true });

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(onScroll);
      observer.observe(document.body);
    }

    loadFrame(0).then(() => {
      preloadRemainingFrames();
    });
  }

  init();
})();

/* ============================================================
   Producción en Proceso — línea de tiempo y galerías
   ============================================================ */
(function () {
  'use strict';

  var page = document.querySelector('.proceso-page');
  if (!page) return;

  var body = document.body;
  var labelPlay = body.getAttribute('data-label-play') || 'Play';
  var labelPause = body.getAttribute('data-label-pause') || 'Pause';
  var labelMute = body.getAttribute('data-label-mute') || 'Mute';
  var labelUnmute = body.getAttribute('data-label-unmute') || 'Unmute';
  var labelError = body.getAttribute('data-label-error') || 'The audio could not be loaded.';

  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-stage-tab]'));
  var sections = Array.prototype.slice.call(document.querySelectorAll('[data-stage-section]'));
  var audios = Array.prototype.slice.call(document.querySelectorAll('audio[data-stage-audio]'));
  var playBtn = document.getElementById('playBtn');
  var playIcon = playBtn ? playBtn.querySelector('i') : null;
  var playerTitle = document.getElementById('playerTitle');
  var playerSubtitle = document.getElementById('playerSubtitle');
  var playerStatus = document.getElementById('playerStatus');
  var currentTimeEl = document.getElementById('currentTime');
  var durationEl = document.getElementById('duration');
  var seek = document.getElementById('seek');
  var volumeInput = document.getElementById('volume');
  var muteBtn = document.getElementById('muteBtn');
  var muteIcon = muteBtn ? muteBtn.querySelector('i') : null;

  if (!audios.length) return;

  var active = 0;
  for (var i = 0; i < tabs.length; i += 1) {
    if (tabs[i].getAttribute('aria-pressed') === 'true') {
      active = i;
      break;
    }
  }
  var switchToken = 0;
  var isSeeking = false;
  var lastVolume = 0.9;
  var isMuted = false;

  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '0:00';
    var m = Math.floor(seconds / 60);
    var s = Math.floor(seconds % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function activeAudio() {
    return audios[active];
  }

  function tabFor(index) {
    return tabs[index] || null;
  }

  function updatePlayButton(playing) {
    if (!playBtn) return;
    playBtn.setAttribute('aria-label', playing ? labelPause : labelPlay);
    if (playIcon) {
      playIcon.classList.toggle('fa-play', !playing);
      playIcon.classList.toggle('fa-pause', playing);
    }
  }

  function updateMuteButton() {
    if (!muteBtn) return;
    muteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', isMuted ? labelUnmute : labelMute);
    if (muteIcon) {
      muteIcon.classList.toggle('fa-volume-high', !isMuted);
      muteIcon.classList.toggle('fa-volume-xmark', isMuted);
    }
  }

  function updateDuration() {
    var audio = activeAudio();
    var duration = audio && isFinite(audio.duration) ? audio.duration : 0;
    if (durationEl) durationEl.textContent = formatTime(duration);
    if (seek) {
      seek.max = duration > 0 ? duration : 100;
      seek.disabled = duration <= 0;
    }
  }

  function updateProgress() {
    var audio = activeAudio();
    if (!audio) return;
    if (currentTimeEl) currentTimeEl.textContent = formatTime(audio.currentTime);
    if (seek && !isSeeking && isFinite(audio.duration) && audio.duration > 0) {
      seek.value = audio.currentTime;
    }
  }

  function updateStageUI() {
    var tab = tabFor(active);
    var title = tab ? (tab.getAttribute('data-title') || tab.textContent.trim()) : '';
    var subtitle = tab ? (tab.getAttribute('data-subtitle') || '') : '';

    tabs.forEach(function (item, index) {
      item.setAttribute('aria-pressed', index === active ? 'true' : 'false');
    });
    sections.forEach(function (section, index) {
      section.classList.toggle('is-active', index === active);
    });
    if (playerTitle) playerTitle.textContent = title;
    if (playerSubtitle) playerSubtitle.textContent = subtitle;
    if (playerStatus) playerStatus.textContent = title + '. ' + subtitle;
    updateDuration();
    updateProgress();
  }

  function startPlayback(audio) {
    if (!audio) return;
    var promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(function () {
        updatePlayButton(false);
        if (playerStatus) playerStatus.textContent = labelError;
      });
    }
  }

  function selectStage(index, autoplay) {
    if (index < 0 || index >= audios.length) return;

    if (index === active) {
      if (autoplay) {
        var current = activeAudio();
        if (current.ended) current.currentTime = 0;
        startPlayback(current);
      }
      return;
    }

    var previous = activeAudio();
    var position = previous ? previous.currentTime : 0;
    var wasPlaying = previous && !previous.paused && !previous.ended;
    if (previous) previous.pause();

    active = index;
    var token = ++switchToken;
    var next = activeAudio();
    updateStageUI();

    function applyPosition() {
      if (token !== switchToken || active !== index) return;
      var target = position;
      if (isFinite(next.duration) && next.duration > 0) {
        target = target >= next.duration - 0.05
          ? 0
          : Math.min(target, Math.max(0, next.duration - 0.05));
      }
      try {
        next.currentTime = target;
      } catch (error) {
        /* metadata may not be ready yet; the next event will retry */
      }
      updateDuration();
      updateProgress();
      if (autoplay || wasPlaying) startPlayback(next);
    }

    if (next.readyState >= 1) {
      applyPosition();
    } else {
      next.addEventListener('loadedmetadata', applyPosition, { once: true });
    }
  }

  if (playBtn) {
    playBtn.addEventListener('click', function () {
      var audio = activeAudio();
      if (!audio) return;
      if (audio.paused) {
        if (audio.ended) audio.currentTime = 0;
        startPlayback(audio);
      } else {
        audio.pause();
      }
    });
  }

  audios.forEach(function (audio, index) {
    audio.volume = lastVolume;
    audio.addEventListener('loadedmetadata', function () {
      if (index === active) {
        updateDuration();
        updateProgress();
      }
    });
    audio.addEventListener('timeupdate', function () {
      if (index === active) updateProgress();
    });
    audio.addEventListener('play', function () {
      if (index === active) updatePlayButton(true);
    });
    audio.addEventListener('pause', function () {
      if (index === active) updatePlayButton(false);
    });
    audio.addEventListener('ended', function () {
      if (index === active) {
        updatePlayButton(false);
        updateProgress();
      }
    });
    audio.addEventListener('error', function () {
      if (index === active && playerStatus) playerStatus.textContent = labelError;
    });
  });

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      selectStage(index, true);
    });
    tab.addEventListener('keydown', function (event) {
      var nextIndex = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tabs.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        tabs[nextIndex].focus();
        selectStage(nextIndex, true);
      }
    });
  });

  Array.prototype.slice.call(document.querySelectorAll('[data-listen]')).forEach(function (button) {
    button.addEventListener('click', function () {
      selectStage(parseInt(button.getAttribute('data-listen'), 10), true);
    });
  });

  if (seek) {
    seek.addEventListener('pointerdown', function () { isSeeking = true; });
    seek.addEventListener('input', function () {
      var audio = activeAudio();
      if (!audio) return;
      isSeeking = true;
      var value = parseFloat(seek.value);
      if (isFinite(value)) {
        audio.currentTime = value;
        if (currentTimeEl) currentTimeEl.textContent = formatTime(value);
      }
    });
    seek.addEventListener('change', function () {
      isSeeking = false;
      updateProgress();
    });
    seek.addEventListener('pointerup', function () {
      isSeeking = false;
      updateProgress();
    });
  }

  if (volumeInput) {
    volumeInput.addEventListener('input', function () {
      var value = parseInt(volumeInput.value, 10) / 100;
      lastVolume = value;
      if (value > 0 && isMuted) {
        isMuted = false;
        updateMuteButton();
      }
      audios.forEach(function (audio) {
        audio.volume = value;
        audio.muted = isMuted;
      });
    });
  }

  if (muteBtn) {
    muteBtn.addEventListener('click', function () {
      isMuted = !isMuted;
      audios.forEach(function (audio) { audio.muted = isMuted; });
      updateMuteButton();
    });
  }

  /* ---------- Galerías de capturas ---------- */
  var galleries = Array.prototype.slice.call(document.querySelectorAll('[data-gallery]'));

  galleries.forEach(function (gallery) {
    var base = gallery.getAttribute('data-base') || '';
    var count = parseInt(gallery.getAttribute('data-count'), 10) || 20;
    var altTemplate = gallery.getAttribute('data-alt-template') || '{n}';
    var layers = Array.prototype.slice.call(gallery.querySelectorAll('.gallery-layer'));
    if (layers.length < 2) return;

    var index = 0;
    var front = 0;
    var busy = false;
    var inView = false;
    var timer = null;

    function urlFor(number) {
      return base + (number < 10 ? '0' : '') + number + '.jpg';
    }

    function altFor(number) {
      return altTemplate.replace('{n}', String(number));
    }

    function stopTimer() {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function tick() {
      if (busy || !inView || document.hidden) return;
      var nextIndex = (index + 1) % count;
      var back = layers[1 - front];
      if (!back) return;
      busy = true;

      var preload = new Image();
      preload.onload = function () {
        function swap() {
          back.src = preload.src;
          back.alt = altFor(nextIndex + 1);
          back.removeAttribute('aria-hidden');
          layers[front].setAttribute('aria-hidden', 'true');
          back.classList.add('is-front');
          layers[front].classList.remove('is-front');
          front = 1 - front;
          index = nextIndex;
          busy = false;
        }
        if (back.decode) {
          back.decode().then(swap).catch(swap);
        } else {
          swap();
        }
      };
      preload.onerror = function () { busy = false; };
      preload.src = urlFor(nextIndex + 1);
    }

    function startTimer() {
      if (timer === null) timer = window.setInterval(tick, 500);
    }

    function sync() {
      if (inView && !document.hidden) startTimer();
      else stopTimer();
    }

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          sync();
        });
      }, { threshold: 0.12 });
      observer.observe(gallery);
    } else {
      inView = true;
      sync();
    }

    document.addEventListener('visibilitychange', sync);
  });

  updateStageUI();
  updateMuteButton();
  updatePlayButton(false);
  if (volumeInput) volumeInput.value = String(Math.round(lastVolume * 100));
})();

// relative time on any .ago element (status box, playground, notes…)
(function () {
  document.querySelectorAll('.ago').forEach(function (el) {
    var iso = el.dataset.date || el.getAttribute('datetime');
    if (!iso) return;
    var then = new Date(iso);
    var days = Math.floor((Date.now() - then) / 86400000);
    if (days < 1) el.textContent = 'today';
    else if (days < 7) el.textContent = days + (days === 1 ? ' day ago' : ' days ago');
    else if (days < 30) { var w = Math.floor(days / 7); el.textContent = w + (w === 1 ? ' week ago' : ' weeks ago'); }
    else if (days < 365) { var m = Math.floor(days / 30); el.textContent = m + (m === 1 ? ' month ago' : ' months ago'); }
    else { var y = Math.floor(days / 365); el.textContent = y + (y === 1 ? ' year ago' : ' years ago'); }
  });
})();


// copy email
document.querySelectorAll('.mail-copy').forEach(function (link) {
  link.addEventListener('click', function (e) {
    e.preventDefault();
    navigator.clipboard.writeText(this.dataset.email);
    const label = this.querySelector('i');
    const original = label.textContent;
    label.textContent = 'Copied!';
    setTimeout(function () { label.textContent = original; }, 1500);
  });
});

// hover / click sounds
let audioCtx;
let pendingBlips = [];

function playBlip({ freq = 1800, dur = 0.03, vol = 0.4, q = 0.8 } = {}) {
  const now = audioCtx.currentTime;
  const buffer = audioCtx.createBuffer(1, Math.max(1, audioCtx.sampleRate * dur), audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  noise.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
  noise.start(now);
  noise.stop(now + dur);
}

function ensureAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  if (!audioCtx) audioCtx = new AudioContext();

  if (audioCtx.state === 'running') {
    pendingBlips.splice(0).forEach(playBlip);
    return;
  }

  // Resume is requested directly from a real user gesture.
  audioCtx.resume().then(function () {
    if (audioCtx.state === 'running') pendingBlips.splice(0).forEach(playBlip);
  }).catch(function () {
    // Keep pending sounds; the next gesture will try to resume again.
  });
}

// Keep these listeners active so a later gesture can retry if the browser
// suspends the audio context or an earlier resume attempt is rejected.
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (evt) {
  window.addEventListener(evt, ensureAudio, { passive: true });
});

function blip(options = {}) {
  if (!audioCtx) return; // No sound until the visitor has interacted.
  if (audioCtx.state === 'running') playBlip(options);
  else {
    if (pendingBlips.length >= 4) pendingBlips.shift();
    pendingBlips.push(options);
  }
}
document.querySelectorAll('a, .note-trigger').forEach(function (a) {
  a.addEventListener('mouseenter', function () { blip({ freq: 2200, dur: 0.02, vol: 0.12 }); });
  a.addEventListener('click', function () { blip({ freq: 1500, dur: 0.04, vol: 0.25 }); });
});

// award-winning sidenote toggle
document.querySelectorAll('.note-trigger').forEach(function (btn) {
  btn.addEventListener('click', function () {
    const note = document.getElementById(btn.getAttribute('aria-controls'));
    if (note) note.hidden = !note.hidden;
  });
});

// stagger the load animation, line by line, for any number of items
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('main > *, .notes > *, footer').forEach(function (el, i) {
    el.style.animationDelay = (i * 0.06) + 's';
  });
}




// voice narration player with decorative waveform
document.querySelectorAll('.voice').forEach(function (v) {
  var audio = v.querySelector('.voice-audio');
  var btn = v.querySelector('.voice-play');
  var wave = v.querySelector('.voice-wave');
  var time = v.querySelector('.voice-time');

  // build a stable waveform (same shape every load, no random jitter)
  var BARS = window.innerWidth < 600 ? 30 : 50;   // 22 on phones, 40 on desktop
  var bars = [];
  for (var i = 0; i < BARS; i++) {
    var b = document.createElement('span');
    var h = 0.25 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 0.75;  // 25%–100%
    b.style.height = (h * 100) + '%';
    wave.appendChild(b);
    bars.push(b);
  }

  function fmt(s) {
    if (!isFinite(s)) return '00:00';
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  audio.addEventListener('loadedmetadata', function () {
    time.textContent = fmt(audio.duration);          // total at rest: "02:23"
  });

  btn.addEventListener('click', function () {
    if (audio.paused) { audio.play(); v.classList.add('playing'); }
    else { audio.pause(); v.classList.remove('playing'); }
  });

  audio.addEventListener('timeupdate', function () {
    var ratio = audio.currentTime / audio.duration || 0;
    var played = Math.round(ratio * bars.length);
    bars.forEach(function (b, i) { b.classList.toggle('played', i < played); });
    time.textContent = fmt(audio.currentTime) + ' - ' + fmt(audio.duration);  // "00:14 - 02:23"
  });

  audio.addEventListener('ended', function () {
    v.classList.remove('playing');
    bars.forEach(function (b) { b.classList.remove('played'); });
    time.textContent = fmt(audio.duration);
  });

  wave.addEventListener('click', function (e) {                 // click waveform to seek
    var rect = wave.getBoundingClientRect();
    audio.currentTime = (e.clientX - rect.left) / rect.width * audio.duration;
  });

  // horizontal-only hover line
  var cursor = document.createElement('div');
  cursor.className = 'voice-cursor';
  wave.appendChild(cursor);

  wave.addEventListener('mousemove', function (e) {
    var rect = wave.getBoundingClientRect();
    cursor.style.left = (e.clientX - rect.left) + 'px';   // X only
    cursor.style.opacity = '1';
  });
  wave.addEventListener('mouseleave', function () {
    cursor.style.opacity = '0';
  });

});


// poster + click-to-play videos with hover-pause
document.querySelectorAll('.vid').forEach(function (box) {
  var video = box.querySelector('video');
  var btn = box.querySelector('.vid-btn');

  function toggle() {
    if (video.paused) { video.play(); box.classList.add('playing'); btn.setAttribute('aria-label', 'Pause'); }
    else { video.pause(); box.classList.remove('playing'); btn.setAttribute('aria-label', 'Play'); }
  }

  btn.addEventListener('click', toggle);
  video.addEventListener('click', toggle);          // clicking the video works too
  video.addEventListener('ended', function () {
    box.classList.remove('playing');
    btn.setAttribute('aria-label', 'Play');
  });


  var wideBtn = box.querySelector('.vid-wide');
  if (wideBtn) {
    wideBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      box.classList.toggle('wide');
      wideBtn.textContent = box.classList.contains('wide') ? 'Small' : 'Wide';
    });
  }


});


document.querySelectorAll('.dish').forEach(function (dish) {
  dish.addEventListener('click', function () {
    var open = dish.classList.toggle('revealed');
    dish.setAttribute('aria-pressed', open);
  });
});

// add a subtle progressive blur at the viewport bottom on long pages
(function () {
  var blur;
  function updateBottomBlur() {
    var doc = document.documentElement;
    var isLongPage = doc.scrollHeight > window.innerHeight + 160;

    if (isLongPage && !blur) {
      blur = document.createElement('div');
      blur.className = 'page-bottom-blur';
      blur.setAttribute('aria-hidden', 'true');
      blur.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';
      document.body.appendChild(blur);
    } else if (!isLongPage && blur) {
      blur.remove();
      blur = null;
    }

    if (blur) {
      var distanceFromBottom = doc.scrollHeight - (window.scrollY + window.innerHeight);
      blur.style.opacity = distanceFromBottom <= 12 ? '0' : '1';

      // On phones, position the blur at the current viewport's bottom
      // in document coordinates. This avoids Safari's fixed-layer clipping.
      if (window.matchMedia('(max-width: 600px)').matches) {
        blur.style.position = 'absolute';
        blur.style.top = (window.scrollY + window.innerHeight - blur.offsetHeight) + 'px';
        blur.style.bottom = 'auto';
      } else {
        blur.style.position = 'fixed';
        blur.style.top = 'auto';
        blur.style.bottom = '0px';
      }
    }
  }

  window.addEventListener('load', updateBottomBlur);
  window.addEventListener('resize', updateBottomBlur);
  window.addEventListener('scroll', updateBottomBlur, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateBottomBlur);
    window.visualViewport.addEventListener('scroll', updateBottomBlur);
  }
  updateBottomBlur();
})();



// Tehran footer clock and weather
(function () {
  var timeEl = document.getElementById('tehran-time');
  var weatherEl = document.getElementById('footer-weather');
  if (!timeEl || !weatherEl) return;

  function updateTime() {
    var parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(new Date());
    var hour = parts.find(function (part) { return part.type === 'hour'; }).value;
    var minute = parts.find(function (part) { return part.type === 'minute'; }).value;
    timeEl.innerHTML = hour + '<span class="time-colon">:</span>' + minute;
  }

  function updateWeather() {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=35.6895&longitude=51.3890&current=temperature_2m,weather_code&timezone=Asia%2FTehran';
    fetch(url)
      .then(function (response) {
        if (!response.ok) throw new Error('Weather request failed');
        return response.json();
      })
      .then(function (data) {
        var current = data.current;
        var temperature = current.temperature_2m;
        var code = current.weather_code;
        var state, icon;

        if (temperature >= 30) {
          state = 'Hot'; icon = 'thermometer_alert';
        } else if (temperature <= 8) {
          state = 'Cold'; icon = 'snowflake';
        } else if (code === 0) {
          state = 'Clear'; icon = 'clear_day';
        } else if ([1, 2, 3, 45, 48].indexOf(code) !== -1) {
          state = 'Cloudy'; icon = 'cloud';
        } else if ([71, 73, 75, 77, 85, 86].indexOf(code) !== -1) {
          state = 'Snowy'; icon = 'weather_snowy';
        } else {
          state = 'Rainy'; icon = 'rainy';
        }

        weatherEl.querySelector('.weather-icon').textContent = icon;
        weatherEl.querySelector('.weather-label').textContent = state;
        weatherEl.setAttribute('aria-label', 'Tehran weather: ' + state + ', ' + Math.round(temperature) + ' degrees Celsius');
      })
      .catch(function () {
        weatherEl.hidden = true;
      });
  }

  updateTime();
  updateWeather();
  window.setInterval(updateTime, 15000);
  window.setInterval(updateWeather, 30 * 60 * 1000);
})();


// Display GoatCounter pageview totals below individual post dates
(function () {
  var counters = document.querySelectorAll('.post-views[data-path]');
  if (!counters.length) return;

  counters.forEach(function (el) {
    var url = 'https://morajabi.goatcounter.com/counter/' + encodeURIComponent(el.dataset.path) + '.json';
    fetch(url)
      .then(function (response) {
        if (!response.ok) throw new Error('Counter unavailable');
        return response.json();
      })
      .then(function (data) {
        if (typeof data.count !== 'string' && typeof data.count !== 'number') return;
        var count = String(data.count);
        el.textContent = count + (Number(count.replace(/,/g, '')) === 1 ? ' view' : ' views');
      })
      .catch(function () {
        el.hidden = true;
      });
  });
})();

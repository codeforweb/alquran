(function () {
  var player = new Audio();
  var currentBtn = null;
  var queue = [];
  var playAllActive = false;
  var playAllIndex = -1;
  var resumeIndex = -1;
  var introPlaying = false;
  var resumeIntro = false;
  var allBtn = null;
  var requestId = 0;
  var reciters = [
    { id: "mahir", label: "Mahir Al-Muaiqly" },
    { id: "alafasy", label: "Mishary Alafasy" },
    { id: "HusaryTeaching", label: "Husary (Teaching)" }
  ];
  var reciterId = "mahir";
  try {
    var savedReciter = localStorage.getItem("quran-reciter");
    for (var r = 0; r < reciters.length; r++) {
      if (reciters[r].id === savedReciter) reciterId = savedReciter;
    }
  } catch (e) {}
  var playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var pauseIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';

  function pad3(n) {
    n = String(n);
    while (n.length < 3) n = "0" + n;
    return n;
  }

  function verseSrc(chapter, verse) {
    return "../audio/" + reciterId + "/" + pad3(chapter) + pad3(verse) + ".mp3";
  }

  function rememberReciter() {
    try { localStorage.setItem("quran-reciter", reciterId); } catch (e) {}
  }

  function clearLoadedAudio() {
    player.pause();
    player.removeAttribute("src");
    try { player.load(); } catch (e) {}
  }

  function switchReciter(id) {
    if (!id || id === reciterId) return;
    var known = false;
    for (var i = 0; i < reciters.length; i++) {
      if (reciters[i].id === id) known = true;
    }
    if (!known) return;
    reciterId = id;
    rememberReciter();
    for (var q = 0; q < queue.length; q++) {
      var parts = (queue[q].dataset.label || "").split(":");
      queue[q].dataset.src = verseSrc(parts[0], parts[1]);
    }
    if (playAllActive && introPlaying) {
      playIntro();
      return;
    }
    if (playAllActive && playAllIndex >= 0) {
      playVerse(playAllIndex);
      return;
    }
    if (currentBtn && !player.paused) {
      playVerse(queue.indexOf(currentBtn));
      return;
    }
    clearLoadedAudio();
  }

  function verseRow(btn) {
    var node = btn;
    while (node && node.tagName !== "TR") node = node.parentNode;
    return node;
  }

  function clearCurrentRow() {
    var rows = document.querySelectorAll("tr.ayah-current");
    for (var i = 0; i < rows.length; i++) rows[i].classList.remove("ayah-current");
  }

  function markRow(btn) {
    clearCurrentRow();
    var row = verseRow(btn);
    if (row) row.classList.add("ayah-current");
  }

  function scrollToVerse(btn) {
    var row = verseRow(btn) || btn;
    if (row.scrollIntoView) row.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setPlaying(btn, on) {
    if (!btn) return;
    btn.classList.toggle("is-playing", on);
    btn.innerHTML = on ? pauseIcon : playIcon;
    btn.setAttribute("aria-label", (on ? "Pause " : "Play ") + btn.dataset.label);
  }

  function setPlayAllButton(on) {
    if (!allBtn) return;
    allBtn.classList.toggle("is-playing", on);
    allBtn.innerHTML = (on ? pauseIcon : playIcon) + "<span>" + (on ? "Pause" : "Play all") + "</span>";
    allBtn.setAttribute("aria-label", on ? "Pause all" : "Play all");
    allBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function stopSequence() {
    playAllActive = false;
    setPlayAllButton(false);
  }

  function chapterNumber() {
    if (!queue.length) return 0;
    return parseInt(queue[0].dataset.label, 10) || 0;
  }

  function needsBismillah() {
    var chapter = chapterNumber();
    return chapter !== 1 && chapter !== 9;
  }

  function bismillahRow() {
    var rows = document.querySelectorAll("tr.arabic");
    for (var i = 0; i < rows.length; i++) {
      if ((rows[i].textContent || "").indexOf("بِسۡمِ") !== -1) return rows[i];
    }
    return null;
  }

  function showBismillah() {
    clearCurrentRow();
    var row = bismillahRow();
    if (!row) return;
    row.classList.add("ayah-current");
    if (row.scrollIntoView) row.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function finishPlayback() {
    setPlaying(currentBtn, false);
    currentBtn = null;
    playAllIndex = -1;
    resumeIndex = -1;
    introPlaying = false;
    resumeIntro = false;
    stopSequence();
    clearCurrentRow();
  }

  function playIntro() {
    introPlaying = true;
    playAllIndex = -1;
    if (currentBtn) setPlaying(currentBtn, false);
    currentBtn = null;
    showBismillah();
    var request = ++requestId;
    player.src = verseSrc(1, 1);
    function onError() {
      player.removeEventListener("error", onError);
      if (request !== requestId) return;
      introPlaying = false;
      if (playAllActive) playVerse(0);
    }
    player.addEventListener("error", onError);
    var played = player.play();
    if (played && played.catch) {
      played.catch(function () {
        if (request !== requestId) return;
        introPlaying = false;
        stopSequence();
      });
    }
  }

  function playVerse(index) {
    if (index < 0 || index >= queue.length) {
      finishPlayback();
      return;
    }
    var button = queue[index];
    playAllIndex = index;
    if (currentBtn && currentBtn !== button) setPlaying(currentBtn, false);
    markRow(button);
    scrollToVerse(button);
    var request = ++requestId;
    player.src = button.dataset.src;
    currentBtn = button;
    setPlaying(button, true);
    function onError() {
      player.removeEventListener("error", onError);
      if (request !== requestId) return;
      if (playAllActive) {
        advance();
        return;
      }
      setPlaying(button, false);
      if (currentBtn === button) currentBtn = null;
      clearCurrentRow();
    }
    player.addEventListener("error", onError);
    var played = player.play();
    if (played && played.catch) {
      played.catch(function () {
        if (currentBtn !== button) return;
        setPlaying(button, false);
        currentBtn = null;
        if (playAllActive) stopSequence();
      });
    }
  }

  function advance() {
    if (introPlaying) {
      introPlaying = false;
      if (playAllActive) playVerse(0);
      else clearCurrentRow();
      return;
    }
    if (!playAllActive) {
      setPlaying(currentBtn, false);
      currentBtn = null;
      clearCurrentRow();
      return;
    }
    var next = playAllIndex + 1;
    setPlaying(currentBtn, false);
    if (next < queue.length) {
      playVerse(next);
      return;
    }
    finishPlayback();
  }

  player.addEventListener("ended", advance);

  var spans = document.querySelectorAll("span[id]");
  for (var i = 0; i < spans.length; i++) {
    var span = spans[i];
    var text = (span.textContent || "").replace(/^\s+|\s+$/g, "");
    var match = text.match(/^(\d+):(\d+)$/);
    if (!match) continue;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ayah-play";
    btn.dataset.src = verseSrc(match[1], match[2]);
    btn.dataset.label = text;
    btn.innerHTML = playIcon;
    btn.setAttribute("aria-label", "Play " + text);
    btn.addEventListener("click", function () {
      var button = this;
      var index = queue.indexOf(button);
      introPlaying = false;
      resumeIntro = false;
      resumeIndex = -1;
      stopSequence();
      if (currentBtn === button && !player.paused) {
        player.pause();
        setPlaying(button, false);
        return;
      }
      playVerse(index);
    });
    span.insertAdjacentElement("afterend", btn);
    queue.push(btn);
  }

  var heading = document.querySelector("h1");
  if (heading && queue.length) {
    allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "play-all";
    setPlayAllButton(false);
    allBtn.addEventListener("click", function () {
      if (playAllActive) {
        player.pause();
        if (introPlaying) {
          resumeIntro = true;
          resumeIndex = -1;
          introPlaying = false;
        } else {
          resumeIntro = false;
          resumeIndex = playAllIndex;
        }
        setPlaying(currentBtn, false);
        stopSequence();
        return;
      }
      var start = resumeIndex >= 0 ? resumeIndex : 0;
      var continueIntro = resumeIntro;
      resumeIndex = -1;
      resumeIntro = false;
      if (continueIntro && player.paused && player.src) {
        introPlaying = true;
        playAllActive = true;
        setPlayAllButton(true);
        showBismillah();
        var resumedIntro = player.play();
        if (resumedIntro && resumedIntro.catch) {
          resumedIntro.catch(function () {
            introPlaying = false;
            stopSequence();
          });
        }
        return;
      }
      if (currentBtn && player.paused && playAllIndex === start && player.src) {
        playAllActive = true;
        setPlayAllButton(true);
        setPlaying(currentBtn, true);
        markRow(currentBtn);
        scrollToVerse(currentBtn);
        var resumed = player.play();
        if (resumed && resumed.catch) {
          resumed.catch(function () {
            stopSequence();
            setPlaying(currentBtn, false);
          });
        }
        return;
      }
      playAllActive = true;
      setPlayAllButton(true);
      if (start === 0 && needsBismillah()) playIntro();
      else playVerse(start);
    });
    var picker = document.createElement("label");
    picker.className = "reciter-picker";
    var pickerText = document.createElement("span");
    pickerText.textContent = "Reciter";
    var select = document.createElement("select");
    for (var ri = 0; ri < reciters.length; ri++) {
      var option = document.createElement("option");
      option.value = reciters[ri].id;
      option.textContent = reciters[ri].label;
      if (reciters[ri].id === reciterId) option.selected = true;
      select.appendChild(option);
    }
    select.addEventListener("change", function () {
      switchReciter(select.value);
    });
    picker.appendChild(pickerText);
    picker.appendChild(select);
    var bar = document.createElement("div");
    bar.className = "play-all-bar";
    bar.appendChild(allBtn);
    bar.appendChild(picker);
    heading.insertAdjacentElement("afterend", bar);
  }
})();

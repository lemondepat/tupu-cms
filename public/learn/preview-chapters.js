// Author preview only. The document still has readable timestamps when scripting is unavailable.
(() => {
  const video = document.querySelector('.hero video');
  const list = document.querySelector('ol.chapters');
  if (!video || !list) return;
  const status = document.createElement('p');
  status.className = 'caption chapter-status';
  status.setAttribute('role', 'status');
  list.before(status);
  let last = -2;
  const rows = Array.from(list.children).map((node, i) => {
    const seconds = Number(node.querySelector('time').dateTime.slice(2, -1));
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...node.childNodes);
    node.classList.add('cue');
    node.append(button);
    const title = Array.from(button.childNodes)
      .filter(n => n.nodeType === Node.TEXT_NODE)
      .map(n => n.textContent)
      .join('');
    button.addEventListener('click', () => {
      if (video.error) return;
      video.pause();
      // Preserve fractional starts and never play or fetch third-party video without user input.
      if (video.readyState === 0) {
        video.addEventListener(
          'loadedmetadata',
          () => {
            if (seconds < video.duration) video.currentTime = seconds;
          },
          { once: true },
        );
        video.load();
      } else video.currentTime = seconds;
      video.focus({ preventScroll: true });
      video.scrollIntoView({ block: 'center' });
      update();
    });
    return { seconds, button, title, number: i + 1 };
  });
  function update() {
    if (video.error) {
      status.textContent = '暂时无法试播，请检查视频文件或地址。';
      for (const row of rows) row.button.disabled = true;
      return;
    }
    let now = -1;
    const bad = [];
    for (const [i, row] of rows.entries()) {
      const { seconds, button } = row;
      const past = Number.isFinite(video.duration) && seconds >= video.duration;
      button.disabled = past;
      if (past) bad.push(row.number);
      if (!past && seconds <= video.currentTime + 0.02) now = i;
    }
    if (now !== last) {
      if (last >= 0) rows[last].button.removeAttribute('aria-current');
      if (now >= 0) rows[now].button.setAttribute('aria-current', 'true');
      last = now;
    }
    const hint = bad.length
      ? '第 ' + bad.join('、') + ' 章超出视频时长，请在编辑器中调整起点。'
      : '点击章节可暂停并定位，便于核对画面和跟练步骤。';
    const message = now >= 0 ? '第 ' + (now + 1) + ' 章 · ' + rows[now].title + '　' + hint : hint;
    if (status.textContent !== message) status.textContent = message;
  }
  for (const type of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'error'])
    video.addEventListener(type, update);
  update();
})();

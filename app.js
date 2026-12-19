const el = id => document.getElementById(id);
const audio = el('audio');
let tracks = [];
let active = '';
let toastTimer;
let lastData = '';

function notify(message) {
  el('toast').textContent = message;
  el('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el('toast').classList.remove('show'), 2600);
}

function sizeText(bytes) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.ceil(bytes / 1024) + ' KB';
}

async function copyLink(url) {
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(url);
    else {
      const field = document.createElement('textarea');
      field.value = url;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      if (!copied) throw new Error('copy');
    }
    notify('音声リンクをコピーしました');
  } catch {
    window.prompt('この音声リンクをコピーしてください', url);
  }
}

function playTrack(track) {
  if (active !== track.url) {
    active = track.url;
    audio.src = new URL(track.url, document.baseURI).href;
  }
  el('now-title').textContent = track.title;
  el('player').hidden = false;
  document.body.style.paddingBottom = '90px';
  audio.play().catch(() => notify('音声を再生できませんでした'));
  render();
}

function render() {
  const query = el('search').value.trim().toLocaleLowerCase();
  const visible = tracks.filter(t => t.title.toLocaleLowerCase().includes(query));
  visible.sort(el('sort').value === 'size'
    ? (a,b) => b.size - a.size || a.title.localeCompare(b.title, 'ja')
    : (a,b) => a.title.localeCompare(b.title, 'ja', {numeric:true}));
  el('count').textContent = tracks.length;
  const list = el('tracks');
  list.replaceChildren();
  visible.forEach((track, i) => {
    const row = document.createElement('article');
    row.className = 'track';
    const main = document.createElement('div');
    main.className = 'track-main';
    const cover = document.createElement('span');
    cover.className = 'cover';
    cover.textContent = '♫';
    const hues = ['#6254cf','#b04d99','#397f9e','#b36a46','#537f65'];
    cover.style.background = 'linear-gradient(135deg,#b9aaff,' + hues[i % hues.length] + ')';
    const info = document.createElement('div');
    info.className = 'track-info';
    const title = document.createElement('span');
    title.className = 'track-title';
    title.textContent = track.title;
    const meta = document.createElement('div');
    meta.className = 'track-meta';
    meta.textContent = 'MP3 · ' + sizeText(track.size) + (active === track.url ? ' · 再生中の曲' : '');
    info.append(title, meta);
    main.append(cover, info);
    const actions = document.createElement('div');
    actions.className = 'actions';
    const play = document.createElement('button');
    play.className = 'play';
    play.textContent = '▶ 再生';
    play.addEventListener('click', () => playTrack(track));
    const copy = document.createElement('button');
    copy.className = 'copy';
    copy.textContent = 'リンクをコピー';
    copy.addEventListener('click', () => copyLink(new URL(track.url, document.baseURI).href));
    actions.append(play, copy);
    row.append(main, actions);
    list.append(row);
  });
  el('empty').hidden = visible.length !== 0;
  el('empty-title').textContent = query ? '一致する曲がありません' : 'まだ曲がありません';
  el('empty-text').textContent = query ? '別の曲名で検索してください。' : 'サイトの music フォルダに MP3 を入れてください。自動で一覧に反映されます。';
}

async function refresh(manual = false) {
  try {
    const response = await fetch('tracks.json', {cache:'no-store'});
    if (!response.ok) throw new Error('manifest');
    const data = await response.json();
    const serialized = JSON.stringify(data);
    if (serialized !== lastData) {
      tracks = data;
      lastData = serialized;
      render();
    }
    if (manual) notify('曲一覧を更新しました');
  } catch {
    if (manual || !lastData) notify('曲一覧を読み込めません。README の起動方法を確認してください');
    if (!lastData) render();
  }
}

el('search').addEventListener('input', render);
el('sort').addEventListener('change', render);
el('refresh').addEventListener('click', () => refresh(true));
el('close-player').addEventListener('click', () => {
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  active = '';
  el('player').hidden = true;
  document.body.style.paddingBottom = '';
  render();
});
audio.addEventListener('error', () => { if (active) notify('音声ファイルを読み込めませんでした'); });
refresh();
setInterval(() => refresh(), 5000);

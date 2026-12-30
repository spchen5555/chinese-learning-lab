const items = document.querySelector('#dictation-items');
const feedback = document.querySelector('#playback-status');
const dictationAudio = new Audio();
dictationAudio.preload = 'none';
let playRequest = 0;

items.addEventListener('click', async event => {
  const button = event.target.closest('button[data-clip]');
  if (!button) return;

  const currentRequest = ++playRequest;
  const speed = button.parentElement.querySelector('select');
  const directory = button.dataset.audioDirectory || items.dataset.audioDirectory || '../assets/audio/chinese4h-unit3-q2-set1a/';
  const source = new URL(directory + button.dataset.clip + '.mp3?v=3', location.href).href;
  feedback.textContent = '';
  dictationAudio.pause();
  if (dictationAudio.src !== source) dictationAudio.src = source;
  dictationAudio.currentTime = 0;
  dictationAudio.playbackRate = Number(speed.value);
  try {
    await dictationAudio.play();
  } catch {
    if (currentRequest === playRequest) {
      feedback.textContent = 'Audio could not play. Select Play / Replay to try again.';
    }
  }
});

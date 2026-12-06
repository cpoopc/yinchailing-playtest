/**
 * Bridges battle domain audio events (`AUDIO_CUE`) onto a sound backend (e.g. WebAudio sfx).
 * Keeps all gameplay/battle simulation modules 100% free of audio imports.
 */
export function attachBattleAudioBridge(eventBus, soundBackend, isEnabled = () => true) {
  if (!eventBus || !soundBackend) return () => {};
  return eventBus.on('AUDIO_CUE', ({ method, args = [] } = {}) => {
    if (!isEnabled()) return;
    const fn = soundBackend[method];
    if (typeof fn === 'function') fn.apply(soundBackend, args);
  });
}

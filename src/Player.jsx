import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { formatTime } from './model';

export function Player({ meeting, cue, clip }) {
  const audio = useRef(null);
  const [time, setTime] = useState(clip?.start ?? 0);
  const [duration, setDuration] = useState(meeting.duration ?? 0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const start = clip?.start ?? 0;
  const end = Math.min(clip?.end ?? duration, duration);
  const length = Math.max(0, end - start);
  const current = Math.max(0, Math.min(time - start, length));
  const fraction = length ? current / length : 0;

  function seek(next) {
    const element = audio.current;
    if (!element) return;
    const bounded = Math.max(start, Math.min(next, end));
    if (element.readyState) element.currentTime = bounded;
    setTime(bounded);
  }

  useEffect(() => {
    if (cue && Number.isFinite(cue.time)) seek(cue.time);
  }, [cue]);

  useEffect(() => {
    if (!playing || !clip) return;
    let frame;
    function checkEnd() {
      const element = audio.current;
      if (!element || element.paused) return;
      if (element.currentTime >= end) {
        element.pause();
        seek(end);
        return;
      }
      frame = requestAnimationFrame(checkEnd);
    }
    frame = requestAnimationFrame(checkEnd);
    return () => cancelAnimationFrame(frame);
  }, [playing, clip, end]);

  async function togglePlay() {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) {
      element.pause();
      return;
    }
    if (element.currentTime < start || element.currentTime >= end - 0.05) seek(start);
    try {
      await element.play();
    } catch (cause) {
      if (cause.name !== 'AbortError') setError('Playback could not start. Try again.');
    }
  }

  if (!meeting.audio || (clip && !(clip.end > clip.start))) {
    return <div className="player player-unavailable">
      <div className="unavailable-icon"><Icon name="waveform" size={21}/></div>
      <div><strong>Recording unavailable</strong><span>Transcript only</span></div>
      {meeting.duration && !clip ? <span className="unavailable-time"><Icon name="clock" size={15}/>{formatTime(meeting.duration)}</span> : null}
    </div>;
  }

  const peaks = clip
    ? meeting.peaks?.slice(Math.floor(start / duration * meeting.peaks.length), Math.ceil(end / duration * meeting.peaks.length))
    : meeting.peaks;

  return <section className="player" aria-label={clip ? 'Clip playback' : 'Meeting playback'}>
    <audio ref={audio} preload="metadata" src={meeting.audio}
      onLoadedMetadata={() => {
        setDuration(audio.current.duration);
        const requested = cue?.time ?? start;
        audio.current.currentTime = Math.min(Math.max(requested, start), clip?.end ?? Infinity, audio.current.duration);
        setTime(audio.current.currentTime);
      }}
      onTimeUpdate={() => {
        const now = audio.current.currentTime;
        if (clip && now >= end) {
          audio.current.pause();
          if (now > end) seek(end);
          else setTime(end);
        } else setTime(now);
      }}
      onPlay={() => { setPlaying(true); setError(''); }}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
      onError={() => setError('The recording could not load.')}/>
    <div className="player-controls">
      <button type="button" className="play-button" aria-label={playing ? 'Pause recording' : 'Play recording'} onClick={togglePlay}>
        <Icon name={playing ? 'pause' : 'play'} size={19}/>
      </button>
      <div className="skip-buttons">
        <button type="button" title="Back 10 seconds" aria-label="Back 10 seconds" onClick={() => seek(time - 10)}><Icon name="rewind" size={18}/></button>
        <button type="button" title="Forward 10 seconds" aria-label="Forward 10 seconds" onClick={() => seek(time + 10)}><Icon name="forward" size={18}/></button>
      </div>
    </div>
    <div className="wave">
      <span className="wave-baseline" />
      <div className="wave-bars" aria-hidden="true">
        {peaks?.map((peak, index) => <i key={index} className={index / peaks.length < fraction ? 'played' : ''}
          style={{ height: `${13 + Math.sqrt(peak) * 81}%` }}/>)}
      </div>
      <div className="playhead" style={{ left: `${fraction * 100}%` }} aria-hidden="true"/>
      <input type="range" aria-label={clip ? 'Seek clip' : 'Seek recording'} aria-valuetext={`${formatTime(current)} of ${formatTime(length)}`}
        min="0" max={length || 0.1} step="0.1" value={current} onChange={(event) => seek(start + Number(event.target.value))}/>
    </div>
    <div className="player-time"><strong>{formatTime(current)}</strong><span>/</span><span>{formatTime(length)}</span></div>
    {error && <p className="player-error" role="status">{error}</p>}
  </section>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Empty } from './Panels';
import { formatTime, parseImport, searchMeetings } from './model';

export function Dialog({ title, close, children, className = '' }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('[data-initial-focus]')?.focus();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} className={`dialog ${className}`} aria-labelledby="dialog-title"
    onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-surface">
      <header className="dialog-header">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" aria-label="Close dialog" onClick={close}><Icon name="close" size={21}/></button>
      </header>
      {children}
    </div>
  </dialog>;
}

export function SearchDialog({ meetings, openResult, close, corpusStatus }) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(24);
  const matches = useMemo(() => searchMeetings(meetings, query), [meetings, query]);
  return <Dialog title="Search meetings" close={close} className="search-dialog">
    <label className="input-with-icon search-main"><Icon name="search" size={19}/>
      <input data-initial-focus type="search" aria-label="Search titles and spoken text" placeholder="Search titles and spoken text"
        value={query} onChange={(event) => { setQuery(event.target.value); setLimit(24); }}
        onKeyDown={(event) => { if (event.key === 'Enter' && matches.length === 1) openResult(matches[0]); }}/>
    </label>
    {query.trim() && <div className="search-results">
      <p className="results-count" role="status">{matches.length.toLocaleString()} {matches.length === 1 ? 'result' : 'results'}
        {corpusStatus === 'loading' && ' · Loading research transcript'}
        {corpusStatus === 'error' && ' · Research transcript unavailable'}</p>
      {matches.length ? <ul>
        {matches.slice(0, limit).map((match) => <li key={`${match.meetingId}.${match.turnId ?? 'title'}`}>
          <button className="search-result" type="button" onClick={() => openResult(match)}>
            <span className="result-icon"><Icon name={match.turnId ? 'waveform' : 'file'} size={17}/></span>
            <span className="result-body">
              <strong>{match.title}</strong>
              <span>{match.turnId ? `${match.speaker}${match.start != null ? ` · ${formatTime(match.start)}` : ''}` : match.meta}</span>
              {match.snippet && <span className="result-snippet">{match.snippet}</span>}
            </span>
            <Icon name="arrow" size={16}/>
          </button>
        </li>)}
      </ul> : <Empty icon="search" title="No matches"><span>Try a different meeting title or phrase.</span></Empty>}
      {limit < matches.length && <button type="button" className="secondary-button more-results" onClick={() => setLimit(limit + 24)}>Show more results</button>}
    </div>}
  </Dialog>;
}

export function ImportDialog({ close, onImport }) {
  const [title, setTitle] = useState('');
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const request = useRef(0);

  async function readFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const revision = ++request.current;
    setReading(true);
    setError('');
    try {
      if (file.size > 2_000_000) throw new Error('Choose a text file under 2 MB.');
      const text = await file.text();
      if (revision !== request.current) return;
      setInput(text);
      setTitle((value) => value || file.name.replace(/\.txt$/i, ''));
    } catch (cause) {
      if (revision === request.current) setError(cause.message || 'The file could not be read.');
    } finally {
      if (revision === request.current) setReading(false);
      event.target.value = '';
    }
  }

  function submit(event) {
    event.preventDefault();
    try {
      const turns = parseImport(input);
      onImport(title.trim() || 'Imported transcript', turns);
    } catch (cause) {
      setError(cause.message);
    }
  }

  return <Dialog title="Import transcript" close={close} className="import-dialog">
    <form className="import-form" onSubmit={submit}>
      <label>Meeting title<input data-initial-focus type="text" maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Imported transcript"/></label>
      <label>Transcript
        <textarea value={input} onChange={(event) => { request.current++; setReading(false); setInput(event.target.value); setError(''); }}
          aria-describedby="import-format" rows="8" placeholder={'[00:00] Speaker: What was discussed\n[01:23] Speaker: What happens next'}/>
      </label>
      <div className="import-options">
        <small id="import-format">Use one speaker-labelled turn per line. Timestamps are optional.</small>
        <label className="secondary-button file-button"><Icon name="upload" size={15}/>Open .txt file
          <input type="file" accept=".txt,text/plain" onChange={readFile}/>
        </label>
      </div>
      {error && <p className="form-error" role="alert"><Icon name="alert" size={16}/>{error}</p>}
      <footer className="dialog-actions">
        <small>Imports and recaps stay in this browser.</small>
        <button type="submit" className="primary-button" disabled={reading}>{reading ? 'Reading file…' : 'Import transcript'}</button>
      </footer>
    </form>
  </Dialog>;
}

export function ShareDialog({ close, url, turn, meeting }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const field = useRef(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setError(false);
    } catch {
      field.current.focus();
      field.current.select();
      setError(true);
    }
  }
  return <Dialog title="Share a moment" close={close} className="share-dialog">
    <div className="share-details"><strong>{meeting.title}</strong><span>{turn.speaker}{turn.start != null ? ` · ${formatTime(turn.start)}` : ''}</span></div>
    <label className="share-link">Public clip link<input ref={field} value={url} readOnly onFocus={(event) => event.target.select()}/></label>
    {error && <p className="form-error" role="status">Copy the selected link manually.</p>}
    <footer className="dialog-actions">
      <small>Anyone with the link can open this seeded moment.</small>
      <button type="button" className="primary-button" onClick={copy}><Icon name={copied ? 'check' : 'link'} size={16}/>{copied ? 'Copied' : 'Copy link'}</button>
    </footer>
  </Dialog>;
}

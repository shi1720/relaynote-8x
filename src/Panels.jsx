import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { clipKey, formatTime, matchesText, matchTokens } from './model';

const PAGE_SIZE = 45;
const tones = ['moss', 'peach', 'lilac', 'sand'];

export function Avatar({ speaker, speakers }) {
  const letters = speaker.startsWith('Speaker ') ? speaker.slice(8) : speaker.split(/\s+/).slice(0, 2).map((name) => name[0]).join('');
  const tone = tones[Math.max(0, speakers.indexOf(speaker)) % tones.length];
  return <span className={`avatar ${tone}`} aria-hidden="true">{letters}</span>;
}

export function Empty({ icon = 'file', title, children }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={21}/></span><strong>{title}</strong>{children}</div>;
}

function Source({ turn, source, onJump }) {
  return <button type="button" className="source-button" disabled={!turn} onClick={() => onJump(source)}
    aria-label={turn?.start != null ? `Open source at ${formatTime(turn.start)}` : 'Open transcript source'}>
    {turn?.start != null ? formatTime(turn.start) : 'Source'}<Icon name="arrow" size={13}/>
  </button>;
}

function Evidence({ title, icon, items, byId, onJump, empty }) {
  return <section className="panel evidence-panel">
    <h2><span className="section-icon"><Icon name={icon} size={17}/></span>{title}</h2>
    {items.length ? <ul className="evidence-list">
      {items.map((item, index) => <li key={`${item.source}-${index}`}>
        <div><strong>{item.title}</strong>{item.detail && <p>{item.detail}</p>}</div>
        <Source source={item.source} turn={byId.get(item.source)} onJump={onJump}/>
      </li>)}
    </ul> : <p className="panel-empty">{empty}</p>}
  </section>;
}

export function Recap({ meeting, template, setTemplate, onJump }) {
  const recap = meeting.recap;
  const view = recap[template];
  const byId = useMemo(() => new Map((meeting.turns ?? []).map((turn) => [turn.id, turn])), [meeting.turns]);
  return <div className="recap-stack">
    <section className="panel summary-panel">
      <div className="summary-header">
        <h2><span className="section-icon"><Icon name="sparkle" size={18}/></span>Summary</h2>
        <div className="segmented" role="group" aria-label="Recap template">
          <button type="button" aria-pressed={template === 'executive'} onClick={() => setTemplate('executive')}>Executive</button>
          <button type="button" aria-pressed={template === 'product'} onClick={() => setTemplate('product')}>Product</button>
        </div>
      </div>
      {view.summary ? <>
        <p className="summary-lead">{view.summary}</p>
        <p className="summary-context">{view.context}</p>
      </> : <ul className="extracts">
        {view.extracts.map((item) => <li key={item.source}>
          <p>{item.title}</p><Source source={item.source} turn={byId.get(item.source)} onJump={onJump}/>
        </li>)}
      </ul>}
    </section>
    <Evidence title="Decisions" icon="list" items={recap.decisions} byId={byId} onJump={onJump} empty="No decisions identified."/>
    {recap.evidence?.length > 0 && <Evidence title={meeting.credit ? 'Discussion evidence' : 'Open questions'} icon="bookmark"
      items={recap.evidence} byId={byId} onJump={onJump}/>}
  </div>;
}

export function FollowUps({ meeting, done, onToggle, onJump, speakers }) {
  const { actions } = meeting.recap;
  const byId = useMemo(() => new Map((meeting.turns ?? []).map((turn) => [turn.id, turn])), [meeting.turns]);
  const completed = actions.filter((action) => done[clipKey(meeting.id, action.source)]).length;
  return <aside className="panel followups" aria-labelledby="followups-heading">
    <div className="followups-header">
      <h2 id="followups-heading"><span className="section-icon"><Icon name="check" size={17}/></span>Follow-ups</h2>
      {actions.length > 0 && <span className="completed">{completed}/{actions.length} done</span>}
    </div>
    {actions.length ? <ul className="action-list">
      {actions.map((action) => {
        const key = clipKey(meeting.id, action.source);
        return <li key={key} className={done[key] ? 'is-complete' : ''}>
          <label className="action-label">
            <input type="checkbox" checked={Boolean(done[key])} onChange={() => onToggle(key)}/>
            <span>{action.title}</span>
          </label>
          {action.detail && <p>{action.detail}</p>}
          <div className="action-meta">
            {action.owner && <><Avatar speaker={action.owner} speakers={speakers}/><span className="owner">{action.owner}</span></>}
            {action.due && <span className="due">{action.due}</span>}
            <Source source={action.source} turn={byId.get(action.source)} onJump={onJump}/>
          </div>
        </li>;
      })}
    </ul> : <p className="panel-empty">No follow-ups identified.</p>}
  </aside>;
}

function Turn({ turn, meeting, speakers, active, saved, onJump, onSave, onShare, rowRef }) {
  const key = clipKey(meeting.id, turn.id);
  return <li ref={rowRef} className={`turn ${active ? 'turn-active' : ''}`} tabIndex={-1}>
    <button type="button" className="turn-time" aria-label={turn.start != null ? `Select turn at ${formatTime(turn.start)}` : 'Select turn'}
      onClick={() => onJump(turn.id)}>{formatTime(turn.start)}</button>
    <Avatar speaker={turn.speaker} speakers={speakers}/>
    <div className="turn-content"><strong>{turn.speaker}</strong><p>{turn.text}</p></div>
    <div className="turn-tools">
      <button type="button" className="icon-button" aria-pressed={Boolean(saved[key])}
        aria-label={saved[key] ? 'Remove bookmark' : 'Bookmark this line'} title={saved[key] ? 'Remove bookmark' : 'Bookmark this line'}
        onClick={() => onSave(key)}><Icon name="bookmark" size={17}/></button>
      {!meeting.local && <button type="button" className="icon-button" aria-label="Share this moment" title="Share this moment"
        onClick={() => onShare(turn)}><Icon name="link" size={17}/></button>}
    </div>
  </li>;
}

export function Transcript({ meeting, speakers, target, saved, onJump, onSave, onShare }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const activeRow = useRef(null);
  const tokens = useMemo(() => matchTokens(query), [query]);
  const turns = useMemo(() => (meeting.turns ?? []).filter((turn) => matchesText(`${turn.speaker} ${turn.text}`, tokens)), [meeting.turns, tokens]);
  const targetIndex = target ? turns.findIndex((turn) => turn.id === target.turnId) : -1;
  const currentPage = targetIndex >= 0 ? Math.floor(targetIndex / PAGE_SIZE) : page;
  const pageCount = Math.ceil(turns.length / PAGE_SIZE);
  const visible = turns.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  useEffect(() => {
    if (target && activeRow.current) {
      activeRow.current.focus({ preventScroll: true });
      activeRow.current.scrollIntoView({ block: 'nearest' });
    }
  }, [target]);

  return <section className="panel transcript-panel">
    <div className="transcript-heading">
      <h2>Transcript</h2>
      <label className="input-with-icon"><Icon name="search" size={17}/>
        <input type="search" aria-label="Search this transcript" placeholder="Find in transcript" value={query}
          onChange={(event) => { setQuery(event.target.value); setPage(0); }}/>
      </label>
    </div>
    {visible.length ? <>
      <ul className="transcript-list">
        {visible.map((turn) => <Turn key={turn.id} {...{ turn, meeting, speakers, saved, onJump, onSave, onShare }}
          active={target?.turnId === turn.id} rowRef={target?.turnId === turn.id ? activeRow : null}/>)}
      </ul>
      {turns.length > PAGE_SIZE && <div className="pagination">
        <span>{currentPage * PAGE_SIZE + 1}–{Math.min((currentPage + 1) * PAGE_SIZE, turns.length)} of {turns.length.toLocaleString()} turns</span>
        <div>
          <button type="button" disabled={currentPage === 0} onClick={() => { setPage(currentPage - 1); onJump(null); }}>Previous</button>
          <button type="button" disabled={currentPage + 1 === pageCount} onClick={() => { setPage(currentPage + 1); onJump(null); }}>Next</button>
        </div>
      </div>}
    </> : <Empty icon="search" title="No matching lines"><span>Try a speaker name or a shorter phrase.</span></Empty>}
  </section>;
}

export function Highlights({ meeting, saved, onJump, onSave, onShare }) {
  const cards = (meeting.turns ?? []).filter((turn) => saved[clipKey(meeting.id, turn.id)] || meeting.highlights?.some((item) => item.source === turn.id));
  return <section className="panel highlights-panel">
    <h2><span className="section-icon"><Icon name="bookmark" size={17}/></span>Highlights</h2>
    {cards.length ? <ul>
      {cards.map((turn) => {
        const key = clipKey(meeting.id, turn.id);
        const title = meeting.highlights?.find((item) => item.source === turn.id)?.title;
        return <li key={turn.id}>
          {title && <h3>{title}</h3>}
          <blockquote>{turn.text}</blockquote>
          <div className="highlight-meta">
            <span>{turn.speaker}</span>
            <Source source={turn.id} turn={turn} onJump={onJump}/>
            {saved[key] && <button type="button" className="icon-button" title="Remove bookmark" aria-label="Remove bookmark" onClick={() => onSave(key)}><Icon name="bookmark" size={17}/></button>}
            {!meeting.local && <button type="button" className="icon-button" title="Share this moment" aria-label="Share this moment" onClick={() => onShare(turn)}><Icon name="link" size={17}/></button>}
          </div>
        </li>;
      })}
    </ul> : <Empty icon="bookmark" title="No highlights yet"><span>Bookmark a transcript line to save it here.</span></Empty>}
  </section>;
}

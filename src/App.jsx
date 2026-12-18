import { useEffect, useMemo, useRef, useState } from 'react';
import { Brand, Icon } from './Icon';
import { Player } from './Player';
import { Avatar, Empty, FollowUps, Highlights, Recap, Transcript } from './Panels';
import { Dialog, ImportDialog, SearchDialog, ShareDialog } from './Dialogs';
import { corpus, launch, loadCorpus, seeded } from './meetings';
import { clipUrl, extractRecap, formatTime, parseClip, readWorkspace, toggleEntry, writeWorkspace } from './model';

const tabs = [
  { id: 'recap', label: 'Recap', icon: 'sparkle' },
  { id: 'transcript', label: 'Transcript', icon: 'file' },
  { id: 'highlights', label: 'Highlights', icon: 'bookmark' },
];

function Library({ meetings, selected, open, onImport }) {
  return <>
    <div className="sidebar-brand"><Brand/></div>
    <nav className="library" aria-label="Meeting library">
      <h2>Meetings</h2>
      {meetings.map((meeting) => <button key={meeting.id} type="button" className="meeting-card"
        aria-current={meeting.id === selected ? 'page' : undefined} onClick={() => open(meeting.id)}>
        <span className="meeting-icon"><Icon name={meeting.audio ? 'waveform' : meeting.credit ? 'archive' : 'file'} size={18}/></span>
        <span className="meeting-card-body"><strong>{meeting.title}</strong>
          <span>{meeting.group}{meeting.duration != null ? ` · ${formatTime(meeting.duration)}` : ''}</span></span>
        {meeting.id === selected && <Icon name="chevron" size={14} className="meeting-chevron"/>}
      </button>)}
    </nav>
    <div className="sidebar-bottom">
      <button type="button" className="import-trigger" onClick={onImport}><Icon name="plus" size={19}/>Import transcript</button>
    </div>
  </>;
}

function Tabs({ tab, change }) {
  const ref = useRef(null);
  function navigate(event) {
    const current = tabs.findIndex((item) => item.id === tab);
    const next = { ArrowLeft: (current + 2) % 3, ArrowRight: (current + 1) % 3, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    change(tabs[next].id);
    ref.current.children[next].focus();
  }
  return <div className="meeting-tabs" ref={ref} role="tablist" aria-label="Meeting views" onKeyDown={navigate}>
    {tabs.map((item) => <button type="button" key={item.id} id={`tab-${item.id}`} role="tab"
      aria-selected={item.id === tab} aria-controls="meeting-view" tabIndex={item.id === tab ? 0 : -1}
      onClick={() => change(item.id)}><Icon name={item.icon} size={17}/>{item.label}</button>)}
  </div>;
}

function ClipPage({ meeting, turn, pending, failed, retry, goBack, openSource }) {
  const seconds = turn?.end != null && turn?.start != null ? turn.end - turn.start : null;
  const duration = seconds > 0 ? `${Number(seconds.toFixed(1))} sec` : 'Duration unavailable';
  return <div className="clip-page">
    <header className="clip-top"><Brand/><a href="./" onClick={goBack}><Icon name="left" size={17}/>Meeting workspace</a></header>
    <main className="clip-main">
      {pending ? <div className="panel"><Empty title="Loading shared moment"/></div>
        : failed ? <div className="panel"><Empty icon="alert" title="Transcript could not load"><button type="button" className="secondary-button" onClick={retry}>Try again</button></Empty></div>
        : !turn ? <div className="panel missing-clip">
          <Empty icon="link" title="Shared moment unavailable"><span>This link does not match a published Relaynote moment.</span>
            <a href="./" onClick={goBack}>Open Relaynote <Icon name="arrow" size={15}/></a></Empty>
        </div> : <>
          <p className="meeting-category">Shared moment</p>
          <h1>{meeting.title}</h1>
          <div className="meeting-meta"><span><Icon name="clock" size={16}/>{duration}</span>
            {turn.start != null && <span>{formatTime(turn.start)} in meeting</span>}
            <span>{meeting.kind}</span>
          </div>
          <section className="panel clip-quote" aria-label="Moment transcript">
            <div className="clip-speaker"><Avatar speaker={turn.speaker} speakers={[turn.speaker]}/><strong>{turn.speaker}</strong></div>
            <blockquote>{turn.text}</blockquote>
            <Player key={`${meeting.id}.${turn.id}`} meeting={meeting} clip={turn}/>
          </section>
          <div className="clip-footer">
            <button type="button" className="secondary-button" onClick={openSource}><Icon name="file" size={16}/>Open in transcript</button>
            {meeting.credit && <CorpusCredit meeting={meeting}/>}
          </div>
        </>}
    </main>
  </div>;
}

function CorpusCredit({ meeting }) {
  return <p className="corpus-credit">
    <a href={meeting.credit}>Berkeley ICSI Meeting Corpus (Bmr019)</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
  </p>;
}

function useCorpus() {
  const [status, setStatus] = useState('loading');
  const [turns, setTurns] = useState(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    loadCorpus(controller.signal).then((data) => {
      setTurns(data);
      setStatus('ready');
    }).catch((error) => {
      if (error.name !== 'AbortError') setStatus('error');
    });
    return () => controller.abort();
  }, [revision]);
  return { turns, status, retry: () => { setStatus('loading'); setRevision((value) => value + 1); } };
}

export default function App() {
  const [workspace, setWorkspace] = useState(() => {
    try { return readWorkspace(window.localStorage); }
    catch { return readWorkspace(null); }
  });
  const workspaceRef = useRef(workspace);
  const [storageWarning, setStorageWarning] = useState(false);
  const [meetingId, setMeetingId] = useState(launch.id);
  const [tab, setTab] = useState('recap');
  const [template, setTemplate] = useState('executive');
  const [target, setTarget] = useState(null);
  const [cue, setCue] = useState(null);
  const [transcriptRevision, setTranscriptRevision] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [clip, setClip] = useState(() => parseClip(window.location.search));
  const { turns: corpusTurns, status: corpusStatus, retry } = useCorpus();

  const publishedMeetings = useMemo(() => seeded.map((meeting) => {
    if (meeting.id === corpus.id) return { ...meeting, turns: corpusTurns };
    return meeting.recap ? meeting : { ...meeting, recap: extractRecap(meeting.turns) };
  }), [corpusTurns]);
  const meetings = useMemo(() => publishedMeetings.concat(workspace.imports), [publishedMeetings, workspace.imports]);
  const meeting = meetings.find((item) => item.id === meetingId) ?? meetings[0];
  const speakers = useMemo(() => [...new Set((meeting.turns ?? []).map((turn) => turn.speaker))], [meeting.turns]);

  useEffect(() => {
    function pop() { setClip(parseClip(window.location.search)); setDialog(null); }
    function shortcut(event) {
      if (!parseClip(window.location.search) && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setDialog({ type: 'search' });
      }
    }
    window.addEventListener('popstate', pop);
    window.addEventListener('keydown', shortcut);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('keydown', shortcut);
    };
  }, []);

  function updateWorkspace(next) {
    workspaceRef.current = next;
    setWorkspace(next);
    try { setStorageWarning(!writeWorkspace(window.localStorage, next)); }
    catch { setStorageWarning(true); }
  }

  function toggle(field, key) {
    updateWorkspace(toggleEntry(workspaceRef.current, field, key));
  }

  function selectMeeting(id) {
    setMeetingId(id);
    setTarget(null);
    if (id !== meetingId) setCue(null);
    setTab('recap');
    setDialog(null);
  }

  function openSource(source, id = meeting.id, resetSearch = true) {
    if (!source) { setTarget(null); return; }
    const next = meetings.find((item) => item.id === id);
    const turn = next?.turns?.find((item) => item.id === source);
    if (!turn) return;
    setMeetingId(id);
    setTab('transcript');
    setTarget({ turnId: turn.id });
    if (turn.start != null) setCue({ meetingId: id, time: turn.start });
    if (resetSearch) setTranscriptRevision((revision) => revision + 1);
    setDialog(null);
  }

  function changeTab(next) {
    setTab(next);
    setTarget(null);
  }

  function importMeeting(title, turns) {
    const imported = {
      id: `local-${crypto.randomUUID?.() ?? Date.now().toString(36)}`,
      title,
      group: 'Imported',
      kind: 'Local transcript',
      local: true,
      turns,
      recap: extractRecap(turns),
    };
    updateWorkspace({ ...workspaceRef.current, imports: [...workspaceRef.current.imports, imported] });
    selectMeeting(imported.id);
  }

  function leaveClip(event) {
    event?.preventDefault();
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    window.history.pushState(null, '', url);
    setClip(null);
  }

  if (clip) {
    const publicMeeting = publishedMeetings.find((item) => item.id === clip.meetingId);
    const turn = publicMeeting?.turns?.find((item) => item.id === clip.turnId);
    return <ClipPage meeting={publicMeeting} turn={turn} goBack={leaveClip} retry={retry}
      pending={publicMeeting?.id === corpus.id && corpusStatus === 'loading'}
      failed={publicMeeting?.id === corpus.id && corpusStatus === 'error'}
      openSource={() => { leaveClip(); openSource(turn.id, publicMeeting.id); }}/>;
  }

  const onImport = () => setDialog({ type: 'import' });
  const libraryProps = { meetings, selected: meeting.id, open: selectMeeting, onImport };
  const close = () => setDialog(null);
  const onShare = (turn) => { if (!meeting.local) setDialog({ type: 'share', turn }); };
  const isCorpus = meeting.id === corpus.id;

  return <div className="app-shell">
    <a className="skip-link" href="#workspace">Skip to meeting</a>
    <aside className="sidebar"><Library {...libraryProps}/></aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-context">
          <button type="button" className="icon-button mobile-menu" aria-label="Open meeting library" onClick={() => setDialog({ type: 'library' })}><Icon name="menu" size={21}/></button>
          <span>Meeting workspace</span><Icon name="chevron" size={14}/><strong>{meeting.group}</strong>
        </div>
        <button type="button" className="global-search" aria-keyshortcuts="Control+K Meta+K" onClick={() => setDialog({ type: 'search' })}>
          <Icon name="search" size={18}/><span>Search meetings</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'}K</kbd>
        </button>
      </header>
      <main id="workspace" className="meeting-main" tabIndex={-1}>
        {storageWarning && <p className="storage-warning" role="status"><Icon name="alert" size={17}/>Browser storage is unavailable. Changes will last for this visit.</p>}
        <header className="meeting-heading">
          <p className="meeting-category">{meeting.group} <span aria-hidden="true"/> {meeting.kind}</p>
          <h1>{meeting.title}</h1>
          <div className="meeting-meta">
            {meeting.date && <span><Icon name="calendar" size={16}/>{meeting.date}</span>}
            {meeting.duration != null && <span><Icon name="clock" size={16}/>{formatTime(meeting.duration)}</span>}
            <span><Icon name="users" size={17}/>{meeting.speakerCount ?? speakers.length} speakers</span>
          </div>
        </header>
        <Player key={meeting.id} meeting={meeting} cue={cue?.meetingId === meeting.id ? cue : null}/>
        <Tabs tab={tab} change={changeTab}/>
        <div className="meeting-grid">
          <section className="meeting-view" role="tabpanel" id="meeting-view" aria-labelledby={`tab-${tab}`} tabIndex={0}>
            {isCorpus && corpusStatus !== 'ready' ? <div className="panel">
              {corpusStatus === 'loading' ? <Empty title="Loading research transcript"/> :
                <Empty icon="alert" title="Research transcript could not load"><button type="button" className="secondary-button" onClick={retry}>Try again</button></Empty>}
            </div> : <>
              {tab === 'recap' && <Recap {...{ meeting, template, setTemplate }} onJump={openSource}/>}
              {tab === 'transcript' && <Transcript key={`${meeting.id}.${transcriptRevision}`} {...{ meeting, speakers, target, onShare }}
                saved={workspace.saved} onJump={(source) => openSource(source, meeting.id, false)} onSave={(key) => toggle('saved', key)}/>}
              {tab === 'highlights' && <Highlights {...{ meeting, onShare }} saved={workspace.saved} onJump={openSource} onSave={(key) => toggle('saved', key)}/>}
            </>}
          </section>
          <FollowUps {...{ meeting, speakers }} done={workspace.done} onToggle={(key) => toggle('done', key)} onJump={openSource}/>
        </div>
        {meeting.credit && <CorpusCredit meeting={meeting}/>}
      </main>
    </div>
    {dialog?.type === 'search' && <SearchDialog {...{ meetings, close, corpusStatus }} openResult={(result) =>
      result.turnId ? openSource(result.turnId, result.meetingId) : selectMeeting(result.meetingId)}/>}
    {dialog?.type === 'import' && <ImportDialog close={close} onImport={importMeeting}/>}
    {dialog?.type === 'share' && <ShareDialog {...{ close, meeting }} turn={dialog.turn}
      url={clipUrl(window.location.href, meeting.id, dialog.turn.id)}/>}
    {dialog?.type === 'library' && <Dialog title="Meeting library" close={close} className="library-dialog"><Library {...libraryProps}/></Dialog>}
  </div>;
}

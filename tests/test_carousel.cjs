/* Test carousel behavior against the actual browser-side custom element without third-party dependencies. */
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {join} = require('node:path');
const vm = require('node:vm');

const classes = new Map();
let time = 0, nextId = 0;
const timers = new Map();
const artworkTimers = new Map();
const frames = new Map();
class MockHTMLElement {
  attachShadow() {
    this.shadowRoot = {
      content: '', renders: 0,
      get innerHTML() { return this.content; },
      set innerHTML(value) { this.content = value; this.renders += 1; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
    this.style = {};
    return this.shadowRoot;
  }
  matches() { return false; }
  toggleAttribute(name,on) {
    this.attributes ||= new Set();
    if (on) this.attributes.add(name);
    else this.attributes.delete(name);
  }
}
const env = {
  HTMLElement: MockHTMLElement,
  customElements: {define(name, cls) { classes.set(name, cls); }, get(name) { return classes.get(name); }},
  window: {customCards: [], matchMedia() { return {matches: false}; }},
  document: {hidden: false, createElement() { return {}; }},
  setInterval(fn, duration) { const id = ++nextId; timers.set(id, {fn, duration}); return id; },
  clearInterval(id) { timers.delete(id); },
  setTimeout(fn, delay) { const id = ++nextId; artworkTimers.set(id, {fn, delay}); return id; },
  clearTimeout(id) { artworkTimers.delete(id); },
  requestAnimationFrame(fn) { const id = ++nextId; frames.set(id, fn); return id; },
  cancelAnimationFrame(id) { frames.delete(id); },
  performance: {now: () => time},
  Date: class extends Date { static now() { return wallTime ?? Date.now(); } },
  URL, CSS: {escape: text => text}, console,
};
let wallTime;
const source = readFileSync(join(__dirname, '..', 'custom_components', 'tracearr_ha', 'frontend', 'tracearr-card.js'), 'utf8');
vm.runInNewContext(source, env);
const Card = classes.get('tracearr-streams-card');
const editorPage = (editor,page,options={}) => {
  Object.assign(editor,{_page:page},options);
  editor.render();
  return editor.shadowRoot.innerHTML;
};
assert.ok(Card, 'Lovelace custom element registered');
const music = require('./fixtures/music_streams.json');

const mixedFilters = [
  {...music.plex,id:'song',server_id:'p',username:'Alice',started_at:'2026-01-01T12:00:01Z'},
  {id:'film',media_type:'movie',server_id:'p',username:'Alice',state:'playing',started_at:'2026-01-01T12:00:08Z',
    video_decision:'transcode'},
  {id:'episode',media_type:'episode',server_id:'j',username:'Bob',state:'paused',started_at:'2026-01-01T12:00:04Z'},
  ...['live','photo','trailer','unknown','show',null].map((media_type,i)=>({id:`other-${i}`,media_type,
    server_id:'j',username:'Bob',state:'playing',started_at:`2026-01-01T12:00:0${i+1}Z`})),
];
const filterIds = (card,config) => {
  card.setConfig(config);
  return Array.from(card._streams({streams:mixedFilters}),s=>s.id);
};
test('6C.5 media filters distinguish all, empty, invalid and every public category', () => {
  const card = new Card();
  assert.equal(filterIds(card,{}).length,mixedFilters.length);
  assert.deepEqual(filterIds(card,{filter_media_types:['movie']}),['film']);
  assert.deepEqual(filterIds(card,{filter_media_types:['episode']}),['episode']);
  assert.deepEqual(filterIds(card,{filter_media_types:['track']}),['song']);
  assert.deepEqual(filterIds(card,{filter_media_types:['episode','nope','movie','movie']}),['film','episode']);
  assert.equal(filterIds(card,{filter_media_types:['other']}).filter(id=>id.startsWith('other-')).length,6);
  assert.deepEqual(filterIds(card,{filter_media_types:[]}),[]);
  for (const invalid of [null,{},'track',['nope'],[null,{}]]) {
    assert.equal(filterIds(card,{filter_media_types:invalid}).length,mixedFilters.length);
  }
  assert.deepEqual(filterIds(card,{filter_media_types:['episode','other'],filter_server:'j',filter_user:'Bob',
    show_paused:false,filter_transcode:'unknown'}).sort(),['other-0','other-1','other-2','other-3','other-4','other-5']);
  const visible = card._streams({streams:mixedFilters});
  assert.equal(card._streamSummary(visible).total,6);
  assert.match(card._header(visible),/6 flux/);
});

test('6E.5.1 preserves the unknown-only fallback except after an explicit exclusion', () => {
  const card=new Card();
  assert.equal(filterIds(card,{filter_media_types:["future_type"]}).length,mixedFilters.length);
  assert.deepEqual(filterIds(card,{filter_media_types:["future_type"],filter_media_types_explicit:true}),[]);
  assert.deepEqual(filterIds(card,{filter_media_types:["future_type","track"],filter_media_types_explicit:true}),["song"]);
  assert.equal(filterIds(card,{filter_media_types_explicit:true}).length,mixedFilters.length);
});
test('6C.5 individual automatic and explicit selection respect media filters without replacing a target', () => {
  const card = new (classes.get('tracearr-stream-card'))();
  const filter_media_types = ['track'];
  assert.deepEqual(filterIds(card,{filter_media_types}),['song']);
  assert.deepEqual(filterIds(card,{filter_media_types,selection:'stream',stream_id:'film'}),[]);
  assert.deepEqual(filterIds(card,{filter_media_types,selection:'stream',stream_id:'song',filter_server:'wrong'}),['song']);
  assert.deepEqual(filterIds(card,{filter_media_types,selection:'account',selected_account:'p:Alice'}),['song']);
  assert.deepEqual(filterIds(card,{filter_media_types,selection:'server',selected_server:'j'}),[]);
  assert.deepEqual(filterIds(card,{filter_media_types,filter_transcode:'video'}),[]);
});
test('6C.5 editor renders the five settings, safely normalizes and round-trips additive keys', () => {
  for (const type of ['custom:tracearr-stream-card','custom:tracearr-streams-card']) {
    const Editor = classes.get('tracearr-card-editor'), editor = new Editor();
    editor.setConfig({type,show_year:false,filter_media_types:['track','bad','track'],
      music_field_order:'year,nope,artist,year',music_field_visibility:{year:false,disc_number:true,album:'false'},
      music_badge_order:'container,channels,container,unknown',music_badge_visibility:{container:true,channels:false,nope:true}});
    const html = editor.shadowRoot.innerHTML + editorPage(editor,"metadata",{_metadata:"track"}) + editorPage(editor,"details",{_details:"music"});
    assert.match(html,/data-media-type="track" checked/);
    assert.doesNotMatch(html,/data-media-type="movie" checked/);
    assert.match(html,/data-music-field="disc_number" checked/);
    assert.match(html,/data-music-badge="container" checked/);
    assert.match(html,/data-preview="music"/);
    assert.ok(!editor._config.movie_show_year && !editor._config.series_show_year);
    assert.equal(editor._config.music_field_order,'year,artist,title,album,track_number,disc_number');
    assert.equal(editor._config.music_badge_order,'container,channels,audio_format,audio_codec,sample_rate,audio_bitrate');
    assert.equal(JSON.stringify(editor._config.music_field_visibility),'{"year":false,"disc_number":true}');
    assert.equal(JSON.stringify(editor._config.music_badge_visibility),'{"channels":false,"container":true}');
    const restored = new Editor();
    restored.setConfig(JSON.parse(JSON.stringify(editor._config)));
    assert.equal(restored.shadowRoot.innerHTML + editorPage(restored,"metadata",{_metadata:"track"}) +
      editorPage(restored,"details",{_details:"music"}),html);
    restored._page="home";
    restored.setConfig({type,filter_media_types:[]});
    assert.equal((restored.shadowRoot.innerHTML.match(/data-media-type="[^"]+" checked/g)||[]).length,0);
    restored.setConfig({type});
    assert.equal((restored.shadowRoot.innerHTML.match(/data-media-type="[^"]+" checked/g)||[]).length,4);
    assert.equal(restored._config.filter_media_types,undefined);
  }
});
test('6C.5 filter reconfiguration keeps the carousel anchor available for the next render', () => {
  const card = new Card();
  card.setConfig({mode:'carousel',entry_id:'fixture'});
  card._carouselIndex = 2;
  card.setConfig({mode:'carousel',entry_id:'fixture',filter_media_types:['track']});
  assert.equal(card._carouselIndex,2);
  card.setConfig({mode:'carousel',entry_id:'different',filter_media_types:['movie']});
  assert.equal(card._carouselIndex,0);
});
test('6C.5 music preview fields and badges have the same markup as the actual card', () => {
  const example = {
    media_type:'track',server_type:'jellyfin',media_title:'Signal de minuit',artist_name:'Studio Sillage',
    album_name:'Atlas nocturne',year:2024,track_number:3,disc_number:1,
    audio_decision:'transcode',is_transcode:true,source_audio_codec:'FLAC',stream_audio_codec:'AAC',
    source_audio_channels:2,source_audio_details:{sampleRate:44100,bitrate:902},stream_audio_details:{channels:2},
    transcode_info:{sourceContainer:'FLAC',streamContainer:'MPEGTS'},
  };
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    const config = {type:`custom:${type}`,music_field_order:'artist,album,title',
      music_field_visibility:{track_number:true,title:false},music_badge_order:'container,channels',
      music_badge_visibility:{container:true,sample_rate:false},technical_badge_style:'technical',
      show_poster:false,show_avatar:false,show_health:false,show_server:false,show_device:false};
    const editor = new (classes.get('tracearr-card-editor'))(), card = new (classes.get(type))();
    editor.setConfig(config);
    card.setConfig(config);
    const actual = card._streamCard({}, {...example,id:'preview',state:'playing'});
    assert.ok(actual.includes(editor._musicPreview('fields').replace(/^<div[^>]*>|<\/div>$/g,'')));
    const technical = editor._musicPreview('badges').replace(/^<div[^>]*>|<\/div>$/g,'');
    assert.ok(actual.includes(technical));
    assert.deepEqual(Object.keys(badges(technical)),['container','channels','audio_format']);
  }
});

for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
  const panel = (row, config={}) => {
    const card = new (classes.get(type))();
    card.setConfig({show_end_time:true, ...config});
    return card._streamCard({},row);
  };
  test(`6C.4 ${type}: musical metadata, timing and square fallback`, () => {
    const row = {...music.plex,year:2024,poster_url:null};
    const html = panel(row,{movie_show_title:false,series_show_year:false});
    assert.match(html,/class="title"[^>]*>Interlude<\/div>/);
    assert.match(html,/class="subtitle music-artist"[^>]*>Artiste A<\/div>/);
    assert.match(html,/class="subtitle music-album"[^>]*>Album A · 2024<\/div>/);
    assert.match(html,/poster-wrap music-cover/);
    assert.match(html,/class="poster empty music-placeholder"/);
    assert.match(html,/class="time-remaining"/);
    assert.doesNotMatch(html,/time-end|Piste 3|Disque 1|Vidéo :/);
    const invalid = panel({...row,media_title:' <A> ',artist_name:{},album_name:' ',year:0,
      track_number:-1,disc_number:'2',duration_ms:null,progress_ms:3000,state:'paused'},
      {music_field_visibility:{track_number:true,disc_number:true}});
    assert.match(invalid,/&lt;A&gt;<\/div>/);
    assert.match(invalid,/time-current[^>]*>0:03/);
    assert.match(invalid,/class="time-paused">En pause/);
    assert.doesNotMatch(invalid,/music-artist|music-album|time-end|time-remaining|Piste|Disque|class="progress"/);
    const absentPosition = panel({...row,progress_ms:null});
    assert.doesNotMatch(absentPosition,/time-current|time-remaining|class="progress"/);
    const ordered = panel(row,{music_field_order:'artist,title,album,year,track_number,disc_number',
      music_field_visibility:{artist:false,album:false,track_number:true,disc_number:true}});
    assert.match(ordered,/>2024 · Piste 3 · Disque 1</);
    assert.doesNotMatch(ordered,/Artiste A|Album A/);
    const movie = panel({...row,media_type:'movie'},{show_year:false});
    assert.match(movie,/class="poster-wrap"/);
    assert.match(movie,/Fin à/);
    assert.doesNotMatch(movie,/music-cover|music-placeholder|2024/);
  });
  test(`6C.4 ${type}: five styles, localized sampling and confirmed audio transitions`, () => {
    for (const style of ['classic','premium','cinema','minimal','technical']) {
      const row = {...music.plex,source_audio_details:{sampleRate:44100,bitrate:813}};
      const direct = panel(row,{technical_badge_style:style,show_bitrate:true});
      assert.match(direct,new RegExp(`technical tech-${style}`));
      assert.deepEqual(badges(direct).audio_format,['FLAC']);
      assert.deepEqual(badges(direct).sample_rate,['44,1 kHz']);
      assert.deepEqual(badges(direct).channels,['2.0']);
      assert.ok(badges(direct).bitrate);
      assert.doesNotMatch(direct,/data-tech="(?:audio_bitrate|container|audio_codec)"|Vidéo :/);
      const jf = {...music.jellyfin,source_audio_details:{sampleRate:96000,bitrate:902},
        source_audio_channels:2,transcode_info:{sourceContainer:'FLAC',streamContainer:'MPEGTS'},
        stream_audio_details:{...music.jellyfin.stream_audio_details,sampleRate:32000,bitrate:191}};
      const opts = {technical_badge_style:style,technical_badge_layout:'separate',
        music_badge_visibility:{audio_bitrate:true,container:true}};
      const compare = panel(jf,{...opts,technical_transcode_mode:'source_to_destination'});
      assert.deepEqual(badges(compare).audio_format,['FLAC','AAC']);
      assert.deepEqual(badges(compare).sample_rate,['96 kHz']);
      assert.deepEqual(badges(compare).audio_bitrate,['902 kb/s']);
      assert.match(compare,/source ; destination inconnue/);
      assert.doesNotMatch(compare,/32 kHz|191 kb\/s|Hi.Res/);
      const destination = panel(jf,{...opts,technical_transcode_mode:'destination'});
      assert.deepEqual(badges(destination).audio_format,['AAC']);
      assert.doesNotMatch(destination,/data-tech="(?:sample_rate|audio_bitrate|audio_codec)"/);
      const unknown = panel({...jf,stream_audio_codec:'FLAC',stream_audio_details:{}},opts);
      assert.deepEqual(badges(unknown).audio_format,['FLAC']);
      assert.doesNotMatch(panel({...jf,server_type:'plex'},opts),/96 kHz|902 kb\/s/);
      assert.doesNotMatch(panel({...row,source_audio_details:{sampleRate:'44100'}},opts),/data-tech="sample_rate"/);
    }
  });
}

test('6C.3: music never counts as video in either card or in existing transcode filters', () => {
  const {plex,jellyfin,emby} = music;
  const movie = {...plex,id:'movie',media_type:'movie',video_decision:'transcode',bitrate:2000};
  const episode = {...movie,id:'episode',media_type:'episode',audio_decision:'transcode'};
  const bothReported = {...jellyfin,id:'music-both-reported',video_decision:'transcode'};
  const videoOnly = {...emby,id:'music-video-only',is_transcode:false};
  const streams = [plex,jellyfin,emby,movie,episode,bothReported,videoOnly];
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    const card = new (classes.get(type))();
    card.setConfig({show_paused:true});
    const total = card._streamSummary(streams);
    assert.deepEqual(
      [total.total,total.direct,total.video,total.audio,total.both,total.unknown,total.transcodes,total.paused,total.bandwidth],
      [7,1,1,2,1,2,5,2,5224]);
    card.setConfig({show_paused:true,filter_transcode:'audio'});
    const visible = card._streams({streams});
    assert.equal(visible.length,type === 'tracearr-stream-card' ? 1 : 2);
    assert.ok(visible.every(s => s.media_type === 'track' && s.audio_decision === 'transcode'));
    card.setConfig({show_paused:true,filter_transcode:'both'});
    assert.equal(card._streams({streams}).map(s=>s.id).join(','),'episode');
  }
});

test('6C.3: same-track REST enrichment does not reset music clock; track switch and repeat do', () => {
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    const card = new (classes.get(type))();
    const old = {...music.plex,progress_ms:3900};
    const first = card._syncPosition(old,0);
    assert.equal(card._syncPosition({...old,media_id:null},1000),first);
    assert.equal(card._positionAt(first,1000),4900);
    const next = {...old,rating_key:'102',progress_ms:100};
    assert.equal(card._positionAt(card._syncPosition(next,1100),1100),100);
    assert.equal(card._positionAt(card._syncPosition({...next,started_at:'2026-11-27T12:00:12.000Z',progress_ms:0},1200),1200),0);
    assert.equal(card._positionAt(card._syncPosition({...old,id:'new-session',progress_ms:50},1300),1300),50);
  }
});

test('6C.3.B P2.3: a missing music key cannot hide the next track from either clock', () => {
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    const card = new (classes.get(type))();
    const a = {...music.plex,media_id:null,progress_ms:3600};
    const clock = card._syncPosition(a,0);
    assert.equal(card._syncPosition({...a,rating_key:null},100),clock);
    const b = {...a,rating_key:'102',progress_ms:100};
    assert.equal(card._positionAt(card._syncPosition(b,200),200),100);
  }
});

test('6C.3.B P3 duration: a same-track correction preserves the known clock', () => {
  const card = new Card();
  const a = {...music.plex,progress_ms:3600};
  const clock = card._syncPosition(a,0);
  assert.equal(card._syncPosition({...a,duration_ms:35000},200),clock);
  assert.equal(card._positionAt(clock,200),3800);
  assert.equal(clock.duration,35000);
  const movie = {...a,id:'movie',media_type:'movie'};
  const historical = card._syncPosition(movie,0);
  assert.notEqual(card._syncPosition({...movie,duration_ms:35000},200),historical);
});

for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
  for (const returningKey of ['101','102']) {
    test(`6C.3.D ${type}: duration and missing key, then ${returningKey}`, () => {
      const card = new (classes.get(type))();
      const a = {...music.plex,media_id:null,progress_ms:3600};
      card._syncPosition(a,0);
      const partial = {...a,duration_ms:35000,rating_key:null};
      const clock = card._syncPosition(partial,1000);
      assert.equal(card._positionAt(clock,1000),4600);
      assert.equal(clock.identity.key,'101');
      const next = {...partial,rating_key:returningKey,progress_ms:returningKey === '101' ? 3600 : 100};
      assert.equal(card._positionAt(card._syncPosition(next,1100),1100),returningKey === '101' ? 4700 : 100);
    });
  }
  test(`6C.3.D ${type}: reanchor after stale without discarding evidence`, () => {
    const card = new (classes.get(type))();
    const a = {...music.plex,media_id:null,progress_ms:3600};
    card._syncPosition(a,0);
    card._syncPosition(a,500,true);
    const partial = {...a,duration_ms:35000,rating_key:null};
    const restored = card._syncPosition(partial,1000);
    assert.equal(card._positionAt(restored,1000),3600); // deliberate REST catch-up
    assert.equal(restored.identity.key,'101');
    const next = {...partial,rating_key:'102',progress_ms:100};
    assert.equal(card._positionAt(card._syncPosition(next,1100),1100),100);
  });
  test(`6C.3.D ${type}: shortened duration, pause, seek and repeat`, () => {
    const card = new (classes.get(type))();
    const a = {...music.plex,media_id:null,progress_ms:18000,duration_ms:35000};
    const clock = card._syncPosition(a,0);
    clock.lastRendered = card._positionAt(clock,1000);
    const partial = {...a,state:'paused',duration_ms:12000,rating_key:null};
    const paused = card._syncPosition(partial,1100);
    assert.equal(paused.lastRendered,12000);
    assert.equal(card._positionAt(paused,2200),12000);
    const seek = {...partial,progress_ms:200,duration_ms:36000};
    assert.equal(card._positionAt(card._syncPosition(seek,2500),3000),200);
    const resumed = card._syncPosition({...seek,state:'playing'},3100);
    assert.equal(card._positionAt(resumed,3500),600);
    const repeat = {...a,started_at:'2026-01-01T12:05:00Z',progress_ms:50};
    assert.equal(card._positionAt(card._syncPosition(repeat,3600),3600),50);
    for (const media_type of ['movie','episode']) {
      const video = {...a,media_type,id:'video'};
      card._syncPosition(video,0);
      const corrected = card._syncPosition({...video,duration_ms:55000},1000);
      assert.equal(card._positionAt(corrected,1000),18000);
    }
  });
}

test('6C.3.B P3 bitrate: a negative sample is absent, not an audio badge', () => {
  const card = new Card();
  card.setConfig({show_bitrate:true});
  const row = {...music.plex,bitrate:-350};
  assert.equal(card._scopedBitrate(row),null);
  assert.equal(card._streamSummary([row]).bandwidth,0);
  assert.equal(card._scopedBitrate({...row,bitrate:0}),0);
  assert.equal(card._scopedBitrate({...row,bitrate:250}),250);
});

test('6C.3: a reused music session signs a distinct poster URL and ignores the old signature', async () => {
  const card = new Card();
  card.setConfig({show_poster:true,show_avatar:false});
  const signedProjection = stream => ({...stream,
    poster_revision:createHash('sha256').update(stream.poster_url).digest('hex')});
  const first = signedProjection(music.plex);
  const second = signedProjection({...first,rating_key:'102',poster_url:first.poster_url.replace('101','102')});
  const entry = {id:'fictional-entry'};
  const pending = [], painted = [];
  card.isConnected = true;
  card._applyArtwork = (...args) => painted.push(args);
  card._hass = {connection:{sendMessagePromise:({path})=>new Promise(resolve=>pending.push({path,resolve}))}};
  card._pruneArtwork(entry,[first]);
  card._image(entry,first,'poster');
  card._pruneArtwork(entry,[second]);
  card._image(entry,second,'poster');
  assert.notEqual(pending[0].path,pending[1].path); // HA signer/browser cache must distinguish the sources.
  assert.ok(pending[0].path.endsWith(`?rev=${first.poster_revision}`));
  assert.ok(pending[1].path.endsWith(`?rev=${second.poster_revision}`));
  assert.ok(pending.every(({path}) => !path.includes('images/proxy')));
  pending[0].resolve({path:`${pending[0].path}&authSig=old-fixture`});
  pending[1].resolve({path:`${pending[1].path}&authSig=new-fixture`});
  await Promise.resolve();
  assert.equal(painted.length,1);
  assert.match(painted[0][2],/new-fixture$/);
});

test('6C.3: video is inapplicable to every existing badge style on tracks only', () => {
  const atypical = {...music.emby,video_decision:'transcode',resolution:'4K',
    source_video_width:3840,source_video_height:2160,source_video_details:{dynamicRange:'Dolby Vision'},
    source_video_codec:'HEVC',stream_video_codec:'H264',stream_video_codec_display:'H.264',
    source_audio_codec:'FLAC',stream_audio_codec:'AAC',stream_audio_codec_display:'AAC'};
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    for (const style of [undefined,'classic','premium','cinema','minimal','technical']) {
      const card = new (classes.get(type))();
      card.setConfig({show_quality:true,show_codecs:true,show_transcode_icons:true,
        show_avatar:false,show_poster:false,
        ...(style && {technical_badge_style:style,technical_transcode_mode:'source_to_destination',
          technical_badge_visibility:{hdr:true}})});
      const track = card._streamCard({},atypical);
      assert.match(track,/Audio : Inconnu/);
      assert.doesNotMatch(track,/Vidéo :|data-tech="(?:video_codec|hdr|resolution)"|4K|H\.264|→/);
      const video = card._streamCard({}, {...atypical,media_type:'movie'});
      assert.match(video,/Vidéo : Transcodage/);
      assert.match(video,/4K|H\.264|data-tech="(?:video_codec|hdr|resolution)"/);
    }
  }
});

function technicalPanel(config, stream={}, type='tracearr-streams-card') {
  const card = new (classes.get(type))();
  card.setConfig({show_server:false,show_device:false,show_poster:false,show_avatar:false,
    show_codecs:true,...config});
  const html = card._streamCard({}, {id:'technical',state:'paused',...stream});
  return html.match(/<div class="meta">.*<\/div>(?=\s*<\/div>)/)?.[0] || '';
}

const techFixture = {
  resolution:'4K',source_video_width:3840,source_video_height:2160,
  source_video_details:{dynamicRange:'HDR10+'},source_video_codec:'HEVC',
  source_audio_codec:'truehd',source_audio_details:{atmos:true},source_audio_channels:8,
  transcode_info:{sourceContainer:'mkv',streamContainer:'mp4'},is_transcode:true,
  video_decision:'transcode',audio_decision:'copy',
  stream_video_codec:'h264',stream_video_codec_display:'H.264',stream_audio_codec_display:'TrueHD',
  stream_video_details:{width:1920,height:1080},
};

test('6E.4 initializes only graphical creation, and an unrelated edit preserves the raw YAML', () => {
  for (const tag of ['tracearr-streams-card','tracearr-stream-card']) {
    const Editor=classes.get('tracearr-card-editor'), editor=new Editor(), card=new (classes.get(tag))();
    const historical=Object.freeze({type:`custom:${tag}`,compact:true,show_paused:false,filter_media_types:Object.freeze([]),
      grid_options:{columns:6},visibility:[{condition:'screen'}],aliases:{alice:'Alice'},external:{retained:true},
      technical_badge_style:"premium",music_badge_order:"container,audio_format"});
    editor.setConfig(historical);
    let emitted=0;
    editor._emit=()=>{emitted++;};
    editorPage(editor,"styles");
    editor.hass={language:"en"};
    assert.equal(emitted,0);
    assert.doesNotMatch(editor.shadowRoot.innerHTML,/name="transcode"[^>]+checked/);
    editor._edit({font_size:17});
    assert.deepEqual({...editor._raw},{...historical,font_size:17});
    assert.equal(emitted,1);
    card.setConfig(historical);
    assert.equal(card._config.technical_transcode_mode,undefined);
    assert.equal(card._config.badge_harmonization,undefined);
    const initial=card.constructor.getStubConfig();
    assert.equal(initial.audio_separation.video,true);
    assert.equal(initial.audio_separation.music,true);
    assert.equal(initial.badge_harmonization,true);
    assert.equal(initial.badge_styles.common,"premium");
    assert.equal(initial.technical_transcode_mode,"source_to_destination");
    assert.equal(initial.show_transcode_icons,true);
  }
});

test('6E.4 conversion lightning needs an opted-in, explicit comparison and a confirmed changed track', () => {
  const config={badge_harmonization:true,technical_transcode_mode:'source_to_destination'};
  const count=html=>(html.match(/class="tech-conversion"/g)||[]).length;
  assert.ok(count(technicalPanel(config,techFixture))>=1);
  const remux={...techFixture,is_transcode:false,video_decision:'copy',audio_decision:'directplay'};
  assert.equal(count(technicalPanel(config,remux)),0);
  assert.match(technicalPanel(config,remux),/data-tech="container"[^>]*.*aria-hidden="true">→/);
  assert.equal(count(technicalPanel({...config,technical_transcode_mode:'destination'},techFixture)),0);
  assert.equal(count(technicalPanel({technical_badge_style:'premium',technical_transcode_mode:'source_to_destination'},techFixture)),0);
  const unknown={...techFixture,stream_video_details:null,stream_video_codec:null,stream_video_codec_display:null};
  assert.equal(count(technicalPanel(config,unknown)),0);
  const identical={...techFixture,stream_video_details:{width:3840,height:2160},stream_video_codec:'HEVC',stream_video_codec_display:'HEVC'};
  assert.equal(count(technicalPanel(config,identical)),0);
  assert.equal(count(technicalPanel(config,{...techFixture,video_decision:null})),0);
  assert.equal(count(technicalPanel(config,{...remux,transcode_info:{...remux.transcode_info,containerDecision:'transcode'}})),0);
  assert.equal(count(technicalPanel(config,{...remux,is_transcode:true,transcode_info:{...remux.transcode_info,containerDecision:'transcode'}})),1);
});

test('6E.4 music stream bitrate shares visibility and retains the historical last slot when omitted', () => {
  const card=new Card();
  const stream={...music.jellyfin,bitrate:1200};
  const fields=()=>Array.from(card._streamCard({},stream).matchAll(/data-tech="([^"]+)"/g),m=>m[1]);
  card.setConfig({show_bitrate:true,music_badge_order:"channels,container"});
  assert.equal(fields().at(-1),"bitrate");
  assert.doesNotMatch(card._config.music_badge_order,/(?:^|,)bitrate(?:,|$)/);
  card.setConfig({show_bitrate:true,music_badge_order:"bitrate,channels,bitrate",technical_badge_layout:"separate"});
  assert.equal(fields()[0],"bitrate");
  assert.equal(fields().filter(x=>x==="bitrate").length,1);
  card.setConfig({show_bitrate:false,music_badge_order:"bitrate,channels"});
  assert.ok(!fields().includes("bitrate"));
});

// Projection of formatActiveStream (raw codecs + public display fields and
// nested track details), with fictitious identity and track measurements.
const atmosphere = {
  server_type:'plex', is_transcode:true, video_decision:'copy', audio_decision:'transcode',
  resolution:'4K', source_video_width:3840, source_video_height:2160,
  source_video_codec:'HEVC', stream_video_codec:'HEVC',
  source_video_details:{dynamicRange:'Dolby Vision'},
  source_audio_codec:'EAC3', source_audio_codec_display:'EAC3',
  source_audio_details:{atmos:true,profile:'dolby digital plus + dolby atmos',bitrate:768},
  source_audio_channels:2, audio_channels_display:'Stereo',
  stream_audio_codec:'AAC', stream_audio_codec_display:'AAC', stream_audio_details:{channels:2,bitrate:256},
  transcode_info:{sourceContainer:'MKV',streamContainer:'MP4',containerDecision:'transcode'},
  bitrate:8000,
};
const badges = html => Object.fromEntries([...html.matchAll(/data-tech="([^"]+)"[^>]+>(.*?)(?=<span class="tech-badge|<\/div>|$)/g)]
  .map(([,key,body])=>[key,[...body.matchAll(/<strong>(.*?)<\/strong>/g)].map(([,label])=>label)]));

for (const media_type of ['movie','episode','track']) {
  test(`6E.6.B strict audio visibility and known outputs in ${media_type}`, () => {
    const scope=media_type==='track'?'music':'video';
    const visibility=scope==='music'?'music_badge_visibility':'technical_badge_visibility';
    const panel=(fixture,mode,format,codec,strict=true)=>technicalPanel({
      badge_harmonization:true,technical_badge_style:'premium',technical_transcode_mode:mode,
      audio_separation:{[scope]:strict},
      [visibility]:{audio_format:format,audio_codec:codec,container:true},
    },{media_type,server_type:'jellyfin',transcode_info:{sourceContainer:'FLAC'},...fixture});
    const opts=['destination','source_to_destination',undefined];
    const direct=(source_audio_codec,profile)=>({source_audio_codec,source_audio_details:{profile},audio_decision:'directplay'});
    for (const [codecIn,profile,formatText,codecText] of [
      ['opus',null,null,'OPUS'],['aac',null,null,'AAC'],['flac',null,null,'FLAC'],
      ['truehd','Dolby Atmos','ATMOS','TRUEHD'],['eac3','Atmos','ATMOS','E-AC-3'],
      ['dts-hd ma','DTS:X','DTS:X','DTS-HD MA'],['DTS:X','DTS:X','DTS:X',null],
      [null,'DTS:X','DTS:X',null],[null,null,null,null],['aac','Stereo',null,'AAC'],
    ]) for (const mode of opts) for (const format of [true,false]) for (const codec of [true,false]) {
      const result=badges(panel(direct(codecIn,profile),mode,format,codec));
      assert.deepEqual(result.audio_format,format&&formatText?[formatText]:undefined);
      assert.deepEqual(result.audio_codec,codec&&codecText?[codecText]:undefined);
      assert.deepEqual(result.container,['FLAC']);
    }
    const conversion={...direct('truehd','Atmos'),is_transcode:true,audio_decision:'transcode',stream_audio_codec:'aac'};
    for (const mode of opts.slice(0,2)) for (const format of [true,false]) for (const codec of [true,false]) {
      const compare=mode==='source_to_destination';
      const html=panel(conversion,mode,format,codec), result=badges(html);
      assert.deepEqual(result.audio_format,compare&&format?(codec?['ATMOS']:['ATMOS','AAC']):undefined);
      assert.deepEqual(result.audio_codec,codec?(compare?['TRUEHD','AAC']:['AAC']):undefined);
      assert.equal((html.match(/class="tech-conversion"/g)||[]).length,compare&&(format||codec)?1:0);
    }
    const unknown={...conversion,stream_audio_codec:'truehd'};
    assert.deepEqual(badges(panel(unknown,'source_to_destination',true,true)).audio_format,['ATMOS']);
    assert.deepEqual(badges(panel(unknown,'source_to_destination',true,true)).audio_codec,['TRUEHD']);
    assert.match(panel(unknown,'source_to_destination',true,true),/destination inconnue/);
    assert.equal(badges(panel(unknown,'destination',true,true)).audio_codec,undefined);
    assert.deepEqual(badges(panel(direct('opus'),undefined,true,false,false)).audio_format,['OPUS']);
    assert.equal(badges(panel(direct('opus'),undefined,true,false)).audio_format,undefined);
    if (scope==="video") assert.match(panel(direct('aac','LC'),'source_to_destination',false,true),/Advanced Audio Coding \(LC\)/);
  });
}

test('6E.6.B Classic activation switches only the selected audio group to the block',()=>{
  const editor=new (classes.get('tracearr-card-editor'))();
  const cfg={type:'custom:tracearr-streams-card',audio_separation:{music:false,future:true},show_codecs:true};
  editor.setConfig(cfg);
  editor._emit=()=>{};
  assert.match(editorPage(editor,'details'),/data-separate-audio/);
  editor._edit(editor._audioPatch({},'video'),undefined,false);
  assert.deepEqual(JSON.parse(JSON.stringify(editor._raw)),{...cfg,audio_separation:{...cfg.audio_separation,video:true}});
  assert.match(editorPage(editor,'details'),/data-tech-visible="audio_format"/);
  assert.doesNotMatch(editorPage(editor,'details'),/data-separate-audio/);
  const opts=editor._raw;
  assert.deepEqual(badges(technicalPanel(opts,{media_type:'live',source_audio_codec:'opus',audio_decision:'directplay'})).audio_codec,['OPUS']);
});

for (const style of ['classic','premium','cinema','minimal','technical']) {
  test(`6D.4 ${style}: audio visibility, grouping and unchanged video`, () => {
    for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
      for (const mode of ['destination','source_to_destination']) for (const layout of ['compact','separate']) {
        for (const format of [true,false]) for (const codec of [true,false]) {
          const html = technicalPanel({technical_badge_style:style,technical_transcode_mode:mode,
            technical_badge_layout:layout,show_bitrate:true,
            technical_badge_visibility:{audio_format:format,audio_codec:codec,hdr:true,channels:true}},atmosphere,type);
          const result = badges(html), compare = mode === 'source_to_destination';
          assert.deepEqual(result.hdr,['DV']);
          assert.deepEqual(result.resolution,['4K']);
          assert.deepEqual(result.video_codec,['HEVC']);
          assert.deepEqual(result.channels,['2.0']);
          assert.deepEqual(result.bitrate,['8.0 Mb/s']);
          assert.deepEqual(result.audio_format,format ? (compare ? ['ATMOS','AAC'] : ['AAC']) : undefined);
          assert.deepEqual(result.audio_codec,codec && !format ?
            (compare ? ['E-AC-3','AAC'] : ['AAC']) : undefined);
          assert.doesNotMatch(html,/>[^<]*(?:source|src\.|dolby digital plus \+ dolby atmos)[^<]*</i);
          if (compare && format && codec && style === 'technical') {
            assert.match(html,/>ATMOS<\/strong><span class="tech-detail">E-AC-3</);
            assert.match(html,/dolby digital plus \+ dolby atmos/i); // Tooltip retains the profile.
          }
        }
      }
    }
  });
}

test('6D.4: video, audio and container trust are independent', () => {
  const config = {technical_badge_style:'technical',technical_transcode_mode:'destination'};
  const comparison = {...config,technical_transcode_mode:'source_to_destination'};
  for (const [hdr,output,codec] of [['Dolby Vision','SDR','HEVC'],['Dolby Vision','HDR10','AV1'],['HDR10+','HDR10','HEVC']]) {
    const stream = {...atmosphere,video_decision:'transcode',audio_decision:'copy',
      source_video_details:{dynamicRange:hdr},source_video_codec:codec,stream_video_codec:'H264',
      stream_video_details:{width:1920,height:1080,dynamicRange:output}};
    assert.deepEqual(badges(technicalPanel(config,stream)).resolution,['1080p']);
    assert.deepEqual(badges(technicalPanel(comparison,stream)).video_codec,[codec,'H.264']);
    assert.deepEqual(badges(technicalPanel(comparison,stream)).resolution,['4K','1080p']);
    assert.equal(badges(technicalPanel(config,stream)).hdr,undefined); // Public output HDR is not independently confirmed.
    assert.deepEqual(badges(technicalPanel(comparison,stream)).hdr,[hdr === 'Dolby Vision' ? 'DV' : hdr]);
    assert.deepEqual(badges(technicalPanel(config,stream)).audio_format,['ATMOS']);
    for (const audio_decision of ['copy','transcode']) {
      const both = {...stream,audio_decision,source_audio_codec:'TRUEHD',source_audio_details:{},stream_audio_codec:'AC3',
        source_audio_channels:8,audio_channels_display:'7.1',stream_video_codec:codec};
      const after = badges(technicalPanel(config,both));
      assert.equal(after.video_codec,undefined); // Equal raw codec is an adapter fallback as well as a possible true result.
      assert.deepEqual(after.resolution,['1080p']);
      assert.deepEqual(after.audio_format,[audio_decision === 'copy' ? 'TRUEHD' : 'AC-3']);
      if (audio_decision === 'transcode') {
        assert.deepEqual(badges(technicalPanel(comparison,both)).channels,['7.1','2.0']);
        assert.deepEqual(badges(technicalPanel(comparison,both)).audio_format,['TRUEHD','AC-3']);
      }
    }
  }
  const remux = {...atmosphere,is_transcode:false,video_decision:'copy',audio_decision:'copy'};
  assert.deepEqual(badges(technicalPanel(comparison,remux)).container,['MKV','MP4']);
  assert.deepEqual(badges(technicalPanel(comparison,remux)).audio_format,['ATMOS']);
  const direct = {...remux,video_decision:'directplay',audio_decision:'directplay',transcode_info:{sourceContainer:'MKV'}};
  assert.deepEqual(badges(technicalPanel(config,direct)).container,['MKV']);
  const dts = {...atmosphere,source_audio_codec:'DTS-HD MA',source_audio_details:{}};
  assert.deepEqual(badges(technicalPanel(comparison,dts)).audio_format,['DTS-HD MA','AAC']);
  const unknown = {...atmosphere,stream_audio_codec:'EAC3',stream_audio_codec_display:'EAC3',
    stream_audio_details:null,transcode_info:{sourceContainer:'MKV'}};
  assert.equal(badges(technicalPanel(config,unknown)).channels,undefined);
  assert.equal(badges(technicalPanel(config,unknown)).container,undefined);
  assert.equal(badges(technicalPanel(config,unknown)).audio_format,undefined);
  assert.equal(badges(technicalPanel(config,unknown)).audio_codec,undefined);
  const fallback = technicalPanel(comparison,unknown);
  assert.deepEqual(badges(fallback).audio_format,['ATMOS']);
  assert.match(fallback,/Dolby Atmos \(E-AC-3[^)]*\) \(source ; destination inconnue\)/);
  assert.doesNotMatch(fallback,/→/);
});

test('6D.6: format falls back to the codec, without inventing a destination', () => {
  for (const mode of ['destination','source_to_destination']) for (const format of [true,false]) for (const codec of [true,false]) {
    const config = {technical_badge_style:'premium',technical_transcode_mode:mode,
      technical_badge_visibility:{audio_format:format,audio_codec:codec}};
    const compare = mode === 'source_to_destination';
    const samples = [
      [{...atmosphere,source_audio_codec:'TRUEHD',stream_audio_codec:'AC3'}, ['ATMOS','AC-3'], ['TRUEHD','AC-3']],
      [{...atmosphere,source_audio_codec:'DTS-HD MA',source_audio_details:{},stream_audio_codec:'AAC'},
        ['DTS-HD MA','AAC'], ['DTS-HD MA','AAC']],
      [{...atmosphere,audio_decision:'copy',video_decision:'transcode',
        source_audio_codec:'AAC',source_audio_details:{},stream_audio_codec:'AAC'}, ['AAC'], ['AAC']],
      [{...atmosphere,is_transcode:false,audio_decision:'directplay',video_decision:'directplay',
        source_audio_codec:'AAC',source_audio_details:{},stream_audio_codec:'AAC'}, ['AAC'], ['AAC']],
      [{...atmosphere,is_transcode:false,audio_decision:'directplay',video_decision:'directplay',
        stream_audio_codec:'EAC3'}, ['ATMOS'], ['E-AC-3']],
      [{...atmosphere,source_audio_codec:'AAC',source_audio_details:{},stream_audio_codec:'AAC'},
        compare ? ['AAC'] : [], compare ? ['AAC'] : []],
    ];
    for (const [stream, rich, precise] of samples) {
      const result = badges(technicalPanel(config,stream));
      const visible = list => list.length ? compare ? list : list.slice(-1) : undefined;
      assert.deepEqual(result.audio_format,format ? visible(rich) : undefined);
      assert.deepEqual(result.audio_codec,codec && !format ? visible(precise) : undefined);
      assert.deepEqual(result.channels,['2.0']);
    }
    const premium = {...atmosphere,stream_audio_codec:'DTS:X'};
    assert.deepEqual(badges(technicalPanel(config,premium)).audio_format,
      format ? (compare ? ['ATMOS','DTS:X'] : ['DTS:X']) : undefined);
  }
  const styled = technicalPanel({technical_badge_style:'premium',technical_badge_layout:'separate',
    technical_transcode_mode:'source_to_destination', technical_badge_order:'audio_codec,channels,audio_format',
    technical_badge_custom_colors:{atmos:'#283849',aac:'#5599cc'}},atmosphere);
  assert.match(styled,/data-tech="channels".*data-tech="audio_format".*--tech-color:#283849.*--tech-color:#5599cc/);
  assert.doesNotMatch(styled,/data-tech="audio_codec"/);
});

test('6B classic preserves the exact footer markup and historical ordering', () => {
  const config = {show_bitrate:true,footer_field_order:'codecs,bitrate,quality'};
  const stream = {...techFixture,bitrate:4500};
  const expected = '<div class="meta"><span>H.264 / TrueHD</span><span aria-hidden="true">·</span><span class="chip">4.5 Mb/s</span><span aria-hidden="true">·</span><span class="chip">4K</span></div>';
  assert.equal(technicalPanel(config,stream),expected);
  assert.equal(technicalPanel({...config,technical_badge_style:'classic',technical_badge_layout:'compact'},stream,
    'tracearr-stream-card'),expected);
  assert.equal(technicalPanel({show_quality:false,show_codecs:false},stream),'');
});

test('6B four enhanced styles share the same formats and only Technical shows available details', () => {
  for (const style of ['premium','cinema','minimal','technical']) {
    const html = technicalPanel({technical_badge_style:style},techFixture);
    assert.match(html,new RegExp(`technical tech-${style}`));
    for (const label of ['4K','HDR10\\+','H\\.264','ATMOS','TRUEHD','7\\.1','MKV']) assert.match(html,new RegExp(`>${label}</strong>`));
    assert.equal(html.includes('<span class="tech-detail">3840 × 2160'),style==='technical');
    assert.doesNotMatch(html,/data-tech="bitrate"|<span class="tech-detail"><\/span>/);
  }
});

test('6B.2 Technical describes known formats without inventing details', () => {
  const stream = {...techFixture,source_video_details:{dynamicRange:'HDR10+',profile:'Main 10'},
    stream_video_codec:null,stream_video_codec_display:null};
  const html = technicalPanel({technical_badge_style:'technical'},stream);
  for (const detail of ['HDR dynamique','Main 10','Sans perte','Canaux','Matroska','3840 × 2160']) {
    assert.ok(html.includes(`<span class="tech-detail">${detail}</span>`),detail);
  }
  const fallback = technicalPanel({technical_badge_style:'technical'},{...stream,
    source_video_details:{dynamicRange:'HDR10+'},source_audio_codec:'Uncatalogued',resolution:'4K',source_video_width:null});
  assert.match(fallback,/>HEVC<\/strong><span class="tech-detail">H\.265<\/span>/);
  assert.doesNotMatch(fallback,/×|>Uncatalogued<\/strong><span/);
});

test('6B.2 unknown output has no visible source label or comparison arrow in any style', () => {
  for (const style of ['classic','premium','cinema','minimal','technical']) for (const mode of ['destination','source_to_destination']) {
    const config = {technical_badge_style:style,technical_transcode_mode:mode,
      technical_badge_visibility:{hdr:true}};
    const stream = {...techFixture,stream_video_details:null,stream_video_codec:null,stream_video_codec_display:null,
      transcode_info:null};
    for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
      const html = technicalPanel(config,stream,type);
      if (mode === 'destination') assert.doesNotMatch(html,/data-tech="(?:resolution|hdr|video_codec)"/);
      else {
        assert.match(html,/4K Ultra HD .*destination inconnue/);
        assert.match(html,/HDR10\+ \(source ; destination inconnue\)/);
      }
      assert.doesNotMatch(html,/>[^<]*(?:source|src\.)[^<]*<|→/i);
    }
  }
});

test('6B matches explicit premium formats only; unknown text is neutral and escaped', () => {
  const config = {technical_badge_style:'premium'};
  for (const codec of ['TRUEHD','E-AC-3','DTS']) {
    const html = technicalPanel(config,{resolution:'4K',source_video_codec:'HEVC',
      source_video_details:{dynamicRange:'HDR'},source_audio_codec:codec});
    assert.match(html,/>HDR<\/strong>/);
    assert.doesNotMatch(html,/ATMOS|DTS:X|Dolby Vision|HDR10/);
    assert.ok(badges(html).audio_format);
  }
  const html = technicalPanel(config,{source_audio_codec:'DTS',source_audio_details:{profile:'DTS:X'},
    source_video_details:{dynamicRange:'Dolby Vision'},source_video_codec:'<img onerror="x">'});
  assert.match(html,/>DTS:X<\/strong>/);
  assert.match(html,/>DV<\/strong>/);
  assert.match(html,/--tech-color:#8894a3[^>]*><span class="tech-part"><strong>&lt;img onerror=&quot;x&quot;&gt;/);
  assert.doesNotMatch(html,/<img/);
  assert.equal(technicalPanel(config,{stream_video_codec:'*',source_audio_channels:0,source_video_details:{dynamicRange:'Unknown'}}),'');
});

test('6B scopes colors to known format IDs and retains them when disabled', () => {
  const card = new Card();
  const config = {technical_badge_style:'cinema',technical_badge_custom_colors:{'4k':'#FFFFFF',hdr10plus:'red',hevc:'#ff0000;border:0',bogus:'#222222'}};
  card.setConfig(config);
  assert.deepEqual(JSON.parse(JSON.stringify(card._config.technical_badge_custom_colors)),{'4k':'#ffffff'});
  assert.match(technicalPanel(config,techFixture),/--tech-color:#ffffff;--tech-contrast:#000000/);
  const disabled = {...config,technical_badge_colors:false};
  assert.doesNotMatch(technicalPanel(disabled,techFixture),/--tech-color:#ffffff/);
  card.setConfig(disabled);
  assert.equal(card._config.technical_badge_custom_colors['4k'],'#ffffff');
  assert.match(technicalPanel({...config,technical_badge_custom_colors:{}},techFixture),/--tech-color:#dcab40/);
  const compare = technicalPanel({...config,technical_transcode_mode:'source_to_destination',
    technical_badge_custom_colors:{'4k':'#ffffff','1080p':'#000000'}},techFixture);
  assert.match(compare,/--tech-color:#ffffff;--tech-contrast:#000000".*<strong>4K<.*→.*--tech-color:#000000;--tech-contrast:#FFFFFF".*<strong>1080p</);
});

test('6B category switches inherit the old toggles and layouts omit empty groups', () => {
  const config = {technical_badge_style:'premium',technical_badge_order:'container,channels,video_codec,resolution',
    show_codecs:false,show_quality:false,technical_badge_visibility:{video_codec:true,hdr:false,audio_format:false}};
  const compact = technicalPanel(config,techFixture);
  assert.match(compact,/data-layout="compact".*data-tech="container".*data-tech="channels".*data-tech="video_codec"/);
  assert.doesNotMatch(compact,/data-tech-group|data-tech="resolution"|data-tech="audio_codec"|data-tech="hdr"/);
  const separate = technicalPanel({...config,technical_badge_layout:'separate',
    technical_badge_visibility:{...config.technical_badge_visibility,channels:false}},techFixture);
  assert.match(separate,/data-layout="separate".*data-tech-group="general".*data-tech-group="video"/);
  assert.doesNotMatch(separate,/data-tech-group="audio"/);
});

test('6B transcodes compare confirmed output and distinguish unknown destinations visibly', () => {
  const config = {technical_badge_style:'technical',technical_transcode_mode:'source_to_destination'};
  const stream = {...techFixture,audio_decision:'transcode',stream_audio_codec:'eac3',
    stream_audio_details:{channels:6},stream_video_details:{...techFixture.stream_video_details,dynamicRange:'SDR'}};
  const comparison = technicalPanel(config,stream);
  assert.match(comparison,/Full HD.*<strong>4K<\/strong>.*→.*<strong>1080p<\/strong>/);
  assert.match(comparison,/Dolby Atmos \(TRUEHD\) → Dolby Digital Plus/);
  assert.match(comparison,/Surround 7\.1 → Surround 5\.1/);
  assert.match(comparison,/Matroska → MPEG-4 Part 14/);
  assert.match(comparison,/HDR10\+ \(source ; destination inconnue\)/);
  assert.doesNotMatch(comparison,/>SDR<\/strong>|→\s*<\/strong>/);
  const destination = technicalPanel({...config,technical_transcode_mode:'destination'},stream);
  assert.doesNotMatch(destination,/→|<strong>4K|<strong>TRUEHD|<strong>7\.1|<strong>MKV/);
  assert.match(destination,/<strong>1080p<.*<strong>E-AC-3<.*<strong>5\.1</);
  for (const server_type of ['plex','jellyfin','emby']) {
    const equal = technicalPanel(config,{...stream,server_type,stream_video_codec:'h265',
      stream_audio_codec:'truehd',stream_video_details:null,stream_audio_details:{channels:8},transcode_info:null});
    assert.doesNotMatch(equal,/→/);
    assert.match(equal,/H\.265 \/ HEVC \(source ; destination inconnue\)/);
    assert.match(equal,/Dolby Atmos \(TRUEHD\) \(source ; destination inconnue\)/);
    assert.match(equal,/Surround 7\.1" title="Canaux audio : Surround 7\.1"/);
  }
  const direct = technicalPanel(config,{...stream,is_transcode:false,video_decision:'directplay',audio_decision:'directplay',
    transcode_info:{sourceContainer:'mkv'}});
  assert.match(direct,/<strong>4K<.*<strong>HEVC<.*<strong>ATMOS<\/strong><span class="tech-detail">TRUEHD</);
  assert.doesNotMatch(direct,/→|tech-source|<strong>1080p/);
});

test('6B preview and both cards use identical badge markup from the saved config', () => {
  const Editor = classes.get('tracearr-card-editor');
  const config = {technical_badge_style:'technical',technical_badge_layout:'separate',technical_transcode_mode:'source_to_destination',
    technical_badge_custom_colors:{'1080p':'#aabbcc'},show_codecs:true,show_server:false,show_device:false,grid_options:{columns:4}};
  const editor = new Editor();
  editor.setConfig(JSON.parse(JSON.stringify(config)));
  const preview = editor._technicalPreview().match(/<div class="meta">.*<\/div>(?=<\/div>)/)[0];
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    const example = {...techFixture,source_audio_codec:'eac3',audio_decision:'transcode',
      stream_audio_details:{channels:2},stream_audio_codec:'aac',stream_audio_codec_display:'AAC'};
    assert.equal(technicalPanel(editor._config,example,type),preview);
  }
  assert.match(editorPage(editor,"styles"),/data-section="styles"/);
  assert.match(editor.shadowRoot.innerHTML,/data-subdetail="technical-colors"/);
  assert.deepEqual(editor._config.grid_options,{columns:4});
  editor.hass = {language:'en'};
  assert.match(editor.shadowRoot.innerHTML,/Destination only/);
  assert.match(editor._technicalPreview(),/Dynamic range \(HDR \/ SDR\)/);
  assert.match(editor._technicalPreview(),/>Dynamic HDR</);
  assert.match(editor._technicalPreview(),/Dolby Atmos \(E-AC-3\) → Advanced Audio Coding/);
  assert.doesNotMatch(editor._technicalPreview(),/>[^<]*source[^<]*</i);
  editor.setConfig({...config,technical_transcode_mode:'destination'});
  assert.doesNotMatch(editor._technicalPreview(),/data-tech="(?:hdr|audio_codec)"|>ATMOS<\/strong>/);
  assert.deepEqual(badges(editor._technicalPreview()).audio_format,['AAC']);
  assert.match(editorPage(editor,"details"),/Audio format: a specific format/);
  editor.setConfig({...config,technical_badge_style:'classic'});
  assert.doesNotMatch(editorPage(editor,"styles"),/data-field="technical_badge_colors"/);
  assert.equal(editor._config.technical_badge_custom_colors['1080p'],'#aabbcc');
});

test('A10 freezes the last displayed clocks only on complete outage and reanchors on recovery', () => {
  for (const type of ['tracearr-streams-card', 'tracearr-stream-card']) {
    const card = new (classes.get(type))();
    time = 0;
    card.isConnected = true;
    card.setConfig({mode:'list', show_progress:true, show_end_time:true, show_remaining:true,
      show_header:false, show_poster:false, show_avatar:false});
    const stream = {id:'a',state:'playing',progress_ms:5000,duration_ms:120000,media_title:'Fixture'};
    const entry = {id:'a', name:'Source A',streams:[stream]};
    const publish = (connected, sse_connected, extra={}) => {
      card._payload = {entries:[{...entry, connected, sse_connected,...extra}, {id:'b',connected:true}]};
      card.render();
      return card.shadowRoot.innerHTML;
    };
    publish(true,true);
    assert.doesNotMatch(publish(false,true), /<[^>]*>Tracearr indisponible/);
    assert.notEqual(card._tick,null);
    assert.doesNotMatch(publish(true,false), /<[^>]*>Tracearr indisponible/);
    for (let cycle=0; cycle<2; cycle++) {
      const clock = card._positions.get('a');
      const frozen = clock.lastRendered;
      const html = publish(false,false);
      assert.match(html,/Tracearr indisponible — données non actualisées.*Source A/);
      assert.match(html,/Non actualisé/);
      assert.doesNotMatch(html,/Fin à |En pause/);
      assert.equal(card._tick,null);
      time += 3000;
      assert.equal(card._positionAt(card._positions.get('a')),frozen);
      // HTTP success alone is insufficient if the streams snapshot was discarded.
      assert.match(publish(true,false,{streams_stale:true}),/Tracearr indisponible — données non actualisées/);
      assert.equal(card._positionAt(card._positions.get('a')),frozen);
      assert.match(publish(false,false,{streams:[]}),/>Fixture</);
      assert.equal(card._positions.size,1,'unconfirmed stop cannot retire the last known panel');
      stream.progress_ms = cycle ? 40000 : 2000;
      const recovered = publish(true,false,{streams_stale:false});
      assert.match(recovered,/Fin à /);
      assert.doesNotMatch(recovered,/Non actualisé/);
      assert.equal(card._positions.get('a').lastRendered,stream.progress_ms);
      assert.notEqual(card._tick,null);
    }
    stream.state = 'paused';
    publish(true,true);
    const paused = card._positions.get('a').lastRendered;
    const stale = publish(false,false);
    assert.match(stale,/En pause/);
    assert.match(stale,/Non actualisé/);
    time += 3000;
    assert.equal(card._positionAt(card._positions.get('a')),paused);
    assert.equal(card._tick,null);
    entry.streams = [];
    publish(true,false);
    assert.equal(card._positions.size,0);
    assert.equal(card._staleStreams,null);
    card.disconnectedCallback();
    assert.equal(card._tick,null);
  }
});

test('A10 reports only the selected source even when empty, without overriding healthy empty modes', () => {
  for (const type of ['tracearr-streams-card', 'tracearr-stream-card']) {
    for (const empty_mode of ['hide','header_only','message']) {
      const card = new (classes.get(type))();
      card.isConnected = true;
      const a = {id:'a',name:'Source A',connected:false,sse_connected:false,streams:[]};
      const b = {id:'b',name:'Source B',connected:false,sse_connected:true,streams:[]};
      card._payload = {entries:[a,b]};
      card.setConfig({entry_id:'a',show_header:false,empty_mode,empty_message:'Aucun film'});
      assert.notEqual(card.style.display,'none');
      assert.match(card.shadowRoot.innerHTML,/role="status"[^>]*>Tracearr indisponible — données non actualisées.*Source A/);
      assert.doesNotMatch(card.shadowRoot.innerHTML,/>Aucun film/);
      card.setConfig({entry_id:'b',show_header:false,empty_mode,empty_message:'Aucun film'});
      assert.doesNotMatch(card.shadowRoot.innerHTML,/>Tracearr indisponible/);
      assert.equal(card.style.display === 'none',empty_mode === 'hide');
      assert.equal(card.shadowRoot.innerHTML.includes('>Aucun film'),empty_mode === 'message');
      // No HA payload is not evidence of a Tracearr outage.
      card._payload = {entries:[]};
      card.render();
      assert.doesNotMatch(card.shadowRoot.innerHTML,/>Tracearr indisponible/);
      card.disconnectedCallback();
    }
  }
});

function setup({count=3, visible=1, effect='none', duration=600}={}) {
  const card = new Card();
  const animations = [];
  const cards = Array.from({length:count}, (_,i) => ({
    offsetLeft: i * 110, dataset:{session:`s${i+1}`},
    getBoundingClientRect() { return {width:100}; },
    animate(keyframes, opts) { animations.push({card:i, keyframes, opts}); },
  }));
  const listeners = [];
  const carousel = {
    cards, style: {}, scrollLeft: 0, clientWidth: visible*110-10,
    querySelectorAll(selector) { return selector === '.stream' ? cards : []; },
    addEventListener(event, fn) { listeners.push({event, fn}); },
  };
  card.isConnected = true;
  card._config = {...card._config, mode:'carousel', carousel_visible:visible,
    carousel_transition:effect, carousel_transition_speed:duration, carousel_autoplay:true};
  card.shadowRoot.querySelector = selector => {
    if (selector === '.streams.carousel') return carousel;
    if (selector === 'ha-card') return card.shadowRoot.renders ? {} : null;
    return null;
  };
  return {card,carousel,cards,animations,listeners};
}
function flushFrame(at) {
  time = at;
  const jobs = [...frames.values()];
  frames.clear();
  for (const job of jobs) job(time);
}

test('autoplay advances through all items and wraps to first (instead of jumping back)', () => {
  const {card, carousel, cards} = setup({count:3});
  card._setTimers(cards);
  const timer = [...timers.values()].filter(t => t.duration === 7000).at(-1);
  assert.ok(timer, 'autoplay timer configured');
  for (const [index, left] of [[1,110],[2,220],[0,0],[1,110]]) {
    timer.fn();
    assert.equal(card._carouselIndex, index);
    assert.equal(carousel.scrollLeft, left);
  }
  card.disconnectedCallback();
});

test('carousel honors multiple visible slides and wraps only after last complete view', () => {
  const {card,carousel} = setup({count:4, visible:2});
  for (const index of [1,2,0]) {
    card._scroll(1);
    assert.equal(card._carouselIndex, index);
    assert.equal(carousel.scrollLeft, index*110);
  }
  card._scroll(-1);
  assert.equal(card._carouselIndex, 2);
});

test('transition effects fade, zoom and 3D flip use configured duration', () => {
  for (const effect of ['fade','zoom','flip']) {
    const {card,animations} = setup({count:3, visible:2, effect, duration:1250});
    card._scroll(1);
    assert.equal(card._carouselIndex, 1);
    assert.equal(animations.length,2);
    assert.equal(animations[0].opts.duration,1250);
    assert.ok(animations[0].keyframes[0].opacity < 1);
  }
});

test('slide transition animates scroll at chosen speed', () => {
  time = 0;
  const {card,carousel} = setup({count:3, effect:'slide',duration:600});
  card._scroll(1);
  assert.equal(card._carouselAnimating,true);
  flushFrame(300);
  assert.ok(carousel.scrollLeft > 0 && carousel.scrollLeft < 110);
  flushFrame(600);
  assert.equal(carousel.scrollLeft,110);
  assert.equal(card._carouselAnimating,false);
  assert.equal(carousel.style.scrollSnapType,'');
});

test('disconnect cancels pending carousel frames and Web Animations', () => {
  const slide = setup({effect:'slide'});
  slide.card._scroll(1);
  const frame = slide.card._carouselFrame;
  assert.ok(frames.has(frame));
  slide.card.disconnectedCallback();
  assert.ok(!frames.has(frame));
  assert.equal(slide.carousel.style.scrollSnapType,'');

  const fade = setup({effect:'fade'});
  let cancelled = 0;
  fade.cards[1].animate = () => ({
    addEventListener() {},
    cancel() { cancelled++; },
  });
  fade.card._scroll(1);
  assert.equal(fade.card._carouselEffects.size,1);
  fade.card.disconnectedCallback();
  assert.equal(cancelled,1);
  assert.equal(fade.card._carouselEffects.size,0);
});

test('progress-only SSE updates preserve carousel DOM, index and scroll position', () => {
  time = 0;
  const {card,carousel} = setup({count:2});
  const stream = {id:'s1', username:'Alice',server_id:'x',server_name:'Plex',server_type:'plex',media_type:'movie',
    media_title:'Test',state:'playing',started_at:'2026-11-03T10:00:00Z',progress_ms:1000,duration_ms:100000};
  const entry = {id:'tracearr',connected:true,streams:[stream],stats:{total:1},servers:[]};
  card._payload = {entries:[entry]};
  card._config = {...card._config, mode:'carousel',carousel_visible:1,show_poster:false,show_avatar:false};
  card.render();
  const before = card.shadowRoot.renders;
  card._carouselIndex = 1;
  carousel.scrollLeft = 110;
  time = 2000;
  stream.progress_ms = 2800; // slightly stale compared to 3000ms local clock
  card.render();
  assert.equal(card.shadowRoot.renders,before);
  assert.equal(card._carouselIndex,1);
  assert.equal(carousel.scrollLeft,110);
  assert.ok(card._positions.get('s1').progress >= 2950, 'SSE does not reset playback to stale position');
});

test('stream left-edge colors match Plex, Jellyfin and Emby brand themes', () => {
  const {card} = setup();
  card._config = {...card._config,show_poster:false,show_avatar:false};
  for (const [server,color] of [['plex','#E5A00D'],['jellyfin','#AA5CC3'],['emby','#52B54B']]) {
    const html = card._streamCard(null,{id:'1', username:'x', server_type:server,
      media_title:'Movie', media_type:'movie',state:'playing',progress_ms:0,duration_ms:10000});
    assert.ok(html.includes(`--stream-accent:${color}`), `${server} has its own accent`);
  }
});

test('carousel never renders a native scroll bar, even with an old saved false value', () => {
  const {card} = setup();
  card._config = {...card._config, mode:'carousel',carousel_hide_scrollbar:false,show_poster:false,show_avatar:false};
  card.render();
  assert.match(card.shadowRoot.innerHTML, /streams carousel/);
  assert.match(card.shadowRoot.innerHTML, /\.streams\.carousel::\-webkit-scrollbar \{ display:none/);
  assert.match(card.shadowRoot.innerHTML, /scrollbar-width:none/);
});


test('responsive carousel advances even when CSS displays one item on narrow cards', () => {
  const {card,carousel} = setup({count:3, visible:2});
  carousel.clientWidth = 100; // container query collapses to a single visible card
  card._scroll(1);
  card._scroll(1);
  assert.equal(card._carouselIndex,2);
  assert.equal(carousel.scrollLeft,220);
  card._scroll(1);
  assert.equal(card._carouselIndex,0);
});

test('autoplay remains active while hovering unless pause on hover is opted in', () => {
  const {card,cards} = setup({count:3});
  card.matches = () => true;
  card._setTimers(cards);
  const timer = [...timers.values()].filter(t => t.duration === 7000).at(-1);
  timer.fn();
  assert.equal(card._carouselIndex, 1);
  card._config.carousel_pause_on_hover = true;
  timer.fn();
  assert.equal(card._carouselIndex, 1);
  card.disconnectedCallback();
});


test('video and audio icons indicate independent direct, transcode or unknown states', () => {
  const {card} = setup();
  card._config = {...card._config,show_poster:false,show_avatar:false};
  const base = {id:'abc', username:'x', server_type:'plex',media_title:'Film',media_type:'movie',state:'playing',progress_ms:0,duration_ms:10000};
  let html=card._streamCard(null,{...base,video_decision:'directplay',audio_decision:'transcode',is_transcode:true});
  assert.match(html, /stream-indicator direct.*Vidéo : Lecture directe/s);
  assert.match(html, /stream-indicator transcode.*Audio : Transcodage/s);
  assert.doesNotMatch(html, /chip.*Transcode vidéo/);
  html=card._streamCard(null,{...base,video_decision:null,audio_decision:'copy'});
  assert.match(html, /stream-indicator unknown.*Vidéo : Inconnu/s);
  assert.match(html, /stream-indicator direct.*Audio : Lecture directe/s);
  card._config.show_transcode_icons=false;
  html=card._streamCard(null,{...base,video_decision:'transcode',audio_decision:'transcode'});
  assert.doesNotMatch(html,/media-flags/);
});

test('paused stream overlays poster and keeps remaining time next to elapsed', () => {
  const {card} = setup();
  card._config = {...card._config,show_poster:true,show_avatar:false,show_progress:true,show_remaining:true};
  // Set up fake image proxy avoiding external calls.
  card._image = (_,__,kind)=>kind==='poster'?'https://example.com/affiche.png':'';
  const base = {id:'abc', username:'x', server_type:'plex',media_title:'Film',media_type:'movie',state:'paused',progress_ms:20000,duration_ms:100000};
  let html=card._streamCard(null,base);
  assert.match(html, /poster-paused/);
  assert.match(html, /pause-symbol/);
  assert.match(html, /class="time-paused">En pause/);
  assert.match(html,/class="time-remaining" data-id="abc">-1:20/);
  assert.doesNotMatch(html,/class="stream paused"/);
  card._config.show_remaining=false;
  html=card._streamCard(null,base);
  assert.match(html,/class="time-paused">En pause/);
  assert.doesNotMatch(html,/class="time-remaining"/);
  card._config.show_remaining=true;
  html=card._streamCard(null,{...base,state:'playing'});
  assert.doesNotMatch(html,/poster-paused/);
  assert.match(html,/class="time-remaining"/);
});

test('global palette styles progress and quality badges using theme, server or custom color', () => {
  const {card} = setup();
  card._config = {...card._config,show_poster:false,show_avatar:false,show_quality:true,show_bitrate:true};
  const s={id:'x', username:'x', server_type:'jellyfin',resolution:'4K',bitrate:12000,
    media_title:'Film',media_type:'movie',state:'playing',progress_ms:0,duration_ms:10000};
  let html=card._streamCard(null,s);
  assert.match(html, /--shared-accent:var\(--accent-color,#00BCD4\)/);
  assert.match(html, /--pill-bg:var\(--accent-color,#00BCD4\)/);
  assert.match(html, /--pill-text:#000000/);
  assert.match(html, /class="chip">4K/);
  assert.match(html, /class="chip">12\.0 Mb\/s/);
  card._config.accent_color_mode='server';
  html=card._streamCard(null,s);
  assert.match(html, /--shared-accent:#AA5CC3/);
  assert.match(html, /--pill-text:#000000/); // contrast on Jellyfin violet is slightly better with black
  html=card._streamCard(null,{...s,server_type:'plex'});
  assert.match(html, /--shared-accent:#E5A00D/);
  assert.match(html, /--pill-text:#000000/);
  card._config.accent_color_mode='custom';
  card._config.accent_custom_color='#101820';
  html=card._streamCard(null,s);
  assert.match(html, /--shared-accent:#101820/);
  assert.match(html, /--pill-text:#FFFFFF/);
  card._config.accent_custom_color='#ffed00';
  html=card._streamCard(null,s);
  assert.match(html, /--pill-text:#000000/);
  card._config.accent_custom_color='red;background:url(https://bad.example)';
  html=card._streamCard(null,s);
  assert.match(html, /--shared-accent:#00BCD4/);
  assert.doesNotMatch(html,/bad\.example/);
});

test('header metrics are configurable independently and count only visible sessions', () => {
  const {card}=setup();
  const streams=[
    {id:'1',server_id:'p',server_name:'Plex',server_type:'plex',is_transcode:true,video_decision:'transcode',audio_decision:'copy',bitrate:5000,state:'playing'},
    {id:'2',server_id:'p',server_name:'Plex',server_type:'plex',video_decision:'directplay',audio_decision:'directplay',bitrate:3000,state:'paused'},
    {id:'3',server_id:'j',server_name:'Jellyfin',server_type:'jellyfin',is_transcode:true,video_decision:'transcode',audio_decision:'transcode',bitrate:4000,state:'playing'},
  ];
  card._config={...card._config,title:'Activité multimédia',
    show_header:true, header_show_streams:true,header_show_bandwidth:true,header_show_server_counts:true,
    header_show_video:true,header_show_both:true,header_show_audio:false,header_show_paused:false};
  const html=card._header(streams);
  for(const fragment of ['Activité multimédia','3 flux','Débit : 12.0 Mb/s','Vidéo : 1','Vidéo + audio : 1','Plex : 2','Jellyfin : 1']) {
    assert.ok(html.includes(fragment),fragment);
  }
  assert.doesNotMatch(html, /Audio : 0|Pause : 1/);
  card._config.show_header=false;
  assert.equal(card._header(streams),'');
  card._config.show_header=true;card._config.show_title=false;
  assert.doesNotMatch(card._header(streams),/Activité multimédia/);
});

test('server metrics use server-specific color and custom header colors apply globally', () => {
  const {card}=setup();
  const streams=[{server_id:'p',server_type:'plex',server_name:'Plex',video_decision:'directplay',audio_decision:'directplay'}];
  card._config={...card._config,accent_color_mode:'server',header_show_server_counts:true};
  assert.match(card._header(streams),/Plex : 1/);
  assert.match(card._header(streams),/--pill-bg:#E5A00D;--pill-text:#000000/);
  card._config.accent_color_mode='custom';card._config.accent_custom_color='#001122';
  assert.match(card._header(streams),/--pill-bg:#001122;--pill-text:#FFFFFF/);
});

test('legacy color and summary settings are migrated, and new options win', () => {
  const {card}=setup();
  card.setConfig({show_counter:false,show_transcodes:true,progress_color_mode:'server'});
  assert.equal(card._config.header_show_streams,false);
  assert.equal(card._config.header_show_video,true);
  assert.equal(card._config.header_show_transcodes_total,true);
  assert.equal(card._config.accent_color_mode,'server');
  card.setConfig({accent_color_mode:'custom',accent_custom_color:'#121212',
    progress_color_mode:'server',header_show_video:false,show_transcodes:true});
  assert.equal(card._config.accent_color_mode,'custom');
  assert.equal(card._config.header_show_video,false);
});

test('native ha-card surface, nested stream panel and centered poster survive wrapped footer', () => {
  const {card}=setup();
  card._config={...card._config,show_poster:false,show_avatar:false};
  card.render();
  const html=card.shadowRoot.innerHTML;
  assert.match(html,/ha-card \{ border-radius:var\(--ha-card-border-radius/);
  assert.doesNotMatch(html,/background:transparent!important/);
  assert.match(html,/\.stream \{ position:relative; isolation:isolate; overflow:hidden;[\s\S]*?display:flex; align-items:center/);
  assert.match(html,/\.poster-wrap \{[^}]*align-self:center/s);
  assert.match(html,/\.meta \{[^}]*flex-wrap:wrap/s);
  card._config.stream_surface='transparent';card._renderFingerprint=null;card.render();
  assert.match(card.shadowRoot.innerHTML,/flat-streams/);
});

test('editor keeps layout on the home page and renders header counters as simple checkboxes', () => {
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor.setConfig({type:'custom:tracearr-streams-card'});
  const html=editor.shadowRoot.innerHTML;
  for (const title of ['Lectures et filtres','Apparence','En-tête','Lecteur et progression','Titres et métadonnées',
    'Détails du flux','Styles des badges','Réseau']) assert.ok(html.includes(title),title);
  assert.match(html,/data-section="home"[\s\S]*data-field="mode"[\s\S]*data-page="carousel" aria-disabled="true"/);
  const header=editorPage(editor,"header");
  assert.match(header,/data-badge-detail="streams"/);
  for (const field of ['streams','bandwidth','direct','paused','video','audio','both','transcodes_total','server_counts']) {
    assert.match(header,new RegExp(`<input type="checkbox" data-field="header_show_${field}"`));
  }
  assert.match(header,/Réglages communs/);
  assert.match(editorPage(editor,"appearance"),/data-field="accent_color_mode"/);
  assert.match(editorPage(editor,"details"),/data-field="show_quality"/);
  for (const obsolete of ['Largeur Sections','Hauteur initiale Sections','Hauteur CSS hors Sections','Grille adaptative'])
    assert.ok(!html.includes(obsolete),obsolete);
});

test('native Sections layout owns size regardless of legacy pixel/row settings', () => {
  const {card}=setup();
  const opts=card.getGridOptions();
  assert.equal(opts.rows,"auto");
  assert.equal(opts.min_rows,1);
  assert.equal(opts.max_rows,30);
  card.setConfig({mode:'grid',height:330,grid_rows:7,grid_columns:6,font_size:18});
  assert.equal(card._config.mode,'list');
  for(const removed of ['height','grid_rows','grid_columns','columns'])
    assert.ok(!(removed in card._config),removed);
  card.render();
  assert.doesNotMatch(card.shadowRoot.innerHTML,/height:330px/);
  assert.match(card.shadowRoot.innerHTML,/--tr-font-size:18px/);
  assert.equal(card.getGridOptions().rows,"auto");
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    const item = new (classes.get(type))();
    const grid_options = {columns:6,rows:2};
    item.setConfig({grid_options});
    item.layout = "grid";
    assert.ok(item.attributes.has("data-sections"));
    assert.equal(item.getGridOptions().rows,"auto","HA merges the saved row count, not the card");
    assert.deepEqual(item._config.grid_options,grid_options);
    item.layout = "masonry";
    assert.ok(!item.attributes.has("data-sections"));
    assert.equal(item.getCardSize(),5);
  }
});

test('arrows can be hidden but carousel keyboard controls and dragging remain supported', () => {
  const {card,carousel,listeners}=setup({count:3,visible:1,effect:'none'});
  card._config.carousel_show_arrows=false;
  card._config.carousel_mouse_drag=true;
  const classes=new Set();
  carousel.classList={add:c=>classes.add(c),remove:c=>classes.delete(c)};
  carousel.setPointerCapture=()=>{};
  carousel.hasPointerCapture=()=>false;
  card.render();
  const get = name => listeners.find(l=>l.event===name).fn;
  get('pointerdown')({pointerType:'mouse',button:0,clientX:220,pointerId:1});
  assert.ok(classes.has('is-dragging'));
  get('pointermove')({clientX:100,preventDefault:()=>{}});
  assert.equal(carousel.scrollLeft,120);
  get('pointerup')({pointerId:1});
  assert.equal(card._carouselIndex,1);
  assert.equal(carousel.scrollLeft,110);
  assert.ok(!classes.has('is-dragging'));
  get('keydown')({key:'ArrowRight',preventDefault:()=>{}});
  assert.equal(card._carouselIndex,2);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/data-step="-1"/);
});

test('focused carousel keeps arrow keys when buttons and mouse drag are disabled', () => {
  const {card,carousel,listeners}=setup();
  card.setConfig({mode:'carousel',carousel_show_arrows:false,carousel_mouse_drag:false,carousel_transition:'none'});
  const keydown = listeners.find(l => l.event === 'keydown')?.fn;
  assert.ok(keydown, 'keyboard handler attached independently of drag');
  assert.ok(listeners.every(({event}) => !event.startsWith('pointer')));
  let prevented = 0;
  for (const key of ['ArrowRight','a','ArrowLeft']) {
    keydown({key,preventDefault:() => prevented++});
    assert.equal(carousel.scrollLeft, key === 'ArrowLeft' ? 0 : 110);
  }
  assert.equal(prevented, 2);
});


test('irregular SSE samples keep elapsed and remaining times monotonic and nearly one second per second', () => {
  time = 0;
  const {card} = setup();
  const stream = {id:'video', started_at:'2026-11-03T17:30:00Z', media_title:'Film',
    state:'playing', progress_ms:2_928_000, duration_ms:6_880_000};
  card._syncPosition(stream);
  let last = 2_928_000;
  // Reproduces samples arriving every 2s with irregular, sometimes stale source positions.
  const jitter = [0,-800,600,-1700,900,-1100,1400,-650,800,-1900,1000];
  for (let sec=1; sec<=20; sec++) {
    time = sec*1000;
    if (sec % 2 === 0) {
      stream.progress_ms = 2_928_000 + sec*1000 + jitter[sec/2];
      card._syncPosition(stream);
    }
    const clock = card._positions.get('video');
    const shown = card._positionAt(clock);
    const change = shown-last;
    assert.ok(change >= 0, `not moving backwards at ${sec}s: ${change}`);
    assert.ok(change > 700 && change < 1300, `steady seconds at ${sec}s: ${change}`);
    assert.ok(6_880_000-shown <= 6_880_000-last, `remaining time does not increase at ${sec}s`);
    clock.lastRendered = shown;
    last = shown;
  }
});

test('pause freezes countdown, resume continues smoothly, and a new session resets the clock', () => {
  time = 0;
  const {card} = setup();
  const s = {id:'p', started_at:'start1', media_title:'A', state:'playing', progress_ms:60000,duration_ms:120000};
  card._syncPosition(s);
  time = 3000;
  s.state = 'paused'; s.progress_ms=62100;
  card._syncPosition(s);
  const frozen=card._positionAt(card._positions.get('p'));
  time=9000;
  s.progress_ms=62500;
  card._syncPosition(s);
  assert.equal(card._positionAt(card._positions.get('p')),frozen);
  s.state='playing';s.progress_ms=63100;
  card._syncPosition(s);
  time=10000;
  assert.ok(card._positionAt(card._positions.get('p')) > frozen + 700);
  s.started_at='start2';s.media_title='B';s.progress_ms=1500;
  card._syncPosition(s);
  assert.equal(card._positionAt(card._positions.get('p')),1500);
});

test('actual seek forward or backward causes intentional jumps, unlike jitter', () => {
  time = 0;
  const {card} = setup();
  const stream={id:'s',started_at:'A',media_title:'Test',state:'playing',progress_ms:50000,duration_ms:240000};
  card._syncPosition(stream);
  time=2000;stream.progress_ms=51700;card._syncPosition(stream);
  card._positions.get('s').lastRendered = card._positionAt(card._positions.get('s'));
  time=4000;stream.progress_ms=20000;
  card._syncPosition(stream);
  assert.equal(card._positionAt(card._positions.get('s')),20000);
  assert.equal(card._positions.get('s').lastRendered,20000);
  time=5000;stream.progress_ms=90000;
  card._syncPosition(stream);
  assert.equal(card._positionAt(card._positions.get('s')),90000);
});

test('progress clock uses monotonic time and a 250ms UI tick', () => {
  const {card} = setup();
  card._setTimers([]);
  assert.equal(card._tick,null);
  card._setTimers([{state:'playing',duration_ms:10000}]);
  assert.equal(timers.get(card._tick).duration,250);
  card._setTimers([{state:'paused',duration_ms:10000}]);
  assert.equal(card._tick,null);
  card.disconnectedCallback();
});


test('movie title and year are independent of TV year and may be reordered', () => {
  const {card}=setup();
  const movie={id:'film',media_type:'movie',media_title:'Le Voyage',year:2026};
  const episode={id:'tv',media_type:'episode',show_title:'Ma série',media_title:'Pilote',
    season_number:2,episode_number:4,year:2024};
  assert.deepEqual(Array.from(card._mediaFields(movie), x=>x.text), ['Le Voyage','2026']);
  assert.deepEqual(Array.from(card._mediaFields(episode), x=>x.text), ['Ma série','S02','E04','Pilote','2024']);
  card._config.movie_show_year=false;
  card._config.series_show_year=true;
  assert.ok(!card._mediaMarkup(movie).includes('2026'));
  assert.match(card._mediaMarkup(episode),/2024/);
  card._config.series_show_episode_title=false;
  assert.ok(!card._mediaMarkup(episode).includes('Pilote'));
  card._config.series_show_title=false;
  assert.ok(!card._mediaMarkup(episode).includes('Ma série'));
  card._config.series_show_season=false;
  card._config.series_show_episode_number=false;
  assert.ok(!card._mediaMarkup(episode).includes('S02E04'));
  assert.match(card._mediaMarkup(episode),/class="title" title="2024"/);
  card._config.movie_show_title=false;
  assert.equal(card._mediaMarkup(movie),'');
});

test('custom title, episode and year order works with short and long season formats', () => {
  const {card}=setup();
  const s={id:'tv',media_type:'episode',show_title:'Les Lacs',media_title:'Rencontre',year:2022,
    season_number:1,episode_number:7};
  card._config.series_episode_style='long';
  card._config.series_field_order='year,episode,series,season';
  assert.deepEqual(Array.from(card._mediaFields(s), x=>x.text),
    ['2022','Rencontre','Les Lacs','Saison 1','Épisode 7']);
  let html=card._mediaMarkup(s);
  assert.match(html,/class="title" title="2022"/);
  assert.match(html,/Rencontre · Les Lacs · Saison 1 · Épisode 7/);
  card._config.series_field_order='season,year,season,invalid,episode,series';
  assert.deepEqual(Array.from(card._mediaFields(s), x=>x.text),
    ['Saison 1','2022','Rencontre','Les Lacs','Épisode 7']);
  card._config.series_episode_style='short';
  card._config.series_field_order='season,episode_number,year,episode,series';
  assert.match(card._mediaMarkup(s),/S01E07/);
  card._config.movie_field_order='year,title';
  assert.deepEqual(Array.from(card._mediaFields({media_type:'movie',media_title:'Dune',year:2021}), x=>x.text),
    ['2021','Dune']);
});

test('header metric badge color can differ from global palette with accessible contrast', () => {
  const {card}=setup();
  const entries=[{server_id:'p',server_name:'Plex',server_type:'plex',media_type:'movie'}];
  card._config={...card._config, header_show_server_counts:true,
    accent_color_mode:'server', header_badge_color_mode:'custom',header_badge_custom_color:'#202020'};
  let html=card._header(entries);
  assert.match(html,/--pill-bg:#202020;--pill-text:#FFFFFF/g);
  card._config.header_badge_color_mode='server';
  html=card._header(entries);
  assert.match(html,/Plex : 1/);
  assert.match(html,/--pill-bg:#E5A00D;--pill-text:#000000/);
  card._config.header_badge_color_mode='theme';
  html=card._header(entries);
  assert.doesNotMatch(html,/--pill-bg:#E5A00D/);
});

test('legacy show_year migrates to independent movie and series year settings', () => {
  const {card}=setup();
  card.setConfig({show_year:false});
  assert.equal(card._config.movie_show_year,false);
  assert.equal(card._config.series_show_year,false);
  card.setConfig({show_year:false,movie_show_year:true});
  assert.equal(card._config.movie_show_year,true);
  assert.equal(card._config.series_show_year,false);
});

test('media editor exposes individual toggles and reorder buttons', () => {
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor.setConfig({type:'custom:tracearr-streams-card',header_badge_color_mode:"custom"});
  const html=editorPage(editor,"metadata",{_metadata:"movie"})+editorPage(editor,"metadata",{_metadata:"episode"})+editorPage(editor,"header");
  assert.match(html,/Titres et métadonnées/);
  for(const field of ['movie_show_title','movie_show_year','series_show_title',
    'series_show_episode_title','series_show_season','series_show_episode_number','series_show_year',
    'series_episode_style','header_badge_color_mode','header_badge_custom_color']) {
    assert.match(html,new RegExp('data-field="'+field+'"'));
  }
  assert.match(html,/data-order="series_field_order"/);
  assert.match(html,/data-order="movie_field_order"/);
});

test('changing bitrate/state/health does not rebuild carousel or reset autoplay animation', () => {
  time=0;
  const {card,carousel}=setup({count:2,effect:'slide'});
  const streams=[1,2].map(n=>({id:`s${n}`,username:'Bob',server_id:'p',server_type:'plex',
    server_name:'Plex',media_type:'movie',media_title:`Film ${n}`,state:'playing',
    started_at:`${n}`,bitrate:1000,duration_ms:120000,progress_ms:5000}));
  const entry={id:'e',streams,servers:[{server_id:'p',status:'up'}],connected:true};
  card._payload={entries:[entry]};
  card._config={...card._config,mode:'carousel',carousel_visible:1,
    show_poster:false,show_avatar:false,show_bitrate:true,header_show_bandwidth:true};
  card.render();
  const before=card.shadowRoot.renders;
  card._carouselIndex=1;
  carousel.scrollLeft=110;
  streams[0].bitrate=5000;
  streams[1].state='paused';
  entry.servers[0].status='down';
  card.render();
  assert.equal(card.shadowRoot.renders,before,'stable carousel shell survives SSE changes');
  assert.equal(card._carouselIndex,1);
  assert.equal(carousel.scrollLeft,110);
});

for (const scope of ['local','remote','both']) {
  test(`option snapshots update ${scope} bitrate in list and carousel without changing sessions`, async () => {
    const streams=[
      {id:'s1',server_id:'p',server_type:'plex',device:'TV',bitrate:1000},
      {id:'s2',server_id:'p',server_type:'plex',device:'Tablet',bitrate:2000},
      {id:'s3',server_id:'j',server_type:'jellyfin',bitrate:4000},
      {id:'s4',server_id:'e',server_type:'emby',bitrate:8000},
    ].map((s,i) => ({...s,server_name:s.server_type,started_at:`${4-i}`,state:'playing'}));
    const other={id:'other',connected:true,streams,network_locations:{'server:p':'local'}};
    const entry={id:'target',connected:true,streams,stats:{total:4,bandwidth_mbps:15}};
    const initial={'server:p':'remote','p:device:TV':'local','device:Tablet':'local','server:j':'local'};
    const deviceChanged={...initial,'p:device:TV':'remote'};
    const serverChanged={...deviceChanged,'server:p':'local'};
    const steps=[
      [initial,              [1,4], [2]],
      [deviceChanged,        [4],   [1,2]],
      [serverChanged,        [2,4], [1]],
      [initial,              [1,4], [2]],
    ];
    for (const mode of ['list','carousel']) {
      const {card,carousel,cards}=setup({count:4});
      for (const panel of cards) panel.style={};
      if (mode === 'list') card.shadowRoot.querySelector = selector =>
        selector === 'ha-card' && card.shadowRoot.renders ? {} : null;
      const createElement=env.document.createElement;
      env.document.createElement = tag => tag === 'template' ? {
        content:{}, set innerHTML(html) { this.content.firstElementChild={innerHTML:html,style:{}}; },
      } : createElement(tag);
      try {
        card.setConfig({mode,entry_id:'target',bitrate_scope:scope,show_bitrate:true,
          header_show_bandwidth:true,show_poster:false,show_avatar:false,carousel_autoplay:false,
          carousel_transition:'none'});
        let notify;
        card.hass = {connection:{async subscribeMessage(fn) { notify=fn; return () => {}; }}};
        let shellRenders;
        for (const [network_locations,local,remote] of steps) {
          const expected=scope === 'local' ? local : scope === 'remote' ? remote : [1,2,4,8];
          notify({entries:[other,{...entry,network_locations}]});
          const summary=card._streamSummary(card._streams(card._entryData()));
          assert.equal(summary.bandwidth,expected.reduce((sum,n) => sum+n,0)*1000);
          assert.equal(summary.total,4);
          assert.deepEqual([...summary.byServer.values()].map(row => row.count),[2,1,1]);
          assert.ok(card._headerMarkup.includes(`${(summary.bandwidth/1000).toFixed(1)} Mb/s`));
          const panels = card.shadowRoot.content.split('data-session=').slice(1);
          assert.deepEqual(panels.map(panel => panel.slice(1,3)),['s1','s2','s3','s4']);
          for (const [i,value] of [1,2,4,8].entries()) {
            const panel = mode === 'carousel' ? (cards[i].innerHTML ?? panels[i]) : panels[i];
            assert.equal(panel.includes(`${value}.0 Mb/s`),expected.includes(value),`${mode}: s${i+1}`);
          }
          if (shellRenders === undefined) {
            shellRenders=card.shadowRoot.renders;
            if (mode === 'carousel') card._scroll(1);
          } else if (mode === 'carousel' || scope === 'both') {
            assert.equal(card.shadowRoot.renders,shellRenders);
            if (mode === 'carousel') assert.equal(carousel.scrollLeft,110);
          }
        }
      } finally {
        // Let the async subscribe call install its unsubscribe before removal.
        await Promise.resolve();
        card.disconnectedCallback();
        env.document.createElement=createElement;
      }
    }
  });
}

test('manual arrow navigation resets autoplay delay to prevent immediate early jump', () => {
  const {card,cards}=setup({count:3});
  card._setTimers(cards);
  const previous=card._carouselTimer;
  card._scroll(1); // user click
  assert.equal(card._carouselIndex,1);
  assert.notEqual(card._carouselTimer,previous);
  assert.ok(!timers.has(previous));
  assert.ok(timers.has(card._carouselTimer));
  card.disconnectedCallback();
});

// 0.1.7 — individual season/episode, HA entity badges, selective bandwidth and empty state.
test('season and episode number have separate switches, formats and independently ordered fields', () => {
  const {card} = setup();
  const episode = {media_type:'episode', show_title:'Série', media_title:'Fin de partie',
    season_number:3, episode_number:9, year:2026};
  assert.match(card._mediaMarkup(episode), /S03E09/);
  card._config.series_show_season=false;
  assert.doesNotMatch(card._mediaMarkup(episode), /S03/);
  assert.match(card._mediaMarkup(episode), /E09/);
  card._config.series_show_season=true;
  card._config.series_show_episode_number=false;
  assert.match(card._mediaMarkup(episode), /S03/);
  assert.doesNotMatch(card._mediaMarkup(episode), /E09/);
  card._config.series_episode_style='long';
  assert.match(card._mediaMarkup(episode), /Saison 3/);
  assert.doesNotMatch(card._mediaMarkup(episode), /Épisode 9/);
  card._config.series_show_season=false;
  card._config.series_show_episode_number=true;
  assert.match(card._mediaMarkup(episode), /Épisode 9/);
  assert.doesNotMatch(card._mediaMarkup(episode), /Saison 3/);
  card._config.series_field_order='episode_number,year,series,episode,season';
  assert.match(card._mediaMarkup(episode), /class="title" title="Épisode 9"/);
});

test('legacy season and episode toggle migrates to two independent controls and keeps order', () => {
  const {card}=setup();
  card.setConfig({series_show_season_episode:false,series_field_order:'episode,year,series,season'});
  assert.equal(card._config.series_show_season,false);
  assert.equal(card._config.series_show_episode_number,false);
  assert.deepEqual(card._config.series_field_order.split(','), ['episode','year','series','season','episode_number']);
  card.setConfig({series_show_season_episode:false,series_show_season:true});
  assert.equal(card._config.series_show_season,true);
  assert.equal(card._config.series_show_episode_number,false);
});

test('bandwidth shows all, LAN or WAN only when manually classifiable', () => {
  const {card}=setup();
  const alice={id:'a',server_id:'srv',server_name:'Plex',server_type:'plex',username:'Alice',bitrate:6000,
    media_title:'Film',media_type:'movie',duration_ms:10000,progress_ms:0};
  const bob={...alice,id:'b',server_type:'jellyfin',username:'Bob',device:'Apple TV',bitrate:2000};
  const unknown={...alice,id:'c',server_type:'emby',username:'Carol',device:'Unknown',bitrate:1000};
  card._config={...card._config,show_bitrate:true,header_show_bandwidth:true,
    network_locations:'plex:Alice=remote\ndevice:Apple TV=local'};
  assert.equal(card._networkScope(alice),'remote');
  assert.equal(card._networkScope(bob),'local');
  assert.equal(card._networkScope(unknown),'unknown');
  assert.match(card._header([alice,bob,unknown]),/Débit : 9.0 Mb\/s/);
  card._config.bitrate_scope='remote';
  assert.match(card._header([alice,bob,unknown]),/Débit distant : 6.0 Mb\/s/);
  assert.match(card._streamCard(null,alice),/6\.0 Mb\/s/);
  assert.doesNotMatch(card._streamCard(null,bob),/2\.0 Mb\/s/);
  assert.doesNotMatch(card._streamCard(null,unknown),/1\.0 Mb\/s/);
  card._config.bitrate_scope='local';
  assert.match(card._header([alice,bob,unknown]),/Débit local : 2.0 Mb\/s/);
  assert.doesNotMatch(card._streamCard(null,alice),/6\.0 Mb\/s/);
  assert.match(card._streamCard(null,bob),/2\.0 Mb\/s/);
  card._config.network_locations='';
  assert.match(card._header([alice,bob,unknown]),/Débit local : 0.0 Mb\/s/);
});

test('arbitrary Home Assistant sensor, counter and units are safely shown as header badges', () => {
  const {card}=setup();
  card._config={...card._config,header_entity_badges:[
    {entity:'counter.overseer_demande',label:'Demandes'},
    {entity:'sensor.puissance',label:''},
    {entity:'sensor.inconnu',label:'Autre'},
    {entity:'sensor.invalid<script>',label:'Intrusion'}
  ]};
  card._hass={states:{
    'counter.overseer_demande':{state:'4',attributes:{friendly_name:'Demande Seerr'}},
    'sensor.puissance':{state:'870',attributes:{friendly_name:'PAC <salon>',unit_of_measurement:'W'}},
  }};
  const html=card._header([]);
  assert.match(html,/Demandes : 4/);
  assert.match(html,/PAC &lt;salon&gt; : 870 W/);
  assert.match(html,/Autre : Indisponible/);
  assert.doesNotMatch(html,/Intrusion/);
});

test('new Home Assistant state update refreshes only the header, preserving the carousel shell', () => {
  const {card}=setup();
  const entry={id:'entry',streams:[]};
  card._payload={entries:[entry]};
  card._config.header_entity_badges=[{entity:'counter.demande',label:'Demandes'}];
  card.render();
  let called=0;
  card._refreshHeader=(streams)=>{called++;assert.equal(streams.length,0);};
  const before=card.shadowRoot.renders;
  card.hass={states:{'counter.demande':{state:'2',attributes:{}}}};
  assert.equal(called,1);
  assert.equal(card.shadowRoot.renders,before);
  card.hass={states:{'counter.demande':{state:'3',attributes:{}}}};
  assert.equal(called,2);
});

test('empty state offers a custom message, header only or completely hidden card', () => {
  const {card}=setup();
  card._payload={entries:[{id:'entry',connected:true,streams:[],servers:[]}]};
  card._config={...card._config, empty_mode:'message',empty_message:'Tout le monde dort !'};
  card.render();
  assert.match(card.shadowRoot.innerHTML,/Tout le monde dort !/);
  card._config.empty_mode='header_only';card._renderFingerprint=null;card.render();
  assert.match(card.shadowRoot.innerHTML,/Lectures en cours/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/Tout le monde dort !/);
  card._config.empty_mode='hide';card._renderFingerprint=null;card.render();
  assert.equal(card.style.display,'none');
  card.setConfig({hide_empty:true});
  assert.equal(card._config.empty_mode,'hide');
  card.setConfig({hide_empty:true,empty_mode:'header_only'});
  assert.equal(card._config.empty_mode,'header_only');
});

test('new editor exposes entity picker, independent season options, network scope and empty behavior', () => {
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor.setConfig({type:'custom:tracearr-streams-card',bitrate_scope:"local",header_entity_badges:[{entity:'counter.overseer_demande',label:'Demandes'}]});
  const html=editor.shadowRoot.innerHTML+editorPage(editor,"metadata",{_metadata:"episode"})+
    editorPage(editor,"network")+editorPage(editor,"header",{_badgeDetail:"entity:legacy-0"});
  for(const key of ['series_show_season','series_show_episode_number','bitrate_scope','network_locations','empty_mode','empty_message'])
    assert.match(html,new RegExp(`data-field="${key}"`));
  assert.match(html,/ha-entity-picker data-badge-index="0"/);
  assert.match(html,/data-badge-setting="label"/);
  assert.match(html,/data-badge-remove="0"/);
  assert.match(html,/data-badge-add/);
  assert.match(html,/En l’absence de lecture/);
  assert.match(html,/Périmètre du débit/);
});

// 0.1.8: paired clocks, projected end-time, clearer video/audio pictograms and
// advanced per-entity dashboard metrics.
test('elapsed and remaining switch simultaneously and add up to displayed duration', () => {
  time=0;
  const {card}=setup();
  const duration=120250;
  const clock={progress:61540,at:0,state:'playing',duration,lastRendered:61540};
  card._positions.set('clock',clock);
  const elapsed={dataset:{id:'clock'},textContent:''};
  const remaining={dataset:{id:'clock'},textContent:''};
  const fill={style:{}};
  const end={dataset:{id:'clock'},textContent:''};
  card.shadowRoot.querySelectorAll = selector => selector === '.time-current[data-id]' ? [elapsed] : [];
  card.shadowRoot.querySelector = selector => selector.includes('.time-remaining') ? remaining :
    selector.includes('.fill[') ? fill : selector.includes('.time-end') ? end : null;
  card._updateProgress();
  assert.equal(elapsed.textContent,'1:01');
  assert.equal(remaining.textContent,'-1:00');
  assert.match(end.textContent,/Fin à \d{2}:\d{2}/);
  const firstPair=[elapsed.textContent,remaining.textContent];
  time=400;card._updateProgress();
  assert.deepEqual([elapsed.textContent,remaining.textContent],firstPair);
  time=500;card._updateProgress();
  assert.equal(elapsed.textContent,'1:02');
  assert.equal(remaining.textContent,'-0:59');
  assert.ok(fill.style.width.endsWith('%'));
  time=1600;card._updateProgress();
  assert.equal(elapsed.textContent,'1:03');
  assert.equal(remaining.textContent,'-0:58');
});

test('finish time independently appears in playing streams but not paused ones', () => {
  const {card}=setup();
  card._config={...card._config,show_progress:false,show_end_time:true,show_poster:false,show_avatar:false};
  const stream={id:'x',username:'Test',server_type:'plex',media_title:'Film',media_type:'movie',
    state:'playing',progress_ms:120000,duration_ms:3600000,started_at:'2026-11-03T18:00:00'};
  let html=card._streamCard(null,stream);
  assert.match(html,/Fin à \d{2}:\d{2}/);
  assert.doesNotMatch(html,/class="progress"/);
  html=card._streamCard(null,{...stream,state:'paused'});
  assert.doesNotMatch(html,/Fin à /);
  assert.match(html,/En pause/);
  card._config.show_end_time=false;
  html=card._streamCard(null,stream);
  assert.doesNotMatch(html,/Fin à /);
});

test('new icons are a clapperboard with play triangle and speaker with sound waves', () => {
  const {card}=setup();
  card._config={...card._config,show_poster:false,show_avatar:false};
  const html=card._streamCard(null,{id:'x',username:'Test',server_type:'plex',media_title:'Test',
    media_type:'movie',state:'playing',progress_ms:0,duration_ms:10000,
    video_decision:'directplay',audio_decision:'transcode'});
  assert.match(html,/viewBox="0 0 24 24"/);
  assert.match(html,/m9\.5 11\.8 5\.7 3/);
  assert.match(html,/M3 9h4\.2L12\.8 4/);
});

test('header badges: zero color, hide zero, and blink only for positive values', () => {
  const {card}=setup();
  card._config={...card._config,header_show_video:true,header_show_streams:true,
    header_blink_positive:true,header_blink_seconds:1.5,
    header_zero_color_mode:'custom',header_zero_custom_color:'#102030'};
  let html=card._header([]);
  assert.match(html,/--pill-bg:#102030;--pill-text:#FFFFFF/);
  assert.doesNotMatch(html,/class="metric blink-positive"/);
  card._config.header_positive_only=true;
  html=card._header([]);
  assert.doesNotMatch(html,/class="metric/);
  card._config.header_positive_only=false;
  html=card._header([{id:'a',state:'playing',server_id:'plex',server_type:'plex',server_name:'Plex',video_decision:'transcode',audio_decision:'directplay'}]);
  assert.match(html,/class="metric blink-positive"/);
  assert.match(html,/--badge-blink:1\.5s/);
  assert.match(html,/Vidéo : 1/);
});

test('entity badge permits icon-only, individual duration, and selective visibility', () => {
  const {card}=setup();
  card._config={...card._config,header_show_streams:false,header_entity_badges:[
    {entity:'counter.seerr',label:'Demandes',show_name:false,show_icon:true,
      only_positive:true,blink_positive:true,blink_seconds:3},
    {entity:'sensor.salon',label:'Salon',show_name:true,show_icon:false,only_positive:false,
      zero_color_mode:'custom',zero_custom_color:'#234567'},
  ]};
  card._hass={states:{
    'counter.seerr':{state:'4',attributes:{icon:'mdi:bell-badge',friendly_name:'Demandes'}},
    'sensor.salon':{state:'0',attributes:{friendly_name:'Salon'}},
  }};
  let html=card._header([]);
  assert.match(html,/ha-icon icon="mdi:bell-badge"/);
  assert.doesNotMatch(html,/Demandes : 4/);
  assert.match(html,/--badge-blink:3s/);
  assert.match(html,/Salon : 0/);
  assert.match(html,/--pill-bg:#234567/);
  card._hass.states['counter.seerr'].state='0';
  html=card._header([]);
  assert.doesNotMatch(html,/mdi:bell-badge/);
  assert.match(html,/Salon : 0/);
});

test('card editor exposes end time and advanced entity badge options', () => {
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor.setConfig({type:'custom:tracearr-streams-card',header_zero_color_mode:"custom",
    header_entity_badges:[{entity:'counter.seerr',label:'Demandes',blink_positive:true,zero_color_mode:"custom"}]});
  const html=editorPage(editor,"viewer")+editorPage(editor,"header",{_badgeDetail:"entity:legacy-0"});
  for(const key of ['show_end_time','header_positive_only','header_blink_positive',
      'header_blink_seconds','header_zero_color_mode','header_zero_custom_color','header_show_names'])
    assert.match(html,new RegExp(`data-field="${key}"`));
  for(const key of ['show_name','show_icon','only_positive','blink_positive',
    'blink_seconds','zero_color_mode','zero_custom_color'])
    assert.match(html,new RegExp(`data-badge-setting="${key}"`));
});

test('both cards resolve individual normal and zero colors independently, without changing legacy palettes', () => {
  for (const type of ['tracearr-streams-card','tracearr-stream-card']) {
    const card = new (classes.get(type))();
    const config = {
      header_show_streams:true,header_show_bandwidth:true,header_show_server_counts:true,
      header_badge_color_mode:'server',header_zero_color_mode:'custom',header_zero_custom_color:'#202020',
      header_metric_settings:{
        streams:{normal_custom_color:'#fefefe',zero_color_mode:'custom',zero_custom_color:'#343434',blink_positive:true},
        bandwidth:{normal_custom_color:'#3300ff'},
      },
      header_entity_badges:[{id:'requests',entity:'counter.requests',normal_custom_color:'#801011'}],
    };
    const stream = {id:'a',server_id:'p',server_type:'plex',bitrate:2000,state:'playing'};
    const hass = value => {card._hass = {states:{'counter.requests':{state:value}}};};
    const badge = (key, streams) => card._header(streams).match(new RegExp(`<span class="metric[^"]*" data-badge="${key}"[^>]+>`))?.[0];
    card.setConfig(config);
    hass('2');
    assert.match(badge('streams',[stream]),/blink-positive.*--pill-bg:#fefefe;--pill-text:#000/);
    assert.match(badge('bandwidth',[stream]),/--pill-bg:#3300ff/);
    assert.match(badge('entity:0:requests:counter.requests',[stream]),/--pill-bg:#801011;--pill-text:#FFFFFF/);
    const server = badge('server:p',[stream]);
    assert.ok(server);
    hass('0');
    assert.match(badge('streams',[]),/--pill-bg:#343434/);
    assert.doesNotMatch(badge('streams',[]),/blink-positive/);
    assert.match(badge('bandwidth',[]),/--pill-bg:#202020/);
    assert.match(badge('entity:0:requests:counter.requests',[]),/--pill-bg:#202020/);
    hass('3');
    assert.match(badge('entity:0:requests:counter.requests',[stream]),/--pill-bg:#801011/);
    config.header_zero_color_mode = 'normal';
    assert.match(badge('bandwidth',[]),/--pill-bg:#202020/,'setConfig did not mutate the saved configuration');
    card.setConfig(config);
    assert.match(badge('bandwidth',[]),/--pill-bg:#3300ff/);
    delete config.header_metric_settings.streams.normal_custom_color;
    config.header_metric_settings.bandwidth.normal_custom_color = 'red;outline:1px';
    delete config.header_entity_badges[0].normal_custom_color;
    card.setConfig(config);
    for (const key of ['streams','bandwidth','entity:0:requests:counter.requests']) {
      assert.match(badge(key,[stream]),/--pill-bg:var\(--accent-color,#00BCD4\)/);
    }
    assert.equal(badge('server:p',[stream]),server);
    assert.match(badge('streams',[]),/--pill-bg:#343434/);
  }
});

// 0.1.9: global LAN/WAN device mapping and reorderable header/footer fields.
test('device location defaults to integration settings with card-level overrides', () => {
  const {card}=setup();
  card._payload={entries:[{id:'integration-1',network_locations:{'server-1:device:Shield':'remote','device:Apple TV':'local','player:Plex Web':'remote'},streams:[]}]};
  const shield={server_id:'server-1', server_type:'plex',username:'alice',device:'Shield',bitrate:12000};
  const apple={server_id:'server-1', server_type:'plex',username:'alice',device:'Apple TV',bitrate:4000};
  assert.equal(card._networkScope(shield),'remote');
  assert.equal(card._networkScope(apple),'local');
  card._config.bitrate_scope='remote';
  assert.equal(card._includeBitrate(shield),true);
  assert.equal(card._includeBitrate(apple),false);
  card._config.network_locations='device:Shield=local';
  assert.equal(card._networkScope(shield),'local', 'card-specific rule wins over server-scoped global rule');
  card._config.network_locations='server-1:device:Shield=local';
  assert.equal(card._networkScope(shield),'local');
  // A card override does not mutate the global integration settings.
  assert.equal(card._payload.entries[0].network_locations['server-1:device:Shield'],'remote');
  card._config.network_locations='';
  assert.equal(card._networkScope(shield),'remote');
});

test('header order applies to metrics, HA badges, and maintains server counts as a group',()=>{
  const {card}=setup();
  card.setConfig({header_show_streams:true,header_show_bandwidth:true,header_show_video:true,header_show_server_counts:true,
    header_entity_badges:[{entity:'counter.seerr',label:'Demandes'}],
    header_badge_order:'entity:legacy-0,server_counts,video,streams,bandwidth'});
  card._hass={states:{'counter.seerr':{state:'5',attributes:{friendly_name:'Demandes'}}}};
  const streams=[
    {server_id:'p',server_name:'Plex',server_type:'plex',state:'playing',bitrate:2000,video_decision:'transcode',audio_decision:'copy'},
    {server_id:'j',server_name:'Jellyfin',server_type:'jellyfin',state:'playing',bitrate:1500,video_decision:'directplay',audio_decision:'directplay'},
  ];
  const html=card._header(streams);
  const pos=fragment=>html.indexOf(fragment);
  assert.ok(pos('Demandes : 5')<pos('Plex : 1'));
  assert.ok(pos('Plex : 1')<pos('Jellyfin : 1'));
  assert.ok(pos('Jellyfin : 1')<pos('Vidéo : 1'));
  assert.ok(pos('Vidéo : 1')<pos('2 flux'));
  assert.ok(pos('2 flux')<pos('Débit : 3.5 Mb/s'));
});

test('footer order controls visible server, device and quality fields',()=>{
  const {card}=setup();
  card._config={...card._config,show_poster:false,show_avatar:false,show_quality:true,
    show_server:true,show_device:true,show_bitrate:true,footer_field_order:'quality,bitrate,device,server,codecs,health'};
  const item={id:'a',media_title:'Film',media_type:'movie',username:'x',server_id:'p',server_name:'Plex',server_type:'plex',
    device:'Apple TV',resolution:'4K',bitrate:5000,state:'playing',progress_ms:0,duration_ms:100000};
  const html=card._streamCard(null,item);
  assert.ok(html.indexOf('>4K</span>')<html.indexOf('5.0 Mb/s'));
  assert.ok(html.indexOf('5.0 Mb/s')<html.indexOf('Apple TV'));
  // The server appears both as CSS token and visually: compare footer markup only.
  assert.ok(html.indexOf('Apple TV')<html.indexOf('>Plex</span>'));
});

test('editor exposes unified move buttons for header metrics, HA badges and footer fields',()=>{
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor.setConfig({type:'custom:tracearr-streams-card',header_entity_badges:[{entity:'counter.seerr',label:'Demandes'}]});
  const html=editorPage(editor,"header")+editorPage(editor,"details");
  assert.match(html,/data-order="header_badge_order"/);
  assert.match(html,/data-order="footer_field_order"/);
  assert.match(html,/Entité : Demandes/);
  assert.match(html,/Débit du flux/);
});


test('elapsed and remaining are adjacent at left, estimated ending is separately aligned right', () => {
  const {card} = setup();
  card._config = {...card._config, show_poster:false, show_avatar:false,
    show_end_time:true, show_remaining:true, show_progress:true};
  const html = card._streamCard(null, {id:'clock1',username:'Alice', server_type:'plex',
    media_title:'Test', media_type:'movie',state:'playing',progress_ms:60000,
    duration_ms:180000});
  assert.match(html, /class="time-left">[\s\S]*class="time-current"[\s\S]*class="time-separator">\/[\s\S]*class="time-remaining"/);
  assert.match(html, /<\/span><span class="time-end" data-id="clock1">Fin à \d{2}:\d{2}<\/span><\/div>/);
  assert.doesNotMatch(html, /time-right|Fin estimée/);
});

test('both cards keep frozen remaining and progress in pause, then recompute the ETA on resume', () => {
  try {
    for (const [type, mode] of [['tracearr-streams-card','list'], ['tracearr-streams-card','carousel'], ['tracearr-stream-card','list']]) {
      const card = new (classes.get(type))();
      card.setConfig({mode,show_poster:false,show_avatar:false,show_progress:true,show_remaining:true,show_end_time:true});
      const stream = {id:'a',state:'playing',progress_ms:60000,duration_ms:180000};
      const html = () => card._streamCard(null,stream);
      const start = new Date(2026,10,26,12,0).getTime();
      time = 0; wallTime = start;
      assert.match(html(),/Fin à 12:02/);
      time = 1000; wallTime += 1000; stream.state = 'paused';
      const paused = html();
      assert.match(paused,/class="time-remaining" data-id="a">-1:59<\/span><\/span><span class="time-paused">En pause/);
      assert.match(paused,/width:33\.89%/);
      assert.doesNotMatch(paused,/Fin à /);
      time += 180000; wallTime += 180000;
      assert.equal(html(),paused);
      stream.state = 'playing';
      assert.match(html(),/Fin à 12:05/);
      assert.doesNotMatch(html(),/class="time-paused"/);
    }
  } finally { wallTime = undefined; }
});

test('pause stays identifiable without making hidden time fields visible', () => {
  for (const show_progress of [false,true]) {
    for (const show_end_time of [false,true]) {
      for (const show_remaining of [false,true]) {
        const {card} = setup();
        card.setConfig({show_progress,show_end_time,show_remaining,show_poster:false});
        const html = card._streamCard(null,{id:'a',state:'paused',progress_ms:5000,duration_ms:0});
        assert.match(html,/class="time-paused">En pause/);
        assert.doesNotMatch(html,/Fin à |Non actualisé/);
        assert.equal(html.includes('class="progress"'),show_progress);
        assert.equal(html.includes('class="time-current"'),show_progress || show_end_time);
        assert.equal(html.includes('class="time-remaining"'),show_progress && show_remaining);
      }
    }
  }
});


test('individual card offers active session selection and durable account/server targeting', () => {
  const Individual=classes.get('tracearr-stream-card');
  const individual=new Individual();
  const entry={id:'server-config',name:'Tracearr',streams:[
    {id:'session-a',server_id:'plex-id',username:'alice',server_name:'Plex',media_title:'Film A',started_at:'2026-11-04T10:00:00Z'},
    {id:'session-b',server_id:'jelly-id',username:'bob',server_name:'Jellyfin',media_title:'Film B',started_at:'2026-11-04T11:00:00Z'},
  ],servers:[{server_id:'plex-id',server_name:'Plex'},{server_id:'jelly-id',server_name:'Jellyfin'}]};
  individual._payload={entries:[entry]};
  individual.setConfig({type:'custom:tracearr-stream-card', selection:'account',selected_account:'plex-id:alice'});
  assert.equal(individual._streams(entry)[0].id,'session-a');
  individual.setConfig({type:'custom:tracearr-stream-card', selection:'server',selected_server:'jelly-id'});
  assert.equal(individual._streams(entry)[0].id,'session-b');
  individual.setConfig({type:'custom:tracearr-stream-card', selection:'stream',stream_id:'session-a'});
  assert.equal(individual._streams(entry)[0].id,'session-a');
  individual.setConfig({type:'custom:tracearr-stream-card', selection:'account',selected_account:''});
  assert.equal(individual._streams(entry).length,0,'an unset target must not display unrelated streams');
  individual.setConfig({type:'custom:tracearr-stream-card', selection:'stream',stream_id:'session-b',filter_user:'alice'});
  assert.equal(individual._streams(entry)[0].id,'session-b','explicit target ignores stale user filter');
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor._payload={entries:[entry]};
  editor.setConfig({type:'custom:tracearr-stream-card'});
  assert.match(editor.shadowRoot.innerHTML,/data-field="selection"/);
  assert.doesNotMatch(editor.shadowRoot.innerHTML,/data-field="selected_account"|data-field="selected_server"|data-field="stream_id"/);
  editor.setConfig({type:'custom:tracearr-stream-card',selection:'account'});
  assert.match(editor.shadowRoot.innerHTML,/value="plex-id:alice"/);
  editor.setConfig({type:'custom:tracearr-stream-card',selection:'stream'});
  assert.match(editor.shadowRoot.innerHTML,/value="session-a"/);
  editor.setConfig({type:'custom:tracearr-stream-card',selection:'server',selected_server:'unavailable'});
  assert.match(editor.shadowRoot.innerHTML,/value="unavailable">unavailable · mémorisé, indisponible/);
});

test('entity badge options are opened by their dedicated gear', () => {
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor.setConfig({type:'custom:tracearr-streams-card',header_entity_badges:[{id:'request',entity:'sensor.seerr_requests',label:'Seerr'}]});
  const closed=editorPage(editor,"header");
  assert.match(closed,/data-badge-detail="entity:request" aria-expanded="false"/);
  assert.doesNotMatch(closed,/data-badge-setting="blink_positive"/);
  const html=editorPage(editor,"header",{_badgeDetail:"entity:request"});
  assert.match(html,/Seerr/);
  assert.match(html,/data-badge-setting="blink_positive"/);
  assert.match(html,/data-badge-setting="zero_color_mode"/);
});


test('server-wide LAN/WAN default applies to future clients and respects explicit exceptions', () => {
  const {card}=setup();
  card._payload={entries:[{id:'entry',network_locations:{
    'server:plex-id':'remote',
    'plex-id:device:Shield':'local',
    'device:Unscoped':'local',
  },streams:[]}]};
  card._config={...card._config,entry_id:'entry'};
  const stream=(device)=>({server_id:'plex-id',server_name:'Plex Maison',server_type:'plex',username:'Alice',device});
  assert.equal(card._networkScope(stream('Shield')),'local', 'server-scoped device overrides server default');
  assert.equal(card._networkScope(stream('New player')),'remote', 'new device inherits server rule');
  assert.equal(card._networkScope(stream('Unscoped')),'remote', 'explicit server rule beats old generic rule');
  card._config.network_locations='device:Unscoped=local';
  assert.equal(card._networkScope(stream('Unscoped')),'local', 'card override wins');
});

test('server-wide rule supports explicit unclassified device exception', () => {
  const {card}=setup();
  card._payload={entries:[{id:'entry',network_locations:{
    'server:plex-id':'local', 'plex-id:device:Guest TV':'unknown',
  },streams:[]}]};
  card._config={...card._config,entry_id:'entry'};
  assert.equal(card._networkScope({server_id:'plex-id',device:'Guest TV',username:'guest',server_type:'plex'}),'unknown');
  assert.equal(card._networkScope({server_id:'plex-id',device:'Living TV',username:'guest',server_type:'plex'}),'local');
});

test('poster size scales artwork in standard and compact cards without changing Sections sizing', () => {
  const {card}=setup();
  card.setConfig({poster_size:150});
  assert.equal(card._config.poster_size,150);
  card.render();
  const html=card.shadowRoot.innerHTML;
  assert.match(html,/--tr-poster-width:110px;--tr-poster-height:164px;--tr-compact-poster-width:72px;--tr-compact-poster-height:108px/);
  assert.match(html,/\.poster-wrap \{[^}]*width:var\(--tr-poster-width,73px\)/s);
  assert.match(html,/\.compact \.poster-wrap \{[^}]*width:var\(--tr-compact-poster-width,48px\)/s);
  card.setConfig({poster_size:999,compact:true});
  assert.equal(card._config.poster_size,200,'poster size is clamped');
  card.render();
  assert.match(card.shadowRoot.innerHTML,/--tr-poster-width:146px;--tr-poster-height:218px;--tr-compact-poster-width:96px;--tr-compact-poster-height:144px/);
  card.setConfig({});
  assert.equal(card._config.poster_size,100,'old dashboard cards retain their original poster size');
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  editor.setConfig({type:'custom:tracearr-streams-card'});
  assert.match(editorPage(editor,"appearance"),/data-field="poster_size" value="100"/);
  editor.setConfig({type:'custom:tracearr-stream-card',poster_size:125});
  assert.match(editorPage(editor,"appearance"),/data-field="poster_size" value="125"/);
});

test('header badges move left when title is hidden, and stay right when shown', () => {
  const {card}=setup();
  card.setConfig({show_header:true,show_title:false,header_show_streams:true});
  assert.match(card._header([]),/<header class="head no-title"><div class="head-metrics">/);
  card.render();
  assert.match(card._header([]),/class="head-group align-left"><span class="metric/);
  assert.match(card.shadowRoot.innerHTML,/\.head-metrics \{ display:flex;/);
  card._config.show_title=true;
  assert.match(card._header([]),/<header class="head"><h3>Lectures en cours<\/h3><div class="head-metrics">/);
  assert.match(card._header([]),/class="head-group align-right"><span class="metric/);
});

test('a signed poster appears as soon as its URL resolves, without rebuilding the carousel', async () => {
  const {card}=setup({count:1});
  const stream={id:'stream-poster',poster_url:'/api/v1/images/proxy?key=poster',username:'Alice'};
  const entry={id:'entry-poster',streams:[stream]};
  card._payload={entries:[entry]};
  let replacement='';
  const placeholder={tagName:'DIV',set outerHTML(value){replacement=value;}};
  const node={dataset:{session:stream.id},querySelector(sel){
    return sel === '.poster-wrap .poster' ? placeholder : null;
  }};
  card.shadowRoot.querySelectorAll=sel=>sel === '.stream' ? [node] : [];
  card._hass={connection:{sendMessagePromise:async()=>({path:'/api/tracearr_ha/image/entry-poster/stream-poster/poster?authSig=signed'})}};
  const before=card.shadowRoot.renders;
  assert.equal(card._image(entry,stream,'poster'),'');
  assert.equal(card._image(entry,stream,'poster'),'','pending URL must not become undefined image src');
  await Promise.resolve();
  await Promise.resolve();
  assert.match(replacement,/data-kind="poster"/);
  assert.match(replacement,/authSig=signed/);
  assert.equal(card.shadowRoot.renders,before,'signed URL must not rebuild the carousel');
});

test('failed signed image is replaced by fallback and retried with a new signature', async () => {
  const {card}=setup();
  const stream={id:'broken-poster',poster_url:'/api/v1/images/proxy?key=poster',username:'Alice'};
  const entry={id:'entry-retry',streams:[stream]};
  card._payload={entries:[entry]};
  let requests=0, applied=0, fallback='';
  card._hass={connection:{sendMessagePromise:async()=>{
    requests++;
    if (requests === 1) throw Error('temporary auth error');
    return {path:'/api/tracearr_ha/image/entry-retry/broken-poster/poster?authSig=renewed'};
  }}};
  card._applyArtwork=()=>applied++;
  card._image(entry,stream,'poster');
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.equal(card._imageAttempts.get(card._artworkPath(entry,stream,'poster')),1);
  assert.equal(card._imageRetryTimers.size,1);
  const timer=[...artworkTimers.values()][0];
  assert.equal(timer.delay,2000);
  timer.fn();artworkTimers.clear();
  await Promise.resolve();await Promise.resolve();
  assert.equal(requests,2);
  assert.equal(applied,1);
  assert.match(card._images.get(card._artworkPath(entry,stream,'poster')).url,/authSig=renewed/);
  const img={
    getAttribute(key){return key==='data-kind'?'poster':'/api/tracearr_ha/image/entry-retry/broken-poster/poster?authSig=renewed';},
    closest(){return {dataset:{session:stream.id}};},
    set outerHTML(value){fallback=value;}
  };
  card._onArtworkError({target:img});
  assert.match(fallback,/poster empty/);
  assert.equal(card._imageAttempts.get(card._artworkPath(entry,stream,'poster')),2);
  assert.equal([...artworkTimers.values()][0].delay,5000);
  card.disconnectedCallback();
  assert.equal(artworkTimers.size,0,'pending retry canceled when card disconnects');
});

test('successful image load resets the retry budget', () => {
  const {card}=setup();
  const stream={id:'s',poster_url:'/api/v1/images/proxy?x=1'};
  const entry={id:'e',streams:[stream]};
  card._payload={entries:[entry]};
  const path=card._artworkPath(entry,stream,'poster');
  card._imageAttempts.set(path,2);
  const img={getAttribute:key=>key==='data-kind'?'poster':null,closest:()=>({dataset:{session:'s'}})};
  card._onArtworkLoad({target:img});
  assert.equal(card._imageAttempts.has(path),false);
});

test('cinematic stream surface renders blurred artwork underneath readable content', () => {
  const {card}=setup();
  const entry={id:'instance',servers:[]};
  const stream={id:'movie-1',username:'alice',server_type:'plex',media_title:'Film',media_type:'movie',
    state:'paused',progress_ms:12000,duration_ms:45000,poster_url:'/api/v1/images/proxy?poster=1'};
  card._image=(_,__,kind)=>kind==='poster'?'https://example.test/movie-poster.jpg':'';
  card.setConfig({stream_surface:'blur',stream_blur:30,stream_overlay:64,
    stream_accent_width:6,stream_accent_style:'rounded'});
  const html=card._streamCard(entry,stream);
  assert.match(html,/class="stream accent-rounded surface-blur"/);
  assert.match(html,/--tr-stream-blur:30px;--tr-stream-overlay:0\.64;--tr-edge-width:6px/);
  assert.match(html,/class="stream-backdrop" aria-hidden="true"/);
  assert.match(html,/class="backdrop-image" src="https:\/\/example\.test\/movie-poster\.jpg"/);
  assert.match(html,/class="poster" data-kind="poster"/);
  assert.match(html,/class="poster-paused"/);
  card.render();
  assert.match(card.shadowRoot.innerHTML,/\.stream-backdrop .backdrop-image \{/);
  assert.match(card.shadowRoot.innerHTML,/\.stream::before \{[^}]*border-left:var\(--tr-edge-width,4px\) solid/s);
  assert.match(card.shadowRoot.innerHTML,/\.stream > \.poster-wrap, \.stream > \.info \{ position:relative; z-index:1; \}/);
  assert.match(card.shadowRoot.innerHTML,/\.stream > \.media-flags \{ z-index:2; \}/);
});

test('legacy surface remains unchanged, and missing poster never leaves broken background', () => {
  const {card}=setup();
  card._image=()=>'';
  const stream={id:'a',username:'alice',server_type:'jellyfin',media_title:'Film',media_type:'movie',
    state:'playing',progress_ms:0,duration_ms:10000};
  card.setConfig({});
  assert.equal(card._config.stream_surface,'soft');
  assert.equal(card._config.stream_accent_style,'rounded');
  assert.doesNotMatch(card._streamCard(null,stream),/stream-backdrop/);
  card.setConfig({stream_surface:'blur',show_poster:false,stream_accent_style:'none'});
  let html=card._streamCard(null,stream);
  assert.match(html,/class="stream accent-none surface-blur"/);
  assert.match(html,/class="backdrop-empty"/);
  assert.doesNotMatch(html,/<img class="poster"/);
  card.setConfig({stream_surface:'blur',stream_blur:999,stream_overlay:-50,
    stream_accent_width:999,stream_accent_style:'invalid'});
  assert.equal(card._config.stream_blur,50);
  assert.equal(card._config.stream_overlay,25);
  assert.equal(card._config.stream_accent_width,8);
  assert.equal(card._config.stream_accent_style,'rounded');
  card.setConfig({stream_surface:'transparent',stream_accent_style:'straight'});
  html=card._streamCard(null,stream);
  assert.match(html,/class="stream accent-straight"/);
  assert.doesNotMatch(html,/stream-backdrop/);
});

test('visual editor offers blur intensity, darkening and rounded edge styling for both cards', () => {
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  for (const type of ['custom:tracearr-streams-card','custom:tracearr-stream-card']) {
    editor.setConfig({type,stream_surface:'blur',stream_blur:32,stream_overlay:62,stream_accent_width:5});
    const html=editorPage(editor,"appearance");
    assert.match(html,/value="blur">Affiche floutée \(cinéma\)/);
    assert.match(html,/data-field="stream_blur" value="32"/);
    assert.match(html,/data-field="stream_overlay" value="62"/);
    assert.match(html,/data-field="stream_accent_style"/);
    assert.match(html,/data-field="stream_accent_width" value="5"/);
  }
});

test('late signed poster updates both blurred background and visible poster without rebuilding', () => {
  const {card}=setup({count:1});
  const stream={id:'s1',poster_url:'/api/v1/images/proxy?test=1',username:'Alice'};
  const entry={id:'e1',streams:[stream]};
  card._payload={entries:[entry]};
  card.setConfig({stream_surface:'blur',show_poster:false});
  let backdropUpdated='';
  const backdrop={tagName:'DIV',set outerHTML(html){backdropUpdated=html;}};
  const node={dataset:{session:'s1'},querySelector(selector) {
    return selector.includes('.stream-backdrop .backdrop-image') ? backdrop : null;
  }};
  card.shadowRoot.querySelectorAll=selector=>selector==='.stream'?[node]:[];
  const before=card.shadowRoot.renders;
  card._applyArtwork('s1','poster','/api/tracearr_ha/image/e1/s1/poster?authSig=good');
  assert.match(backdropUpdated,/class="backdrop-image" data-kind="poster"/);
  assert.match(backdropUpdated,/authSig=good/);
  assert.equal(card.shadowRoot.renders,before);
  card._config.show_poster=true;
  card._applyArtwork('s1','poster','/api/tracearr_ha/image/e1/s1/poster?authSig=new');
  assert.doesNotMatch(backdropUpdated,/data-kind="poster"/);
});

test('poster failure removes broken blurred background and schedules retries', () => {
  const {card}=setup();
  const stream={id:'s1',poster_url:'/api/v1/images/proxy?img=1',username:'Alice'};
  const entry={id:'e1',streams:[stream]};
  card._payload={entries:[entry]};
  card.setConfig({stream_surface:'blur',show_poster:true});
  let posterFallback='',backdropFallback='';
  const backdrop={set outerHTML(value){backdropFallback=value;}};
  const parent={dataset:{session:'s1'},querySelector(){return backdrop;}};
  const img={
    getAttribute: key=>key==='data-kind'?'poster':'signed',
    closest:()=>parent,
    set outerHTML(value){posterFallback=value;}
  };
  card._images.set(card._artworkPath(entry,stream,'poster'),{url:'signed'});
  card._onArtworkError({target:img});
  assert.match(posterFallback,/poster empty/);
  assert.match(backdropFallback,/backdrop-empty/);
  assert.equal(card._imageRetryTimers.size,1);
  card.disconnectedCallback();
});

test('statistic and Home Assistant badges can independently choose left, center or right', () => {
  const {card}=setup();
  card.setConfig({
    show_title:false,show_header:true,
    header_show_streams:true,header_show_bandwidth:true,header_show_video:true,
    header_badge_order:'entity:legacy-0,streams,entity:legacy-1,video,bandwidth',
    header_entity_badges:[
      {entity:'counter.request',label:'Demandes',align:'left'},
      {entity:'sensor.storage',label:'Disque',align:'right'},
    ],
    header_metric_settings:{
      streams:{align:'left'},
      video:{align:'center'},
      bandwidth:{align:'right'},
    },
  });
  card._hass={states:{
    'counter.request':{state:'2',attributes:{}},
    'sensor.storage':{state:'38',attributes:{unit_of_measurement:'%'}},
  }};
  const streams=[{id:'s',state:'playing',video_decision:'transcode',audio_decision:'copy',bitrate:4500}];
  const header=card._header(streams);
  const getGroup=align => header.match(new RegExp('class="head-group align-'+align+'">([\\s\\S]*?)<\\/div>'))?.[1]||'';
  assert.ok(getGroup('left').includes('Demandes : 2'));
  assert.ok(getGroup('left').includes('1 flux'));
  assert.ok(getGroup('left').indexOf('Demandes : 2') < getGroup('left').indexOf('1 flux'));
  assert.ok(getGroup('center').includes('Vidéo : 1'));
  assert.ok(getGroup('right').includes('Disque : 38 %'));
  assert.ok(getGroup('right').includes('Débit : 4.5 Mb/s'));
  assert.ok(getGroup('right').indexOf('Disque : 38 %') < getGroup('right').indexOf('Débit : 4.5 Mb/s'));
  assert.doesNotMatch(getGroup('left'),/Débit :/);
  card._config.show_title=true;
  assert.ok(getGroup('left').includes('1 flux')); // explicit alignment unaffected by title
  const shown=card._header(streams);
  assert.match(shown,/<h3>Lectures en cours<\/h3>/);
  assert.match(shown,/class="head-group align-left">[\s\S]*?1 flux/);
});

test('per-statistic style works like entity badges, including icon/name, zero color and blink', () => {
  const {card}=setup();
  card.setConfig({
    show_title:false,header_show_names:false,
    header_show_streams:false,header_show_bandwidth:false,header_show_audio:true,
    header_show_video:true,header_show_transcodes_total:true,
    header_metric_settings:{
      audio:{show_name:true,show_icon:true,zero_color_mode:'custom',zero_custom_color:'#202020',label:'Son',align:'center'},
      video:{show_name:false,show_icon:true,icon:'mdi:movie-open',blink_positive:true,blink_seconds:1.5,align:'right'},
      transcodes_total:{only_positive:true},
    },
  });
  let html=card._header([]);
  assert.match(html,/Son : 0/);
  assert.match(html,/icon="mdi:music-note"/);
  assert.match(html,/--pill-bg:#202020;--pill-text:#FFFFFF/);
  assert.doesNotMatch(html,/Transcodes : 0/);
  const streams=[{id:'video',state:'playing',video_decision:'transcode',audio_decision:'copy'}];
  html=card._header(streams);
  assert.match(html,/icon="mdi:movie-open"/);
  assert.match(html,/--badge-blink:1.5s/);
  assert.match(html,/class="metric blink-positive"/);
  assert.doesNotMatch(html,/Vidéo : 1/);
  assert.match(html,/Transcodes : 1|>1<\/span>/);
  assert.match(html,/Son : 0/);
});

test('per-badge settings sanitize alignment and icon and keep legacy defaults', () => {
  const {card}=setup();
  card.setConfig({});
  assert.equal(Object.keys(card._config.header_metric_settings).length,0);
  assert.equal(card._header([]).includes('class="head-group align-right"><span class="metric'),true);
  card.setConfig({show_title:false,
    header_metric_settings:{
      video:{align:'middle',show_icon:true,icon:'mdi:movie" onclick="bad',show_name:false},
      unknown:{align:'left'},
    },
    header_entity_badges:[{entity:'counter.alice',align:'nope',label:'Alice'}],
  });
  assert.equal(card._config.header_metric_settings.video.align,'auto');
  assert.equal(card._config.header_metric_settings.video.icon,'');
  assert.equal(card._config.header_metric_settings.unknown,undefined);
  assert.equal(card._config.header_entity_badges[0].align,'auto');
  card._config.header_show_video=true;
  assert.doesNotMatch(card._header([]),/onclick=/);
  assert.match(card._header([]),/icon="mdi:filmstrip"/);
  assert.match(card._header([]),/class="head-group align-left">/);
});

test('editor renders the same advanced style and alignment controls for both card types', () => {
  const Editor=classes.get('tracearr-card-editor');
  const editor=new Editor();
  for(const type of ['custom:tracearr-streams-card','custom:tracearr-stream-card']) {
    editor.setConfig({type,header_metric_settings:{video:{
      align:'center',show_icon:true,show_name:false,blink_seconds:1.5,icon:'mdi:movie',
      zero_color_mode:'custom',zero_custom_color:'#102030',
    }},header_entity_badges:[{id:'requests',entity:'counter.request',align:'right',label:'Demandes'}]});
    const html=editorPage(editor,"header",{_badgeDetail:"video"});
    assert.match(html,/data-badge-detail="video" aria-expanded="true"/);
    for(const field of ['align','label','show_name','show_icon','only_positive','blink_positive','blink_seconds','zero_color_mode','zero_custom_color','icon']) {
      assert.match(html,new RegExp('data-metric-setting="'+field+'" data-metric-key="video"'));
    }
    assert.match(html,/data-metric-setting="align" data-metric-key="video"[\s\S]*?value="center" selected/);
    assert.match(editorPage(editor,"header",{_badgeDetail:"entity:requests"}),/data-badge-setting="align" data-badge-index="0"[\s\S]*?value="right" selected/);
    assert.match(html,/data-metric-setting="zero_custom_color" data-metric-key="video"[^>]* value="#102030"/);
    assert.match(html,/data-metric-setting="blink_seconds" data-metric-key="video" value="1.5"/);
    assert.match(html,/data-field="header_show_video"/);
    assert.match(html,/data-order="header_badge_order"/);
  }
});

test('left and right badges have no placeholder for an empty center group', () => {
  const {card}=setup();
  card.setConfig({
    show_title:false,header_show_streams:true,header_show_transcodes_total:true,
    header_show_bandwidth:true,header_entity_badges:[
      {id:'requests',entity:'counter.seerr',label:'Seerr',align:'right'},
    ],
    header_metric_settings:{
      streams:{align:'left'},transcodes_total:{align:'left'},bandwidth:{align:'right'},
    },
  });
  card._hass={states:{'counter.seerr':{state:'0',attributes:{}}}};
  const html=card._header([{id:'play',server_type:'plex',is_transcode:true,
    video_decision:'transcode',audio_decision:'copy',state:'playing',bitrate:1200}]);
  assert.match(html,/<div class="head-metrics"><div class="head-group align-left">/);
  assert.match(html,/class="head-group align-right">/);
  assert.doesNotMatch(html,/class="head-group align-center"/);
  assert.doesNotMatch(html,/class="head-metrics with-center"/);
  const before=html.indexOf('1 flux'),after=html.indexOf('Seerr : 0');
  assert.ok(before>=0 && after>before);
});

test('enhanced centering is enabled only with a visible center and at least one neighbor', () => {
  const {card}=setup();
  card.setConfig({
    show_title:false,header_show_streams:true,header_show_video:true,
    header_metric_settings:{streams:{align:'left'},video:{align:'center',only_positive:true}},
  });
  let html=card._header([]);
  assert.match(html,/<div class="head-metrics"><div class="head-group align-left">/);
  assert.doesNotMatch(html,/head-metrics with-center|head-group align-center/);
  html=card._header([{id:'a',video_decision:'transcode',audio_decision:'copy',state:'playing'}]);
  assert.match(html,/class="head-metrics with-center"/);
  assert.match(html,/class="head-group align-center">/);
  card.setConfig({
    show_title:false,header_show_streams:false,header_show_video:true,
    header_metric_settings:{video:{align:'center'}},
  });
  html=card._header([{id:'a',video_decision:'transcode',audio_decision:'copy',state:'playing'}]);
  assert.match(html,/<div class="head-metrics"><div class="head-group align-center">/);
  assert.doesNotMatch(html,/class="head-group align-left"|class="head-group align-right"/);
});

test('groups preserve left, center and right markup for statistics and entity badges', () => {
  const {card}=setup();
  card.setConfig({
    show_title:false, header_show_streams:true, header_show_bandwidth:true,
    header_entity_badges:[{id:'seerr',entity:'counter.seerr',label:'Seerr',align:'center'}],
    header_metric_settings:{streams:{align:'left'},bandwidth:{align:'right'}},
  });
  card._hass={states:{'counter.seerr':{state:'0',attributes:{}}}};
  const header=card._header([{id:'s',state:'playing',bitrate:2500}]);
  assert.match(header,/<div class="head-metrics with-center">/);
  assert.match(header,/class="head-group align-left">[\s\S]*?1 flux/);
  assert.match(header,/class="head-group align-center">[\s\S]*?Seerr : 0/);
  assert.match(header,/class="head-group align-right">[\s\S]*?Débit : 2.5 Mb\/s/);
});

test('header resize observation follows the current header and ends on disconnect', () => {
  const {card}=setup();
  const observers = [];
  env.ResizeObserver = class {
    constructor(callback) { this.callback = callback; this.nodes = []; observers.push(this); }
    observe(node) { this.nodes.push(node); }
    disconnect() { this.nodes = []; }
  };
  const bounds = width => ({getBoundingClientRect:() => ({width})});
  const center = bounds(220), left = bounds(48), right = bounds(48);
  let metrics = {...bounds(220),classList:{contains:() => false},
    querySelector:q => ({'.align-center':center,'.align-left':left,'.align-right':right})[q]};
  const head = {};
  card.shadowRoot.querySelector = q => q === '.head-metrics.with-center' ? metrics : q === '.head' ? head : null;
  const createElement = env.document.createElement;
  env.document.createElement = () => ({content:{firstElementChild:{}}});
  let layoutChanged = false;
  card._patchHeader = () => layoutChanged;
  env.getComputedStyle = () => ({columnGap:'10px'});
  try {
    card.render();
    assert.deepEqual(observers[0].nodes, [metrics,center,left,right]);
    observers[0].callback();
    const frame = card._headerFrame;
    assert.ok(frames.has(frame), 'narrow row needs a deferred layout adjustment');
    card._refreshHeader([{id:'fixture'}]);
    assert.equal(observers.length,1,'value changes keep the observer for the same groups');
    metrics = {...metrics,querySelector:q => q === '.align-center' ? center : left};
    layoutChanged = true;
    card._refreshHeader([{id:'fixture'},{id:'second'}]);
    assert.deepEqual(observers[0].nodes, []);
    assert.ok(!frames.has(frame), 'replaced header leaves no scheduled layout work');
    assert.deepEqual(observers[1].nodes, [metrics,center,left,left]);
    metrics = null;
    card._refreshHeader([]);
    assert.deepEqual(observers[1].nodes, []);
    assert.equal(observers.length,2);
    metrics = {querySelector:q => q === '.align-center' ? center : left};
    card.connectedCallback();
    assert.ok(observers[2].nodes.includes(metrics));
    card.disconnectedCallback();
    assert.deepEqual(observers[2].nodes, []);
  } finally {
    delete env.ResizeObserver;
    delete env.getComputedStyle;
    env.document.createElement = createElement;
  }
});

test('late WebSocket updates and acknowledgements cannot take over after reattaching to the same HA connection', async () => {
  const {card} = setup();
  const requests = [];
  const source = {subscribeMessage(fn) {
    return new Promise((resolve,reject) => requests.push({fn,resolve,reject}));
  }};
  const push = (request,id) => request.fn({entries:[{id,streams:[]}]});
  const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
  card.isConnected = false;
  card.hass = {connection:source};
  assert.equal(requests.length,0);
  card.isConnected = true; card.connectedCallback();
  card.isConnected = false; card.disconnectedCallback();
  card.isConnected = true; card.connectedCallback();
  card.isConnected = false; card.disconnectedCallback();
  card.isConnected = true; card.connectedCallback();
  const [old,failed,current] = requests;
  let staleClosed = 0, currentClosed = 0;
  current.resolve(() => currentClosed++);
  push(current,'current');
  push(old,'old');
  failed.reject(Error('abandoned subscription'));
  old.resolve(() => staleClosed++);
  await flush();
  assert.equal(card._entryData().id,'current');
  assert.equal(staleClosed,1);
  card.isConnected = false; card.disconnectedCallback();
  assert.equal(currentClosed,1);
  assert.equal(card._entryData(),null);
});

test('a hidden paused session freezes its original clock; switching entries with the same session id resets it', () => {
  const {card} = setup({count:1});
  card.setConfig({show_paused:false,show_poster:false,show_avatar:false,empty_mode:'hide'});
  const stream = {id:'s',state:'playing',duration_ms:120000,progress_ms:5000};
  const publish = (id,streams) => {card._payload={entries:[{id,streams}]}; card.render();};
  time = 0; publish('first',[stream]);
  const clock = card._positions.get('s');
  time = 2000; publish('first',[{...stream,state:'paused'}]);
  time = 8000;
  assert.equal(card._positionAt(clock),7000);
  assert.equal(card._tick,null);
  publish('first',[stream]);
  assert.equal(card._positions.get('s'),clock);
  assert.equal(clock.progress,7000);
  publish('second',[stream]);
  assert.notEqual(card._positions.get('s'),clock);
  assert.equal(card._positions.get('s').progress,5000);
  publish('second',[]);
  assert.equal(card._positions.size,0);
  assert.equal(card._liveFingerprints.size,0);
  card.disconnectedCallback();
});

test('late signed artwork cannot populate a reused session path or restart a retry after disconnect', async () => {
  const {card} = setup();
  card.setConfig({mode:'list',show_avatar:false});
  const stream = {id:'s',state:'playing',poster_url:'/api/v1/images/proxy?fixture=1'};
  const entry = {id:'instance',streams:[stream]};
  const requests = [], applied = [];
  card._hass = {connection:{sendMessagePromise() {
    return new Promise((resolve,reject) => requests.push({resolve,reject}));
  }}};
  card._applyArtwork = (_id,_kind,url) => applied.push(url);
  const publish = streams => {card._payload={entries:[{...entry,streams}]}; card.render();};
  const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
  publish([stream]); publish([]); publish([stream]);
  assert.equal(requests.length,2);
  requests[0].resolve({path:'/old'});
  await flush();
  assert.deepEqual(applied,[]);
  requests[1].resolve({path:'/new'});
  await flush();
  assert.deepEqual(applied,['/new']);
  publish([{...stream,poster_url:'/api/v1/images/proxy?fixture=2'}]);
  card.isConnected = false; card.disconnectedCallback();
  requests[2].reject(Error('late failure'));
  await flush();
  assert.equal(card._images.size,0);
  assert.equal(card._imageRetryTimers.size,0);
  assert.equal(card._imageAttempts.size,0);
});

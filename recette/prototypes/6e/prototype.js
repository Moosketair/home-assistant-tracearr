/* Standalone UX prototype. Its in-memory model is not a proposed YAML schema. */
"use strict";
const $ = id => document.getElementById(id);
const h = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
let lang = "fr", theme = "light", kind = "group", page = "home", scenario = "mixed", decision = "mixed", slide = 0;
let editing = "", styleTarget = "tech", drag = null, timer;
let profile = "new", availability = "both", metadataType = "movie", footerType = "video";
const t = (fr,en) => lang === "fr" ? fr : en;
const tr = pair => t(...pair);
const media = {movie:["Films","Movies"],episode:["Séries","TV shows"],track:["Musique","Music"],other:["Autres médias","Other media"]};
const movies = {title:["Titre","Title"],year:["Année","Year"]};
const series = {series:["Titre de la série","Show title"],season:["Saison","Season"],episode_number:["Numéro d’épisode","Episode number"],episode:["Nom de l’épisode","Episode title"],year:["Année fournie par Tracearr","Year reported by Tracearr"]};
const music = {title:["Titre du morceau","Track title"],artist:["Artiste","Artist"],album:["Album","Album"],year:["Année","Year"],track_number:["Numéro de piste","Track number"],disc_number:["Numéro de disque","Disc number"]};
const tech = {resolution:["Résolution","Resolution"],hdr:["Plage dynamique (HDR / SDR)","Dynamic range (HDR / SDR)"],video_codec:["Codec vidéo","Video codec"],audio_format:["Format audio","Audio format"],audio_codec:["Codec audio","Audio codec"],channels:["Canaux audio","Audio channels"],container:["Conteneur","Container"],bitrate:["Débit du flux","Stream bitrate"]};
const audio = Object.fromEntries(["audio_format","audio_codec","sample_rate","channels","audio_bitrate","container","bitrate"].map(k=>[k,tech[k] || (k==="sample_rate"?["Fréquence d’échantillonnage","Sample rate"]:["Débit audio détaillé","Detailed audio bitrate"])]));
const footer = {health:["Alerte serveur hors ligne","Server offline warning"],server:["Serveur","Server"],device:["Appareil / lecteur","Device / player"],quality:tech.resolution,bitrate:tech.bitrate,codecs:["Codecs","Codecs"]};
const technicalSlots = ["quality","bitrate","codecs"];
const metrics = {streams:["Nombre de flux","Stream count"],bandwidth:["Débit total","Total bitrate"],direct:["Lectures directes","Direct plays"],paused:["Lectures en pause","Paused streams"],video:["Transcodage vidéo seul","Video-only transcodes"],audio:["Transcodage audio seul","Audio-only transcodes"],both:["Transcodage vidéo + audio","Video and audio transcodes"],transcodes_total:["Total des transcodages","Total transcodes"],server_counts:["Flux par serveur","Streams per server"]};
const styles = {classic:["Classique","Classic"],premium:["Premium","Premium"],cinema:["Cinéma","Cinema"],minimal:["Minimaliste","Minimalist"],technical:["Technique","Technical"]};
const families = {header:["En-tête","Header"],tech:["Badges techniques","Technical badges"],indicator:["Indicateurs direct / transcodage","Direct play / transcode indicators"]};
const pages = {
  filters:["Lectures et filtres","Streams and filters","Serveur, utilisateur et tri","Server, user and sorting"],
  appearance:["Apparence","Appearance","Illustrations, fond et taille","Artwork, surface and sizing"],
  header:["En-tête","Header","Statistiques et entités HA","Stats and HA entities"],
  info:["Lecteur et progression","Viewer and progress","Identité, avatar, temps restant et indicateurs","Identity, avatar, remaining time and indicators"],
  metadata:["Titres et métadonnées","Titles and metadata","Films, séries et musique","Movies, TV and music"],
  below:["Détails du flux","Stream details","Serveur, appareil, résolution, codecs et débits","Server, device, resolution, codecs and bitrates"],
  styles:["Styles des badges","Badge styles","Les trois familles","All three badge families"],
  network:["Réseau","Network","Périmètre et exceptions","Scope and overrides"],
};
const carouselTitle = ["Configuration du carrousel","Carousel settings"];
const instances = {auto:["Automatique","Automatic"],studio:["Studio · Plex et Jellyfin","Studio · Plex and Jellyfin"],annex:["Annexe · Emby","Annex · Emby"]};
const profiles = {new:["Nouvelle carte · Premium","New card · Premium"],legacy:["Carte existante · Classique","Existing card · Classic"],compact:["Carte existante · YAML compact","Existing card · compact YAML"]};
const entities = { "sensor.room_temperature":["Température du salon","Living room temperature"],"counter.requests":["Demandes Seerr","Seerr requests"],"binary_sensor.media_online":["Serveur multimédia en ligne","Media server online"]};
const art = name => `art/${name}.svg`;
const streams = [
  {id:"orbit",type:"movie",server:"plex",user:"Camille",title:"The Quiet Orbit",year:2025,art:"orbit",avatar:"orbit-avatar",rate:8.2,local:true,device:"Apple TV",progress:64},
  {id:"tide",type:"episode",server:"plex",user:"Avery",title:"The Lantern",series:"Where the Tide Sleeps",year:2024,art:"tide",avatar:"tide-avatar",rate:4.2,local:false,device:"Web",progress:41,paused:true,down:true},
  {id:"atlas",type:"track",server:"jellyfin",user:"Noa",title:"Signal de minuit",artist:"Studio Sillage",album:"Atlas nocturne",year:2024,art:"atlas",avatar:"glass-avatar",rate:1.2,local:true,device:"Finamp",progress:57},
  {id:"live",type:"other",server:"emby",user:"Noa",title:"Harbour Live",year:2026,art:"glass",avatar:"glass-avatar",rate:2.4,local:false,device:"TV",progress:0},
];
const serverName = {plex:"Plex",jellyfin:"Jellyfin",emby:"Emby"};
const serverColor = {plex:"#E5A00D",jellyfin:"#AA5CC3",emby:"#52B54B"};
const colorGroups = {
  resolution:"8k 4k 1440p 1080p 720p 480p sd", hdr:"dv hdr10plus hdr10 hdr hlg sdr",
  video_codec:"h264 hevc av1 vp9 vp8 mpeg2 mpeg4 mpeg1 vc1", audio_format:"atmos dtsx",
  audio_codec:"truehd eac3 ac3 dts dtshd dtshd_ma dtshd_hra flac alac pcm aac opus mp3 vorbis",
  channels:"mono stereo 5.1 7.1", container:"mkv mp4 mpegts webm avi mov m2ts flv",
};
const catalog = {resolution:"#dcab40",hdr:"#e88d43",video_codec:"#3bb8ad",audio_format:"#a779e8",audio_codec:"#52b54b",channels:"#8894a3",container:"#8894a3"};
const catalogExceptions = {"1440p":"#5991e8","1080p":"#5991e8","720p":"#8894a3","480p":"#8894a3",sd:"#8894a3",dv:"#a779e8",sdr:"#8894a3",h264:"#8894a3",vp8:"#8894a3",mpeg2:"#8894a3",mpeg4:"#8894a3",mpeg1:"#8894a3",vc1:"#8894a3",dtsx:"#43b7dc",eac3:"#8894a3",ac3:"#8894a3",dts:"#43b7dc",dtshd:"#43b7dc",dtshd_ma:"#43b7dc",dtshd_hra:"#43b7dc",aac:"#8894a3",opus:"#8894a3",mp3:"#8894a3",vorbis:"#8894a3"};
const validColor = (value,fallback="#00bcd4") => /^#[0-9a-f]{6}$/i.test(value||"") ? value : fallback;
const ctext = color => {
  const rgb = color.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2] > .179 ? "#101820" : "#ffffff";
};
const initList = (labels,hidden=[]) => Object.keys(labels).map(id=>({id,on:!hidden.includes(id)}));
const init = profile => ({
  mode:"list",selection:"recent",account:"",server:"",session:"",instance:"auto",media:Object.keys(media),paused:true,
  header:true,titleOn:true,title:"",empty:"message",emptyText:"",
  filterServer:"",filterUser:"",transcode:"all",sort:"recent",
  compact:profile==="compact",poster:true,posterSize:100,fontSize:14,surface:"soft",blur:26,overlay:72,edge:"rounded",edgeWidth:4,palette:"theme",paletteColor:"#00bcd4",
  avatar:true,progress:true,remaining:true,end:false,icons:true,episodeStyle:"short",
  harmonized:profile==="new",styleMode:"common",allStyle:"premium",headerStyle:"premium",techStyle:"premium",indicatorStyle:"premium",legacyTechStyle:"classic",
  layout:"compact",...(profile==="new"?{transMode:"source_to_destination"}:{}),
  formatColors:true,formatId:"4k",colors:{},videoOrder:false,videoVisibility:{},
  visible:1,auto:false,interval:7,hover:false,arrows:true,mouse:true,transition:"slide",duration:600,
  bitrate:false,scope:"both",locations:"",aliases:"",avatars:"",
  names:true,positive:false,blink:false,period:2,headerColorMode:"inherit",headerColor:"#00bcd4",zeroMode:"normal",zeroColor:"#576574",
  lists:{
    header:initList(metrics,Object.keys(metrics).slice(1)), footer:initList(footer,["bitrate","codecs"]),
    movies:initList(movies), series:initList(series), music:initList(music,["track_number","disc_number"]),
    video:initList(tech,["hdr","video_codec","audio_format","audio_codec","channels","container","bitrate"]),
    audio:initList(audio,["audio_bitrate","container"]),
  },
  badge:{},
});
const configs = Object.fromEntries(Object.keys(profiles).map(p=>[p,{group:init(p),single:init(p)}]));
let c = configs[profile][kind];
let serial = 0;
const options = object => Object.entries(object).map(([k,v])=>[k,Array.isArray(v)?tr(v):v]);
const bool = (key,fr,en) => `<label class="check"><input type="checkbox" data-k="${key}" ${c[key]?"checked":""}>${h(t(fr,en))}</label>`;
const select = (key,label,values,value=c[key],attr=`data-k="${key}"`) => `<label class="field"><span>${h(tr(label))}</span><select ${attr}>${values.map(([k,l])=>`<option value="${h(k)}" ${String(k)===String(value)?"selected":""}>${h(l)}</option>`).join("")}</select></label>`;
const field = (key,fr,en,type="text",min,max,step=1) => `<label class="field"><span>${h(t(fr,en))}</span><input type="${type}" data-k="${key}" value="${h(c[key])}" ${min===undefined?"":`min="${min}" max="${max}" step="${step}"`}></label>`;
const textArea = (key,fr,en,placeholder) => `<label class="field"><span>${h(t(fr,en))}</span><textarea data-k="${key}" placeholder="${h(placeholder)}">${h(c[key])}</textarea></label>`;
const color = (key,fr,en,value=c[key],attr=`data-k="${key}"`) => `<div class="field"><span>${h(t(fr,en))}</span><div class="color-row"><input type="color" aria-label="${h(t(fr,en))}" ${attr} value="${validColor(value)}"><input type="text" aria-label="${h(`${t(fr,en)} — HEX`)}" ${attr} data-hex value="${h(value)}" pattern="#[0-9a-fA-F]{6}" maxlength="7" spellcheck="false"></div></div>`;
const grid = (...items) => `<div class="grid">${items.join("")}</div>`;
const note = (fr,en) => `<p class="note">${h(t(fr,en))}</p>`;
const hint = (fr,en) => `<p class="hint">${h(t(fr,en))}</p>`;
const block = (fr,en,...parts) => `<section class="block"><h2>${h(t(fr,en))}</h2>${parts.join("")}</section>`;
const isCarousel = () => kind==="group" && c.mode==="carousel";
const activeStyle = key => c.harmonized ? (c.styleMode==="common"?c.allStyle:c[`${key}Style`]) : c.legacyTechStyle;
const legacyVideo = () => activeStyle("tech")==="classic" && c.layout==="compact" && !c.transMode && !c.videoOrder && !Object.keys(c.videoVisibility).length;
const videoOn = id => c.videoVisibility[id]??(id==="resolution" ? isOn("footer","quality") :
  ["video_codec","audio_codec"].includes(id) ? isOn("footer","codecs") :
  id==="bitrate" ? c.bitrate : activeStyle("tech")!=="classic");
const excluded = key => c.media.includes(key)?"":note("Ce média est exclu par le filtre actuel. Vous pouvez préparer ses réglages.","This media type is excluded by the current filter. You can still configure it.");
const action = (id,label,extra="") => `<button type="button" data-action="${id}" ${extra}>${h(label)}</button>`;
const mediaChecks = () => `<fieldset><legend>${t("Types de médias","Media types")}</legend>${grid(...options(media).map(([k,l])=>`<label class="check"><input type="checkbox" data-media="${k}" ${c.media.includes(k)?"checked":""}>${h(l)}</label>`))}</fieldset>`;
const availableInstances = () => availability==="both"?["studio","annex"]:["studio"];
const currentInstance = () => availableInstances().includes(c.instance)?c.instance:availableInstances()[0];
const instanceStreams = () => streams.filter(s=>currentInstance()==="annex"?s.server==="emby":s.server!=="emby");
function keepSaved(choices,key,label=key){
  return !key||choices.some(([value])=>value===key)?choices:[...choices,[key,`${label} · ${t("mémorisé, indisponible","saved, unavailable")}`]];
}
const targets = s => {
  const available=instanceStreams();
  const choices=s==="account"?available.map(x=>[`${x.server}:${x.user}`,`${serverName[x.server]} · ${x.user}`]):
    s==="server"?[...new Set(available.map(x=>x.server))].map(x=>[x,serverName[x]]):available.map(x=>[x.id,`${x.title} · ${x.user}`]);
  const saved=c[{stream:"session",server:"server",account:"account"}[s]];
  const original=streams.find(x=>s==="account"?`${x.server}:${x.user}`===saved:x.id===saved);
  return keepSaved(choices,saved,s==="server"?serverName[saved]||saved:original?(s==="account"?`${serverName[original.server]} · ${original.user}`:original.title):saved);
};
function choices(key,label,values,value){
  return `<fieldset><legend>${h(tr(label))}</legend><div class="choices">${
    options(values).map(([id,text])=>`<label class="choice-tile"><input type="radio" name="${key}" data-ui="${key}" value="${id}" ${id===value?"checked":""}>
      <span>${h(text)}</span></label>`).join("")
  }</div></fieldset>`;
}
function layoutChoices(){
  const unavailable = t("Sélectionnez Carrousel pour ouvrir ses réglages.","Select Carousel to open its settings.");
  return `<fieldset><legend>${t("Disposition de la carte","Card layout")}</legend><div class="choices layout-choices">${
    options({list:["Liste","List"],carousel:["Carrousel","Carousel"]}).map(([id,text])=>`<div class="layout-tile">
      <label class="choice-tile"><input type="radio" name="mode" data-k="mode" value="${id}" ${id===c.mode?"checked":""}>
      <span class="layout-art ${id}" aria-hidden="true"><i></i>${id==="list"?"<i></i><i></i>":"<b>‹ · ›</b>"}</span><span>${text}</span></label>
      ${id==="carousel"?`<button type="button" class="carousel-gear" data-action="carousel-settings" aria-label="${tr(carouselTitle)}"
        title="${isCarousel()?tr(carouselTitle):unavailable}" ${isCarousel()?'':'aria-disabled="true" aria-describedby="carousel-unavailable"'}>${gearIcon}</button>`:""}
    </div>`).join("")
  }</div>${isCarousel()?"":`<p class="hint" id="carousel-unavailable">${unavailable}</p>`}</fieldset>`;
}
function home(){
  const sel = {recent:["Choisir automatiquement une lecture","Choose a stream automatically"],account:["Suivre un compte utilisateur","Follow a user account"],server:["Suivre un serveur multimédia","Follow a media server"],stream:["Afficher une session précise","Show a specific session"]};
  const target = {account:["account",["Compte sur ce serveur","Account on this server"]],server:["server",["Serveur ciblé","Target server"]],stream:["session",["Session active précise","Specific active session"]]}[c.selection];
  const targetHint = {
    recent:["Choisit une lecture selon les filtres et le tri configurés.","Chooses a stream using the configured filters and sort order."],
    account:["Suit les futures lectures du compte sélectionné, selon les filtres applicables.","Follows future streams from the selected account, subject to applicable filters."],
    server:["Affiche une lecture de ce serveur selon les autres filtres et le tri.","Shows a stream from this server using the other filters and sort order."],
    stream:["Suit uniquement cette session, sans remplacement si elle se termine ou est exclue.","Follows only this session, without replacement if it ends or is excluded."],
  }[c.selection];
  const instanceChoices=options(Object.fromEntries(["auto",...availableInstances()].map(id=>[id,instances[id]])));
  return block("Configuration essentielle","Essential settings",
    kind==="group"?layoutChoices():select("selection",["Quelle lecture afficher ?","Which stream to display?"],options(sel))+hint(...targetHint),
    kind==="single" && target ? select(...target,[["",t("Choisir…","Choose…")],...targets(c.selection)]) : "",
    mediaChecks(), bool("paused","Inclure les lectures en pause","Include paused streams"),
    grid(bool("header","Afficher l’en-tête","Show header"),c.header?bool("titleOn","Afficher le titre","Show title"):""),
    grid(c.header&&c.titleOn?field("title","Titre de la carte (facultatif)","Card title (optional)"):"",
      select("empty",["En l’absence de lecture","When nothing is playing"],options({message:["Afficher un message","Show a message"],header_only:["En-tête uniquement","Header only"],hide:["Masquer la carte","Hide the card"]}))),
    c.empty==="message"?field("emptyText","Message personnalisé (facultatif)","Custom message (optional)"):"",
    availableInstances().length>1||c.instance!=="auto"?select("instance",["Instance Tracearr","Tracearr instance"],keepSaved(instanceChoices,c.instance,instances[c.instance]?tr(instances[c.instance]):c.instance))+
      hint("Une instance est une installation de Tracearr, capable de gérer plusieurs serveurs Plex, Jellyfin ou Emby. Automatique (ou une instance indisponible) utilise la première instance disponible sans modifier le choix mémorisé.","An instance is a Tracearr installation and can manage several Plex, Jellyfin or Emby servers. Automatic (or an unavailable instance) uses the first available instance without changing the saved choice."):"")+
    block("Réglages détaillés","Detailed settings",`<nav class="menu" aria-label="${t("Catégories","Categories")}">${Object.entries(pages).map(([id,[fr,en,fr2,en2]])=>
      `<button data-page="${id}"><strong>${h(t(fr,en))} <span aria-hidden="true">›</span></strong><small>${h(t(fr2,en2))}</small></button>`).join("")}</nav>`);
}
function filters(){
  const available=instanceStreams();
  const servers=[...new Set(available.map(s=>s.server))].map(id=>[id,serverName[id]]);
  const users=[...new Set(available.map(s=>s.user))].map(u=>[u,u]);
  return block("Périmètre des lectures","Stream scope",kind==="single"&&c.selection!=="recent" ?
    note("La cible explicite remplace les filtres serveur/utilisateur. Leurs valeurs restent mémorisées.","An explicit target overrides server and user filters. Their values are retained.") :
    grid(select("filterServer",["Filtrer par serveur","Filter by server"],[["",t("Tous les serveurs","All servers")],...keepSaved(servers,c.filterServer,serverName[c.filterServer]||c.filterServer)]),
      select("filterUser",["Filtrer par utilisateur","Filter by user"],[["",t("Tous les utilisateurs","All users")],...keepSaved(users,c.filterUser)])),
    select("transcode",["Direct ou transcodé","Direct play or transcode"],options({all:["Tous","All"],direct:["Direct","Direct"],video:["Vidéo seule","Video only"],audio:["Audio seul","Audio only"],both:["Vidéo et audio","Video and audio"],unknown:["Indéterminé","Unknown"]})),
    select("sort",["Ordre des lectures","Stream sort order"],options({recent:["Plus récente d’abord","Newest first"],user:["Utilisateur","User"],server:["Serveur","Server"]})),
    hint("Sur la carte individuelle, le tri peut changer la lecture choisie si plusieurs correspondent.","On a single-stream card, sorting can change the selected stream when several match."));
}
function appearance(){
  return block("Illustrations et taille","Artwork and sizing",bool("poster","Afficher les affiches et pochettes","Show posters and covers"),
    c.compact?hint("Ce scénario conserve le réglage YAML historique compact: true.","This scenario retains the historical compact: true YAML setting."):"",
    grid(c.poster?field("posterSize","Taille des illustrations (%)","Artwork size (%)","number",50,200):"",field("fontSize","Taille du texte (px)","Text size (px)","number",10,28)),
    hint("Les dimensions de la carte restent dans Mise en page de Home Assistant.","Card dimensions remain in Home Assistant’s Layout tab."))+
    block("Fond et liseré","Surface and accent strip",select("surface",["Fond des lectures","Stream surface"],options({soft:["Simple","Subtle"],transparent:["Transparent","Transparent"],blur:["Cinéma — illustration floutée","Cinema — blurred artwork"]})),
      c.surface==="blur"?grid(field("blur","Flou (px)","Blur (px)","number",0,50),field("overlay","Assombrissement (%)","Dimming (%)","number",25,95)):"",
      grid(select("edge",["Liseré du serveur","Server accent strip"],options({rounded:["Arrondi","Rounded"],straight:["Droit","Straight"],none:["Masqué","Hidden"]})),c.edge!=="none"?field("edgeWidth","Épaisseur (px)","Width (px)","number",2,8):""))+
    block("Palette générale","General palette",select("palette",["Couleur d’accent","Accent color"],options({theme:["Thème","Theme"],server:["Serveur","Server"],custom:["Personnalisée","Custom"]})),c.palette==="custom"?color("paletteColor","Couleur générale","General accent color"):"");
}
function rowList(key, labels, {toggle=true,detail=false, rows=c.lists[key], checked=r=>r.on}={}){
  return `<div class="rows">${rows.map((r,i)=>{
    const entity = r.id.startsWith("entity:");
    const label = entity ? (c.badge[r.id]?.label || (entities[c.badge[r.id]?.entity] ? tr(entities[c.badge[r.id].entity]) : t("Nouvelle entité","New entity"))) : tr(labels[r.id]);
    const canToggle = typeof toggle==="function"?toggle(r.id):toggle;
    return `<div class="row" data-list="${key}" data-id="${r.id}" data-hidden="${canToggle&&!checked(r)}">
      <span draggable="true" class="grip" aria-hidden="true">⠿</span>
      ${canToggle?`<label class="check row-label"><input type="checkbox" data-row-check="${key}" data-id="${r.id}" ${checked(r)?"checked":""}>${h(label)}</label>`:`<span class="row-label">${h(label)}</span>`}
      <div class="actions">${detail?gear(r.id,label):""}
      ${[-1,1].map(d=>action(`move:${key}:${i}:${d}`,d<0?"↑":"↓",`aria-label="${h(`${d<0?t("Monter","Move up"):t("Descendre","Move down")} — ${label}`)}" ${(i+d<0||i+d>=rows.length)?"disabled":""}`)).join("")}</div></div>
      ${detail&&editing===r.id?badgeDetail(r.id,label,entity):""}`;
  }).join("")}</div>`;
}
const gearIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4l.7 2.7 2 .9 2.5-1.3 2 3.5-2 1.8v2.8l2 1.8-2 3.5-2.5-1.3-2 .9L14 21h-4l-.7-2.7-2-.9-2.5 1.3-2-3.5 2-1.8v-2.8l-2-1.8 2-3.5 2.5 1.3 2-.9z"/><circle cx="12" cy="12" r="3"/></svg>';
function gear(id,label){
  const name=h(`${t("Personnaliser","Customize")} — ${label}`);
  return `<button type="button" data-action="edit:${id}" class="detail-button" aria-expanded="${editing===id}" aria-label="${name}" title="${name}">${gearIcon}</button>`;
}
const reorderHint = () => hint("Les lignes masquées restent dans l’ordre. Déplacez-les avec la poignée ou les boutons ↑ ↓.","Hidden rows keep their place in the order. Move them with the handle or the ↑ ↓ buttons.");
function info(){
  return block("Progression et état","Progress and status",grid(bool("progress","Afficher la progression","Show progress"),c.progress?bool("remaining","Afficher le temps restant","Show remaining time"):"",bool("end","Estimation de fin (vidéo)","Estimated end (video)"),bool("icons","Indicateurs direct / transcodage","Direct play / transcode indicators")),
    hint("La musique n’affiche pas d’heure de fin. Une pause reste signalée même si la progression est masquée.","Music has no estimated end time. A pause is still shown when progress is hidden."))+
    block("Identité affichée","Displayed identity",bool("avatar","Afficher l’avatar","Show avatar"),
      textArea("aliases","Alias propres à cette carte","Card-specific aliases","Camille=Camille · studio"),
      c.avatar?textArea("avatars","Avatars personnalisés (HTTPS)","Custom avatars (HTTPS)","Camille=https://example.invalid/avatar.png"):"",
      hint("Le nom affiché ne change pas l’identité du compte. Le prototype ne charge pas les URL saisies.","The display name does not change account identity. This prototype does not load entered URLs."));
}
const audioHelp = () => note(
  "Format audio : format spécifique (ex. Atmos), sinon codec. Codec audio seul : encodage (ex. E‑AC‑3). Le conteneur est indépendant : une piste peut avoir « FLAC » comme codec et comme conteneur.",
  "Audio format: specific format (e.g. Atmos), otherwise codec. Audio codec alone: encoding (e.g. E‑AC‑3). The container is separate: a track can report “FLAC” as both codec and container.");
function metadata(){
  const picker=choices("metadataType",["Média à configurer","Media to configure"],{movie:media.movie,episode:media.episode,track:media.track},metadataType);
  if(metadataType==="movie")return picker+excluded("movie")+
    block("Champs des films","Movie fields",rowList("movies",movies),hint("Les autres médias réutilisent le titre et l’année quand Tracearr les fournit.","Other media reuse title and year when Tracearr provides them."),reorderHint());
  if(metadataType==="episode")return picker+excluded("episode")+
    block("Séries et épisodes","Shows and episodes",rowList("series",series),c.lists.series.some(r=>r.on&&["season","episode_number"].includes(r.id))?
      select("episodeStyle",["Format de saison et épisode","Season and episode format"],[["short","S01E02"],["long",t("Saison 1 · Épisode 2","Season 1 · Episode 2")]]):"",
      hint("Le premier champ visible et renseigné devient le titre. S01E02 est combiné seulement si saison puis numéro sont adjacents.","The first visible field with a value becomes the title. S01E02 is joined only when season precedes the adjacent episode number."),reorderHint());
  return picker+excluded("track")+block("Métadonnées du morceau","Track metadata",rowList("music",music),
    hint("Par défaut : titre du morceau, artiste, puis album et année. Le premier champ visible et renseigné devient le titre. Tracearr peut fournir l’artiste de l’album.","Default: track title, artist, then album and year. The first visible field with a value becomes the title. Tracearr may report the album artist."),reorderHint());
}
const footerUsesBlock = () => footerType==="audio"||!legacyVideo();
function below(){
  const folded=footerUsesBlock(), rows=displayedRows("footer");
  const anchor=rows.find(r=>technicalSlots.includes(r.id)).id;
  const labels=folded?{...footer,[anchor]:["Bloc de badges techniques","Technical badge block"]}:footer;
  const audioPage=footerType==="audio";
  const picker=choices("footerType",["Badges du média","Media badges"],{video:["Films et séries","Movies and TV"],audio:media.track},footerType);
  const example=streams.find(s=>s.id===(audioPage?"atlas":"tide"));
  return picker+(audioPage?excluded("track"):!c.media.some(id=>id!=="track")?excluded("movie"):"")+
    block("A · Informations et position","A · Information and placement",
      folded?hint("Place le bloc entier parmi les informations communes. Cette position est partagée entre les médias ; les badges s’ordonnent à l’intérieur en B.","Place the whole block among the shared items. This position is shared across media types; order the badges inside it in B."):
        note("Classique historique vidéo : résolution, débit et codecs sont des éléments séparés du panneau. Les modifier ici ne crée pas de surcharge technique.","Historical video Classic: resolution, bitrate and codecs are separate panel items. Editing them here does not create a technical override."),
      rowList("footer",labels,{rows,toggle:id=>!folded||!technicalSlots.includes(id),checked:r=>r.id==="bitrate"?c.bitrate:r.on}),reorderHint())+
    (folded?block(audioPage?"B · Badges techniques musicaux":"B · Badges vidéo et audio",audioPage?"B · Music technical badges":"B · Video and audio badges",
      rowList(audioPage?"audio":"video",audioPage?audio:tech,{checked:r=>r.id==="bitrate"?c.bitrate:audioPage?r.on:videoOn(r.id)}),reorderHint(),audioHelp(),
      audioPage?`<div class="swatch-case"><strong>${t("En direct","Direct play")}</strong><span>FLAC · ${t("Codec","Codec")}</span><span>FLAC · ${t("Conteneur","Container")}</span></div>`:""):"")+
    block("Aperçu sous la progression","Preview below progress",
      `<div class="below-example footer chips" data-footer-preview>${footerMarkup(example,{example:true})||h(t("Aucun élément affiché","No visible items"))}</div>`,
      hint("Débit du flux : débit global d’une lecture (Mb/s), visibilité commune aux médias. Débit audio détaillé : mesure de la piste (kb/s). Débit total de l’en-tête : somme des débits concernés.","Stream bitrate: overall bitrate of one stream (Mbps), with shared visibility across media. Detailed audio bitrate: a track measurement (kb/s). Total header bitrate: sum of the applicable streams."));
}
function carousel(){
  return block("Navigation","Navigation",field("visible","Nombre de lectures visibles","Visible stream count","number",1,4),
    grid(bool("arrows","Afficher les flèches","Show arrows"),bool("mouse","Glissement à la souris","Mouse drag"),bool("auto","Défilement automatique","Autoplay")),
    c.auto?grid(field("interval","Intervalle entre lectures (s)","Interval between streams (s)","number",3,120),bool("hover","Suspendre au survol","Pause on hover")):"",
    select("transition",["Transition","Transition"],options({slide:["Glissement","Slide"],fade:["Fondu","Fade"],zoom:["Zoom","Zoom"],flip:["Retournement 3D","3D flip"],none:["Sans animation","No animation"]})),
    c.transition!=="none"?field("duration","Durée de l’animation (ms)","Animation duration (ms)","number",100,3000):"",
    hint("L’intervalle est l’attente avant le prochain déplacement automatique. La durée est le temps de l’effet. L’aperçu étroit reste à une colonne.","The interval is the wait before the next automatic move. Duration controls the effect. A narrow preview stays single-column."));
}
function network(){
  return block("Périmètre et exceptions","Scope and overrides",
    select("scope",["Périmètre du débit (panneau et en-tête)","Bitrate scope (panel and header)"],options({both:["Tous","All streams"],local:["Local uniquement","Local only"],remote:["Distant uniquement","Remote only"]})),
    c.scope!=="both"?textArea("locations","Exceptions réseau de cette carte","Network overrides for this card","plex:Camille=remote\ndevice:Apple TV=local"):"",
    hint("Les exceptions de la carte priment sur les règles de l’intégration. Local/distant écarte les débits non classés, pas les lectures. Ne change pas le débit audio détaillé.","Card overrides take precedence over integration rules. Local/remote excludes unclassified bitrates, not streams. It does not affect detailed audio bitrate."));
}
function headerPage(){
  return (!c.header?note("L’en-tête est masqué. Vous pouvez préparer ses réglages.","The header is hidden. You can still configure it."):"")+
    block("Badges et ordre","Badges and order",rowList("header",metrics,{detail:true,toggle:id=>!id.startsWith("entity:")}),
      action("add-entity",t("Ajouter un badge Home Assistant","Add a Home Assistant badge"),c.lists.header.filter(x=>x.id.startsWith("entity:")).length>=20?"disabled":""),
      hint("L’ordre s’applique dans chaque groupe d’alignement. La liste d’entités est fictive.","Order applies within each alignment group. The entity list is simulated."),reorderHint())+
    block("Réglages communs","Shared settings",
      grid(bool("names","Afficher les noms des badges","Show badge names"),bool("positive","N’afficher que les valeurs positives","Show positive values only"),bool("blink","Clignoter si positif","Blink when positive")),
      c.blink||Object.values(c.badge).some(b=>b.blink)?field("period","Période par défaut (s)","Default period (s)","number",.5,20,.5):"",
      select("headerColorMode",["Couleur normale du bandeau","Normal header color"],options({inherit:["Palette générale","General palette"],theme:["Thème","Theme"],server:["Serveur","Server"],custom:["Particulière","Custom"]})),
      c.headerColorMode==="custom"?color("headerColor","Couleur normale commune","Shared normal color"):"",
      select("zeroMode",["Couleur des valeurs non positives","Color for non-positive values"],options({normal:["Garder la couleur normale","Keep normal color"],custom:["Couleur particulière","Custom color"]})),
      c.zeroMode==="custom"?color("zeroColor","Couleur commune à zéro","Shared zero color"):"",
      note("Le moteur teste un nombre fini strictement positif. Zéro, négatif et texte non numérique sont non positifs. Les règles communes et locales de masquage et clignotement s’ajoutent par OU : un badge ne peut pas annuler une règle commune.","The engine tests for a finite number greater than zero. Zero, negative values and non-numeric text are non-positive. Shared and local hiding/blinking rules are combined with OR: a badge cannot undo a shared rule."));
}
function badgeDetail(id,label,entity){
  const b = c.badge[id]||{};
  const attr = key => `data-badge="${key}" data-id="${id}"`;
  const bSelect = (key,pair,values,def) => select(key,pair,options(values),b[key]??def,attr(key));
  const bCheck = (key,fr,en) => `<label class="check"><input type="checkbox" ${attr(key)} ${b[key]?"checked":""}>${t(fr,en)}</label>`;
  const bInput = (key,fr,en,value=b[key]??"",type="text",extra="") => `<label class="field"><span>${t(fr,en)}</span><input type="${type}" ${attr(key)} value="${h(value)}" ${extra}></label>`;
  const bColor = (key,fr,en,fallback) => color(key,fr,en,b[key]||fallback,attr(key));
  const onOff = {inherit:["Réglage global","Shared setting"],on:["Afficher","Show"],off:["Masquer","Hide"]};
  return `<section class="badge-detail"><h3>${h(label)}</h3>
    ${entity?bSelect("entity",["Entité Home Assistant","Home Assistant entity"],{"":["Choisir…","Choose…"],...entities},""):""}
    ${bInput("label","Nom personnalisé","Custom name")}
    ${grid(bSelect("name",["Visibilité du nom","Name visibility"],onOff,"inherit"),
      bSelect("align",["Alignement","Alignment"],{auto:["Automatique","Automatic"],left:["Gauche","Left"],center:["Centre","Center"],right:["Droite","Right"]},"auto"))}
    ${grid(bCheck("icon","Afficher l’icône","Show icon"),!entity&&b.icon?bInput("mdi","Icône MDI personnalisée","Custom MDI icon","","text",'placeholder="mdi:play-circle-outline"'):"")}
    ${grid(bCheck("positive","Masquer si non positif","Hide when non-positive"),bCheck("blink","Clignoter si positif","Blink when positive"))}
    ${c.blink||b.blink?grid(bInput("period","Période locale (s)","Local period (s)",b.period??c.period,"number",'min=".5" max="20" step=".5"'),
      b.period!==undefined?action(`reset-period:${id}`,t("Hériter de la période","Inherit period")):hint("Période héritée","Inherited period")):""}
    ${bSelect("normalMode",["Couleur normale","Normal color"],{inherit:["Palette du bandeau","Header palette"],custom:["Couleur particulière","Custom color"]},"inherit")}
    ${b.normalMode==="custom"?bColor("normal","Couleur normale personnalisée","Custom normal color","#00bcd4"):""}
    ${bSelect("zeroMode",["Couleur des valeurs non positives","Color for non-positive values"],{inherit:["Réglage global","Shared setting"],custom:["Couleur particulière","Custom color"]},"inherit")}
    ${b.zeroMode==="custom"?bColor("zero","Couleur personnalisée à zéro","Custom zero color","#576574"):""}
    ${hint("La couleur à zéro prime sur la couleur normale. Les règles globales de visibilité et clignotement restent actives.","Zero color takes precedence over normal color. Shared visibility and blinking rules still apply.")}
    <div class="swatch-case" data-color-example="${id}">${badgeCases(id,label)}</div>
    ${entity?action(`remove:${id}`,t("Supprimer le badge","Remove badge")):""}</section>`;
}
// The two status pictograms are the same inline paths as v0.1.19.
const icons = {
  audio:'<path d="M3 9h4.2L12.8 4v16l-5.6-5H3V9Z"/><path d="M16.1 8.1c1.9 2 1.9 5.8 0 7.8m2.7-10.7c3.3 3.7 3.3 10 0 13.7"/>',
  video:'<rect x="2.8" y="8.5" width="18.4" height="12.3" rx="1.8"/><path d="M3.8 8.5 2.6 5.9a1.5 1.5 0 0 1 1-2L18.9 1.7a1.4 1.4 0 0 1 1.6 1.1l.4 2.3-17.1 3.4ZM8.3 3.2l3.1 4.1m2.2-4.8 3.2 4.1"/><path d="m9.5 11.8 5.7 3-5.7 3.1v-6.1Z" fill="currentColor" stroke="none"/>',
  chart:'<path d="M5 19v-5m7 5V9m7 10V4"/>',
  play:'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`;
function pill(family,text,tone="#8894a3",detail="",iconKey="",label="",style,extra=""){
  const chosen = style || activeStyle(family);
  const legacy = !style && !c.harmonized && family!=="tech";
  const cls = legacy?(family==="indicator"?"legacy-icon":"legacy-pill") : `badge ${chosen}`;
  const css = `--tone:${validColor(tone,"#8894a3")};--on-tone:${ctext(validColor(tone,"#8894a3"))}`;
  return `<span class="${cls} ${extra}" style="${css}" ${label?`role="img" title="${h(label)}" aria-label="${h(label)}"`:""}>${iconKey?icon(iconKey):""}${text||detail?`<span><strong>${h(text)}</strong>${detail?`<small>${h(detail)}</small>`:""}</span>`:""}</span>`;
}
const baseColor = (mode,custom,server) => mode==="custom"?validColor(custom):mode==="server"&&server?serverColor[server]:theme==="dark"?"#62d8df":"#087e89";
function headerBadge(id,label,value,server="",options={}){
  const b = c.badge[id]||{};
  const positive = Number.isFinite(Number(value)) && Number(value)>0;
  if ((b.positive||c.positive)&&!positive) return options.sample?`<small>${t("Masqué","Hidden")} · ${h(value)}</small>`:"";
  const name = b.name==="on" || (b.name!=="off"&&c.names);
  const normal = b.normalMode==="custom"?validColor(b.normal):
    c.headerColorMode==="inherit"?baseColor(c.palette,c.paletteColor,server):baseColor(c.headerColorMode,c.headerColor,server);
  const tone = !positive && b.zeroMode==="custom"?validColor(b.zero,"#576574"):!positive && c.zeroMode==="custom"?validColor(c.zeroColor,"#576574"):normal;
  const blinking = positive&&(b.blink||c.blink)&&!options.sample;
  const title = b.label || label;
  const text = `${name&&title?`${title} : `:""}${options.display??value}`;
  return (blinking?`<span class="blink" style="--period:${Number(b.period??c.period)}s">`:"")+pill("header",text,tone,"",b.icon?(b.mdi?.includes("play")?"play":"chart"):"",`${title} · ${options.display??value}`)+(blinking?"</span>":"");
}
function badgeCases(id,label){
  return [[3,t("Positif","Positive")],[0,t("Zéro","Zero")],[-1,t("Négatif","Negative")],["off",t("Texte","Text")]].map(([v,l])=>`<div><small>${l}</small><br>${headerBadge(id,label,v,"",{sample:true})}</div>`).join("");
}
function indicator(type,state,style){
  const states = {direct:["Lecture directe","Direct play"],transcode:["Transcodage","Transcoding"],unknown:["Indéterminé","Unknown"]};
  const name = type==="video"?t("Vidéo","Video"):t("Audio","Audio");
  const label = `${name} · ${tr(states[state])}`;
  return pill("indicator","",{direct:"#12bb70",transcode:"#ff9900",unknown:"#a3a3a3"}[state],"",type,label,style,"status-badge");
}
function styleCard(key){
  const selected = activeStyle(!c.harmonized||c.styleMode==="common"?"tech":styleTarget);
  return `<button data-action="style:${key}" aria-pressed="${selected===key}"><strong>${tr(styles[key])}</strong><span class="chips">
    ${pill("header","3", "#087e89", "", "chart",tr(families.header),key)}
    ${pill("tech","4K","#dcab40",key==="technical"?"3840 × 2160":"", "",tr(families.tech),key)}
    ${indicator("audio","transcode",key)}</span></button>`;
}
function transcodeChoices(){
  const badge = (text,id,tone) => pill("tech",text,fmtTone(id,tone));
  const sourceRes = badge("4K","4k","#dcab40"), outputRes = badge("1080p","1080p","#5991e8");
  const sourceAudio = badge("ATMOS","atmos","#a779e8"), outputAudio = badge("AAC","aac","#8894a3");
  const examples = [
    ["destination",t("Destination uniquement","Destination only"),t("Affiche uniquement les caractéristiques de sortie disponibles.","Shows only available output details."),outputRes,outputAudio],
    ["source_to_destination",t("Source → destination","Source → destination"),t("Montre les transformations effectuées.","Shows what changed during transcoding."),`${sourceRes} → ${outputRes}`,`${sourceAudio} → ${outputAudio}`],
  ];
  return `<fieldset class="transcode-choices"><legend>${t("Présentation du transcodage","Transcode display")}</legend>
    <div class="transcode-options">${examples.map(([value,title,description,video,audio])=>`<label class="choice-tile">
      <input type="radio" name="transMode" value="${value}" data-k="transMode" ${c.transMode===value?"checked":""} aria-label="${title}" aria-describedby="trans-${value}">
      <span class="transcode-label"><strong>${title}</strong><small id="trans-${value}">${description}</small>
        <span class="chips" aria-hidden="true"><span class="inline">${video}</span><span aria-hidden="true">—</span><span class="inline">${audio}</span></span></span>
    </label>`).join("")}</div>
    ${!c.transMode?`<p class="note" data-trans-unchanged>${t("La présentation actuelle est conservée jusqu’au choix d’un nouveau mode.","The current presentation is preserved until you choose a new mode.")}</p>`:""}</fieldset>`;
}
function stylesPage(){
  const id = c.formatId;
  const group = Object.keys(colorGroups).find(k=>colorGroups[k].split(" ").includes(id));
  const formatOptions = Object.entries(colorGroups).flatMap(([k,ids])=>ids.split(" ").map(value=>[value,`${tr(tech[k])} · ${value.toUpperCase()}`]));
  return block("Identité des badges","Badge appearance",bool("harmonized","Activer les styles harmonisés","Enable harmonized styles"),
    note("Les nouvelles cartes commencent en Premium harmonisé. Les cartes existantes gardent leur rendu historique sans activation explicite.","New cards start with harmonized Premium. Existing cards keep their historical appearance unless explicitly opted in."),
    c.harmonized?select("styleMode",["Application des styles","Style application"],options({common:["Un style commun","One shared style"],independent:["Par famille","Per family"]})):"",
    c.harmonized&&c.styleMode==="independent"?select("styleTarget",["Famille à personnaliser","Family to customize"],options(families),styleTarget,'data-ui="styleTarget"'):"",
    !c.harmonized?hint("Sans harmonisation, les choix ci-dessous ne modifient que le style technique.","Without harmonization, these choices only change the technical style."):"",
    `<div class="styles">${Object.keys(styles).map(styleCard).join("")}</div>`)+
    block("Présentation technique","Technical display",select("layout",["Disposition des badges techniques","Technical badge layout"],options({compact:["Compacte","Compact"],separate:["Séparée par groupe","Separate by group"]})),
      transcodeChoices(),
      hint("Si seule la source est connue, elle peut être affichée en comparaison. Aucune valeur de sortie n’est inventée.","When only the source is known, comparison can show it. No output value is invented."))+
    (activeStyle("tech")==="classic"?"":block("Couleurs techniques","Technical colors",bool("formatColors","Couleurs par format","Format colors"),
      c.formatColors?select("formatId",["Format à personnaliser","Format to customize"],formatOptions)+
        color("format","Couleur particulière","Custom color",c.colors[id]||catalogExceptions[id]||catalog[group],'data-format-color="true"')+
        `<div class="actions">${action("reset-format",t("Réinitialiser ce format","Reset this format"),c.colors[id]?"":"disabled")}${action("reset-formats",t("Réinitialiser toutes les couleurs","Reset all colors"),Object.keys(c.colors).length?"":"disabled")}</div>`:""));
}
const views = {home,filters,appearance,header:headerPage,info,metadata,below,styles:stylesPage,carousel,network};
function refreshEditor(focus=false){
  if(page==="carousel"&&!isCarousel()) page="home";
  const title=page==="home"?t("Configurer la carte","Configure card"):tr(page==="carousel"?carouselTitle:pages[page].slice(0,2));
  $("editor").innerHTML=`<div class="head">${page==="home"?"":action("home",t("← Accueil","← Home"),'class="back"')}
    <p class="eyebrow">${t("Configuration Lovelace · maquette","Lovelace configuration · prototype")}</p><h1 id="page-title" tabindex="-1">${h(title)}</h1>
    <p class="muted">${kind==="group"?t("Carte groupée","Grouped card"):t("Carte individuelle","Single-stream card")}</p></div>${views[page]()}`;
  if(focus) $("page-title").focus();
}
function refreshChrome(){
  document.documentElement.lang=lang;
  document.documentElement.dataset.theme=theme;
  $("subtitle").textContent=t("6E.3.C · prototype interactif","6E.3.C · interactive prototype");
  $("toolbar").innerHTML=
    `<select data-ui="kind" aria-label="${t("Type de carte","Card type")}"><option value="group" ${kind==="group"?"selected":""}>${t("Carte groupée","Grouped card")}</option><option value="single" ${kind==="single"?"selected":""}>${t("Carte individuelle","Single-stream card")}</option></select>`+
    action("lang",lang==="fr"?"English":"Français")+action("theme",theme==="dark"?t("Thème clair","Light theme"):t("Thème sombre","Dark theme"));
  $("scenario").innerHTML=`<div class="head"><p class="eyebrow">${t("Données fictives · hors Home Assistant","Sample data · outside Home Assistant")}</p>
    <h2 id="preview-title">${t("Aperçu simulé","Simulated preview")}</h2>
    <p class="muted">${t("Les changements restent dans cet onglet, sans enregistrement.","Changes stay in this tab and are not saved.")}</p></div>`+
    grid(select("profile",["Configuration d’exemple","Example configuration"],options(profiles),profile,'data-ui="profile"'),
      select("availability",["Instances disponibles (simulation)","Available instances (simulation)"],options({both:["Studio et Annexe","Studio and Annex"],one:["Studio uniquement","Studio only"]}),availability,'data-ui="availability"'))+
    grid(select("scenario",["Exemple de lecture","Playback example"],options({mixed:["Mixte","Mixed"],movie:media.movie,episode:media.episode,track:media.track,other:media.other,empty:["Sans lecture","Nothing playing"]}),scenario,'data-ui="scenario"'),
      select("decision",["Décision fictive","Simulated decision"],options({mixed:["Selon la lecture","Per stream"],direct:["Direct","Direct"],transcode:["Transcodé","Transcoded"],audio:["Audio seul","Audio only"],video:["Vidéo seule (hors musique)","Video only (except music)"],unknown:["Indéterminé","Unknown"]}),decision,'data-ui="decision"'));
}
const mapping = text => Object.fromEntries(text.split(/\r?\n/).flatMap(line=>{
  const i=line.indexOf("="); return i<1||!line.slice(i+1).trim()?[]:[[line.slice(0,i).trim(),line.slice(i+1).trim()]];
}));
const alias = s => {const m=mapping(c.aliases);return m[`${s.server}:${s.user}`]||m[s.user]||s.user;};
const modeOf = s => ({
  unknown:"unknown",direct:"direct",transcode:s.type==="track"?"audio":"both",
  audio:"audio",video:s.type==="track"?"direct":"video",mixed:s.type==="episode"?"both":"direct",
}[decision]);
const isOn = (key,id) => c.lists[key].find(r=>r.id===id)?.on;
function chosenStreams(){
  const targeted=kind==="single"&&c.selection!=="recent";
  const list=instanceStreams().filter(s=>(scenario==="mixed"||scenario===s.type)&&c.media.includes(s.type)&&
    (c.paused||!s.paused)&&(c.transcode==="all"||c.transcode===modeOf(s))&&
    (targeted?({account:`${s.server}:${s.user}`===c.account,server:s.server===c.server,stream:s.id===c.session}[c.selection]):
      (!c.filterServer||s.server===c.filterServer)&&(!c.filterUser||[s.user,alias(s)].includes(c.filterUser))));
  if(c.sort==="user") list.sort((a,b)=>alias(a).localeCompare(alias(b),lang));
  if(c.sort==="server") list.sort((a,b)=>serverName[a.server].localeCompare(serverName[b.server],lang));
  return kind==="single"?list.slice(0,1):list;
}
function scoped(s){
  const rules=mapping(c.locations);
  const where=[`${s.server}:device:${s.device}`,`${s.server}:${s.user}`,`server:${s.server}`,`device:${s.device}`,s.user].map(k=>rules[k]).find(Boolean)||
    (s.local?"local":"remote");
  return c.scope==="both"||c.scope===where.toLowerCase()?s.rate:null;
}
const rateText = n => `${n.toLocaleString(lang,{minimumFractionDigits:1,maximumFractionDigits:1})} ${t("Mb/s","Mbps")}`;
function previewHeader(list){
  if(!c.header) return "";
  const count = mode => list.filter(s=>modeOf(s)===mode).length;
  const values = {streams:list.length,bandwidth:list.reduce((n,s)=>n+(scoped(s)||0),0),direct:count("direct"),
    paused:list.filter(s=>s.paused).length,video:count("video"),audio:count("audio"),both:count("both"),
    transcodes_total:count("audio")+count("video")+count("both")};
  const align={left:[],center:[],right:[]};
  for(const r of c.lists.header){
    if(!r.on) continue;
    const b=c.badge[r.id]||{};
    const col=align[b.align&&b.align!=="auto"?b.align:c.titleOn?"right":"left"];
    if(r.id.startsWith("entity:")){
      const v={"sensor.room_temperature":"21.4","counter.requests":"0","binary_sensor.media_online":"on"}[b.entity];
      if(v!==undefined) col.push(headerBadge(r.id,tr(entities[b.entity]),v,"",{display:b.entity==="sensor.room_temperature"?`${Number(v).toLocaleString(lang)} °C`:v==="on"?t("En ligne","Online"):v}));
    } else if(r.id==="server_counts"){
      for(const srv of Object.keys(serverName)) {
        const n=list.filter(s=>s.server===srv).length;
        if(n) col.push(headerBadge(r.id,serverName[srv],n,srv));
      }
    } else col.push(headerBadge(r.id,tr(metrics[r.id]),values[r.id],"",{display:r.id==="bandwidth"?rateText(values.bandwidth):undefined}));
  }
  return `<div class="live-heading">${c.titleOn?`<h2>${h(c.title||t("Lectures en cours","Now playing"))}</h2>`:""}${Object.entries(align).map(([key,values])=>values.some(Boolean)?`<div class="aligned ${key}">${values.join("")}</div>`:"").join("")}</div>`;
}
function meta(s){
  if(s.type!=="episode") return c.lists.movies.filter(r=>r.on).map(r=>s[r.id]).filter(Boolean);
  const long=c.episodeStyle==="long";
  const names={series:s.series,season:long?t("Saison 1","Season 1"):"S01",episode_number:long?t("Épisode 2","Episode 2"):"E02",episode:s.title,year:s.year};
  const out=[];
  for(const r of c.lists.series.filter(r=>r.on)){
    if(!long&&r.id==="episode_number"&&out.at(-1)==="S01") out[out.length-1]+="E02";
    else out.push(names[r.id]);
  }
  return out;
}
function mediaMarkup(s){
  const title = value => `<div class="media-title" title="${h(value)}">${h(value)}</div>`;
  if(s.type!=="track"){
    const parts=meta(s);
    return parts.length?title(parts[0])+(parts.length>1?`<div class="media-sub">${h(parts.slice(1).join(" · "))}</div>`:""):"";
  }
  const values={...s,track_number:`${t("Piste","Track")} 3`,disc_number:`${t("Disque","Disc")} 1`};
  const [first,...rest]=c.lists.music.filter(r=>r.on&&values[r.id]);
  if(!first)return "";
  const lines=[];
  const standalone = row => ["title","artist"].includes(row.id);
  for(const row of rest){
    const last=lines.at(-1);
    if(last&&!standalone(last[0])&&!standalone(row))last.push(row);
    else lines.push([row]);
  }
  return title(values[first.id])+lines.map(line=>`<div class="media-sub ${line[0].id==="artist"?"music-artist":"music-album"}">${h(line.map(r=>values[r.id]).join(" · "))}</div>`).join("");
}
const fmtTone=(id,normal)=>activeStyle("tech")!=="classic"&&c.formatColors?c.colors[id]||normal:"#8894a3";
function technical(s,mode=modeOf(s)){
  const music=s.type==="track";
  const converting=["video","audio","both"].includes(mode), outputUnknown=mode==="unknown";
  const compare=c.transMode==="source_to_destination"||(!c.transMode&&music), dest=c.transMode==="destination";
  const ry = scoped(s);
  const simple = (text,detail,id,defaultTone,label) => pill("tech",text,fmtTone(id,defaultTone),activeStyle("tech")==="technical"?detail:"","",label||text);
  const pair = (before,after,label) => {
    const make = x=>simple(...x,label?`${label} · ${x[0]}`:"");
    if(compare&&after&&before[0]!==after[0]) return `<span class="inline">${make(before)} <span aria-hidden="true">→</span>${make(after)}</span>`;
    return make(after||before);
  };
  const v = {
    resolution:[["4K","3840 × 2160","4k","#dcab40"],["1080p","1920 × 1080","1080p","#5991e8"]],
    hdr:[["HDR10+","HDR10+","hdr10plus","#e88d43"]],
    video_codec:[["HEVC","H.265","hevc","#3bb8ad"],["H.264","AVC","h264","#8894a3"]],
    channels:[[music?"2.0":"7.1",t("Canaux","Channels"),music?"stereo":"7.1","#8894a3"],["2.0",t("Stéréo","Stereo"),"stereo","#8894a3"]],
    container:[[music?"FLAC":"MKV",music?t("Conteneur","Container"):"Matroska",music?"":"mkv","#8894a3"],[music?"MPEG-TS":"MP4","",music?"mpegts":"mp4","#8894a3"]],
    sample_rate:[[lang==="fr"?"44,1 kHz":"44.1 kHz","","","#8894a3"]],
    audio_bitrate:[["902 kb/s","","","#8894a3"]],
  };
  const group=music?"audio":"video";
  const enabled=id=>music?isOn(group,id):videoOn(id);
  const format=enabled("audio_format"), codec=enabled("audio_codec");
  const flac=["FLAC","","flac","#52b54b"], eac=["E‑AC‑3","Dolby Digital+","eac3","#8894a3"], aac=["AAC","","aac","#8894a3"];
  v.audio_format=[music?flac:["ATMOS",codec?"E‑AC‑3":"Dolby Atmos","atmos","#a779e8"],aac];
  v.audio_codec=[music?flac:eac,aac];
  const order = c.lists[group].map(r=>r.id);
  const cats={resolution:"video",hdr:"video",video_codec:"video",container:"general",bitrate:"general"};
  const markup = order.flatMap(id=>{
    if(id==="bitrate") return c.bitrate&&ry!==null?[[id,simple(rateText(ry),"","","#8894a3",tr(tech.bitrate))]]:[];
    if(!enabled(id)) return [];
    if(id==="audio_codec" && format && (music||c.transMode)) return [];
    const [before,after] = v[id];
    const affected = converting&&(id==="container"||mode==="both"||(cats[id]||"audio")===mode);
    if(affected&&dest&&!after) return [];
    const value = !outputUnknown&&affected&&after&&(c.transMode||music||["video_codec","audio_codec"].includes(id)) ? pair(before,after,tr((music?audio:tech)[id])) :
      simple(...before,`${tr((music?audio:tech)[id])} · ${before[0]}${affected&&!after?t(" (source)"," (source)"):""}`);
    return [[id,value]];
  });
  if(!markup.length)return "";
  if(c.layout!=="separate") return `<div class="technical-block chips">${markup.map(([,html])=>html).join("")}</div>`;
  return `<div class="technical-block separated">${[...new Set(markup.map(([id])=>cats[id]||"audio"))].map(g=>`<div class="chips" data-tech-group="${g}">${markup.filter(([id])=>(cats[id]||"audio")===g).map(([,html])=>html).join("")}</div>`).join("")}</div>`;
}
function footerMarkup(s,{example=false}={}){
  const streamColor=baseColor(c.palette,c.paletteColor,s.server);
  const rate=scoped(s);
  const other={
    health:s.down?`<small class="paused">${t("Serveur hors ligne","Server offline")}</small>`:"",
    server:h(serverName[s.server]),device:h(s.device),
    quality:s.type==="other"?"":pill("tech","4K",streamColor,"","","","classic","legacy-pill legacy-chip"),
    bitrate:c.bitrate&&rate!==null?pill("tech",rateText(rate),streamColor,"","","","classic","legacy-pill legacy-chip"):"",
    codecs:isOn("footer","codecs")?"HEVC / AAC":"",
  };
  const isBlock=s.type==="track"||!legacyVideo();
  let past=false;
  return c.lists.footer.flatMap(r=>{
    if(isBlock&&technicalSlots.includes(r.id)){
      if(past) return []; past=true;
      const content=technical(s,example&&s.type==="track"?"direct":modeOf(s));
      return content?`<div class="footer-block" data-footer-item="technical">${content}</div>`:[];
    }
    return (r.on||r.id==="bitrate")&&other[r.id]?`<span data-footer-item="${r.id}">${other[r.id]}</span>`:[];
  }).join("");
}
function panel(s){
  const music=s.type==="track", mode=modeOf(s);
  const iconState=type=>mode==="unknown"?"unknown":mode==="both"||mode===type?"transcode":"direct";
  const streamColor=baseColor(c.palette,c.paletteColor,s.server), bits=footerMarkup(s);
  return `<article data-media-type="${s.type}" class="panel ${c.surface} ${c.edge} ${c.compact?"compact":""}" style="--size:${c.fontSize}px;--poster:${Math.round((c.compact?48:73)*c.posterSize/100)}px;--edge:${c.edgeWidth}px;--server:${serverColor[s.server]};--stream-color:${streamColor}">
    ${c.surface==="blur"?`<div class="backdrop" style="background-image:linear-gradient(#121b23${Math.round(c.overlay*2.55).toString(16).padStart(2,"0")},#121b23${Math.round(c.overlay*2.55).toString(16).padStart(2,"0")}),url('${art(s.art)}');filter:blur(${c.blur}px)"></div>`:""}
    ${c.poster?`<div class="poster-wrap ${music?"music":""}"><img class="poster" src="${art(s.art)}" alt="">${s.paused?`<span class="poster-pause" aria-label="${t("Lecture en pause","Playback paused")}">Ⅱ</span>`:""}</div>`:""}
    ${c.icons?`<div class="media-flags" aria-label="${music?t("État du flux audio","Audio stream status"):t("État du flux audio et vidéo","Audio and video stream status")}">${music?"":indicator("video",iconState("video"))}${indicator("audio",iconState("audio"))}</div>`:""}
    <div class="info">
    <div class="who">${c.avatar?`<img class="avatar" src="${art(s.avatar)}" alt="">`:""}${h(alias(s))}</div>
    ${mediaMarkup(s)}
    ${c.progress?`<div class="progress"><i style="width:${s.progress}%"></i></div>`:""}
    ${c.progress||s.paused||c.end&&!music?`<div class="times"><span>${c.progress||c.end&&!music?music?`2:17${c.remaining?" / −1:43":""}`:`38:42${c.progress&&c.remaining?" / −22:36":""}`:""}</span>${s.paused?`<span class="paused">${t("En pause","Paused")}</span>`:c.end&&!music?`<span>${t("Fin à","Ends at")} 22:41</span>`:""}</div>`:""}
    ${bits?`<div class="footer chips">${bits}</div>`:""}</div></article>`;
}
function refreshPreview(animate=false){
  const list=chosenStreams(), carousel=isCarousel()&&list.length>0;
  const width=$("preview").clientWidth;
  const visible=Math.min(width<=520?1:c.visible,list.length);
  const last=Math.max(0,list.length-visible);
  slide=Math.max(0,Math.min(last,slide));
  const selected=carousel?list.slice(slide,slide+visible):list;
  $("preview").innerHTML=!list.length&&c.empty==="hide"?note("La carte serait masquée.","The card would be hidden."):
    `<div class="live-card">${previewHeader(list)}${list.length?`<div ${carousel?`class="slides" style="--visible:${visible}" tabindex="0" aria-label="${t("Aperçu du carrousel","Carousel preview")}"`:"class=\"live-stack\""}>${selected.map(panel).join("")}</div>`:
      c.empty==="message"?`<p class="empty">${h(c.emptyText||t("Aucune lecture en cours","Nothing is playing"))}</p>`:""}
    ${carousel&&last>0&&c.arrows?`<div class="actions pager">${action("prev","‹",`aria-label="${t("Précédent","Previous")}"`)}<span>${slide+1} / ${list.length}</span>${action("next","›",`aria-label="${t("Suivant","Next")}"`)}</div>`:""}</div>`;
  let x;
  const sl=$("preview").querySelector(".slides");
  if(sl){
    sl.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();step(e.key==="ArrowRight"?1:-1);$("preview").querySelector(".slides")?.focus();}});
    sl.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&!c.mouse)return;x=e.clientX;sl.setPointerCapture(e.pointerId);});
    sl.addEventListener("pointerup",e=>{if(x!==undefined&&Math.abs(x-e.clientX)>38)step(x>e.clientX?1:-1);x=undefined;});
    if(animate&&c.transition!=="none"&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      const transforms={slide:"translateX(18px)",fade:"none",zoom:"scale(.95)",flip:"perspective(500px) rotateY(14deg)"};
      sl.animate([{opacity:.35,transform:transforms[c.transition]},{opacity:1,transform:"none"}],{duration:c.duration,easing:"ease-out"});
    }
  }
}
function step(d){
  const total=chosenStreams().length, last=Math.max(0,total-($("preview").clientWidth<=520?1:c.visible));
  if(!last)return;
  slide=(slide+d+last+1)%(last+1);refreshPreview(true);
}
function arm(){
  clearInterval(timer);
  if(isCarousel()&&c.auto) timer=setInterval(()=>{if(!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!(c.hover&&$("preview").matches(":hover")))step(1);},c.interval*1000);
}
function displayedRows(key){
  const rows=c.lists[key];
  if(key!=="footer"||!footerUsesBlock())return rows;
  const anchor=rows.find(r=>technicalSlots.includes(r.id));
  return rows.filter(r=>r===anchor||!technicalSlots.includes(r.id));
}
function move(key,from,to){
  const shown=displayedRows(key), original=c.lists[key];
  if(!shown[from]||!shown[to]||from===to)return;
  const reordered=[...shown], [item]=reordered.splice(from,1);
  reordered.splice(to,0,item);
  if(key==="footer"&&shown!==original){
    let i=0;
    const anchor=shown.find(r=>technicalSlots.includes(r.id));
    let saved=original.map(r=>shown.includes(r)?reordered[i++]:r);
    const earlier=saved.slice(0,saved.indexOf(anchor)).filter(r=>!shown.includes(r));
    saved=saved.filter(r=>!earlier.includes(r));
    saved.splice(saved.indexOf(anchor)+1,0,...earlier);c.lists[key]=saved;
  }else c.lists[key]=reordered;
  if(key==="video")c.videoOrder=true;
  refreshEditor();refreshPreview();
  const row=[...$("editor").querySelectorAll(`.row[data-list="${key}"]`)].find(r=>r.dataset.id===item.id);
  (row?.querySelector(`button[data-action^="move:"][data-action$=":${to>from?1:-1}"]:not(:disabled)`) ||
    row?.querySelector('button[data-action^="move:"]:not(:disabled)') || row?.querySelector("input"))?.focus();
  $("announce").textContent=t(`Déplacé en position ${to+1} sur ${shown.length}.`,`Moved to position ${to+1} of ${shown.length}.`);
}
function refresh(heading=false){refreshEditor(heading);refreshPreview();arm();}
document.addEventListener("click",e=>{
  const button=e.target.closest("button");
  if(!button)return;
  if(button.dataset.page){page=button.dataset.page;editing="";refresh(true);return;}
  const [actionName,id,index,d]=String(button.dataset.action||"").split(":");
  const target=String(button.dataset.action||"").slice(actionName.length+1);
  switch(actionName){
    case "home":{
      const previous=page;page="home";editing="";refresh();
      $("editor").querySelector(previous==="carousel"?'[data-action="carousel-settings"]':`[data-page="${previous}"]`)?.focus();return;
    }
    case "carousel-settings":if(isCarousel()){page="carousel";refresh(true);}return;
    case "lang":lang=lang==="fr"?"en":"fr";refreshChrome();refresh();$("toolbar").querySelector('[data-action="lang"]')?.focus();return;
    case "theme":theme=theme==="dark"?"light":"dark";refreshChrome();refresh();$("toolbar").querySelector('[data-action="theme"]')?.focus();return;
    case "next":case "prev":step(actionName==="next"?1:-1);$("preview").querySelector(`[data-action="${actionName}"]`)?.focus();arm();return;
    case "move":move(id,Number(index),Number(index)+Number(d));return;
    case "edit":editing=editing===target?"":target;break;
    case "add-entity":editing=`entity:${++serial}`;c.lists.header.push({id:editing,on:true});break;
    case "remove":c.lists.header=c.lists.header.filter(r=>r.id!==target);delete c.badge[target];editing="";break;
    case "reset-period":delete c.badge[target].period;break;
    case "reset-format":delete c.colors[c.formatId];break;
    case "reset-formats":c.colors={};break;
    case "style":
      if(!c.harmonized)c.legacyTechStyle=id;
      else if(c.styleMode==="common")c.allStyle=id;
      else c[`${styleTarget}Style`]=id;
      break;
    default:return;
  }
  refresh();
  const current=[...$("editor").querySelectorAll("button")].find(x=>x.dataset.action===button.dataset.action&&!x.disabled);
  if(actionName==="add-entity")$("editor").querySelector(".badge-detail select")?.focus();
  else (current||$("editor").querySelector('[data-action="add-entity"]')||$("page-title"))?.focus();
});
const changingColor = el => el.type==="color"||el.hasAttribute("data-hex");
function control(e,live=false){
  const el=e.target, {ui,k,media:medium,rowCheck,badge,id,formatColor}=el.dataset;
  if(live&&el.type!=="color")return;
  const selector = [...el.attributes].filter(a=>a.name.startsWith("data-")).map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join("")+
    (changingColor(el)?`[type="${el.type}"]`:el.type==="radio"?`[value="${CSS.escape(el.value)}"]`:"");
  if(el.type==="number"&&(el.value===""||!el.checkValidity())){el.reportValidity();return;}
  if(changingColor(el)&&!/^#[a-f0-9]{6}$/i.test(el.value)){el.reportValidity();return;}
  const value=el.type==="checkbox"?el.checked:el.type==="number"?Number(el.value):el.value;
  if(ui){
    if(ui==="kind"||ui==="profile"){
      if(ui==="kind"){kind=value;page="home";}else profile=value;
      c=configs[profile][kind];editing="";styleTarget="tech";slide=0;refreshChrome();
    }
    if(ui==="availability")availability=value;
    if(ui==="metadataType")metadataType=value;
    if(ui==="footerType")footerType=value;
    if(ui==="scenario"){scenario=value;slide=0;refreshPreview();return;}
    if(ui==="decision"){decision=value;refreshPreview();return;}
    if(ui==="styleTarget")styleTarget=value;
  }else if(k){
    c[k]=value;
    if(k==="styleMode"||k==="harmonized"||k==="mode")styleTarget="tech";
  }else if(medium)c.media=Object.keys(media).filter(m=>m===medium?value:c.media.includes(m));
  else if(rowCheck){
    if(id==="bitrate"&&["footer","video","audio"].includes(rowCheck))c.bitrate=value;
    else if(rowCheck==="video")c.videoVisibility[id]=value;
    else c.lists[rowCheck].find(r=>r.id===id).on=value;
  }else if(badge)(c.badge[id]||={})[badge]=value;
  else if(formatColor)c.colors[c.formatId]=value;
  else return;
  if(live){
    const sibling=el.parentElement.querySelector("[data-hex]");
    if(sibling)sibling.value=value;
    if(badge&&editing){
      const box=$("editor").querySelector("[data-color-example]");
      if(box)box.innerHTML=badgeCases(editing,$("editor").querySelector(".badge-detail h3")?.textContent||"");
    }
    refreshPreview();return;
  }
  refresh();
  (document.querySelector(selector)||$("page-title"))?.focus();
}
document.addEventListener("change",e=>control(e));
document.addEventListener("input",e=>control(e,true));
$("editor").addEventListener("dragstart",e=>{
  if(!e.target.matches(".grip"))return;
  const row=e.target.closest(".row");
  drag={...row.dataset};e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",row.dataset.id);
});
$("editor").addEventListener("dragover",e=>{
  const row=e.target.closest(".row");
  if(!row||row.dataset.list!==drag?.list)return;
  e.preventDefault();e.dataTransfer.dropEffect="move";
  $("editor").querySelector(".drop")?.classList.remove("drop");row.classList.add("drop");
});
$("editor").addEventListener("drop",e=>{
  const row=e.target.closest(".row");if(!row||row.dataset.list!==drag?.list)return;
  e.preventDefault();const rows=displayedRows(drag.list);
  move(drag.list,rows.findIndex(r=>r.id===drag.id),rows.findIndex(r=>r.id===row.dataset.id));drag=null;
});
$("editor").addEventListener("dragend",()=>{$("editor").querySelector(".drop")?.classList.remove("drop");drag=null;});
let priorWidth=0;
new ResizeObserver(([entry])=>{if(entry.contentRect.width!==priorWidth){priorWidth=entry.contentRect.width;refreshPreview();}}).observe($("preview"));
refreshChrome();refresh();

// Shared by the host UI and the local worker. MP3 and remote previews are alternatives.
export const studioStages=[
 {label:'Tags et empreinte MP3',fields:[]},
 {label:'Extraits et pochettes Deezer',fields:['audio','artwork','identity','album','genre','identifiers']},
 {label:'Années originales MusicBrainz',fields:['year']},
 {label:'Affiches films et séries',fields:['poster']},
 {label:'Ambiances et tags',fields:['classification']}
];
export function studioFields(row){
 const r=row.records||{},status=f=>r[f]?.status||'unverified';
 const missing={audio:!row.localFile&&(!row.excerpt||!['verified','manual'].includes(status('audio'))),artwork:!row.artwork,identity:!row.title||!row.artist,album:!row.album,genre:!row.genre,identifiers:!row.identifiers,year:!row.year||status('year')==='review',poster:!!row.work&&!row.workPoster&&!row.workUnconfirmed,classification:row.classificationReview&&status('classification')!=='verified'};
 return Object.keys(missing).filter(f=>!['manual','not-applicable'].includes(status(f))&&(missing[f]||status(f)==='review'||status(f)==='temporary-error')&&!(f==='audio'&&row.localFile));
}
export function studioState(row){
 const fields=studioFields(row), records=row.records||{};
 const pending=fields.filter(f=>{const r=records[f];return !r||r.status==='unverified'||r.status==='review'&&!r.at||r.status==='temporary-error'&&(!r.nextAt||r.nextAt<=Date.now());});
 const review=fields.filter(f=>!pending.includes(f));
 if(row.duplicate||row.workUnconfirmed)review.push('identity');
 if(!row.localFile&&!row.excerpt&&!fields.includes('audio'))review.push('audio');
 return {pending,review,ready:Boolean(row.title&&row.artist&&(row.localFile||row.excerpt&&['verified','manual'].includes(records.audio?.status))),kind:pending.length?'pending':review.length?'review':'ready'};
}
export function studioDecision(row,records={}){
 if(!row.localFile&&(records.audio?.status==='review'||!row.excerpt))return 'audio';
 if(!row.year||records.year?.status==='review')return 'year';
 return 'expert';
}
